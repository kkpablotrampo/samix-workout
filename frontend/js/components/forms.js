import { esc } from '../utils/dom.js';
import { WEEK_DAYS, dayLabel } from '../utils/format.js';
import { mediaView } from './mediaView.js';

/** Mostra os erros de validação em cada campo. */
export function showFieldErrors(form, details = {}) {
  form.querySelectorAll('.error').forEach((e) => (e.textContent = ''));
  for (const [field, msg] of Object.entries(details || {})) {
    const slot = form.querySelector(`[data-error="${field}"]`);
    if (slot) slot.textContent = msg;
  }
}

export function workoutForm(w = {}) {
  const days = WEEK_DAYS.map(
    (d) => `<label><input type="checkbox" name="days" value="${d}" ${w.days?.includes(d) ? 'checked' : ''}/>${dayLabel(d)}</label>`,
  ).join('');
  return `
    <form class="stack" novalidate>
      <h2>${w.id ? 'Editar treino' : 'Novo treino'}</h2>
      <div class="field"><label for="wf-name">Nome</label>
        <input id="wf-name" name="name" required maxlength="60" placeholder="Ex.: Treino E" value="${esc(w.name)}" />
        <span class="error" data-error="name"></span></div>
      <div class="field"><label for="wf-focus">Foco</label>
        <input id="wf-focus" name="focus" maxlength="120" placeholder="Ex.: Glúteos e posterior" value="${esc(w.focus)}" />
        <span class="error" data-error="focus"></span></div>
      <div class="field"><label for="wf-color">Cor</label>
        <input id="wf-color" name="color" type="color" value="${esc(w.color || '#ec4899')}" />
        <span class="error" data-error="color"></span></div>
      <div class="field"><label>Dias da semana</label><div class="days">${days}</div>
        <span class="error" data-error="days"></span></div>
      <div class="grid-2">
        <button type="button" class="btn" data-cancel>Cancelar</button>
        <button type="submit" class="btn btn-primary">Salvar</button>
      </div>
    </form>`;
}

export function readWorkoutForm(form) {
  const fd = new FormData(form);
  return { name: fd.get('name'), focus: fd.get('focus'), color: fd.get('color'), days: fd.getAll('days') };
}

/** Formulário de exercício. `mediaList` = itens da biblioteca para vincular a execução. */
export function exerciseForm(ex = {}, mediaList = []) {
  const options = mediaList
    .map((m) => `<option value="${esc(m.id)}" ${ex.mediaId === m.id ? 'selected' : ''}>${esc(m.name)}</option>`)
    .join('');
  return `
    <form class="stack" novalidate>
      <h2>${ex.id ? 'Editar exercício' : 'Novo exercício'}</h2>
      <div class="field"><label for="ef-name">Exercício</label>
        <input id="ef-name" name="name" required maxlength="80" placeholder="Ex.: Elevação pélvica" value="${esc(ex.name)}" />
        <span class="error" data-error="name"></span></div>
      <div class="grid-2">
        <div class="field"><label for="ef-sets">Séries</label>
          <input id="ef-sets" name="sets" type="number" min="1" max="20" inputmode="numeric" value="${esc(ex.sets ?? 3)}" />
          <span class="error" data-error="sets"></span></div>
        <div class="field"><label for="ef-reps">Repetições</label>
          <input id="ef-reps" name="reps" maxlength="20" placeholder="12, 10-12, 40s" value="${esc(ex.reps ?? '12')}" />
          <span class="error" data-error="reps"></span></div>
        <div class="field"><label for="ef-load">Carga (kg)</label>
          <input id="ef-load" name="load" type="number" min="0" step="0.5" inputmode="decimal" value="${esc(ex.load ?? 0)}" />
          <span class="error" data-error="load"></span></div>
        <div class="field"><label for="ef-rest">Descanso (s)</label>
          <input id="ef-rest" name="rest" type="number" min="0" max="900" step="5" inputmode="numeric" value="${esc(ex.rest ?? 60)}" />
          <span class="error" data-error="rest"></span></div>
      </div>
      <div class="field"><label for="ef-media">Execução (GIF / vídeo)</label>
        <select id="ef-media" name="mediaId">
          <option value="">— Sem execução —</option>
          ${options}
        </select>
        ${mediaList.length ? '' : '<span class="hint">A biblioteca está vazia. Envie GIFs na aba 🎞️ Biblioteca.</span>'}
        <div class="media-select-preview" data-media-preview></div>
        <span class="error" data-error="mediaId"></span></div>
      <div class="field"><label for="ef-notes">Observações</label>
        <textarea id="ef-notes" name="notes" rows="2" maxlength="300" placeholder="Ex.: segurar 2s no topo">${esc(ex.notes)}</textarea>
        <span class="error" data-error="notes"></span></div>
      <div class="grid-2">
        <button type="button" class="btn" data-cancel>Cancelar</button>
        <button type="submit" class="btn btn-primary">Salvar</button>
      </div>
    </form>`;
}

/** Liga a pré-visualização da execução escolhida no select. */
export function bindMediaPreview(form, mediaList = []) {
  const select = form.querySelector('[name="mediaId"]');
  const box = form.querySelector('[data-media-preview]');
  if (!select || !box) return;
  const update = () => {
    const m = mediaList.find((x) => x.id === select.value);
    box.innerHTML = m
      ? `${mediaView(m, { size: 'sm' })}<span class="muted">${m.tips?.length ? `${m.tips.length} dica(s)` : 'Sem dicas'}</span>`
      : '';
  };
  select.addEventListener('change', update);
  update();
}

export function readExerciseForm(form) {
  const fd = new FormData(form);
  return {
    name: fd.get('name'),
    sets: Number(fd.get('sets')),
    reps: fd.get('reps'),
    load: fd.get('load') === '' ? 0 : Number(fd.get('load')),
    rest: fd.get('rest') === '' ? 0 : Number(fd.get('rest')),
    notes: fd.get('notes'),
    mediaId: fd.get('mediaId') || null,
  };
}

/** Editar nome e dicas de um item da biblioteca. */
export function mediaForm(m = {}) {
  return `
    <form class="stack" novalidate>
      <h2>Editar execução</h2>
      ${m.url ? mediaView(m, { size: 'sm' }) : ''}
      <div class="field"><label for="mf-name">Nome</label>
        <input id="mf-name" name="name" required maxlength="80" value="${esc(m.name)}" />
        <span class="error" data-error="name"></span></div>
      <div class="field"><label for="mf-tips">Dicas (uma por linha)</label>
        <textarea id="mf-tips" name="tips" rows="4" maxlength="1400" placeholder="Ex.: Queixo no peito&#10;Segure 2s no topo">${esc((m.tips || []).join('\n'))}</textarea>
        <span class="error" data-error="tips"></span></div>
      <div class="grid-2">
        <button type="button" class="btn" data-cancel>Cancelar</button>
        <button type="submit" class="btn btn-primary">Salvar</button>
      </div>
    </form>`;
}

export function readMediaForm(form) {
  const fd = new FormData(form);
  return { name: fd.get('name'), tips: fd.get('tips') };
}
