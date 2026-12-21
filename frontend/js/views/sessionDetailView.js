import { sessionService } from '../services/session.service.js';
import { authStore } from '../state/authStore.js';
import { confirmDialog } from '../components/modal.js';
import { toast } from '../components/toast.js';
import { loadingState, emptyState, errorState } from '../components/states.js';
import { esc } from '../utils/dom.js';
import { formatClock, formatDateTime, formatKg, formatReps, formatRest } from '../utils/format.js';

/** Carga feita × planejada: ↓ abaixo, ↑ acima. */
function loadCell(load, target) {
  const kg = formatKg(load);
  const t = target === undefined || target === null ? null : Number(target);
  const l = Number(load);
  if (t === null || l === t) return kg;
  return l < t
    ? `${kg} <span class="delta-down" title="Abaixo do planejado (${formatKg(t)})">↓</span>`
    : `${kg} <span class="delta-up" title="Acima do planejado (${formatKg(t)})">↑</span>`;
}

function exerciseCard(ex) {
  const done = ex.sets.length;
  const missing = Math.max(0, ex.target.sets - done);
  const rows = ex.sets
    .map((s) => `
      <tr>
        <td>${s.number}ª</td>
        <td>${loadCell(s.load, ex.target.load)}</td>
        <td>${esc(s.reps)}</td>
        <td>${formatClock(s.restSec)}</td>
      </tr>`)
    .join('');
  const skipped = Array.from({ length: missing }, (_, i) => `
      <tr class="skipped"><td>${done + i + 1}ª</td><td colspan="3">não realizada</td></tr>`).join('');

  return `
    <article class="card">
      <div class="row between" style="align-items:flex-start">
        <strong>${esc(ex.name)}</strong>
        <span class="chip">${done}/${ex.target.sets}</span>
      </div>
      <p class="muted" style="margin:4px 0 8px">
        Planejado: ${ex.target.sets} × ${esc(formatReps(ex.target.reps))} • ${formatKg(ex.target.load)} • descanso ${formatRest(ex.target.rest)}
      </p>
      <table class="table">
        <thead><tr><th>Série</th><th>Carga</th><th>Reps</th><th>Descanso</th></tr></thead>
        <tbody>${rows}${skipped}</tbody>
      </table>
    </article>`;
}

/** Detalhe de um treino feito: cada exercício, carga, reps e descanso de cada série. */
export async function sessionDetailView(app, { id }) {
  app.innerHTML = loadingState('Carregando treino...');
  try {
    const s = await sessionService.get(id);
    const isAdmin = authStore.isAdmin();
    const exercises = s.exercises ?? [];

    app.innerHTML = `
      <a href="#/history" class="back-link">← Histórico</a>
      <section class="card" style="border-left:6px solid ${esc(s.workoutColor)}">
        <h1 style="font-size:1.4rem">${esc(s.workoutName)}</h1>
        <p class="muted">${esc(formatDateTime(s.date))}</p>
        <div class="summary-grid">
          <div><strong>${s.durationMin ?? '—'}</strong><span class="muted">min</span></div>
          <div><strong>${s.totalSets ? `${s.doneSets}/${s.totalSets}` : '—'}</strong><span class="muted">séries</span></div>
          <div><strong>${s.completedExerciseIds?.length ?? 0}/${s.totalExercises}</strong><span class="muted">exercícios</span></div>
        </div>
        ${s.notes ? `<p style="margin-top:10px">📝 ${esc(s.notes)}</p>` : ''}
      </section>

      <h2 class="section-title">Exercícios realizados</h2>
      <section class="stack">
        ${exercises.length
          ? exercises.map(exerciseCard).join('')
          : emptyState('Este treino foi registrado antes do detalhamento por série, então não há detalhes.')}
      </section>

      ${isAdmin ? '<button type="button" class="btn btn-danger btn-block" style="margin-top:16px" id="delete-session">Excluir do histórico</button>' : ''}`;

    app.querySelector('#delete-session')?.addEventListener('click', async () => {
      if (!(await confirmDialog('Excluir este registro do histórico?', { confirmText: 'Excluir', danger: true }))) return;
      try {
        await sessionService.remove(id);
        toast('Registro excluído.');
        window.location.hash = '#/history';
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  } catch (err) {
    app.innerHTML = errorState(err);
  }
}
