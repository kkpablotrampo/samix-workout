/**
 * Barra flutuante de descanso.
 * - Conta regressivamente até o descanso planejado; ao zerar, vibra e passa a contar o
 *   tempo EXTRA (fica laranja), para medir o descanso real.
 * - Ao tocar "Bora!", marcar outra série ou sair da tela, o tempo real é entregue em onStop(segundos).
 */
let state = null;

export function startRestTimer({ seconds, label = 'Descanso', onStop }) {
  stopRestTimer(); // finaliza (e registra) um descanso anterior
  const root = document.getElementById('rest-timer-root');

  state = { target: seconds, startedAt: Date.now(), onStop, vibrated: false, interval: null };

  root.innerHTML = `
    <div class="rest-timer" role="timer" aria-live="polite">
      <div style="min-width:0"><div class="rest-label"></div><strong></strong></div>
      <div class="row">
        <button type="button" class="btn" data-add>+15s</button>
        <button type="button" class="btn" data-stop>Bora! ▶</button>
      </div>
    </div>`;
  root.querySelector('.rest-label').textContent = label;
  const bar = root.querySelector('.rest-timer');
  const display = root.querySelector('strong');

  const render = () => {
    if (!state) return;
    const elapsed = Math.floor((Date.now() - state.startedAt) / 1000);
    const remaining = state.target - elapsed;
    const abs = Math.abs(remaining);
    const txt = `${Math.floor(abs / 60)}:${String(abs % 60).padStart(2, '0')}`;
    display.textContent = remaining >= 0 ? txt : `+${txt}`;
    bar.classList.toggle('overtime', remaining < 0);
    if (remaining <= 0 && !state.vibrated) {
      state.vibrated = true;
      navigator.vibrate?.([300, 150, 300]);
    }
    if (elapsed >= 30 * 60) stopRestTimer(); // trava de segurança: 30 min
  };

  root.querySelector('[data-add]').onclick = () => {
    state.target += 15;
    state.vibrated = false;
    render();
  };
  root.querySelector('[data-stop]').onclick = () => stopRestTimer();

  render();
  state.interval = setInterval(render, 500);
}

/** Encerra o descanso. Se record=true, informa o tempo real decorrido. */
export function stopRestTimer({ record = true } = {}) {
  if (!state) return;
  const { interval, startedAt, onStop } = state;
  clearInterval(interval);
  state = null;
  const root = document.getElementById('rest-timer-root');
  if (root) root.innerHTML = '';
  if (record) onStop?.(Math.round((Date.now() - startedAt) / 1000));
}

export const isRestRunning = () => state !== null;
