// Enroque service worker: lets the app open with no connection (after it has been opened online once).
// - Its own files: network first, so an update shows up as soon as you are online; the saved copy is the fallback.
// - Pieces and icons: saved copy first. Lichess and any other site: never touched.
// When you add or rename a file, add it to FILES and change VERSION so the old copies are dropped.
const VERSION = 'enroque-v2';
const FILES = [
  './',
  'drills/',
  'app.js',
  'biblioteca/rockwell-1890.txt',
  'drills/drills.js',
  'drills/index.html',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'index.html',
  'manifest.webmanifest',
  'pieces/bB.svg',
  'pieces/bK.svg',
  'pieces/bN.svg',
  'pieces/bP.svg',
  'pieces/bQ.svg',
  'pieces/bR.svg',
  'pieces/wB.svg',
  'pieces/wK.svg',
  'pieces/wN.svg',
  'pieces/wP.svg',
  'pieces/wQ.svg',
  'pieces/wR.svg',
  'vendor/chessground.base.css',
  'vendor/chessground.js',
  'vendor/chessops.js'
];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await Promise.all(FILES.map(f => c.add(new Request(f, { cache: 'reload' })).catch(() => {})));   // one missing file must not break the install
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION && k.startsWith('enroque-')) await caches.delete(k);
    await self.clients.claim();
  })());
});

const within = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), ms))]);
async function saved(cache, req) {
  let hit = await cache.match(req, { ignoreSearch: true });
  if (!hit && req.mode === 'navigate') {                         // a folder address or a link with a hash: use its index.html
    const u = new URL(req.url);
    hit = await cache.match(u.pathname.endsWith('/') ? u.pathname + 'index.html' : u.pathname + '/index.html') || await cache.match(new URL('./', self.registration.scope).href);
  }
  return hit;
}
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url); if (url.origin !== location.origin) return;                 // Lichess etc.: untouched
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    if (/\.(svg|png|ico|jpe?g|webp|woff2?)$/i.test(url.pathname)) {
      const hit = await cache.match(req); if (hit) return hit;
      const res = await fetch(req); if (res.ok) cache.put(req, res.clone()); return res;
    }
    try { const res = await within(fetch(req), 4000); if (res.ok) cache.put(req, res.clone()); return res; }
    catch (err) { const hit = await saved(cache, req); if (hit) return hit; throw err; }
  })());
});
