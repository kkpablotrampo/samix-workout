import { ApiError } from '../core/errors.js';
import { sessionRepository } from '../repositories/session.repository.js';
import { pendingSessions } from '../state/pendingSessions.js';
import { startOfMonth, startOfWeek } from '../utils/date.js';
import { newId } from '../utils/id.js';
import { now } from '../utils/clock.js';
import { debugStore } from '../state/debugStore.js';

let syncing = null;

/** Chave do mês na data local do celular: "2026-12". */
const monthKey = (date) => {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

/** "2026-01" → "2025-12" */
function previousMonthKey(key) {
  const [y, m] = key.split('-').map(Number);
  return monthKey(new Date(y, m - 2, 1));
}

/** "2026-12" → "Dezembro de 2026" */
function monthLabel(key) {
  const [y, m] = key.split('-').map(Number);
  const txt = new Date(y, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return txt.charAt(0).toUpperCase() + txt.slice(1);
}

/** Resumo de um grupo de treinos: quantos de cada, séries e duração média. */
function summarize(sessions) {
  const perWorkout = {};
  let doneSets = 0;
  let minutes = 0;
  let timed = 0;
  for (const s of sessions) {
    perWorkout[s.workoutName] = (perWorkout[s.workoutName] || 0) + 1;
    doneSets += s.doneSets || 0;
    if (s.durationMin) { minutes += s.durationMin; timed++; }
  }
  return {
    total: sessions.length,
    perWorkout,
    doneSets,
    avgMinutes: timed ? Math.round(minutes / timed) : null,
  };
}

/** Regras de negócio do histórico de treinos. */
export const sessionService = {
  list(limit = 50) {
    const n = Math.min(Math.max(Number(limit) || 50, 1), 500);
    return sessionRepository.findRecent({ limit: n });
  },

  /** Detalhe completo de um treino feito (todas as séries). */
  async get(id) {
    const session = await sessionRepository.findById(id);
    if (!session) throw ApiError.notFound('Treino do histórico');
    return session;
  },

  /**
   * Registra um treino concluído. Sem internet, guarda no celular e envia depois.
   * Retorna { queued: true } quando ficou na fila.
   */
  async finish(input) {
    if (!Array.isArray(input?.exercises) || !input.exercises.some((e) => e.sets?.length)) {
      throw ApiError.validation({ exercises: 'Marque ao menos uma série concluída.' });
    }
    const payload = { ...input, clientId: newId() };
    try {
      return await sessionRepository.finish(payload);
    } catch (err) {
      if (!err.isNetwork) throw err;
      pendingSessions.add(payload);
      return { queued: true };
    }
  },

  /** Envia os treinos que ficaram na fila offline. Retorna quantos foram enviados. */
  syncPending() {
    // modo teste: não envia a fila real (senão os treinos iriam para o ensaio e se perderiam)
    if (debugStore.isActive()) return Promise.resolve({ sent: 0, failed: [] });
    syncing ??= (async () => {
      let sent = 0;
      const failed = [];
      for (const payload of pendingSessions.list()) {
        try {
          await sessionRepository.finish(payload);
          pendingSessions.remove(payload.clientId);
          sent++;
        } catch (err) {
          if (err.isNetwork) break; // continua sem internet: tenta depois
          pendingSessions.remove(payload.clientId); // erro de dados: não adianta reenviar
          failed.push(err.message);
        }
      }
      return { sent, failed };
    })().finally(() => (syncing = null));
    return syncing;
  },

  pendingCount: () => pendingSessions.count(),

  async remove(id) {
    const ok = await sessionRepository.delete(id);
    if (!ok) throw ApiError.notFound('Treino do histórico');
  },

  /** Estatísticas para o painel: total, semana e mês. */
  async stats() {
    const sessions = await sessionRepository.findRecent({ limit: Infinity });
    const weekStart = startOfWeek();
    const monthStart = startOfMonth();

    const perWorkout = {};
    for (const s of sessions) perWorkout[s.workoutName] = (perWorkout[s.workoutName] || 0) + 1;

    return {
      total: sessions.length,
      thisWeek: sessions.filter((s) => new Date(s.date) >= weekStart).length,
      thisMonth: sessions.filter((s) => new Date(s.date) >= monthStart).length,
      lastSession: sessions[0] ?? null,
      perWorkout,
    };
  },

  /**
   * Histórico separado por mês (data local do celular).
   * Nada é movido no banco: quando o mês vira, os treinos dele passam
   * automaticamente para "Meses passados".
   *
   * Retorna {
   *   total,
   *   current: { key, label, sessions, total, perWorkout, doneSets, avgMinutes },
   *   samePointLastMonth: resumo do mês anterior ATÉ o mesmo dia/hora de hoje (comparação justa) | null,
   *   past: [{ ...mês, previous: resumo do mês anterior a ele | null }]  (mais recente primeiro)
   * }
   */
  async byMonth() {
    const sessions = await sessionRepository.findRecent({ limit: Infinity }); // mais recentes primeiro
    const today = now();
    const currentKey = monthKey(today);

    const groups = new Map();
    for (const s of sessions) {
      const key = monthKey(s.date);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(s);
    }

    const build = (key) => {
      const list = groups.get(key) ?? [];
      return { key, label: monthLabel(key), sessions: list, ...summarize(list) };
    };

    // mês anterior até o mesmo ponto (ex.: 1 a 15 de novembro, se hoje é 15 de dezembro)
    const prevKey = previousMonthKey(currentKey);
    const prevStart = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const lastDayPrev = new Date(today.getFullYear(), today.getMonth(), 0).getDate();
    const cut = new Date(prevStart);
    cut.setDate(Math.min(today.getDate(), lastDayPrev));
    cut.setHours(today.getHours(), today.getMinutes(), today.getSeconds(), 999);
    const prevPartial = (groups.get(prevKey) ?? []).filter((s) => new Date(s.date) <= cut);

    const pastKeys = [...groups.keys()].filter((k) => k < currentKey).sort((a, b) => b.localeCompare(a));

    return {
      total: sessions.length,
      current: build(currentKey),
      samePointLastMonth: groups.has(prevKey) ? { label: monthLabel(prevKey), ...summarize(prevPartial) } : null,
      past: pastKeys.map((key) => {
        const pk = previousMonthKey(key);
        return { ...build(key), previous: groups.has(pk) ? { label: monthLabel(pk), ...summarize(groups.get(pk)) } : null };
      }),
    };
  },
};
