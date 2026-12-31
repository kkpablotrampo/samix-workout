import { debugStore } from '../state/debugStore.js';
import { now } from '../utils/clock.js';

/** Faixa "🐞 MODO TESTE" logo abaixo do topo, visível em todas as telas enquanto o modo estiver ligado. */
let el = null;
let timer = null;

export function updateDebugBanner() {
  if (!el) {
    el = document.createElement('a');
    el.href = '#/debug';
    el.className = 'debug-banner hidden';
    document.querySelector('.topbar')?.after(el);
  }
  const active = debugStore.isActive();
  el.classList.toggle('hidden', !active);
  document.body.classList.toggle('debug-on', active);
  clearInterval(timer);
  if (!active) return;

  const paint = () => {
    const when = now().toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    el.textContent = `🐞 MODO TESTE • ${when}${debugStore.isTimeSimulated() ? ' (simulado)' : ''} • histórico de ensaio`;
  };
  paint();
  timer = setInterval(paint, 30_000);
}
