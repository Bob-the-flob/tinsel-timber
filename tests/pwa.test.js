'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { root, html } = require('./helpers');

const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
const worker = fs.readFileSync(path.join(root, 'service-worker.js'), 'utf8');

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
  assert.match(worker, /CACHE_NAME = 'tinsel-timber-shell-v1'/);
});

test('page links the PWA manifest, icons, and guarded install helper', () => {
  assert.match(html, /rel="manifest" href="manifest\.webmanifest"/);
  assert.match(html, /rel="apple-touch-icon"/);
  assert.match(html, /id="installAppBtn"/);
  assert.match(html, /js\/core\/pwa\.js/);
  const pwaScript = fs.readFileSync(path.join(root, 'js/core/pwa.js'), 'utf8');
  assert.match(pwaScript, /'serviceWorker' in navigator/);
  assert.match(pwaScript, /beforeinstallprompt/);
});
