// Offline-first app shell. Bump VERSION when shipping changes so phones drop the old cache.
const VERSION = '2026.12.18-1';
const CACHE = `nodte9ra-${VERSION}`;
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css',
  'js/app.js', 'js/core.js', 'js/store.js', 'js/ui.js', 'js/cal3d.js', 'js/stats.js', 'js/cloud.js', 'js/sync.js',
  'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('nodte9ra-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(e.request);
      if (res.ok && new URL(e.request.url).origin === location.origin) cache.put(e.request, res.clone());
      return res;
    } catch {
      return e.request.mode === 'navigate' ? (await cache.match('index.html')) || Response.error() : Response.error();
    }
  })());
});
