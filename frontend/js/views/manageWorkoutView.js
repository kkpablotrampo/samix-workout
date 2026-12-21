import { workoutService } from '../services/workout.service.js';
import { exerciseService } from '../services/exercise.service.js';
import { mediaService } from '../services/media.service.js';
import { openFormModal } from '../components/formModal.js';
import { confirmDialog } from '../components/modal.js';
import { toast } from '../components/toast.js';
import {
  workoutForm, readWorkoutForm, exerciseForm, readExerciseForm, bindMediaPreview,
} from '../components/forms.js';
import { loadingState, errorState } from '../components/states.js';
import { esc } from '../utils/dom.js';
import { formatKg, formatRest } from '../utils/format.js';

/** Editar um treino (somente admin): dados do treino + CRUD, ordem e execução dos exercícios. */
export async function manageWorkoutView(app, { id }) {
  app.innerHTML = loadingState();
  let workout;
  let mediaList = [];

  async function load() {
    try {
      [workout, mediaList] = await Promise.all([workoutService.get(id), mediaService.list()]);
      render();
    } catch (err) {
      app.innerHTML = errorState(err);
    }
  }

  function render() {
    const ex = workout.exercises;
    app.innerHTML = `
      <a href="#/manage" class="back-link">← Divisão</a>
      <section class="card stack" style="border-left:6px solid ${esc(workout.color)}">
        <div class="row between">
          <div><h1 style="font-size:1.4rem">${esc(workout.name)}</h1><p class="muted">${esc(workout.focus)}</p></div>
          <button type="button" class="btn" data-act="edit-workout">Editar</button>
        </div>
      </section>

      <div class="row between" style="margin:22px 0 10px">
        <h2 style="margin:0;font-size:1.05rem">Exercícios (${ex.length})</h2>
        <button type="button" class="btn btn-primary" data-act="add-ex">+ Adicionar</button>
      </div>

      <section class="card">
        ${ex.length
          ? ex.map((e, i) => `
            <div class="manage-exercise" data-id="${esc(e.id)}">
              <div style="min-width:0">
                <strong>${i + 1}. ${esc(e.name)}</strong>
                <p class="muted">${e.sets}x${esc(e.reps)} • ${formatKg(e.load)} • ${formatRest(e.rest)}</p>
                <p class="muted" style="font-size:.8rem">${e.media ? `🎞️ ${esc(e.media.name)}` : 'Sem execução vinculada'}</p>
              </div>
              <div class="row">
                <button type="button" class="btn btn-icon btn-ghost" data-act="up" aria-label="Subir" ${i === 0 ? 'disabled' : ''}>↑</button>
                <button type="button" class="btn btn-icon btn-ghost" data-act="down" aria-label="Descer" ${i === ex.length - 1 ? 'disabled' : ''}>↓</button>
                <button type="button" class="btn btn-icon btn-ghost" data-act="edit-ex" aria-label="Editar">✏️</button>
                <button type="button" class="btn btn-icon btn-ghost" data-act="del-ex" aria-label="Excluir">🗑️</button>
              </div>
            </div>`).join('')
          : '<p class="muted">Nenhum exercício. Adicione o primeiro!</p>'}
      </section>

      <a href="#/workout/${esc(id)}" class="btn btn-primary btn-block" style="margin-top:16px">▶ Ir para o treino</a>
      <button type="button" class="btn btn-danger btn-block" style="margin-top:8px" data-act="del-workout">Excluir treino</button>`;
  }

  app.addEventListener('click', onClick);

  async function onClick(e) {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const exId = btn.closest('[data-id]')?.dataset.id;
    const exercise = workout.exercises.find((x) => x.id === exId);

    try {
      switch (btn.dataset.act) {
        case 'edit-workout': {
          const updated = await openFormModal({
            html: workoutForm(workout),
            read: readWorkoutForm,
            onSubmit: (data) => workoutService.update(id, data),
            successMessage: 'Treino atualizado!',
          });
          if (updated) await load();
          break;
        }
        case 'add-ex': {
          const created = await openFormModal({
            html: exerciseForm({}, mediaList),
            read: readExerciseForm,
            onMount: (form) => bindMediaPreview(form, mediaList),
            onSubmit: (data) => exerciseService.create(id, data),
            successMessage: 'Exercício adicionado!',
          });
          if (created) await load();
          break;
        }
        case 'edit-ex': {
          const updated = await openFormModal({
            html: exerciseForm(exercise, mediaList),
            read: readExerciseForm,
            onMount: (form) => bindMediaPreview(form, mediaList),
            onSubmit: (data) => exerciseService.update(exId, data),
            successMessage: 'Exercício atualizado!',
          });
          if (updated) await load();
          break;
        }
        case 'del-ex':
          if (await confirmDialog(`Excluir "${exercise.name}"?`, { confirmText: 'Excluir', danger: true })) {
            await exerciseService.remove(exId);
            toast('Exercício excluído.');
            await load();
          }
          break;
        case 'up':
        case 'down': {
          const ids = workout.exercises.map((x) => x.id);
          const i = ids.indexOf(exId);
          const j = btn.dataset.act === 'up' ? i - 1 : i + 1;
          [ids[i], ids[j]] = [ids[j], ids[i]];
          await exerciseService.reorder(id, ids);
          await load();
          break;
        }
        case 'del-workout':
          if (await confirmDialog(`Excluir "${workout.name}" e todos os exercícios dele?`, { confirmText: 'Excluir', danger: true })) {
            await workoutService.remove(id);
            toast('Treino excluído.');
            window.location.hash = '#/manage';
          }
          break;
      }
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  await load();
}
