import { toast } from '../components/toast.js';

/**
 * App instalável (PWA):
 *  - registra o service worker (funciona sem internet);
 *  - avisa quando há versão nova ("Atualizar");
 *  - oferece o botão "Instalar app" no Android.
 * Em localhost o service worker fica desligado para não atrapalhar o desenvolvimento.
 */
const isLocalDev = ['localhost', '127.0.0.1'].includes(location.hostname) || location.protocol === 'http:';
let deferredInstall = null;

function banner(id, html, onAction) {
  document.getElementById(id)?.remove();
  const el = document.createElement('div');
  el.id = id;
  el.className = 'app-banner';
  el.innerHTML = html;
  el.querySelector('[data-action]')?.addEventListener('click', () => onAction(el));
  el.querySelector('[data-dismiss]')?.addEventListener('click', () => el.remove());
  document.body.appendChild(el);
}

function showUpdate(worker) {
  banner(
    'update-banner',
    `<span>✨ Nova versão disponível</span>
     <button type="button" class="btn btn-sm btn-primary" data-action>Atualizar</button>`,
    (el) => {
      el.querySelector('[data-action]').disabled = true;
      worker.postMessage({ type: 'SKIP_WAITING' });
    },
  );
}

export function initPwa() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstall = e;
    if (localStorage.getItem('samix:installDismissed')) return;
    banner(
      'install-banner',
      `<span>📲 Instalar o Samix Workout no celular</span>
       <button type="button" class="btn btn-sm btn-primary" data-action>Instalar</button>
       <button type="button" class="btn btn-sm btn-ghost" data-dismiss aria-label="Agora não">✕</button>`,
      async (el) => {
        el.remove();
        deferredInstall?.prompt();
        await deferredInstall?.userChoice;
        deferredInstall = null;
      },
    );
    document.querySelector('#install-banner [data-dismiss]')
      ?.addEventListener('click', () => localStorage.setItem('samix:installDismissed', '1'));
  });

  window.addEventListener('appinstalled', () => {
    document.getElementById('install-banner')?.remove();
    toast('App instalado! 🎉', 'success');
  });

  if (!('serviceWorker' in navigator) || isLocalDev) return;

  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    location.reload();
  });

  navigator.serviceWorker.register('sw.js').then((reg) => {
    if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const worker = reg.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) showUpdate(worker);
      });
    });
    // procura versão nova ao voltar para o app e a cada hora
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && reg.update());
    setInterval(() => reg.update(), 60 * 60 * 1000);
  }).catch((err) => console.warn('Service worker não registrado:', err));
}

export const offlineReady = () => Boolean(navigator.serviceWorker?.controller);
