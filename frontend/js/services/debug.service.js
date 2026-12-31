import { db } from '../core/supabase.js';
import { workoutService } from './workout.service.js';
import { sessionService } from './session.service.js';
import { sessionRepository } from '../repositories/session.repository.js';
import { debugStore } from '../state/debugStore.js';
import { now } from '../utils/clock.js';

const timed = async (fn) => {
  const t = performance.now();
  try {
    const detail = await fn();
    return { ok: true, ms: Math.round(performance.now() - t), detail };
  } catch (err) {
    return { ok: false, ms: Math.round(performance.now() - t), detail: err.message };
  }
};

/** Ferramentas do modo teste (só admin). */
export const debugService = {
  /** Cria um treino de TESTE (só no ensaio): todas as séries feitas com o planejado. */
  async addTestSession(workoutId, date) {
    if (!debugStore.isActive()) throw new Error('Ligue o modo teste primeiro.');
    const workout = await workoutService.get(workoutId);
    if (!workout.exercises.length) throw new Error('Esse treino não tem exercícios.');
    return sessionRepository.finish({
      workoutId,
      date: (date ?? now()).toISOString(),
      durationMin: 45 + Math.round(Math.random() * 25),
      exercises: workout.exercises.map((ex) => ({
        exerciseId: ex.id,
        sets: Array.from({ length: ex.sets }, () => ({
          load: ex.load ?? 0,
          reps: String(ex.reps ?? '10').match(/\d+/)?.[0] ?? '10',
          restSec: ex.rest ?? null,
          completedAt: (date ?? now()).toISOString(),
        })),
      })),
    });
  },

  /** Verificação automática (só leitura): cada funcionalidade principal responde? */
  async selfTest() {
    const checks = [];
    const add = async (name, fn) => checks.push({ name, ...(await timed(fn)) });

    await add('Supabase responde (treinos)', async () => {
      const rows = await db.select('workouts', { select: 'id', limit: 1 });
      return `${rows.length ? 'ok' : 'sem treinos'}`;
    });
    await add('Login de admin válido', async () => {
      if (!(await db.rpc('is_admin'))) throw new Error('o banco não reconhece este login como admin');
      return 'admin confirmado';
    });
    let workouts = [];
    await add('Divisão carrega', async () => {
      workouts = await workoutService.list();
      return `${workouts.length} treino(s)`;
    });
    await add('Exercícios e execuções de cada treino', async () => {
      const full = await Promise.all(workouts.map((w) => workoutService.get(w.id)));
      const ex = full.reduce((n, w) => n + w.exercises.length, 0);
      const withMedia = full.reduce((n, w) => n + w.exercises.filter((e) => e.media).length, 0);
      const empty = full.filter((w) => !w.exercises.length).map((w) => w.name);
      if (empty.length) throw new Error(`sem exercícios: ${empty.join(', ')}`);
      return `${ex} exercício(s), ${withMedia} com GIF`;
    });
    await add('Dias da semana configurados', async () => {
      const without = workouts.filter((w) => !w.days?.length).map((w) => w.name);
      if (without.length) throw new Error(`sem dia marcado: ${without.join(', ')}`);
      return 'todos os treinos têm dia';
    });
    await add('GIFs abrem (amostra)', async () => {
      const full = await Promise.all(workouts.slice(0, 3).map((w) => workoutService.get(w.id)));
      const media = full.flatMap((w) => w.exercises).find((e) => e.media)?.media;
      if (!media) return 'nenhum GIF vinculado para testar';
      const url = media.url ?? media.publicUrl;
      if (!url) return 'GIF sem link público no modelo';
      const res = await fetch(url, { method: 'HEAD', cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return media.name ?? 'ok';
    });
    await add('Histórico e meses', async () => {
      const m = await sessionService.byMonth();
      return `${m.total} treino(s), ${m.past.length} mês(es) passado(s)`;
    });
    await add('Último treino abre com séries', async () => {
      const [last] = await sessionService.list(1);
      if (!last) return 'histórico vazio';
      const full = await sessionService.get(last.id);
      return `${full.exercises?.length ?? 0} exercício(s) registrados`;
    });
    return checks;
  },

  /** Informações do aparelho/app para diagnóstico. */
  async diagnostics() {
    const info = {
      online: navigator.onLine,
      pending: sessionService.pendingCount(),
      caches: [],
      storage: null,
      swActive: Boolean(navigator.serviceWorker?.controller),
      standalone: window.matchMedia?.('(display-mode: standalone)').matches ?? false,
    };
    try { info.caches = 'caches' in window ? await caches.keys() : []; } catch { /* sem cache */ }
    try { info.storage = (await navigator.storage?.estimate?.()) ?? null; } catch { /* sem estimativa */ }
    info.ping = await timed(() => db.select('workouts', { select: 'id', limit: 1 }));
    return info;
  },

  /** Apaga o cache offline do app e recarrega (pega a versão mais nova). */
  async clearAppCache() {
    if ('caches' in window) await Promise.all((await caches.keys()).map((k) => caches.delete(k)));
    const regs = (await navigator.serviceWorker?.getRegistrations?.()) ?? [];
    await Promise.all(regs.map((r) => r.unregister()));
    location.reload();
  },
};
