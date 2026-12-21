/* Samix Workout — service worker (app instalável e funcionando sem internet)
 *
 * Estratégias:
 *  - Arquivos do app (HTML/CSS/JS/ícones): cache por versão; atualização com aviso "Atualizar".
 *  - Dados do Supabase (/rest/v1, leitura): internet primeiro; sem sinal, usa a última cópia.
 *  - GIFs/vídeos (/storage/v1/object/public): cache permanente (nomes são únicos).
 *  - Login e gravações (POST/PATCH/DELETE): sempre direto na internet.
 *
 * As duas linhas abaixo são regeradas por tools/build-sw.mjs (no deploy, automaticamente).
 */
const VERSION = 'dev';
const PRECACHE = ["./","assets/css/base.css","assets/css/components.css","assets/css/variables.css","assets/css/views.css","assets/icons/icon-192.png","assets/icons/icon-512.png","assets/icons/icon-maskable-512.png","assets/icons/logo.svg","index.html","js/components/exerciseItem.js","js/components/formModal.js","js/components/forms.js","js/components/mediaSheet.js","js/components/mediaView.js","js/components/modal.js","js/components/restTimer.js","js/components/states.js","js/components/toast.js","js/components/workoutCard.js","js/config.js","js/core/errors.js","js/core/pwa.js","js/core/router.js","js/core/supabase.js","js/main.js","js/models/exercise.model.js","js/models/media.model.js","js/models/session.model.js","js/models/validators.js","js/models/workout.model.js","js/repositories/exercise.repository.js","js/repositories/media.repository.js","js/repositories/session.repository.js","js/repositories/workout.repository.js","js/services/auth.service.js","js/services/backup.service.js","js/services/exercise.service.js","js/services/media.service.js","js/services/offline.service.js","js/services/session.service.js","js/services/workout.service.js","js/state/authStore.js","js/state/pendingSessions.js","js/state/workoutProgress.js","js/utils/date.js","js/utils/dom.js","js/utils/fileType.js","js/utils/format.js","js/utils/id.js","js/views/historyView.js","js/views/homeView.js","js/views/libraryView.js","js/views/loginView.js","js/views/manageView.js","js/views/manageWorkoutView.js","js/views/sessionDetailView.js","js/views/setupView.js","js/views/workoutView.js","manifest.webmanifest"];

const SHELL_CACHE = `samix-shell-${VERSION}`;
const DATA_CACHE = 'samix-data';
const MEDIA_CACHE = 'samix-media';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(PRECACHE)).then(async () => {
      // Primeira instalação: ativa na hora. Atualizações esperam o usuário tocar em "Atualizar".
      const clientsList = await self.clients.matchAll({ includeUncontrolled: true });
      if (!self.registration.active || clientsList.length === 0) await self.skipWaiting();
    }),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('samix-shell-') && k !== SHELL_CACHE).map((k) => caches.delete(k)),
      ))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

async function networkFirst(request) {
  const cache = await caches.open(DATA_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    const cached = await cache.match(request, { ignoreVary: true });
    if (cached) return cached;
    return Response.error();
  }
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request, { ignoreVary: true });
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

async function shell(request) {
  const cache = await caches.open(SHELL_CACHE);
  if (request.mode === 'navigate') {
    try {
      return await fetch(request);
    } catch {
      return (await cache.match('index.html')) ?? Response.error();
    }
  }
  const cached = await cache.match(request, { ignoreSearch: true });
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (url.origin === self.location.origin) {
    event.respondWith(shell(request));
  } else if (url.pathname.startsWith('/storage/v1/object/public/')) {
    event.respondWith(cacheFirst(request, MEDIA_CACHE));
  } else if (url.pathname.startsWith('/rest/v1/')) {
    event.respondWith(networkFirst(request));
  }
  // /auth/v1 e demais: comportamento normal do navegador
});
