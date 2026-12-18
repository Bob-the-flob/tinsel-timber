'use strict';

// Bump this name whenever the shell files below change. Old versions are cleaned
// up on activation so installed players don't keep stale game code indefinitely.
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
  './js/animation/victory-sequence.js',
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
    const shellRequests = APP_SHELL.map(asset => new Request(
      new URL(asset, self.registration.scope).href,
      { cache: 'reload' }
    ));
    await cache.addAll(shellRequests);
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

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put('./index.html', response.clone());
        }
        return response;
      } catch {
        return (await caches.match('./index.html')) || Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response.ok && response.type === 'basic') {
        const cache = await caches.open(CACHE_NAME);
        cache.put(request, response.clone());
      }
      return response;
    } catch {
      return Response.error();
    }
  })());
});
