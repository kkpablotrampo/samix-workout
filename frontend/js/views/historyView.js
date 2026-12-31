import { sessionService } from '../services/session.service.js';
import { authStore } from '../state/authStore.js';
import { confirmDialog } from '../components/modal.js';
import { toast } from '../components/toast.js';
import { loadingState, emptyState, errorState } from '../components/states.js';
import { esc } from '../utils/dom.js';
import { formatDate } from '../utils/format.js';

/*
 * Histórico em 3 telas (todas com rota própria, o "voltar" do celular funciona):
 *   #/history               → mês atual + comparação com o mês passado
 *   #/history/months        → pastas dos meses passados
 *   #/history/month/2026-11 → dentro da pasta
 * O "voltar" das pastas leva SEMPRE direto ao Histórico.
 */
const FROM_HISTORY = 'samix:monthsFromHistory';

/** Volta ao Histórico sem empilhar telas: usa o "voltar" do navegador se a tela anterior já é o Histórico. */
function backToHistory() {
  if (sessionStorage.getItem(FROM_HISTORY)) {
    sessionStorage.removeItem(FROM_HISTORY);
    history.back();
  } else {
    location.replace('#/history');
  }
}

function sessionSummary(s) {
  const parts = [formatDate(s.date)];
  if (s.totalSets) parts.push(`${s.doneSets}/${s.totalSets} séries`);
  else parts.push(`${s.completedExerciseIds?.length ?? 0}/${s.totalExercises} exercícios`);
  if (s.durationMin) parts.push(`${s.durationMin} min`);
  return parts.join(' • ');
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

const workoutChips = (perWorkout) =>
  Object.entries(perWorkout)
    .sort(([a], [b]) => a.localeCompare(b, 'pt-BR'))
    .map(([name, n]) => `<span class="chip">${esc(name)}: ${n}</span>`)
    .join(' ');

/** ↑3 / ↓2 / = em relação ao outro mês. `neutral` = sem cor (ex.: minutos). */
function delta(cur, prev, { neutral = false } = {}) {
  if (cur === null || cur === undefined || prev === null || prev === undefined) return '';
  const d = cur - prev;
  if (d === 0) return '<span class="delta-eq">=</span>';
  const cls = neutral ? 'delta-eq' : d > 0 ? 'delta-up' : 'delta-down';
  return `<span class="${cls}">${d > 0 ? '↑' : '↓'}${Math.abs(d)}</span>`;
}

/** Os 3 quadrinhos (treinos, séries, média) com a variação. */
function summaryTiles(m, ref) {
  return `
    <div class="summary-grid">
      <div><strong>${m.total} ${ref ? delta(m.total, ref.total) : ''}</strong><span class="muted">treinos</span></div>
      <div><strong>${m.doneSets} ${ref ? delta(m.doneSets, ref.doneSets) : ''}</strong><span class="muted">séries</span></div>
      <div><strong>${m.avgMinutes ?? '—'} ${ref ? delta(m.avgMinutes, ref.avgMinutes, { neutral: true }) : ''}</strong><span class="muted">min (média)</span></div>
    </div>`;
}

/** Tabelinha "quantos de cada treino" lado a lado com o outro mês. */
function perWorkoutCompare(cur, ref) {
  const names = [...new Set([...Object.keys(cur.perWorkout), ...Object.keys(ref?.perWorkout ?? {})])]
    .sort((a, b) => a.localeCompare(b, 'pt-BR'));
  if (!names.length) return '';
  if (!ref) return `<div class="row" style="flex-wrap:wrap;margin-top:10px">${workoutChips(cur.perWorkout)}</div>`;
  return `
    <table class="table compare-table">
      <thead><tr><th>Treino</th><th>${esc(shortMonth(cur.label))}</th><th>${esc(shortMonth(ref.label))}</th></tr></thead>
      <tbody>
        ${names.map((n) => {
          const a = cur.perWorkout[n] ?? 0;
          const b = ref.perWorkout[n] ?? 0;
          return `<tr><td>${esc(n)}</td><td><strong>${a}</strong> ${delta(a, b)}</td><td class="muted">${b}</td></tr>`;
        }).join('')}
      </tbody>
    </table>`;
}

const shortMonth = (label) => label.split(' ')[0].slice(0, 3) + '/' + label.slice(-2);

function sessionList(sessions, isAdmin, emptyMsg) {
  return sessions.length
    ? sessions.map((s) => `
      <article class="card history-item" style="--wc:${esc(s.workoutColor)}">
        <span class="dot" aria-hidden="true"></span>
        <a class="history-link" href="#/history/${esc(s.id)}">
          <strong>${esc(s.workoutName)}</strong>
          <p class="muted">${sessionSummary(s)}</p>
        </a>
        ${isAdmin
          ? `<button type="button" class="btn btn-icon btn-ghost" data-delete="${esc(s.id)}" aria-label="Excluir registro">🗑️</button>`
          : `<a class="history-chevron" href="#/history/${esc(s.id)}" aria-hidden="true" tabindex="-1">›</a>`}
      </article>`).join('')
    : emptyState(emptyMsg);
}

/** Carrega os dados; em caso de erro mostra a tela de erro e devolve null. */
async function load(app) {
  app.innerHTML = loadingState('Carregando histórico...');
  if (sessionService.pendingCount()) await sessionService.syncPending(); // fila sem internet
  try {
    return await sessionService.byMonth();
  } catch (err) {
    app.innerHTML = errorState(err);
    return null;
  }
}

/** Redesenha a tela atual pelo roteador (tela nova, sem acumular eventos). */
const reload = () => window.dispatchEvent(new HashChangeEvent('hashchange'));

/** Liga o botão de excluir (admin). */
function bindDelete(app) {
  app.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-delete]');
    if (!btn) return;
    if (!(await confirmDialog('Excluir este registro do histórico?', { confirmText: 'Excluir', danger: true }))) return;
    try {
      await sessionService.remove(btn.dataset.delete);
      toast('Registro excluído.');
      reload();
    } catch (err) {
      toast(err.message, 'error');
    }
  });
}

/* ================= Tela 1: Histórico (mês atual) ================= */
export const FROM_HISTORY_KEY = FROM_HISTORY;

export async function historyView(app) {
  sessionStorage.removeItem(FROM_HISTORY);
  const data = await load(app);
  if (!data) return;

  const isAdmin = authStore.isAdmin();
  const pending = sessionService.pendingCount();
  const cur = data.current;
  const ref = data.samePointLastMonth;

  app.innerHTML = `
    <section class="view-header">
      <div class="row between" style="align-items:flex-start;gap:10px">
        <div style="min-width:0">
          <h1>Histórico</h1>
          <p class="muted">${esc(cur.label)} • ${plural(data.total, 'treino', 'treinos')} no total</p>
        </div>
        <a class="btn btn-sm months-btn" href="#/history/months" data-to-months>
          📁 Meses passados${data.past.length ? ` <span class="months-count">${data.past.length}</span>` : ''}
        </a>
      </div>
    </section>

    <section class="card compare-card">
      <p class="compare-title">Este mês${ref ? ` <span class="muted">vs mesmo ponto de ${esc(ref.label.split(' ')[0].toLowerCase())}</span>` : ''}</p>
      ${summaryTiles(cur, ref)}
      ${perWorkoutCompare(cur, ref)}
    </section>

    ${pending ? `<div class="pending-banner" style="margin-top:12px">⏳ ${pending} treino(s) aguardando internet para enviar</div>` : ''}

    <h2 class="section-title">Treinos de ${esc(cur.label.split(' ')[0].toLowerCase())}</h2>
    <section class="stack">
      ${sessionList(cur.sessions, isAdmin, 'Nenhum treino neste mês ainda. O primeiro vem aí! ✨')}
    </section>`;

  app.querySelector('[data-to-months]').addEventListener('click', () => sessionStorage.setItem(FROM_HISTORY, '1'));
  bindDelete(app);
}

/* ================= Tela 2: pastas dos meses passados ================= */
export async function monthsView(app) {
  const data = await load(app);
  if (!data) return;

  app.innerHTML = `
    <button type="button" class="back-link btn-reset" data-back>← Histórico</button>
    <section class="view-header">
      <h1>Meses passados</h1>
      <p class="muted">Tudo que ela já treinou, mês a mês 💪</p>
    </section>
    <section class="stack">
      ${data.past.length
        ? data.past.map((m) => `
          <a class="card month-folder" href="#/history/month/${esc(m.key)}" data-folder>
            <span class="month-icon" aria-hidden="true">📁</span>
            <span class="month-info">
              <strong>${esc(m.label)}</strong>
              <span class="muted">${plural(m.total, 'treino', 'treinos')} ${m.previous ? delta(m.total, m.previous.total) : ''}${m.avgMinutes ? ` • média ${m.avgMinutes} min` : ''}</span>
              <span class="month-chips">${workoutChips(m.perWorkout)}</span>
            </span>
            <span class="history-chevron" aria-hidden="true">›</span>
          </a>`).join('')
        : emptyState('Ainda não tem meses fechados. Quando o mês virar, os treinos dele aparecem aqui 📁')}
    </section>`;

  app.querySelector('[data-back]').addEventListener('click', backToHistory);
  // abre a pasta SUBSTITUINDO esta tela: o "voltar" da pasta cai direto no Histórico
  app.addEventListener('click', (e) => {
    const a = e.target.closest('[data-folder]');
    if (!a) return;
    e.preventDefault();
    location.replace(a.getAttribute('href'));
  });
}

/* ================= Tela 3: dentro da pasta ================= */
export async function monthFolderView(app, { key }) {
  const data = await load(app);
  if (!data) return;

  const m = data.past.find((x) => x.key === key);
  if (!m) {
    app.innerHTML = `
      <button type="button" class="back-link btn-reset" data-back>← Histórico</button>
      ${emptyState('Esse mês não está nos meses passados.')}`;
    app.querySelector('[data-back]').addEventListener('click', backToHistory);
    return;
  }

  const isAdmin = authStore.isAdmin();
  app.innerHTML = `
    <button type="button" class="back-link btn-reset" data-back>← Histórico</button>
    <section class="view-header">
      <h1>📁 ${esc(m.label)}</h1>
      ${m.previous ? `<p class="muted">Comparado com ${esc(m.previous.label.toLowerCase())}</p>` : ''}
    </section>
    <section class="card compare-card">
      ${summaryTiles(m, m.previous)}
      ${perWorkoutCompare(m, m.previous)}
    </section>
    <h2 class="section-title">Treinos do mês</h2>
    <section class="stack">
      ${sessionList(m.sessions, isAdmin, 'Nenhum treino neste mês.')}
    </section>`;

  app.querySelector('[data-back]').addEventListener('click', backToHistory);
  bindDelete(app);
}
