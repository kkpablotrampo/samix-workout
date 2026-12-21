import { workoutService } from '../services/workout.service.js';
import { openFormModal } from '../components/formModal.js';
import { workoutForm, readWorkoutForm } from '../components/forms.js';
import { loadingState, emptyState, errorState } from '../components/states.js';
import { esc, workoutLetter } from '../utils/dom.js';
import { dayLabel } from '../utils/format.js';

/** Gerenciar a divisão (somente admin): lista de treinos + criar novo. */
export async function manageView(app) {
  app.innerHTML = loadingState();
  try {
    const workouts = await workoutService.list();
    app.innerHTML = `
      <section class="view-header row between">
        <div><h1>Divisão de treino</h1><p class="muted">Toque em um treino para editar</p></div>
      </section>
      <section class="stack">
        ${workouts.length
          ? workouts.map((w) => `
            <a class="card workout-card" href="#/manage/${esc(w.id)}" style="--wc:${esc(w.color)}">
              <div class="row">
                <div class="letter">${esc(workoutLetter(w.name))}</div>
                <div style="flex:1">
                  <strong>${esc(w.name)}</strong>
                  <p class="muted">${esc(w.focus)} • ${w.exerciseCount} exercícios</p>
                  <p class="muted">${(w.days || []).map(dayLabel).join(', ') || 'Sem dia fixo'}</p>
                </div>
                <span aria-hidden="true">›</span>
              </div>
            </a>`).join('')
          : emptyState('Nenhum treino ainda.')}
        <button type="button" class="btn btn-primary btn-block" id="new-workout">+ Novo treino</button>
        <a class="btn btn-block" href="#/library">🎞️ Biblioteca de execuções</a>
      </section>`;

    app.querySelector('#new-workout').addEventListener('click', async () => {
      const created = await openFormModal({
        html: workoutForm(),
        read: readWorkoutForm,
        onSubmit: (data) => workoutService.create(data),
        successMessage: 'Treino criado!',
      });
      if (created?.id) window.location.hash = `#/manage/${created.id}`;
    });
  } catch (err) {
    app.innerHTML = errorState(err);
  }
}
