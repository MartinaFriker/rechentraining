// Service worker (module): makes the game work offline and installable.
// Bump VERSION on every change to the app's files, so devices load the new
// version (old caches are deleted then).
import { VOICES } from './js/settings.js';

const VERSION = 'v12';
const APP_PREFIX = 'rechentraining-app-';
const APP_CACHE = APP_PREFIX + VERSION;
const LIB_CACHE = 'rechentraining-libs';
const THREE = 'https://cdn.jsdelivr.net/npm/three@0.169.0/';
const HANDS = 'https://cdn.jsdelivr.net/npm/@webxr-input-profiles/assets@1.0.20/dist/profiles/generic-hand/';
// Libraries and models from the CDN, cached for offline play.
const LIB_FILES = [
  THREE + 'build/three.module.min.js',
  THREE + 'examples/jsm/loaders/GLTFLoader.js',
  THREE + 'examples/jsm/utils/BufferGeometryUtils.js',
  HANDS + 'left.glb',
  HANDS + 'right.glb',
];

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
  'js/flat.js',
  'js/xr/game.js',
  'js/xr/hit.js',
  'js/xr/hand.js',
  'js/xr/racket.js',
  'js/xr/emulate.js',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'assets/music/disco-funk-background.mp3',
  ...Object.keys(VOICES).flatMap(v => [`assets/voice/${v}.mp3`, `assets/voice/${v}.json`]),
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const app = await caches.open(APP_CACHE);
    await app.addAll(APP_FILES.map(u => new Request(u, { cache: 'reload' })));
    const libs = await caches.open(LIB_CACHE);
    for (const url of LIB_FILES) {
      if (await libs.match(url)) continue;
      try { await libs.add(url); } catch { /* offline during install: cached on first play */ }
    }
    await self.skipWaiting();
  })());
});

// All apps share one web address and one cache storage: delete only this app's old versions.
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(APP_PREFIX) && key !== APP_CACHE) await caches.delete(key);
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
