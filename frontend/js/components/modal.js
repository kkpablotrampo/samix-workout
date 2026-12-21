/**
 * Modal / painel que sobe de baixo para cima.
 *
 * Enquanto houver um modal aberto, a página de trás fica TRAVADA
 * (nem arrastar no celular nem a rodinha do mouse movem o fundo).
 * Técnica: fixa o <body> na posição atual e devolve o scroll ao fechar
 * — é a forma que também funciona no Safari do iPhone.
 */
let openCount = 0;
let savedScrollY = 0;
const LOCK_PROPS = ['position', 'top', 'left', 'right', 'width', 'overflow'];

function lockScroll() {
  if (openCount++ > 0) return; // já travado por outro modal
  savedScrollY = window.scrollY;
  Object.assign(document.body.style, {
    position: 'fixed',
    top: `-${savedScrollY}px`,
    left: '0',
    right: '0',
    width: '100%',
    overflow: 'hidden',
  });
}

function unlockScroll() {
  openCount = Math.max(0, openCount - 1);
  if (openCount > 0) return; // ainda há modal aberto
  LOCK_PROPS.forEach((p) => (document.body.style[p] = ''));
  window.scrollTo(0, savedScrollY);
}

/**
 * Abre um modal. `render(container, close)` monta o conteúdo.
 * `onClose` é chamado SEMPRE que o modal fecha (botão, Esc, toque fora ou troca de tela).
 * Retorna a função close.
 */
export function openModal(render, { onClose } = {}) {
  const root = document.getElementById('modal-root');
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = '<div class="modal" role="dialog" aria-modal="true"></div>';
  const modal = backdrop.firstElementChild;

  let closed = false;
  const onKey = (e) => e.key === 'Escape' && close();
  const onRouteChange = () => close(); // botão "voltar" do celular / troca de tela fecha o modal

  function close() {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('hashchange', onRouteChange);
    backdrop.remove();
    unlockScroll();
    onClose?.();
  }

  backdrop.addEventListener('click', (e) => e.target === backdrop && close());
  document.addEventListener('keydown', onKey);
  window.addEventListener('hashchange', onRouteChange);

  lockScroll();
  root.appendChild(backdrop);
  render(modal, close);
  modal.querySelector('input, textarea, select, button')?.focus({ preventScroll: true });
  return close;
}

/** Confirmação simples (substitui window.confirm). */
export function confirmDialog(message, { confirmText = 'Confirmar', danger = false } = {}) {
  return new Promise((resolve) => {
    let answered = false;
    const finishWith = (value) => {
      if (answered) return;
      answered = true;
      resolve(value);
    };
    openModal((el, close) => {
      const finish = (value) => {
        finishWith(value);
        close();
      };
      el.innerHTML = `
        <h2>Tem certeza?</h2>
        <p class="muted" style="margin-bottom:18px"></p>
        <div class="grid-2">
          <button type="button" class="btn" data-no>Cancelar</button>
          <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-yes>${confirmText}</button>
        </div>`;
      el.querySelector('p').textContent = message;
      el.querySelector('[data-no]').onclick = () => finish(false);
      el.querySelector('[data-yes]').onclick = () => finish(true);
    }, { onClose: () => finishWith(false) }); // Esc, tocar fora ou voltar = "Cancelar"
  });
}
