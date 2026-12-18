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
  assert.match(worker, /CACHE_NAME = 'tinsel-timber-shell-v3'/);
  assert.match(worker, /cache: 'reload'/);
  assert.ok(paths.includes('./js/animation/victory-sequence.js'));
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
