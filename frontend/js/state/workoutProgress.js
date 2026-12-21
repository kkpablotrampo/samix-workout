import { config } from '../config.js';

/**
 * Guarda no celular o progresso do treino em andamento
 * (cada série: carga, reps, feito, horário e descanso), para não perder se fechar o app.
 *
 * Formato: { startedAt, sets: { [exerciseId]: [{ load, reps, done, completedAt, restSec }] } }
 */
const VERSION = 2;
const key = (workoutId) => `${config.STORAGE_PREFIX}progress:${workoutId}`;

export const workoutProgress = {
  get(workoutId) {
    try {
      const saved = JSON.parse(localStorage.getItem(key(workoutId)));
      if (saved?.v === VERSION) return { startedAt: saved.startedAt ?? null, sets: saved.sets ?? {} };
    } catch { /* ignora dados corrompidos ou de versão antiga */ }
    return { startedAt: null, sets: {} };
  },

  save(workoutId, progress) {
    localStorage.setItem(key(workoutId), JSON.stringify({ v: VERSION, ...progress }));
  },

  clear(workoutId) {
    localStorage.removeItem(key(workoutId));
  },
};
