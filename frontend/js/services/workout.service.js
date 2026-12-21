import { ApiError } from '../core/errors.js';
import { WorkoutModel } from '../models/workout.model.js';
import { workoutRepository } from '../repositories/workout.repository.js';
import { exerciseRepository } from '../repositories/exercise.repository.js';
import { sessionRepository } from '../repositories/session.repository.js';

/** Regras de negócio da divisão de treino. */
export const workoutService = {
  async list() {
    const [workouts, counts, sessions] = await Promise.all([
      workoutRepository.findAllOrdered(),
      exerciseRepository.countByWorkout(),
      sessionRepository.findRecent({ limit: 500 }),
    ]);
    return workouts.map((w) => ({
      ...w,
      exerciseCount: counts[w.id] ?? 0,
      lastDoneAt: sessions.find((s) => s.workoutId === w.id)?.date ?? null,
    }));
  },

  /** Treino com exercícios; cada exercício já vem com a execução (GIF/vídeo) vinculada. */
  async get(id) {
    const [workout, exercises] = await Promise.all([
      workoutRepository.findById(id),
      exerciseRepository.findByWorkout(id),
    ]);
    if (!workout) throw ApiError.notFound('Treino');
    return { ...workout, exercises };
  },

  async create(input) {
    const data = WorkoutModel.validate(input);
    const order = data.order ?? (await workoutRepository.nextOrder());
    return workoutRepository.create({ ...WorkoutModel.defaults(), ...data, order });
  },

  async update(id, input) {
    const data = WorkoutModel.validate(input, { partial: true });
    const updated = await workoutRepository.update(id, data);
    if (!updated) throw ApiError.notFound('Treino');
    return updated;
  },

  async remove(id) {
    const ok = await workoutRepository.delete(id);
    if (!ok) throw ApiError.notFound('Treino');
  },

  /**
   * Sugere o próximo treino: segue a rotação A → B → C → D → A
   * a partir do último treino concluído.
   */
  async next() {
    const [workouts, [last]] = await Promise.all([
      workoutRepository.findAllOrdered(),
      sessionRepository.findRecent({ limit: 1 }),
    ]);
    if (!workouts.length) return null;
    let next = workouts[0];
    if (last) {
      const idx = workouts.findIndex((w) => w.id === last.workoutId);
      if (idx !== -1) next = workouts[(idx + 1) % workouts.length];
    }
    return this.get(next.id);
  },
};
