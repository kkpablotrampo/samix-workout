import { workoutService } from './workout.service.js';
import { sessionService } from './session.service.js';
import { offlineReady } from '../core/pwa.js';

const KEY = 'samix:lastWarm';
const EVERY_MS = 6 * 60 * 60 * 1000; // no máximo a cada 6 horas

/**
 * Deixa o app pronto para a academia sem sinal: baixa (para o cache do celular)
 * todos os treinos, o histórico e os GIFs vinculados.
 */
export async function warmOfflineCache({ force = false } = {}) {
  if (!navigator.onLine || !offlineReady()) return;
  const last = Number(localStorage.getItem(KEY)) || 0;
  if (!force && Date.now() - last < EVERY_MS) return;

  try {
    const workouts = await workoutService.list();
    await Promise.all([workoutService.next(), sessionService.stats(), sessionService.list(100)]);
    const details = await Promise.all(workouts.map((w) => workoutService.get(w.id)));
    const urls = new Set(details.flatMap((w) => w.exercises.map((e) => e.media?.url).filter(Boolean)));
    await Promise.all([...urls].map((u) => fetch(u).catch(() => null)));
    localStorage.setItem(KEY, String(Date.now()));
  } catch { /* tenta de novo na próxima abertura */ }
}
