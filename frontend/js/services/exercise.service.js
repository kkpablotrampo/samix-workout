import { ApiError } from '../core/errors.js';
import { ExerciseModel } from '../models/exercise.model.js';
import { exerciseRepository } from '../repositories/exercise.repository.js';

/** Regras de negócio dos exercícios (escrita só funciona para o admin — garantido pelo banco). */
export const exerciseService = {
  async create(workoutId, input) {
    const data = ExerciseModel.validate(input);
    const order = data.order ?? (await exerciseRepository.nextOrder(workoutId));
    return exerciseRepository.create({ ...ExerciseModel.defaults(), ...data, workoutId, order });
  },

  async update(id, input) {
    const data = ExerciseModel.validate(input, { partial: true });
    const updated = await exerciseRepository.update(id, data);
    if (!updated) throw ApiError.notFound('Exercício');
    return updated;
  },

  async remove(id) {
    const ok = await exerciseRepository.delete(id);
    if (!ok) throw ApiError.notFound('Exercício');
  },

  /** Reordena os exercícios de um treino conforme a lista de ids recebida. */
  async reorder(workoutId, ids) {
    if (!Array.isArray(ids)) throw ApiError.validation({ ids: 'Envie uma lista de ids.' });
    await exerciseRepository.reorder(workoutId, ids);
  },
};
