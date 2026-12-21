import { db } from '../core/supabase.js';
import { WorkoutModel } from '../models/workout.model.js';

/** Acesso à tabela "workouts" no Supabase. */
export const workoutRepository = {
  async findAllOrdered() {
    const rows = await db.select('workouts', { select: '*', order: 'position.asc,created_at.asc' });
    return rows.map(WorkoutModel.fromRow);
  },

  async findById(id) {
    const rows = await db.select('workouts', { select: '*', id: `eq.${id}` });
    return rows[0] ? WorkoutModel.fromRow(rows[0]) : null;
  },

  async nextOrder() {
    const rows = await db.select('workouts', { select: 'position', order: 'position.desc', limit: 1 });
    return rows.length ? rows[0].position + 1 : 1;
  },

  async create(data) {
    const [row] = await db.insert('workouts', WorkoutModel.toRow(data));
    return WorkoutModel.fromRow(row);
  },

  async update(id, data) {
    const rows = await db.update('workouts', { id: `eq.${id}` }, WorkoutModel.toRow(data));
    return rows[0] ? WorkoutModel.fromRow(rows[0]) : null;
  },

  /** Exclui o treino (os exercícios caem junto: ON DELETE CASCADE no banco). */
  async delete(id) {
    const rows = await db.remove('workouts', { id: `eq.${id}` });
    return rows.length > 0;
  },
};
