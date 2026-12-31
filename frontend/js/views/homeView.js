import { workoutService } from '../services/workout.service.js';
import { sessionService } from '../services/session.service.js';
import { workoutCard } from '../components/workoutCard.js';
import { loadingState, emptyState, errorState } from '../components/states.js';
import { authStore } from '../state/authStore.js';
import { debugStore } from '../state/debugStore.js';
import { esc } from '../utils/dom.js';
import { todayKey } from '../utils/format.js';
import { now } from '../utils/clock.js';

function greeting() {
  const h = now().getHours();
  if (h < 12) return 'Bom dia, princesa!';
  if (h < 18) return 'Boa tarde, meu amor!';
  return 'Boa noite, vida!';
}

/** Já existe treino concluído HOJE (data local do celular)? */
function trainedToday(lastSession) {
  if (!lastSession?.date) return false;
  return new Date(lastSession.date).toDateString() === now().toDateString();
}

/* ------------------------------------------------------------------
 * Treino sugerido pela SEMANA (segunda a domingo):
 *  - mostra o treino do dia configurado mais recente (segunda = A, terça ainda A,
 *    quarta = B ...) até ele ser feito ou chegar o dia do próximo;
 *  - treino daquela vaga já feito na semana → mostra o próximo da semana;
 *  - toda segunda o ciclo recomeça.
 * ------------------------------------------------------------------ */
const DAY_NAMES = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];

/** Formatos possíveis do campo "days", na ordem do JS (0 = domingo). */
const DAY_KEY_SETS = [
  ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'],
  ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'],
  ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'],
  ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'],
  ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'],
  ['0', '1', '2', '3', '4', '5', '6'],
  ['7', '1', '2', '3', '4', '5', '6'],
];

/** Índice da semana começando na segunda (0 = segunda ... 6 = domingo). */
const mondayIndex = (date) => (date.getDay() + 6) % 7;

function startOfThisWeek() {
  const d = now();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - mondayIndex(d));
  return d;
}

/** Descobre o formato usado em "days" a partir do todayKey() e devolve key → índice (seg = 0). */
function buildDayIndex(todayKeyValue) {
  const jsToday = now().getDay();
  const keys = DAY_KEY_SETS.find((set) => set[jsToday] === String(todayKeyValue).toLowerCase());
  if (!keys) return null;
  return (key) => {
    const js = keys.indexOf(String(key).toLowerCase());
    return js === -1 ? -1 : (js + 6) % 7;
  };
}

const sameWorkout = (w, s) => (s.workoutId ? w.id === s.workoutId : w.name === s.workoutName);

function weeklySuggestion(workouts, sessions, todayKeyValue) {
  const dayIndex = buildDayIndex(todayKeyValue);
  if (!dayIndex) return null;

  // Vagas da semana: { workout, idx } ordenadas de segunda a domingo
  const slots = workouts
    .flatMap((w) => (w.days ?? []).map((d) => ({ workout: w, idx: dayIndex(d) })))
    .filter((s) => s.idx >= 0)
    .sort((a, b) => a.idx - b.idx);
  if (!slots.length) return null;

  const todayIdx = mondayIndex(now());
  const weekStart = startOfThisWeek();
  const weekSessions = sessions.filter((s) => s.date && new Date(s.date) >= weekStart);

  // Vaga atual = último dia configurado até hoje
  const current = [...slots].reverse().find((s) => s.idx <= todayIdx);
  if (current) {
    const doneInSlot = weekSessions.some(
      (s) => sameWorkout(current.workout, s) && mondayIndex(new Date(s.date)) >= current.idx,
    );
    if (!doneInSlot) {
      return {
        workout: current.workout,
        label: current.idx === todayIdx ? 'Treino de hoje' : `Treino de ${DAY_NAMES[current.idx]} (ainda dá tempo!)`,
      };
    }
  }

  // Vaga atual já feita (ou nenhuma chegou ainda): próximo da semana, ou o primeiro da semana que vem
  const upcoming = slots.find((s) => s.idx > todayIdx) ?? slots[0];
  return { workout: upcoming.workout, label: `Próximo treino: ${DAY_NAMES[upcoming.idx]}` };
}

/**
 * Plano B, só se nenhum treino tiver dia configurado: o PRÓXIMO da divisão
 * depois do último treino concluído (A → B → C → ... → A).
 */
function nextInSequence(workouts, lastSession, fallback) {
  if (!lastSession) return fallback;
  const i = workouts.findIndex((w) => sameWorkout(w, lastSession));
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
      sessionService.list(30),
    ]);

    if (!workouts.length) {
      app.innerHTML = authStore.isAdmin()
        ? emptyState('Nenhum treino cadastrado ainda.', '<a class="btn btn-primary" style="margin-top:12px" href="#/manage">Montar divisão</a>')
        : emptyState('Nenhum treino cadastrado ainda. Peça para o Pablo montar a divisão 😉');
      return;
    }

    const today = todayKey();
    const todays = workouts.find((w) => w.days?.includes(today));
    const weekly = weeklySuggestion(workouts, recent, today);
    const suggested = weekly?.workout ?? nextInSequence(workouts, recent[0], todays ?? next ?? workouts[0]);
    const label = weekly?.label ?? (suggested?.days?.includes(today) ? 'Treino de hoje' : 'Próximo da sequência');

    // modo teste: o admin pode forçar o card ("normal" ou "descanso")
    const forced = debugStore.cardMode();
    const doneToday = forced === 'rest' ? true : forced === 'normal' ? false : trainedToday(recent[0]);

    app.innerHTML = `
      <section class="view-header">
        <h1>${greeting()}! 🏋️</h1>
        <p class="muted">${doneToday ? 'Cada vez mais próxima do bundão tão esperado!' : 'Bora ficar bunduda?🍑'}</p>
      </section>

      ${suggested ? (doneToday ? `
      <section class="card hero stack done-today">
        ${floatingEmojis()}
        <p class="muted">${esc(label)}</p>
        <h2 style="font-size:1.6rem">Agora é comer e dormir, princesa</h2>
        <span class="btn btn-rest" aria-disabled="true">Aproveite seu descanso!</span>
      </section>` : `
      <section class="card hero stack">
        <p class="muted">${esc(label)}</p>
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
