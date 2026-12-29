// Service worker (module): makes the game work offline and installable.
// Bump VERSION on every change to the app's files, so devices load the new
// version (old caches are deleted then).
import { VOICES } from './js/settings.js';

const VERSION = 'v15';
const APP_PREFIX = 'rechentraining-app-';
const APP_CACHE = APP_PREFIX + VERSION;
// Up to v14 the libraries came from jsDelivr, with a cache of their own.
const OLD_CACHES = ['rechentraining-libs'];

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
  'vendor/three/build/three.module.min.js',
  'vendor/three/addons/loaders/GLTFLoader.js',
  'vendor/three/addons/utils/BufferGeometryUtils.js',
  'vendor/generic-hand/left.glb',
  'vendor/generic-hand/right.glb',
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
    await self.skipWaiting();
  })());
});

// All apps share one web address and one cache storage: delete only this app's old versions.
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (OLD_CACHES.includes(key) || (key.startsWith(APP_PREFIX) && key !== APP_CACHE)) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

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
