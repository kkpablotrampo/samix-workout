import { db } from '../core/supabase.js';
import { SESSION_SUMMARY_COLUMNS, SessionModel } from '../models/session.model.js';

/** Acesso ao histórico ("sessions"). */
export const sessionRepository = {
  /** Resumos, mais recentes primeiro (sem o detalhe por série). */
  async findRecent({ workoutId, limit = 50 } = {}) {
    const params = { select: SESSION_SUMMARY_COLUMNS, order: 'date.desc' };
    if (workoutId) params.workout_id = `eq.${workoutId}`;
    if (Number.isFinite(limit)) params.limit = limit;
    const rows = await db.select('sessions', params);
    return rows.map(SessionModel.fromRow);
  },

  async findById(id) {
    const rows = await db.select('sessions', { select: '*', id: `eq.${id}` });
    return rows[0] ? SessionModel.fromRow(rows[0]) : null;
  },

  /** Registra o treino pela função do banco (valida e monta a "foto" do planejado). */
  async finish(payload) {
    const row = await db.rpc('finish_session', { payload });
    return SessionModel.fromRow(row);
  },

  async delete(id) {
    const rows = await db.remove('sessions', { id: `eq.${id}` });
    return rows.length > 0;
  },

  /** Tudo, para backup (admin). */
  exportAll: () =>
    Promise.all([
      db.select('workouts', { select: '*', order: 'position.asc' }),
      db.select('exercises', { select: '*', order: 'workout_id.asc,position.asc' }),
      db.select('media', { select: '*', order: 'name.asc' }),
      db.select('sessions', { select: '*', order: 'date.desc' }),
    ]),
};
