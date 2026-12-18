'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { root, html } = require('./helpers');

const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
const worker = fs.readFileSync(path.join(root, 'service-worker.js'), 'utf8');
const pwaScript = fs.readFileSync(path.join(root, 'js/core/pwa.js'), 'utf8');

function basicResponse(body) {
  const response = new Response(body, { status: 200 });
  Object.defineProperty(response, 'type', { value: 'basic' });
  return response;
}

function createWorkerHarness(fetchImpl, cachedResponse = null) {
  const listeners = {};
  const puts = [];
  const matchCached = () => cachedResponse ? cachedResponse.clone() : null;
  const cache = {
    async addAll() {},
    async put(key, response) { puts.push({ key, response }); },
    async match() { return matchCached(); }
  };
  const context = {
    URL,
    Response,
    console,
    fetch: fetchImpl,
    caches: {
      async open() { return cache; },
      async match() { return matchCached(); },
      async keys() { return []; },
      async delete() { return true; }
    },
    self: {
      location: { origin: 'https://game.test' },
      clients: { async claim() {} },
      async skipWaiting() {},
      addEventListener(type, handler) { listeners[type] = handler; }
    }
  };
  vm.runInNewContext(worker, context, { timeout: 2000 });
  return { listeners, puts };
}

function createPwaHarness(initialState = 'START', hadController = true) {
  const windowHandlers = new Map();
  const documentHandlers = new Map();
  const workerHandlers = new Map();
  const intervals = [];
  const elements = new Map();
  let reloads = 0;
  let updates = 0;
  let now = 10000;

  for (const id of ['installAppBtn', 'updateNotice']) {
    const classes = new Set(['hidden']);
    elements.set(id, {
      textContent: '',
      classList: {
        add: name => classes.add(name),
        remove: name => classes.delete(name),
        contains: name => classes.has(name)
      },
      addEventListener() {}
    });
  }

  const registration = { async update() { updates += 1; } };
  const location = {
    protocol: 'https:',
    hostname: 'game.test',
    reload() { reloads += 1; }
  };
  const document = {
    hidden: false,
    getElementById: id => elements.get(id) || null,
    addEventListener(type, handler) {
      if (!documentHandlers.has(type)) documentHandlers.set(type, []);
      documentHandlers.get(type).push(handler);
    }
  };
  const context = {
    document,
    location,
    navigator: {
      standalone: false,
      serviceWorker: {
        controller: hadController ? {} : null,
        addEventListener(type, handler) { workerHandlers.set(type, handler); },
        async register() { return registration; }
      }
    },
    console: { warn() {} },
    gameState: initialState,
    homecomingState: { active: false },
    Date: { now: () => now },
    matchMedia: () => ({ matches: false }),
    addEventListener(type, handler) {
      if (!windowHandlers.has(type)) windowHandlers.set(type, []);
      windowHandlers.get(type).push(handler);
    },
    setInterval(handler, delay) {
      intervals.push({ handler, delay });
      return intervals.length;
    }
  };
  context.window = context;
  vm.runInNewContext(pwaScript, context, { timeout: 2000 });

  return {
    context,
    document,
    elements,
    intervals,
    workerHandlers,
    windowHandlers,
    documentHandlers,
    getReloads: () => reloads,
    getUpdates: () => updates,
    advanceTime(ms) { now += ms; }
  };
}

test('PWA manifest declares a standalone app and valid install icon sizes', () => {
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './');
  for (const size of ['192x192', '512x512']) {
    const icon = manifest.icons.find(item => item.sizes === size);
    assert.ok(icon, `manifest should include ${size}`);
    assert.ok(fs.existsSync(path.join(root, icon.src)), `${icon.src} should exist`);
    const header = fs.readFileSync(path.join(root, icon.src));
    assert.equal(header.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `${icon.src} should be a PNG`);
    assert.equal(header.readUInt32BE(16), Number(size.split('x')[0]));
    assert.equal(header.readUInt32BE(20), Number(size.split('x')[1]));
  }
  assert.ok(manifest.icons.some(icon => icon.purpose === 'maskable'));
});

test('service worker precaches every local game script, stylesheet, manifest, and icon', () => {
  const shell = worker.match(/const APP_SHELL = \[([\s\S]*?)\];/);
  assert.ok(shell, 'worker should declare an app shell');
  const paths = [...shell[1].matchAll(/'([^']+)'/g)].map(([, file]) => file);
  assert.ok(paths.includes('./'));
  for (const file of paths.filter(file => file !== './')) {
    assert.ok(fs.existsSync(path.join(root, file)), `pre-cached asset ${file} should exist`);
  }
  const scriptPaths = [...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map(match => `./${match[1]}`);
  for (const scriptPath of scriptPaths) {
    assert.ok(paths.includes(scriptPath), `${scriptPath} must be available offline`);
  }
  assert.ok(paths.includes('./js/animation/homecoming.js'));
  assert.match(worker, /CACHE_NAME = 'tinsel-timber-shell-v2'/);
  assert.match(worker, /fetch\(request, \{ cache: 'no-cache' \}\)/);
  assert.match(worker, /caches\.match\(fallbackKey\)/);
});

test('online shell requests revalidate and replace cached assets instead of serving stale code', async () => {
  let fetchOptions;
  const fresh = basicResponse('new homecoming code');
  const harness = createWorkerHarness(async (request, options) => {
    fetchOptions = options;
    return fresh;
  });
  const request = { method: 'GET', url: 'https://game.test/js/animation/homecoming.js', mode: 'same-origin' };
  let responsePromise;
  harness.listeners.fetch({ request, respondWith(value) { responsePromise = value; } });
  const response = await responsePromise;
  assert.equal(await response.text(), 'new homecoming code');
  assert.equal(fetchOptions.cache, 'no-cache');
  assert.equal(harness.puts.length, 1, 'fresh response updates the offline cache');
  assert.equal(harness.puts[0].key, request);
});

test('offline navigation and script requests fall back to the precache', async () => {
  const harness = createWorkerHarness(async () => { throw new Error('offline'); }, basicResponse('cached game'));
  for (const request of [
    { method: 'GET', url: 'https://game.test/', mode: 'navigate' },
    { method: 'GET', url: 'https://game.test/js/core/boot.js', mode: 'same-origin' }
  ]) {
    let responsePromise;
    harness.listeners.fetch({ request, respondWith(value) { responsePromise = value; } });
    const response = await responsePromise;
    assert.equal(await response.text(), 'cached game');
  }
});

test('page links the PWA manifest, icons, update status, and guarded install helper', () => {
  assert.match(html, /rel="manifest" href="manifest\.webmanifest"/);
  assert.match(html, /rel="apple-touch-icon"/);
  assert.match(html, /id="installAppBtn"/);
  assert.match(html, /id="updateNotice"/);
  assert.match(html, /js\/core\/pwa\.js/);
  assert.match(pwaScript, /'serviceWorker' in navigator/);
  assert.match(pwaScript, /beforeinstallprompt/);
  assert.match(pwaScript, /controllerchange/);
  assert.match(pwaScript, /registration\.update\(\)/);
});

test('a new worker reloads an idle app automatically, but the first install does not', () => {
  const installed = createPwaHarness('START', true);
  installed.workerHandlers.get('controllerchange')();
  assert.equal(installed.getReloads(), 1);

  const firstInstall = createPwaHarness('START', false);
  firstInstall.workerHandlers.get('controllerchange')();
  assert.equal(firstInstall.getReloads(), 0);
});

test('an update waits through active play, the homecoming, and eight seconds of results', () => {
  const harness = createPwaHarness('PLAYING', true);
  const safeReload = harness.intervals.find(interval => interval.delay === 1000).handler;
  harness.workerHandlers.get('controllerchange')();
  assert.equal(harness.getReloads(), 0);
  assert.equal(harness.elements.get('updateNotice').classList.contains('hidden'), false);
  assert.match(harness.elements.get('updateNotice').textContent, /after this run/);

  harness.context.gameState = 'VICTORY';
  harness.context.homecomingState.active = true;
  safeReload();
  assert.equal(harness.getReloads(), 0);
  harness.context.homecomingState.active = false;
  safeReload();
  assert.equal(harness.getReloads(), 0, 'results get a reading window');
  harness.advanceTime(7999);
  safeReload();
  assert.equal(harness.getReloads(), 0);
  harness.advanceTime(1);
  safeReload();
  assert.equal(harness.getReloads(), 1);
});

test('registration checks for updates on load, focus, visibility, and a background interval', async () => {
  const harness = createPwaHarness('START', true);
  assert.ok(harness.intervals.some(interval => interval.delay === 30 * 60 * 1000));
  for (const handler of harness.windowHandlers.get('load')) handler();
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(harness.getUpdates(), 1);

  for (const handler of harness.windowHandlers.get('focus')) handler();
  assert.equal(harness.getUpdates(), 2);
  harness.document.hidden = true;
  for (const handler of harness.documentHandlers.get('visibilitychange')) handler();
  assert.equal(harness.getUpdates(), 2, 'hidden apps do not hit the network');
  harness.document.hidden = false;
  for (const handler of harness.documentHandlers.get('visibilitychange')) handler();
  assert.equal(harness.getUpdates(), 3);
});
