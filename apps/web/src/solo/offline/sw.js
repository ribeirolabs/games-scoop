// Keeps the game's own files on the device so it opens and plays alone with no network.
// The build (offline/plugin.ts) fills in FILES and VERSION. Nothing else is ever stored: no server calls, no other sites.
const VERSION = '__VERSION__';
const FILES = __FILES__;

const SCOPE = self.registration.scope;
// Other projects on the same github.io address share this storage, so the name says whose it is.
const MINE = `scoop:${SCOPE}:`;
const CACHE = MINE + VERSION;
const HOME = new URL('./', SCOPE).href;
const known = new Set(FILES.map((f) => new URL(f, SCOPE).href));
const ASSETS = new URL('assets/', SCOPE).href;
/** How long a slow network may keep the player waiting before the kept copy opens. */
const PATIENCE = 2500;

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // All or nothing: a half-kept version never takes over.
    await cache.addAll(['./', ...FILES].map((f) => new Request(new URL(f, SCOPE), { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    // The version before this one stays, for pages still open on it. Older ones go.
    const old = (await caches.keys()).filter((k) => k.startsWith(MINE) && k !== CACHE);
    await Promise.all(old.slice(0, -1).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET') return;
  const url = request.url.split(/[?#]/)[0];
  if (request.mode === 'navigate') {
    if (url === HOME || url === `${HOME}index.html`) e.respondWith(page());
  } else if (known.has(url) || url.startsWith(ASSETS)) e.respondWith(file(request, url));
});

/** The newest page when there is a network, so nobody is stuck on an old version. The kept one otherwise. */
async function page() {
  const kept = await (await caches.open(CACHE)).match(HOME);
  const fresh = fetch(HOME, { cache: 'no-cache' }).then((r) => (r.ok || !kept ? r : kept));
  if (!kept) return fresh;
  return Promise.race([fresh.catch(() => kept), new Promise((r) => setTimeout(() => r(kept), PATIENCE))]);
}

async function file(request, url) {
  const now = await (await caches.open(CACHE)).match(url, { ignoreVary: true });
  if (now) return now;
  // Named by content, so a copy from the last version is the right one if the name matches.
  const before = url.startsWith(ASSETS) && (await caches.match(url, { ignoreVary: true }));
  return before || fetch(request);
}
