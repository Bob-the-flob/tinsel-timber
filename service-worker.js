'use strict';

// Bump this name whenever the shell files below change. Old versions are cleaned
// up on activation so installed players don't keep stale game code indefinitely.
const CACHE_NAME = 'tinsel-timber-shell-v18';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/game.css',
  './game-logic.js',
  './js/core/i18n.js',
  './js/core/cosmetics.js',
  './js/core/effects.js',
  './js/core/daily-challenge.js',
  './js/core/audio.js',
  './js/core/progress.js',
  './js/core/feats.js',
  './js/core/setup.js',
  './js/core/music.js',
  './js/core/wardrobe.js',
  './js/core/tutorial.js',
  './js/core/how-to-play.js',
  './js/core/share-link.js',
  './js/core/calendar.js',
  './js/core/custom-challenge.js',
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
  './js/rendering/qr-code.js',
  './js/rendering/share-score.js',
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

// Updates need no manual version bump. The page asks this worker to compare the
// network copy of every shell file with the cached copy (on launch and whenever
// the app returns to the foreground). If anything changed, the cache is refreshed
// and clients are told to reload at a safe moment (see js/core/pwa.js).
const SHELL_URLS = APP_SHELL.map(asset => new URL(asset, self.registration.scope).href);
const CHECK_UPDATE_MESSAGE = 'tinsel-timber:check-update';
const UPDATE_READY_MESSAGE = 'tinsel-timber:update-ready';

async function bodyOf(response) {
  return response.arrayBuffer();
}

function sameBytes(a, b) {
  if (a.byteLength !== b.byteLength) return false;
  const left = new Uint8Array(a);
  const right = new Uint8Array(b);
  for (let i = 0; i < left.length; i += 1) {
    if (left[i] !== right[i]) return false;
  }
  return true;
}

async function checkForShellUpdate() {
  let fresh;
  try {
    fresh = await Promise.all(SHELL_URLS.map(async url => {
      const response = await fetch(new Request(url, { cache: 'no-store' }));
      if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
      return { url, response, body: await bodyOf(response) };
    }));
  } catch {
    // Offline or temporarily unavailable: keep the cached shell and try again later.
    return;
  }

  const cache = await caches.open(CACHE_NAME);
  let changed = false;
  for (const { url, body } of fresh) {
    const cached = await cache.match(url);
    if (!cached || !sameBytes(await bodyOf(cached), body)) {
      changed = true;
      break;
    }
  }
  if (!changed) return;

  for (const { url, response, body } of fresh) {
    await cache.put(url, new Response(body, { status: 200, headers: response.headers }));
  }
  const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  for (const client of clients) {
    client.postMessage({ type: UPDATE_READY_MESSAGE });
  }
}

self.addEventListener('message', event => {
  if (event.data && event.data.type === CHECK_UPDATE_MESSAGE) {
    event.waitUntil(checkForShellUpdate());
  }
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
