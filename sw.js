/* RAMA HAD Calculator — service worker
 *
 * Purpose: let the page be installed as an app (PC / phone shortcut) and let the
 * page itself open when the device is offline.
 *
 * What it does NOT do: it never handles anything cross-origin, so the drug
 * database, the visitor counter (both Apps Script) and Google Fonts are fetched
 * exactly as before. The page already keeps its own offline copy of the database.
 *
 * Strategy: network-first for this site's own files. Online, every load gets the
 * newest index.html straight from GitHub Pages (revalidated, so a new upload
 * shows up on the next open); the cache is only a fallback when the network fails.
 */
const CACHE = 'rama-had-shell-v1';
const SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icons/favicon-32.png',
  'icons/icon-192.png',
  'icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.allSettled(SHELL.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== self.location.origin) return;   // Apps Script, fonts, ...: untouched

  event.respondWith((async () => {
    try {
      const res = await fetch(req, { cache: 'no-cache' });          // always revalidate with the server
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
      }
      return res;
    } catch (err) {
      const hit = await caches.match(req, { ignoreSearch: true });
      if (hit) return hit;
      if (req.mode === 'navigate') {
        const page = (await caches.match('./')) || (await caches.match('index.html'));
        if (page) return page;
      }
      throw err;
    }
  })());
});
