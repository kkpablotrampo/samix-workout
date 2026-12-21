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

/** Tela inicial: treino sugerido, estatísticas e a divisão completa. */
export async function homeView(app) {
  app.innerHTML = loadingState();
  try {
    const [workouts, next, stats] = await Promise.all([
      workoutService.list(),
      workoutService.next(),
      sessionService.stats(),
    ]);

    if (!workouts.length) {
      app.innerHTML = authStore.isAdmin()
        ? emptyState('Nenhum treino cadastrado ainda.', '<a class="btn btn-primary" style="margin-top:12px" href="#/manage">Montar divisão</a>')
        : emptyState('Nenhum treino cadastrado ainda. Peça para o Pablo montar a divisão 😉');
      return;
    }

    const today = todayKey();
    const todays = workouts.find((w) => w.days?.includes(today));
    const suggested = todays ?? next;

    app.innerHTML = `
      <section class="view-header">
        <h1>${greeting()}! 🏋️</h1>
        <p class="muted">Bora ficar bunduda?🍑</p>
      </section>

      ${suggested ? `
      <section class="card hero stack">
        <p class="muted">${todays ? 'Treino de hoje' : 'Próximo da sequência'}</p>
        <h2 style="font-size:1.6rem">${esc(suggested.name)}</h2>
        <p>${esc(suggested.focus)}</p>
        <a class="btn" href="#/workout/${esc(suggested.id)}">Começar treino →</a>
      </section>` : ''}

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
