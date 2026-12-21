import { workoutService } from '../services/workout.service.js';
import { sessionService } from '../services/session.service.js';
import { workoutProgress } from '../state/workoutProgress.js';
import { authStore } from '../state/authStore.js';
import { exerciseItem } from '../components/exerciseItem.js';
import { openMediaSheet } from '../components/mediaSheet.js';
import { startRestTimer, stopRestTimer } from '../components/restTimer.js';
import { confirmDialog } from '../components/modal.js';
import { toast } from '../components/toast.js';
import { loadingState, emptyState, errorState } from '../components/states.js';
import { esc, $ } from '../utils/dom.js';
import { defaultReps } from '../utils/format.js';

/**
 * Tela do treino em andamento.
 * Registra cada série (carga, reps) e mede o descanso real entre as séries.
 */
export async function workoutView(app, { id }) {
  app.innerHTML = loadingState('Carregando treino...');
  let workout;
  try {
    workout = await workoutService.get(id);
  } catch (err) {
    app.innerHTML = errorState(err);
    return;
  }

  const progress = workoutProgress.get(id);
  const viewHash = location.hash; // para não redesenhar se ela já saiu desta tela
  const stillHere = () => location.hash === viewHash;

  // Garante uma linha por série planejada (pré-preenchida com o planejado pelo Pablo)
  for (const ex of workout.exercises) {
    const saved = progress.sets[ex.id] ?? [];
    progress.sets[ex.id] = Array.from({ length: ex.sets }, (_, i) => saved[i] ?? {
      load: ex.load ?? 0,
      reps: defaultReps(ex.reps),
      done: false,
      completedAt: null,
      restSec: null,
    });
  }

  let activeRest = null; // { exId, idx } — a qual série pertence o descanso em andamento

  function persist() {
    if (!progress.startedAt) progress.startedAt = new Date().toISOString();
    workoutProgress.save(id, progress);
  }

  function counts() {
    let total = 0;
    let done = 0;
    for (const ex of workout.exercises) {
      total += progress.sets[ex.id].length;
      done += progress.sets[ex.id].filter((s) => s.done).length;
    }
    return { total, done };
  }

  function render() {
    const { total, done } = counts();
    const pct = total ? Math.round((done / total) * 100) : 0;
    const hasExercises = workout.exercises.length > 0;
    const isAdmin = authStore.isAdmin();

    app.innerHTML = `
      <a href="#/" class="back-link">← Voltar</a>
      <section class="view-header" style="border-left:6px solid ${esc(workout.color)};padding-left:12px">
        <h1>${esc(workout.name)}</h1>
        <p class="muted">${esc(workout.focus)}</p>
      </section>

      <div class="row between" style="margin-bottom:6px">
        <span class="muted">${done} de ${total} séries</span><strong>${pct}%</strong>
      </div>
      <div class="progress" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><div style="width:${pct}%"></div></div>

      <section class="stack" style="margin-top:14px" id="exercise-list">
        ${hasExercises
          ? workout.exercises.map((ex) => exerciseItem(ex, progress.sets[ex.id])).join('')
          : emptyState(
              'Este treino ainda não tem exercícios.',
              isAdmin ? `<a class="btn btn-primary" style="margin-top:12px" href="#/manage/${esc(id)}">Adicionar exercícios</a>` : '',
            )}
      </section>

      ${hasExercises ? `
      <div class="sticky-finish">
        <button type="button" class="btn btn-primary btn-block" id="finish-btn" ${done ? '' : 'disabled'}>
          ${done === total ? '🎉 Finalizar treino' : `Finalizar treino (${done}/${total} séries)`}
        </button>
      </div>
      ${isAdmin ? `<a href="#/manage/${esc(id)}" class="btn btn-ghost btn-block" style="margin-top:8px">✏️ Editar exercícios</a>` : ''}` : ''}
    `;
    bindEvents();
  }

  /** Inicia o descanso depois de uma série; o tempo real é salvo nela ao terminar. */
  function startRest(ex, idx) {
    if (!ex.rest) return;
    activeRest = { exId: ex.id, idx };
    startRestTimer({
      seconds: ex.rest,
      label: `Descanso • ${ex.name} (${idx + 1}ª)`,
      onStop: (elapsed) => {
        const set = progress.sets[ex.id]?.[idx];
        if (set?.done) set.restSec = elapsed;
        activeRest = null;
        persist();
        if (stillHere()) render();
      },
    });
  }

  function toggleSet(ex, idx) {
    const set = progress.sets[ex.id][idx];
    if (!set.done) {
      stopRestTimer(); // registra o descanso da série anterior, se houver
      set.done = true;
      set.completedAt = new Date().toISOString();
      set.restSec = null;
      persist();
      render();
      startRest(ex, idx);
    } else {
      if (activeRest && activeRest.exId === ex.id && activeRest.idx === idx) {
        stopRestTimer({ record: false });
        activeRest = null;
      }
      Object.assign(set, { done: false, completedAt: null, restSec: null });
      persist();
      render();
    }
  }

  function bindEvents() {
    const list = $('#exercise-list', app);

    list.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const ex = workout.exercises.find((x) => x.id === btn.closest('[data-id]').dataset.id);

      if (btn.dataset.action === 'show-media') {
        if (ex.media) openMediaSheet(ex.name, ex.media);
        return;
      }
      if (btn.dataset.action === 'set-toggle') {
        toggleSet(ex, Number(btn.closest('[data-set]').dataset.set));
      }
    });

    list.addEventListener('change', (e) => {
      const field = e.target.dataset.field;
      if (!field) return;
      const exId = e.target.closest('[data-id]').dataset.id;
      const set = progress.sets[exId][Number(e.target.closest('[data-set]').dataset.set)];
      if (field === 'load') {
        const n = Math.round(Number(e.target.value) * 2) / 2;
        set.load = Number.isFinite(n) ? Math.max(0, Math.min(1000, n)) : 0;
        e.target.value = set.load;
      } else {
        set.reps = e.target.value.trim().slice(0, 20);
      }
      persist();
    });

    $('#finish-btn', app)?.addEventListener('click', finish);
  }

  async function finish() {
    stopRestTimer(); // fecha e registra o último descanso em andamento
    const { total, done } = counts();
    if (!done) return toast('Marque ao menos uma série.', 'error');
    if (done < total) {
      const ok = await confirmDialog(`Você fez ${done} de ${total} séries. Finalizar mesmo assim?`, { confirmText: 'Finalizar' });
      if (!ok) return;
    }

    const exercises = workout.exercises
      .map((ex) => ({
        exerciseId: ex.id,
        sets: progress.sets[ex.id]
          .filter((s) => s.done)
          .map(({ load, reps, restSec, completedAt }) => ({ load, reps: reps || '0', restSec, completedAt })),
      }))
      .filter((ex) => ex.sets.length);

    const durationMin = progress.startedAt ? (Date.now() - new Date(progress.startedAt)) / 60000 : null;

    const btn = $('#finish-btn', app);
    try {
      if (btn) btn.disabled = true;
      const result = await sessionService.finish({
        workoutId: id,
        exercises,
        durationMin: durationMin && durationMin < 600 ? durationMin : null,
      });
      workoutProgress.clear(id);
      if (result?.queued) toast('Sem internet: treino salvo no celular e será enviado automaticamente 📶', 'success', 4500);
      else toast('Treino concluído! Arrasou 💖', 'success', 3500);
      window.location.hash = '#/';
    } catch (err) {
      toast(err.message, 'error');
      if (btn) btn.disabled = false;
    }
  }

  render();
}
