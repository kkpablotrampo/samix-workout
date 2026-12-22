import { workoutService } from '../services/workout.service.js';
import { sessionService } from '../services/session.service.js';
import { workoutCard } from '../components/workoutCard.js';
import { loadingState, emptyState, errorState } from '../components/states.js';
import { authStore } from '../state/authStore.js';
import { esc } from '../utils/dom.js';
import { todayKey } from '../utils/format.js';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Bom dia, princesa!';
  if (h < 18) return 'Boa tarde, meu amor!';
  return 'Boa noite, vida!';
}

/** Já existe treino concluído HOJE (data local do celular)? */
function trainedToday(lastSession) {
  if (!lastSession?.date) return false;
  return new Date(lastSession.date).toDateString() === new Date().toDateString();
}

/**
 * Treino sugerido = o PRÓXIMO da divisão depois do último treino concluído
 * (A → B → C → ... → A), nunca repetindo o anterior.
 * Sem nenhum treino no histórico ainda: o configurado para hoje ou o primeiro da divisão.
 */
function nextInSequence(workouts, lastSession, fallback) {
  if (!lastSession) return fallback;
  const i = workouts.findIndex((w) =>
    lastSession.workoutId ? w.id === lastSession.workoutId : w.name === lastSession.workoutName);
  if (i === -1) return fallback; // treino do histórico foi excluído da divisão
  return workouts[(i + 1) % workouts.length];
}

/** Emojis flutuando dentro do card depois de concluir o treino do dia. */
const FLOAT_EMOJIS = ['💖', '🏋️‍♀️', '💕', '💪', '❤️', '🍑', '💗', '✨', '🏋️‍♀️', '💖'];
function floatingEmojis() {
  return `
    <div class="done-float" aria-hidden="true">
      ${FLOAT_EMOJIS.map((e, i) => `
        <span style="left:${6 + i * 9.5}%;animation-delay:${(i * 0.45).toFixed(2)}s;animation-duration:${(3.6 + (i % 3) * 0.7).toFixed(1)}s">${e}</span>`).join('')}
    </div>
    <style>
      .hero.done-today { position: relative; overflow: hidden; }
      .hero.done-today > *:not(.done-float) { position: relative; z-index: 1; }
      .done-float { position: absolute; inset: 0; pointer-events: none; z-index: 0; }
      .done-float span {
        position: absolute; bottom: -2rem; font-size: 1.35rem; opacity: 0;
        animation-name: samix-float-up; animation-timing-function: ease-in; animation-iteration-count: infinite;
      }
      @keyframes samix-float-up {
        0%   { transform: translateY(0) scale(.8) rotate(0deg); opacity: 0; }
        15%  { opacity: .95; }
        100% { transform: translateY(-260px) scale(1.15) rotate(18deg); opacity: 0; }
      }
      .btn.btn-rest {
        background: rgba(255, 255, 255, .35); color: rgba(255, 255, 255, .85);
        cursor: not-allowed; pointer-events: none; box-shadow: none;
      }
      @media (prefers-reduced-motion: reduce) {
        .done-float span { animation: none; opacity: .45; bottom: 6px; }
      }
    </style>`;
}

/** Tela inicial: treino sugerido, estatísticas e a divisão completa. */
export async function homeView(app) {
  app.innerHTML = loadingState();
  try {
    const [workouts, next, stats, recent] = await Promise.all([
      workoutService.list(),
      workoutService.next(),
      sessionService.stats(),
      sessionService.list(1),
    ]);

    if (!workouts.length) {
      app.innerHTML = authStore.isAdmin()
        ? emptyState('Nenhum treino cadastrado ainda.', '<a class="btn btn-primary" style="margin-top:12px" href="#/manage">Montar divisão</a>')
        : emptyState('Nenhum treino cadastrado ainda. Peça para o Pablo montar a divisão 😉');
      return;
    }

    const today = todayKey();
    const todays = workouts.find((w) => w.days?.includes(today));
    const suggested = nextInSequence(workouts, recent[0], todays ?? next ?? workouts[0]);
    const isTodays = Boolean(suggested?.days?.includes(today));
    const doneToday = trainedToday(recent[0]);

    app.innerHTML = `
      <section class="view-header">
        <h1>${greeting()}! 🏋️</h1>
        <p class="muted">${doneToday ? 'Cada vez mais próxima do bundão tão esperado!' : 'Bora ficar bunduda?🍑'}</p>
      </section>

      ${suggested ? (doneToday ? `
      <section class="card hero stack done-today">
        ${floatingEmojis()}
        <p class="muted">${isTodays ? 'Treino de hoje' : 'Próximo da sequência'}</p>
        <h2 style="font-size:1.6rem">Agora é comer e dormir, minha princesa!</h2>
        <span class="btn btn-rest" aria-disabled="true">Aproveite seu descanso!</span>
      </section>` : `
      <section class="card hero stack">
        <p class="muted">${isTodays ? 'Treino de hoje' : 'Próximo da sequência'}</p>
        <h2 style="font-size:1.6rem">${esc(suggested.name)}</h2>
        <p>${esc(suggested.focus)}</p>
        <a class="btn" href="#/workout/${esc(suggested.id)}">Começar treino →</a>
      </section>`) : ''}

      <section class="stats" style="margin-top:14px">
        <div class="card stat"><strong>${stats.thisWeek}</strong><span class="muted">na semana</span></div>
        <div class="card stat"><strong>${stats.thisMonth}</strong><span class="muted">no mês</span></div>
      </section>

      <h2 class="section-title">Minha divisão</h2>
      <section class="stack">
        ${workouts.map((w) => workoutCard(w, { isToday: w.days?.includes(today) })).join('')}
      </section>`;
  } catch (err) {
    app.innerHTML = errorState(err);
  }
}
