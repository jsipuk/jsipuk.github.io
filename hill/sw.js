/* Hill Hill Hill: works with no signal.
   Every file is saved together under one version and served together, so an island is never built from half of one
   version and half of the next. After changing any file here, run: node hill/test/offline.js --write */
const VERSION = 'hill-46839bcef0';
const FILES = [
  './', 'style.css', 'manifest.webmanifest',
  'sounds.js', 'land.js', 'history.js', 'speak.js', 'tongues.js', 'real.js', 'digs.js', 'map.js', 'app.js', 'offline.js',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
  'fonts/cabin-latin-wght-normal.woff2', 'fonts/cabin-latin-ext-wght-normal.woff2',
  'fonts/gentium-book-plus-latin-400-normal.woff2', 'fonts/gentium-book-plus-latin-ext-400-normal.woff2', 'fonts/gentium-book-plus-greek-400-normal.woff2',
  'fonts/gentium-book-plus-latin-700-normal.woff2', 'fonts/gentium-book-plus-latin-ext-700-normal.woff2', 'fonts/gentium-book-plus-greek-700-normal.woff2',
  'fonts/gentium-book-plus-latin-400-italic.woff2', 'fonts/gentium-book-plus-latin-ext-400-italic.woff2', 'fonts/gentium-book-plus-greek-400-italic.woff2',
];
const fresh = f => new Request(f, { cache: 'reload' });

self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(fresh))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  // every app on jsip.uk shares one store: only clear out this one's old versions
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('hill-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  const { request: r } = e; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(r.mode === 'navigate' ? './' : r, { ignoreSearch: true })).then(hit => hit || fetch(r)));
});
// put back anything another app here has cleared
self.addEventListener('message', e => {
  if (e.data === 'refill') e.waitUntil(caches.open(VERSION).then(c => Promise.all(FILES.map(f => c.match(f).then(hit => hit || c.add(fresh(f)).catch(() => { }))))));
});
