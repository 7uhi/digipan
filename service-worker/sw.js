/* DigiPan service worker.
 *
 * Served at /sw.js by app/sw.js/route.ts, which prepends `const VERSION = "<build id>";`.
 * Every deploy therefore changes this file, which is how browsers notice an update.
 *
 * Strategy (DigiPan is one page, and pantry data lives in localStorage):
 * - Install: download the page, then every /_next/static file it references, so
 *   the app works offline right after the first visit.
 * - Page loads: network first, falling back to the cached page if the network
 *   fails or takes longer than NETWORK_TIMEOUT_MS (store basements, bad signal).
 * - /_next/static files: cache first. Their names change whenever their content does.
 * - Icons, manifest, optimized images: serve from cache, refresh in the background.
 * - A new version waits until the page asks it to take over (see SKIP_WAITING),
 *   so an open app is never switched to new code mid-use.
 */
/* global VERSION */

const CACHE = `digipan-${VERSION}`;
const PAGE = '/';
const NETWORK_TIMEOUT_MS = 3000;
const SHELL_FILES = ['/manifest.webmanifest', '/favicon.svg', '/icon-192.png', '/icon-512.png', '/icon-maskable-512.png', '/apple-touch-icon.png'];
const STATIC_ASSET = /\/_next\/static\/[^"'\s\\)]+/g;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const response = await fetch(PAGE, { cache: 'reload' });
      if (!response.ok) throw new Error(`Could not download the app page (${response.status}).`);
      const html = await response.clone().text();
      const files = new Set(SHELL_FILES);
      for (const [path] of html.matchAll(STATIC_ASSET)) files.add(path);
      // addAll fails the whole install if any file fails, so a broken
      // download never replaces a working offline copy.
      await cache.addAll([...files]);
      await cache.put(PAGE, response);
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((name) => name.startsWith('digipan-') && name !== CACHE).map((name) => caches.delete(name)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(pageFromNetworkOrCache(event));
  } else if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(cacheFirst(request));
  } else if (SHELL_FILES.includes(url.pathname) || url.pathname === '/_next/image') {
    event.respondWith(cacheThenRefresh(event));
  }
  // Everything else (such as Next.js data requests) goes straight to the network.
});

async function pageFromNetworkOrCache(event) {
  const cache = await caches.open(CACHE);
  const network = fetch(event.request).then(async (response) => {
    // Only the app page itself is kept; other paths fall back to it offline.
    if (response.ok && new URL(event.request.url).pathname === PAGE) await cache.put(PAGE, response.clone());
    return response;
  });
  // Let a slow download finish and update the cache after we've answered.
  event.waitUntil(network.catch(() => {}));
  const timeout = new Promise((resolve) => setTimeout(resolve, NETWORK_TIMEOUT_MS));
  try {
    const response = await Promise.race([network, timeout]);
    if (response) return response;
  } catch {
    // Offline: fall through to the cached page.
  }
  const cached = await cache.match(PAGE);
  return cached ?? network;
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

async function cacheThenRefresh(event) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(event.request);
  const network = fetch(event.request).then(async (response) => {
    if (response.ok) await cache.put(event.request, response.clone());
    return response;
  });
  if (cached) {
    event.waitUntil(network.catch(() => {}));
    return cached;
  }
  return network;
}
