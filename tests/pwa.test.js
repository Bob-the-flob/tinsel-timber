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
  assert.match(worker, /request\.mode === 'navigate'/);
  assert.match(worker, /caches\.match\('\.\/index\.html'\)/);
  assert.match(worker, /CACHE_NAME = 'tinsel-timber-shell-v14'/);
  assert.match(worker, /cache: 'reload'/);
  assert.ok(paths.includes('./js/animation/victory-sequence.js'));
  assert.ok(paths.includes('./js/rendering/share-score.js'));
  assert.ok(paths.includes('./js/core/daily-challenge.js'));

  // Offline play breaks silently if a page script is missing from the shell,
  // so keep the precache list in step with index.html automatically.
  const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const pageScripts = [...page.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map(([, src]) => `./${src}`);
  for (const script of pageScripts) {
    assert.ok(paths.includes(script), `script ${script} should be precached for offline play`);
  }
});

test('page links the PWA manifest, icons, and guarded install helper', () => {
  assert.match(html, /rel="manifest" href="manifest\.webmanifest"/);
  assert.match(html, /rel="apple-touch-icon"/);
  assert.match(html, /id="installAppBtn"/);
  assert.match(html, /js\/core\/pwa\.js/);
  assert.match(pwaScript, /'serviceWorker' in navigator/);
  assert.match(pwaScript, /beforeinstallprompt/);
  assert.match(pwaScript, /updateViaCache: 'none'/);
  assert.match(pwaScript, /registration\.update\(\)/);
  assert.match(pwaScript, /controllerchange/);
  assert.match(pwaScript, /window\.location\.reload\(\)/);
  assert.match(pwaScript, /__tinselTimberCanReloadForUpdate/);
});

test('service-worker updates are checked automatically and deferred until a safe title screen', async () => {
  const windowHandlers = new Map();
  const workerHandlers = new Map();
  const documentHandlers = new Map();
  let reloads = 0;
  let updateChecks = 0;
  let registerArgs = null;
  let safeToReload = false;

  const installButton = { classList: { add() {}, remove() {} } };
  const document = {
    hidden: false,
    getElementById: () => installButton,
    addEventListener(type, handler) { documentHandlers.set(type, handler); }
  };
  const registration = { update() { updateChecks += 1; return Promise.resolve(); } };
  const serviceWorker = {
    controller: {},
    addEventListener(type, handler) { workerHandlers.set(type, handler); },
    register(...args) { registerArgs = args; return Promise.resolve(registration); }
  };
  const window = {
    location: { reload() { reloads += 1; } },
    matchMedia: () => ({ matches: true }),
    addEventListener(type, handler) {
      if (!windowHandlers.has(type)) windowHandlers.set(type, []);
      windowHandlers.get(type).push(handler);
    },
    __tinselTimberCanReloadForUpdate: () => safeToReload
  };
  const sandbox = {
    window,
    document,
    navigator: { serviceWorker, standalone: true },
    location: { protocol: 'https:', hostname: 'game.example' },
    console
  };

  vm.runInNewContext(pwaScript, sandbox, { timeout: 2000 });
  const loadHandler = windowHandlers.get('load')[0];
  assert.ok(loadHandler, 'worker registration should wait until the page has loaded');
  loadHandler();
  await new Promise(resolve => setImmediate(resolve));

  assert.equal(registerArgs[0], './service-worker.js');
  assert.equal(registerArgs[1].updateViaCache, 'none');
  assert.equal(updateChecks, 1, 'the installed app should check for a fresh worker on launch');
  assert.ok(documentHandlers.has('visibilitychange'), 'returning to the foreground should also check for updates');

  workerHandlers.get('controllerchange')();
  assert.equal(reloads, 0, 'an update should not interrupt an active run');
  safeToReload = true;
  assert.equal(window.__tinselTimberApplyPendingUpdate(), true);
  assert.equal(reloads, 1, 'the pending update should refresh automatically at the safe point');
  assert.equal(window.__tinselTimberApplyPendingUpdate(), false, 'the same update should only reload once');
});

test('manifest does not lock the app to landscape', () => {
  assert.notEqual(manifest.orientation, 'landscape');
  assert.ok(['any', 'natural', 'portrait', 'portrait-primary', 'landscape', undefined].includes(manifest.orientation));
});

test('service worker refreshes changed shell files and tells open windows to reload', async () => {
  const store = new Map();
  const cache = {
    async match(url) { return store.has(url) ? store.get(url).clone() : undefined; },
    async put(url, response) { store.set(url, response); }
  };
  const origin = 'https://game.example/';
  const served = new Map();
  const fetched = [];
  const clientMessages = [];
  const workerHandlers = new Map();
  const sandbox = {
    console,
    URL,
    Request,
    Response,
    Uint8Array,
    self: {
      location: { origin: 'https://game.example' },
      registration: { scope: origin },
      addEventListener(type, handler) { workerHandlers.set(type, handler); },
      skipWaiting: async () => {},
      clients: {
        claim: async () => {},
        matchAll: async () => [{ postMessage: message => clientMessages.push(message) }]
      }
    },
    caches: {
      open: async () => cache,
      keys: async () => [],
      delete: async () => true
    },
    fetch: async request => {
      const url = typeof request === 'string' ? request : request.url;
      fetched.push({ url, cache: request.cache });
      const body = served.get(url);
      if (!body) return new Response('missing', { status: 404 });
      return new Response(body.slice(), { status: 200 });
    }
  };
  // Serve every shell asset with distinct bytes.
  const shellUrls = [...worker.match(/const APP_SHELL = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)]
    .map(([, file]) => new URL(file, origin).href);
  for (const url of shellUrls) served.set(url, new TextEncoder().encode(`v1 ${url}`));

  vm.runInNewContext(worker, sandbox, { timeout: 2000 });
  const messageHandler = workerHandlers.get('message');
  assert.ok(messageHandler, 'worker should listen for update checks');
  const runCheck = async () => {
    let pending;
    messageHandler({ data: { type: 'tinsel-timber:check-update' }, waitUntil: promise => { pending = promise; } });
    await pending;
  };

  // Seed the cache the way install does.
  for (const url of shellUrls) await cache.put(url, new Response(served.get(url).slice()));

  await runCheck();
  assert.equal(clientMessages.length, 0, 'an unchanged shell should not trigger a reload');
  assert.ok(fetched.every(entry => entry.cache === 'no-store'), 'update checks must bypass the HTTP cache');

  const indexUrl = new URL('./index.html', origin).href;
  served.set(indexUrl, new TextEncoder().encode('v2 index'));
  await runCheck();
  assert.equal(JSON.stringify(clientMessages), JSON.stringify([{ type: 'tinsel-timber:update-ready' }]));
  assert.equal(new TextDecoder().decode(await (await cache.match(indexUrl)).arrayBuffer()), 'v2 index');

  await runCheck();
  assert.equal(clientMessages.length, 1, 'the refreshed shell should only be announced once');

  // Offline: a failed network check keeps the cached shell and does not throw.
  sandbox.fetch = async () => { throw new TypeError('offline'); };
  await runCheck();
  assert.equal(clientMessages.length, 1);
});
