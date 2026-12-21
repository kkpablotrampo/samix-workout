import { ApiError } from '../core/errors.js';
import { sessionRepository } from '../repositories/session.repository.js';
import { pendingSessions } from '../state/pendingSessions.js';
import { startOfMonth, startOfWeek } from '../utils/date.js';
import { newId } from '../utils/id.js';

let syncing = null;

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
};
