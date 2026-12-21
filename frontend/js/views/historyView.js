import { sessionService } from '../services/session.service.js';
import { authStore } from '../state/authStore.js';
import { confirmDialog } from '../components/modal.js';
import { toast } from '../components/toast.js';
import { loadingState, emptyState, errorState } from '../components/states.js';
import { esc } from '../utils/dom.js';
import { formatDate } from '../utils/format.js';

function sessionSummary(s) {
  const parts = [formatDate(s.date)];
  if (s.totalSets) parts.push(`${s.doneSets}/${s.totalSets} séries`);
  else parts.push(`${s.completedExerciseIds?.length ?? 0}/${s.totalExercises} exercícios`);
  if (s.durationMin) parts.push(`${s.durationMin} min`);
  return parts.join(' • ');
}

/** Histórico de treinos concluídos. Toque em um item para ver o detalhe. */
export async function historyView(app) {
  app.innerHTML = loadingState('Carregando histórico...');

  // tenta enviar treinos que ficaram na fila sem internet
  if (sessionService.pendingCount()) await sessionService.syncPending();

  try {
    const [sessions, stats] = await Promise.all([sessionService.list(100), sessionService.stats()]);
    const isAdmin = authStore.isAdmin();
    const pending = sessionService.pendingCount();

    const perWorkout = Object.entries(stats.perWorkout)
      .map(([name, n]) => `<span class="chip">${esc(name)}: ${n}</span>`)
      .join(' ');

    app.innerHTML = `
      <section class="view-header">
        <h1>Histórico</h1>
        <p class="muted">${stats.total} treinos no total</p>
        ${perWorkout ? `<div class="row" style="flex-wrap:wrap;margin-top:8px">${perWorkout}</div>` : ''}
      </section>
      ${pending ? `<div class="pending-banner">⏳ ${pending} treino(s) aguardando internet para enviar</div>` : ''}
      <section class="stack" id="history-list">
        ${sessions.length
          ? sessions.map((s) => `
            <article class="card history-item" style="--wc:${esc(s.workoutColor)}">
              <span class="dot" aria-hidden="true"></span>
              <a class="history-link" href="#/history/${esc(s.id)}">
                <strong>${esc(s.workoutName)}</strong>
                <p class="muted">${sessionSummary(s)}</p>
              </a>
              ${isAdmin
                ? `<button type="button" class="btn btn-icon btn-ghost" data-delete="${esc(s.id)}" aria-label="Excluir registro">🗑️</button>`
                : `<a class="history-chevron" href="#/history/${esc(s.id)}" aria-hidden="true" tabindex="-1">›</a>`}
            </article>`).join('')
          : emptyState('Nenhum treino concluído ainda. O primeiro vem aí! ✨')}
      </section>`;

    app.querySelector('#history-list').addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-delete]');
      if (!btn) return;
      if (!(await confirmDialog('Excluir este registro do histórico?', { confirmText: 'Excluir', danger: true }))) return;
      try {
        await sessionService.remove(btn.dataset.delete);
        toast('Registro excluído.');
        historyView(app);
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  } catch (err) {
    app.innerHTML = errorState(err);
  }
}
