import { db } from '../core/supabase.js';
import { SESSION_SUMMARY_COLUMNS, SessionModel } from '../models/session.model.js';
import { workoutRepository } from './workout.repository.js';
import { exerciseRepository } from './exercise.repository.js';
import { debugStore } from '../state/debugStore.js';
import { now } from '../utils/clock.js';

/* ------------------------------------------------------------------
 * Histórico de ENSAIO (modo teste do admin): treinos finalizados ou excluídos
 * ficam só neste aparelho e NUNCA vão para o Supabase.
 * ------------------------------------------------------------------ */
const sandboxOn = () => debugStore.isActive();
const isTestId = (id) => String(id).startsWith('debug-');

const stripDetail = ({ exercises, ...summary }) => summary;

/** Mesma conta da função finish_session do banco, feita localmente. */
async function buildTestSession(payload) {
  const [workout, planned] = await Promise.all([
    workoutRepository.findById(payload.workoutId),
    exerciseRepository.findByWorkout(payload.workoutId),
  ]);
  if (!workout) throw new Error('Treino não encontrado.');

  let totalSets = 0;
  let doneSets = 0;
  const completedExerciseIds = [];
  const exercises = [];
  for (const ex of planned) {
    totalSets += ex.sets;
    const perf = (payload.exercises || []).find((e) => e.exerciseId === ex.id);
    if (!perf?.sets?.length) continue;
    const sets = perf.sets.map((s, i) => ({
      number: i + 1,
      load: Math.round(Number(s.load || 0) * 10) / 10,
      reps: String(s.reps ?? '0'),
      restSec: typeof s.restSec === 'number' ? Math.round(s.restSec) : null,
      completedAt: s.completedAt || null,
    }));
    doneSets += sets.length;
    if (sets.length >= ex.sets) completedExerciseIds.push(ex.id);
    exercises.push({
      exerciseId: ex.id,
      name: ex.name,
      target: { sets: ex.sets, reps: ex.reps, load: ex.load, rest: ex.rest },
      sets,
    });
  }
  if (!exercises.length) throw new Error('Marque ao menos uma série concluída.');

  return {
    id: `debug-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    workoutId: workout.id,
    workoutName: workout.name,
    workoutColor: workout.color,
    date: payload.date || now().toISOString(),
    durationMin: typeof payload.durationMin === 'number' ? Math.round(payload.durationMin) : null,
    notes: '🐞 treino de teste',
    totalExercises: planned.length,
    totalSets,
    doneSets,
    completedExerciseIds,
    exercises,
  };
}

/** Acesso ao histórico ("sessions"). */
export const sessionRepository = {
  /** Resumos, mais recentes primeiro (sem o detalhe por série). */
  async findRecent({ workoutId, limit = 50 } = {}) {
    const params = { select: SESSION_SUMMARY_COLUMNS, order: 'date.desc' };
    if (workoutId) params.workout_id = `eq.${workoutId}`;

    if (!sandboxOn()) {
      if (Number.isFinite(limit)) params.limit = limit;
      const rows = await db.select('sessions', params);
      return rows.map(SessionModel.fromRow);
    }

    // Ensaio: reais (menos os "excluídos" no teste) + treinos de teste
    const box = debugStore.sandbox();
    const real = (await db.select('sessions', params)).map(SessionModel.fromRow).filter((s) => !box.hidden.includes(s.id));
    const added = box.added.filter((s) => !workoutId || s.workoutId === workoutId).map(stripDetail);
    const all = [...real, ...added].sort((a, b) => new Date(b.date) - new Date(a.date));
    return Number.isFinite(limit) ? all.slice(0, limit) : all;
  },

  async findById(id) {
    if (isTestId(id)) return debugStore.sandbox().added.find((s) => s.id === id) ?? null;
    const rows = await db.select('sessions', { select: '*', id: `eq.${id}` });
    return rows[0] ? SessionModel.fromRow(rows[0]) : null;
  },

  /** Registra o treino pela função do banco (valida e monta a "foto" do planejado). */
  async finish(payload) {
    if (sandboxOn()) {
      const session = await buildTestSession(payload);
      const box = debugStore.sandbox();
      box.added.push(session);
      debugStore.saveSandbox(box);
      return session;
    }
    const row = await db.rpc('finish_session', { payload });
    return SessionModel.fromRow(row);
  },

  async delete(id) {
    if (sandboxOn()) {
      const box = debugStore.sandbox();
      if (isTestId(id)) {
        const before = box.added.length;
        box.added = box.added.filter((s) => s.id !== id);
        debugStore.saveSandbox(box);
        return box.added.length < before;
      }
      if (!box.hidden.includes(id)) box.hidden.push(id); // só esconde no ensaio; o real fica intacto
      debugStore.saveSandbox(box);
      return true;
    }
    const rows = await db.remove('sessions', { id: `eq.${id}` });
    return rows.length > 0;
  },

  /** Tudo, para backup (admin). Sempre os dados REAIS. */
  exportAll: () =>
    Promise.all([
      db.select('workouts', { select: '*', order: 'position.asc' }),
      db.select('exercises', { select: '*', order: 'workout_id.asc,position.asc' }),
      db.select('media', { select: '*', order: 'name.asc' }),
      db.select('sessions', { select: '*', order: 'date.desc' }),
    ]),
};
