/*
 * Offline support for the installed app.
 * - Pages: network first (so you always get the newest version), falling back to the saved copy offline.
 * - Built files (/assets/*, hashed names): saved once, served from the phone.
 * - Fonts and icons: served from the phone, refreshed in the background.
 * - /api/* (AI, cloud sync, link previews) is never cached.
 * Your planner data lives in IndexedDB, which works offline anyway.
 */
// filled in by the build (vite.config.ts): every built file, and a version that changes with them
const VERSION = self.__VERSION__;
const SHELL = ['/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/apple-touch-icon.png', '/favicon.svg', ...self.__ASSETS__];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  if (sameOrigin && url.pathname.startsWith('/api/')) return; // always live

  // the app's pages: try the network, fall back to the saved shell when offline
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put('/', copy));
        return res;
      }).catch(() => caches.match('/', { ignoreVary: true })),
    );
    return;
  }

  // hashed build files never change: cache first
  if (sameOrigin && url.pathname.startsWith('/assets/')) {
    // ignoreVary: module scripts carry an Origin header the saved copies were fetched without
    e.respondWith(caches.match(req, { ignoreVary: true }).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    })));
    return;
  }

  // fonts, icons and other static bits: answer from cache, refresh in the background
  if (sameOrigin || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(VERSION).then(async (c) => {
      const hit = await c.match(req, { ignoreVary: true });
      const fresh = fetch(req).then((res) => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; }).catch(() => hit);
      return hit || fresh;
    }));
  }
});
