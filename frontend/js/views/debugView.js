import { debugService } from '../services/debug.service.js';
import { workoutService } from '../services/workout.service.js';
import { debugStore } from '../state/debugStore.js';
import { confirmDialog } from '../components/modal.js';
import { toast } from '../components/toast.js';
import { loadingState } from '../components/states.js';
import { esc } from '../utils/dom.js';
import { formatBytes } from '../utils/format.js';
import { now } from '../utils/clock.js';

/** "2026-12-31T20:00" para o <input type="datetime-local"> */
const toLocalInput = (d) => {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const fmtNow = (d) => d.toLocaleString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', hour: '2-digit', minute: '2-digit' });

/** Tela do modo teste (admin). */
export async function debugView(app) {
  app.innerHTML = loadingState('Abrindo modo teste...');
  let workouts = [];
  try { workouts = await workoutService.list(); } catch { /* segue sem a lista */ }

  function render() {
    const active = debugStore.isActive();
    const box = debugStore.sandbox();
    const simulated = debugStore.isTimeSimulated();

    app.innerHTML = `
      <a href="#/login" class="back-link">← Área do admin</a>
      <section class="view-header">
        <h1>🐞 Modo teste</h1>
        <p class="muted">Vale só neste aparelho e só com você logado. O celular dela não muda.</p>
      </section>

      <section class="card stack debug-card ${active ? 'on' : ''}">
        <div class="row between">
          <div>
            <strong>${active ? 'Ligado' : 'Desligado'}</strong>
            <p class="muted">${active
              ? 'Treinos finalizados ou excluídos agora ficam num histórico de ENSAIO (não vão para o banco).'
              : 'Ligue para simular datas e testar sem mexer no histórico real.'}</p>
          </div>
          <button type="button" class="btn ${active ? '' : 'btn-primary'}" data-act="toggle">${active ? 'Desligar' : 'Ligar'}</button>
        </div>
        ${active ? '<p class="debug-warn">⚠️ Editar a Divisão e a Biblioteca continua alterando os dados REAIS.</p>' : ''}
      </section>

      ${active ? `
      <h2 class="section-title">🕒 Data e hora simulada</h2>
      <section class="card stack">
        <p class="muted">Agora no app: <strong>${esc(fmtNow(now()))}</strong>${simulated ? ' <span class="chip">simulado</span>' : ''}</p>
        <div class="field"><label for="dbg-time">Ir para</label>
          <input id="dbg-time" type="datetime-local" value="${toLocalInput(now())}" /></div>
        <div class="debug-actions">
          <button type="button" class="btn btn-primary btn-sm" data-act="time-set">Aplicar</button>
          <button type="button" class="btn btn-sm" data-act="time-shift" data-days="-1">− 1 dia</button>
          <button type="button" class="btn btn-sm" data-act="time-shift" data-days="1">+ 1 dia</button>
          <button type="button" class="btn btn-sm" data-act="time-monday">Próxima segunda</button>
          <button type="button" class="btn btn-sm" data-act="time-month">Dia 1 do próximo mês</button>
          <button type="button" class="btn btn-sm btn-ghost" data-act="time-real" ${simulated ? '' : 'disabled'}>Voltar ao agora</button>
        </div>
      </section>

      <h2 class="section-title">🏠 Card da tela inicial</h2>
      <section class="card stack">
        <div class="debug-segment" role="radiogroup" aria-label="Estado do card">
          ${[['auto', 'Automático'], ['normal', 'Treino'], ['rest', 'Descanso']].map(([v, l]) => `
            <button type="button" role="radio" aria-checked="${debugStore.cardMode() === v}" class="${debugStore.cardMode() === v ? 'active' : ''}" data-act="card" data-mode="${v}">${l}</button>`).join('')}
        </div>
        <a class="btn btn-sm" href="#/">Ver a tela inicial →</a>
      </section>

      <h2 class="section-title">📅 Histórico de ensaio</h2>
      <section class="card stack">
        <p class="muted">${box.added.length} treino(s) de teste • ${box.hidden.length} real(is) escondido(s) no ensaio</p>
        <div class="grid-2">
          <div class="field"><label for="dbg-workout">Treino</label>
            <select id="dbg-workout">${workouts.map((w) => `<option value="${esc(w.id)}">${esc(w.name)}</option>`).join('')}</select></div>
          <div class="field"><label for="dbg-date">Feito em</label>
            <input id="dbg-date" type="datetime-local" value="${toLocalInput(now())}" /></div>
        </div>
        <div class="debug-actions">
          <button type="button" class="btn btn-primary btn-sm" data-act="add" ${workouts.length ? '' : 'disabled'}>+ Adicionar treino de teste</button>
          <a class="btn btn-sm" href="#/history">Ver histórico →</a>
          <button type="button" class="btn btn-sm btn-danger" data-act="clear" ${box.added.length || box.hidden.length ? '' : 'disabled'}>Limpar ensaio</button>
        </div>
        <p class="hint muted" style="font-size:.8rem">Dica: adicione treinos em meses anteriores para ver as pastas de "Meses passados", ou finalize um treino normalmente pela tela do treino.</p>
      </section>` : ''}

      <h2 class="section-title">✅ Verificação automática</h2>
      <section class="card stack">
        <p class="muted">Confere cada parte do app (só leitura, não altera nada).</p>
        <button type="button" class="btn btn-sm" data-act="selftest">Rodar verificação</button>
        <div data-selftest aria-live="polite"></div>
      </section>

      <h2 class="section-title">🩺 Diagnóstico</h2>
      <section class="card stack">
        <div data-diag aria-live="polite"><p class="muted">Carregando...</p></div>
        <div class="debug-actions">
          <button type="button" class="btn btn-sm" data-act="diag">Atualizar</button>
          <button type="button" class="btn btn-sm btn-danger" data-act="cache">Limpar cache do app</button>
        </div>
      </section>`;
    loadDiagnostics();
  }

  async function loadDiagnostics() {
    const el = app.querySelector('[data-diag]');
    if (!el) return;
    const d = await debugService.diagnostics();
    const row = (k, v) => `<tr><td class="muted">${k}</td><td>${v}</td></tr>`;
    el.innerHTML = `
      <table class="table">
        ${row('Internet', d.online ? '🟢 conectado' : '🔴 sem internet')}
        ${row('Supabase', d.ping.ok ? `🟢 ${d.ping.ms} ms` : `🔴 ${esc(d.ping.detail)}`)}
        ${row('Treinos na fila offline', d.pending ? `${d.pending}${debugStore.isActive() ? ' (envio pausado no modo teste)' : ''}` : '0')}
        ${row('App instalado', d.standalone ? 'sim' : 'não (aberto no navegador)')}
        ${row('Cache offline', d.swActive ? 'ativo' : 'inativo')}
        ${row('Versão (cache)', d.caches.length ? esc(d.caches.join(', ')) : '—')}
        ${row('Espaço usado', d.storage ? `${formatBytes(d.storage.usage)} de ${formatBytes(d.storage.quota)}` : '—')}
      </table>`;
  }

  async function runSelfTest(btn) {
    const el = app.querySelector('[data-selftest]');
    btn.disabled = true;
    el.innerHTML = '<p class="muted">Testando...</p>';
    const checks = await debugService.selfTest();
    const ok = checks.filter((c) => c.ok).length;
    el.innerHTML = `
      <p><strong>${ok}/${checks.length} ok</strong></p>
      <ul class="debug-checks">
        ${checks.map((c) => `<li class="${c.ok ? 'ok' : 'fail'}">
          <span>${c.ok ? '✅' : '❌'} ${esc(c.name)}</span>
          <span class="muted">${esc(String(c.detail ?? ''))} • ${c.ms} ms</span></li>`).join('')}
      </ul>`;
    btn.disabled = false;
  }

  app.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    try {
      switch (btn.dataset.act) {
        case 'toggle':
          debugStore.setEnabled(!debugStore.isEnabled());
          toast(debugStore.isActive() ? '🐞 Modo teste ligado' : 'Modo teste desligado');
          break;
        case 'time-set': {
          const v = app.querySelector('#dbg-time').value;
          if (!v) return toast('Escolha a data e a hora.', 'error');
          debugStore.setSimulatedTime(new Date(v));
          break;
        }
        case 'time-shift': {
          const d = now();
          d.setDate(d.getDate() + Number(btn.dataset.days));
          debugStore.setSimulatedTime(d);
          break;
        }
        case 'time-monday': {
          const d = now();
          d.setDate(d.getDate() + (((8 - d.getDay()) % 7) || 7));
          d.setHours(9, 0, 0, 0);
          debugStore.setSimulatedTime(d);
          break;
        }
        case 'time-month': {
          const d = now();
          debugStore.setSimulatedTime(new Date(d.getFullYear(), d.getMonth() + 1, 1, 9, 0));
          break;
        }
        case 'time-real':
          debugStore.setSimulatedTime(null);
          break;
        case 'card':
          debugStore.setCardMode(btn.dataset.mode);
          break;
        case 'add': {
          const v = app.querySelector('#dbg-date').value;
          await debugService.addTestSession(app.querySelector('#dbg-workout').value, v ? new Date(v) : null);
          toast('Treino de teste adicionado 🐞', 'success');
          break;
        }
        case 'clear':
          if (await confirmDialog('Apagar todos os treinos de teste e mostrar de novo os reais escondidos?', { confirmText: 'Limpar', danger: true })) {
            debugStore.clearSandbox();
            toast('Ensaio limpo.');
          }
          break;
        case 'selftest':
          return runSelfTest(btn);
        case 'diag':
          return loadDiagnostics();
        case 'cache':
          if (await confirmDialog('Apagar o cache offline e recarregar o app?', { confirmText: 'Limpar', danger: true })) {
            await debugService.clearAppCache();
          }
          return;
      }
      render();
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  render();
}
