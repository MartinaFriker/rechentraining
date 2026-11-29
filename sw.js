// Service worker (module): makes the game work offline and installable.
// Bump VERSION on every change to the app's files, so devices load the new
// version (old caches are deleted then).
import { SNIPPET_TEXTS } from './js/numberwords.js';

const VERSION = 'v2';
const APP_CACHE = 'rechentraining-app-' + VERSION;
const LIB_CACHE = 'rechentraining-libs';
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.min.js';

const APP_FILES = [
  './',
  'index.html',
  'css/style.css',
  'js/start.js',
  'js/settings.js',
  'js/config.js',
  'js/tasks.js',
  'js/distractors.js',
  'js/round.js',
  'js/numberwords.js',
  'js/audio.js',
  'js/xr/game.js',
  'js/xr/hit.js',
  'js/xr/emulate.js',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'assets/music/disco-funk-background.mp3',
  ...Object.keys(SNIPPET_TEXTS).map(key => `assets/voice/${key}.wav`),
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const app = await caches.open(APP_CACHE);
    await app.addAll(APP_FILES.map(u => new Request(u, { cache: 'reload' })));
    const libs = await caches.open(LIB_CACHE);
    if (!(await libs.match(THREE_URL))) {
      try { await libs.add(THREE_URL); } catch { /* offline during install: cached on first play */ }
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key !== APP_CACHE && key !== LIB_CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  // Libraries from the CDN (pinned versions): cache once.
  if (url.hostname === 'cdn.jsdelivr.net') {
    event.respondWith((async () => {
      const cache = await caches.open(LIB_CACHE);
      const hit = await cache.match(request);
      if (hit) return hit;
      const res = await fetch(request);
      if (res.ok) cache.put(request, res.clone());
      return res;
    })());
    return;
  }

  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const hit = await caches.match(request, { cacheName: APP_CACHE, ignoreSearch: true });
    if (hit) return hit;
    try {
      return await fetch(request);
    } catch (e) {
      if (request.mode === 'navigate') return caches.match('index.html', { cacheName: APP_CACHE });
      throw e;
    }
  })());
});
