/* global __REFLECT_ASSETS__ */
/* Reflect service worker.
   Caches the app shell only (HTML, JS, CSS, icons, manifest). It never sees,
   stores or sends reflection data: answers live in IndexedDB, not the Cache API.
   Placeholders are filled in at build time by build/reflect-plugins.ts. */
const VERSION = '__REFLECT_VERSION__';
const PREFIX = 'reflect-shell-';
const CACHE = PREFIX + VERSION;
const ASSETS = __REFLECT_ASSETS__;
const SCOPE = self.registration.scope;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      cache.addAll(ASSETS.map((path) => new Request(new URL(path, SCOPE).href, { cache: 'reload' }))),
    ),
  );
  // No skipWaiting here: an updated worker waits until the person chooses to reload.
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'REFLECT_SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      // Delete only older Reflect shell caches. Other apps' caches and IndexedDB are never touched.
      await Promise.all(names.filter((n) => n.startsWith(PREFIX) && n !== CACHE).map((n) => caches.delete(n)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(SCOPE)) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        const shell = await cache.match(new URL('index.html', SCOPE).href);
        return shell || fetch(req);
      })(),
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(url.origin + url.pathname);
      // Network fallback is never written to the cache.
      return hit || fetch(req);
    })(),
  );
});
