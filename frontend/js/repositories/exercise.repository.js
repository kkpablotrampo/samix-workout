import { db } from '../core/supabase.js';
import { ExerciseModel } from '../models/exercise.model.js';

/** Acesso à tabela "exercises" (já trazendo a execução vinculada via media_id). */
export const exerciseRepository = {
  async findByWorkout(workoutId) {
    const rows = await db.select('exercises', {
      select: '*,media(*)',
      workout_id: `eq.${workoutId}`,
      order: 'position.asc,created_at.asc',
    });
    return rows.map(ExerciseModel.fromRow);
  },

  /** { [workoutId]: quantidade de exercícios } */
  async countByWorkout() {
    const rows = await db.select('exercises', { select: 'workout_id' });
    return rows.reduce((acc, r) => ((acc[r.workout_id] = (acc[r.workout_id] || 0) + 1), acc), {});
  },

  /** { [mediaId]: quantos exercícios usam a mídia } */
  async countByMedia() {
    const rows = await db.select('exercises', { select: 'media_id', media_id: 'not.is.null' });
    return rows.reduce((acc, r) => ((acc[r.media_id] = (acc[r.media_id] || 0) + 1), acc), {});
  },

  async nextOrder(workoutId) {
    const rows = await db.select('exercises', {
      select: 'position', workout_id: `eq.${workoutId}`, order: 'position.desc', limit: 1,
    });
    return rows.length ? rows[0].position + 1 : 1;
  },

  async create(data) {
    const [row] = await db.insert('exercises', ExerciseModel.toRow(data));
    return ExerciseModel.fromRow(row);
  },

  async update(id, data) {
    const rows = await db.update('exercises', { id: `eq.${id}` }, ExerciseModel.toRow(data));
    return rows[0] ? ExerciseModel.fromRow(rows[0]) : null;
  },

  async delete(id) {
    const rows = await db.remove('exercises', { id: `eq.${id}` });
    return rows.length > 0;
  },

  reorder: (workoutId, ids) => db.rpc('reorder_exercises', { p_workout_id: workoutId, p_ids: ids }),
};
