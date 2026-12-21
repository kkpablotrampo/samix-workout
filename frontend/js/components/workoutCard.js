import { esc, workoutLetter } from '../utils/dom.js';
import { dayLabel, relativeDays } from '../utils/format.js';

/** Card de um treino da divisão. */
export function workoutCard(w, { isToday = false } = {}) {
  const days = (w.days || []).map((d) => `<span class="chip">${dayLabel(d)}</span>`).join(' ');
  return `
    <a class="card workout-card" href="#/workout/${esc(w.id)}" style="--wc:${esc(w.color)}">
      <div class="row">
        <div class="letter">${esc(workoutLetter(w.name))}</div>
        <div style="flex:1;min-width:0">
          <div class="row between">
            <h3 style="margin:0">${esc(w.name)}</h3>
            ${isToday ? '<span class="chip" style="color:var(--primary)">Hoje</span>' : ''}
          </div>
          <p class="muted">${esc(w.focus || 'Sem foco definido')}</p>
          <div class="row" style="margin-top:6px;flex-wrap:wrap">
            <span class="chip">${w.exerciseCount} exercícios</span>
            ${days}
            <span class="muted" style="font-size:.8rem">${relativeDays(w.lastDoneAt)}</span>
          </div>
        </div>
      </div>
    </a>`;
}
