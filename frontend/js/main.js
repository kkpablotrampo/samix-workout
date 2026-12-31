import { isConfigured } from './config.js';
import { createRouter } from './core/router.js';
import { initPwa } from './core/pwa.js';
import { homeView } from './views/homeView.js';
import { workoutView } from './views/workoutView.js';
import { historyView, monthsView, monthFolderView, FROM_HISTORY_KEY } from './views/historyView.js';
import { sessionDetailView } from './views/sessionDetailView.js';
import { manageView } from './views/manageView.js';
import { manageWorkoutView } from './views/manageWorkoutView.js';
import { libraryView } from './views/libraryView.js';
import { loginView, NEXT_KEY } from './views/loginView.js';
import { debugView } from './views/debugView.js';
import { setupView } from './views/setupView.js';
import { stopRestTimer } from './components/restTimer.js';
import { updateDebugBanner } from './components/debugBanner.js';
import { toast } from './components/toast.js';
import { authStore } from './state/authStore.js';
import { authService } from './services/auth.service.js';
import { sessionService } from './services/session.service.js';
import { warmOfflineCache } from './services/offline.service.js';
import { $, $$ } from './utils/dom.js';

/**
 * Ponto de entrada do front.
 * Cada rota recebe um <main> novo para não acumular listeners entre telas.
 */
function mount(view) {
  return (params) => {
    const old = document.getElementById('app');
    const fresh = old.cloneNode(false);
    old.replaceWith(fresh);
    window.scrollTo(0, 0);
    return view(fresh, params);
  };
}

// ⚠️ A ordem importa: '/history/months' precisa vir ANTES de '/history/:id'
const routes = [
  { path: '/', nav: 'home', view: mount(homeView) },
  { path: '/workout/:id', nav: 'home', view: mount(workoutView) },
  { path: '/history', nav: 'history', view: mount(historyView) },
  { path: '/history/months', nav: 'history', view: mount(monthsView) },
  { path: '/history/month/:key', nav: 'history', view: mount(monthFolderView) },
  { path: '/history/:id', nav: 'history', view: mount(sessionDetailView) },
  { path: '/login', nav: null, view: mount(loginView) },
  { path: '/manage', nav: 'manage', admin: true, view: mount(manageView) },
  { path: '/manage/:id', nav: 'manage', admin: true, view: mount(manageWorkoutView) },
  { path: '/library', nav: 'library', admin: true, view: mount(libraryView) },
  { path: '/debug', nav: null, admin: true, view: mount(debugView) },
];

const ADMIN_HASHES = ['#/manage', '#/library', '#/debug'];

/** Mostra/esconde o que é só do admin. (A proteção de verdade é no banco: RLS.) */
function updateAuthUI() {
  const isAdmin = authStore.isAdmin();
  $$('[data-admin-only]').forEach((el) => el.classList.toggle('hidden', !isAdmin));
  const link = $('#auth-link');
  link.textContent = isAdmin ? '👤' : '🔒';
  link.setAttribute('aria-label', isAdmin ? 'Conta do administrador' : 'Entrar como administrador');
  updateDebugBanner();
}

/** Envia treinos feitos sem internet assim que a conexão voltar. */
async function syncPending() {
  if (!sessionService.pendingCount()) return;
  const { sent, failed } = await sessionService.syncPending();
  if (sent) toast(`📶 ${sent} treino(s) feito(s) sem internet foram enviados!`, 'success', 4000);
  failed.forEach((msg) => toast(`Um treino pendente não pôde ser enviado: ${msg}`, 'error', 6000));
}

function start() {
  if (!isConfigured()) {
    setupView(document.getElementById('app'));
    return;
  }

  initPwa();

  const router = createRouter(routes, {
    guard(route, path) {
      if (route.admin && !authStore.isAdmin()) {
        sessionStorage.setItem(NEXT_KEY, path);
        return '/login';
      }
    },
    onChange(route) {
      if (!route.path.startsWith('/workout')) stopRestTimer();
      if (route.nav !== 'history') sessionStorage.removeItem(FROM_HISTORY_KEY);
      $$('[data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === route.nav));
    },
  });

  window.addEventListener('auth-changed', () => {
    updateAuthUI();
    // perdeu o acesso estando numa tela de admin → volta pro início
    if (!authStore.isAdmin() && ADMIN_HASHES.some((h) => location.hash.startsWith(h))) {
      toast('Sessão de admin expirada. Entre novamente.', 'error');
      location.hash = '#/';
    }
  });

  // modo teste ligado/desligado, data simulada etc. → atualiza a faixa e redesenha a tela
  window.addEventListener('debug-changed', () => {
    updateDebugBanner();
    router.start();
  });

  window.addEventListener('online', () => {
    syncPending();
    warmOfflineCache({ force: true });
  });

  updateAuthUI();
  authService.validate().finally(() => {
    router.start();
    syncPending();
    setTimeout(() => warmOfflineCache(), 3000);
  });
}

start();
