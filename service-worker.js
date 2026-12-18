'use strict';

// The cache name removes older precaches on activation. Shell requests are also
// network-first, so an asset-only deployment never depends on a manual cache bump.
const CACHE_NAME = 'tinsel-timber-shell-v2';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/game.css',
  './game-logic.js',
  './js/core/audio.js',
  './js/core/setup.js',
  './js/core/boot.js',
  './js/core/pwa.js',
  './js/world/biomes.js',
  './js/world/generation.js',
  './js/events/street-events.js',
  './js/animation/rest-animations.js',
  './js/animation/homecoming.js',
  './js/game/update.js',
  './js/rendering/render-pipeline.js',
  './js/rendering/world-art.js',
  './js/rendering/hud-results.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_SHELL);
    // Do not leave installed players waiting for every old tab to close.
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith('tinsel-timber-') && name !== CACHE_NAME)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      // Revalidate online so installed apps receive new HTML, scripts and art on
      // their own. If the network is unavailable, the precache keeps playing.
      const response = await fetch(request, { cache: 'no-cache' });
      if (response.ok && response.type === 'basic') {
        const cacheKey = request.mode === 'navigate' ? './index.html' : request;
        await cache.put(cacheKey, response.clone());
      }
      return response;
    } catch {
      const fallbackKey = request.mode === 'navigate' ? './index.html' : request;
      return (await caches.match(fallbackKey)) || (await cache.match(fallbackKey)) || Response.error();
    }
  })());
});
