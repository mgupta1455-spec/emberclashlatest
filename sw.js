/* EMBERCLASH service worker: caches the game so it works offline once installed.
   Bump VERSION whenever you deploy changes so players get the new files. */
const VERSION = 'emberclash-v2.1.0-flat';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './style.css',
  './three.min.js',
  './util.js',
  './audio.js',
  './input.js',
  './characters.js',
  './render.js',
  './fx.js',
  './stages.js',
  './human3d.js',
  './world3d.js',
  './ai.js',
  './fighter.js',
  './finishers.js',
  './game.js',
  './ui.js',
  './main.js',
  './icon-192.png',
  './icon-512.png',
  './maskable-512.png',
  './apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Network first for the page (fresh deploys), cache first for everything else.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put('./index.html', copy));
        return res;
      }).catch(() => caches.match('./index.html'))
    );
    return;
  }
  event.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res && res.status === 200 && res.type === 'basic') {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(req, copy));
      }
      return res;
    }))
  );
});
