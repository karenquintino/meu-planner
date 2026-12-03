// Service Worker do Meu Planner: funcionamento offline, notificações e push.
const VERSAO = 'meu-planner-v1.0.0';
const ARQUIVOS = [
  './',
  './index.html',
  './env.js',
  './manifest.webmanifest',
  './css/styles.css',
  './js/app.js',
  './js/util.js',
  './js/store.js',
  './js/tasks.js',
  './js/settings.js',
  './js/sync.js',
  './js/notify.js',
  './js/ui.js',
  './js/views.js',
  './js/views-config.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/badge-96.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS)));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const nomes = await caches.keys();
    await Promise.all(nomes.filter(n => n !== VERSAO).map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', e => {
  if (e.data === 'ATUALIZAR') self.skipWaiting();
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Nunca guardar em cache as chamadas ao Supabase (dados e login)
  if (url.hostname.endsWith('supabase.co') || url.hostname.endsWith('supabase.in')) return;

  // env.js e navegação: rede primeiro (para pegar configurações novas), cache se offline
  if (req.mode === 'navigate' || url.pathname.endsWith('/env.js')) {
    e.respondWith((async () => {
      try {
        const resp = await fetch(req);
        const cache = await caches.open(VERSAO);
        cache.put(req.mode === 'navigate' ? './index.html' : req, resp.clone());
        return resp;
      } catch {
        return (await caches.match(req.mode === 'navigate' ? './index.html' : req)) || (await caches.match('./index.html'));
      }
    })());
    return;
  }

  // Demais arquivos (incluindo fontes e a biblioteca do Supabase na CDN):
  // responde do cache e atualiza em segundo plano
  const mesmoSite = url.origin === self.location.origin;
  const cdnPermitida = /(^|\.)(jsdelivr\.net|googleapis\.com|gstatic\.com)$/.test(url.hostname);
  if (!mesmoSite && !cdnPermitida) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSAO);
    const emCache = await cache.match(req);
    const daRede = fetch(req).then(resp => {
      if (resp && (resp.ok || resp.type === 'opaque')) cache.put(req, resp.clone());
      return resp;
    }).catch(() => null);
    return emCache || (await daRede) || new Response('', { status: 504, statusText: 'Offline' });
  })());
});

// ---------- Push: chega do servidor mesmo com o app fechado ----------
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: 'Meu Planner', body: e.data?.text() || '' }; }
  const titulo = d.title || 'Lembrete';
  e.waitUntil(self.registration.showNotification(titulo, {
    body: d.body || '',
    tag: d.tag || undefined,
    icon: 'icons/icon-192.png',
    badge: 'icons/badge-96.png',
    data: { url: d.url || './', taskId: d.taskId },
    requireInteraction: !!d.urgent,
    actions: d.taskId ? [{ action: 'concluir', title: 'Concluir' }, { action: 'abrir', title: 'Abrir' }] : [],
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const { taskId, url } = e.notification.data || {};
  const destino = new URL(e.action === 'concluir' && taskId ? `./#concluir/${taskId}` : (url || './'), self.registration.scope).href;
  e.waitUntil((async () => {
    const janelas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of janelas) {
      if (c.url.startsWith(self.registration.scope)) {
        await c.focus();
        c.postMessage({ tipo: 'abrir', url: destino });
        return;
      }
    }
    await self.clients.openWindow(destino);
  })());
});
