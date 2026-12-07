/* =====================================================================
   SERVICE WORKER — what makes the app work with no internet.
   ---------------------------------------------------------------------
   A service worker is a small script the phone keeps running in the
   background for this app. The first time you open the app, it saves
   a copy of every file below. After that, whenever the app asks for a
   file, this script hands over the saved copy instantly (so it works
   in airplane mode), and quietly checks the internet for a newer
   version to use next time you open the app.

   When you change the app: bump VERSION below (v1 -> v2). That clears
   out the old saved copies. Your logged data is NOT stored here (it's
   in localStorage), so changing this never touches your data.
   ===================================================================== */

const VERSION = 'v15';
const CACHE = 'grind-score-' + VERSION;

// Every file the app needs to run offline.
const FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/styles.css',
  './js/config.js',
  './js/dates.js',
  './js/scoring.js',
  './js/icons.js',
  './js/storage.js',
  './js/app.js',
  './js/today.js',
  './js/calendar.js',
  './js/stats.js',
  './js/timer.js',
  './js/badges.js',
  './js/customize.js',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/favicon-32.png',
  './fonts/barlow-condensed-600.woff2',
  './fonts/barlow-condensed-800.woff2',
  './fonts/barlow-400.woff2',
  './fonts/barlow-600.woff2',
  './fonts/barlow-700.woff2',
];

// 1. INSTALL: save a copy of every file.
self.addEventListener('install', event => {
  // cache: 'reload' skips the browser's own short-term copy (GitHub keeps
  // files "fresh" for 10 minutes), so we really save the newest files.
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
  self.skipWaiting(); // start using the new version right away
});

// 2. ACTIVATE: delete saved copies from older versions.
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(names => Promise.all(names.filter(n => n.startsWith('grind-score-') && n !== CACHE).map(n => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

// 3. FETCH: answer from the saved copy first, then refresh it in the
//    background ("stale-while-revalidate").
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;

  event.respondWith(
    caches.open(CACHE).then(async cache => {
      // ignoreSearch: "index.html?x=1" still matches "index.html"
      const saved = await cache.match(request, { ignoreSearch: true });
      const fresh = fetch(request, { cache: 'no-cache' }) // always ask GitHub for the latest
        .then(response => {
          if (response.ok) cache.put(request, response.clone());
          return response;
        })
        .catch(() => saved); // offline: fall back to the saved copy

      return saved || fresh;
    })
  );
});
