import { esc } from '../utils/dom.js';
import { formatClock, formatKg, formatReps, formatRest } from '../utils/format.js';

/**
 * Card de exercício durante o treino, com uma linha por série:
 * [nº] [carga kg] [reps] [✓]  + descanso medido depois da série.
 * Se o exercício tiver execução vinculada, mostra o botão "▶ Execução" junto dos chips.
 */
export function exerciseItem(ex, sets) {
  const allDone = sets.length > 0 && sets.every((s) => s.done);

  const rows = sets
    .map((s, i) => `
      <div class="set-row ${s.done ? 'done' : ''}" data-set="${i}">
        <span class="set-n">${i + 1}ª</span>
        <input type="number" inputmode="decimal" min="0" max="1000" step="0.5" value="${esc(s.load)}"
          data-field="load" aria-label="Carga da série ${i + 1} em kg" />
        <input type="text" inputmode="numeric" maxlength="20" value="${esc(s.reps)}"
          data-field="reps" aria-label="Repetições da série ${i + 1}" />
        <button type="button" class="set-check" data-action="set-toggle" aria-pressed="${s.done}"
          aria-label="Marcar série ${i + 1} como feita">✓</button>
        ${s.done && s.restSec !== null && s.restSec !== undefined
          ? `<span class="set-rest">⏱ descansou ${formatClock(s.restSec)}</span>`
          : ''}
      </div>`)
    .join('');

  return `
    <article class="card exercise ${allDone ? 'done' : ''}" data-id="${esc(ex.id)}">
      <div class="exercise-head">
        <div style="min-width:0">
          <div class="exercise-name">${esc(ex.name)}</div>
          <div class="exercise-meta">
            <div class="chips">
              <span class="chip">${ex.sets} séries</span>
              <span class="chip">${esc(formatReps(ex.reps))}</span>
              <span class="chip">${formatKg(ex.load)}</span>
              <span class="chip">⏱ ${formatRest(ex.rest)}</span>
            </div>
            ${ex.media ? '<button type="button" class="chip chip-action" data-action="show-media">▶ Execução</button>' : ''}
          </div>
        </div>
      </div>
      ${ex.notes ? `<p class="muted" style="margin-bottom:10px">📝 ${esc(ex.notes)}</p>` : ''}
      <div class="sets">
        <div class="set-head"><span>Série</span><span style="text-align:center">kg</span><span style="text-align:center">Reps</span><span></span></div>
        ${rows}
      </div>
    </article>`;
}
