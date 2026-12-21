'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { createContext, html } = require('./helpers');

function pressKey(windowHandlers, code) {
  for (const handler of windowHandlers.get('keydown') || []) {
    handler({ code, repeat: false, preventDefault() {}, target: null });
  }
}

test('the old top-bar volume sliders are gone, leaving only the mute button', () => {
  assert.equal(html.includes('id="volumeSlider"'), false, 'the overall-volume slider no longer sits in the top bar');
  assert.equal(html.includes('id="sfxVolumeSlider"'), true, 'the sound-effects slider moved into the settings panel');
  assert.equal(html.indexOf('id="sfxVolumeSlider"') > html.indexOf('id="settingsOverlay"'), true, 'the slider lives inside the settings dialog');

  const { elements } = createContext('current');
  assert.equal(elements.get('volumeSlider'), undefined, 'no overall-volume slider element exists any more');
  assert.ok(elements.get('muteBtn'), 'the mute toggle stays in the top bar');
});

test('settings opens from the main menu and the pause screen with three volume sliders', () => {
  const { elements, context } = createContext('current');
  const settings = elements.get('settingsOverlay');

  assert.equal(settings.classList.contains('hidden'), true);
  elements.get('settingsBtn').dispatch('click');
  assert.equal(settings.classList.contains('hidden'), false, 'the main menu offers a settings button');
  assert.equal(elements.get('mainVolumeSlider').value, 0.7, 'main volume defaults to the stored value');
  assert.equal(elements.get('sfxVolumeSlider').value, 0.8, 'sound effects default to the stored value');
  assert.equal(elements.get('musicVolumeSlider').value, 1, 'music defaults to full');
  elements.get('settingsCloseBtn').dispatch('click');
  assert.equal(settings.classList.contains('hidden'), true);
  assert.equal(elements.get('startOverlay').classList.contains('hidden'), false, 'closing returns to the main menu');

  elements.get('startBtn').dispatch('click');
  elements.get('pauseBtn').dispatch('click');
  elements.get('pauseSettingsBtn').dispatch('click');
  assert.equal(settings.classList.contains('hidden'), false, 'the pause screen offers a settings button');
  assert.equal(elements.get('pauseOverlay').classList.contains('hidden'), false, 'the pause menu stays open behind the settings panel');
  elements.get('settingsCloseBtn').dispatch('click');
  assert.equal(settings.classList.contains('hidden'), true);
  assert.equal(elements.get('pauseOverlay').classList.contains('hidden'), false, 'the pause menu is still there after closing settings');
  assert.equal(context.__testState(), 'PAUSED', 'closing settings never resumes the run');
});

test('each slider drives its own volume channel and persists it on the device', () => {
  const { elements, context } = createContext('current');
  const stored = new Map();
  context.localStorage.getItem = key => (stored.has(key) ? stored.get(key) : null);
  context.localStorage.setItem = (key, value) => stored.set(key, String(value));

  elements.get('settingsBtn').dispatch('click');

  elements.get('mainVolumeSlider').value = '0.4';
  elements.get('mainVolumeSlider').dispatch('input');
  elements.get('sfxVolumeSlider').value = '0.2';
  elements.get('sfxVolumeSlider').dispatch('input');
  elements.get('musicVolumeSlider').value = '0.5';
  elements.get('musicVolumeSlider').dispatch('input');

  assert.equal(vm.runInNewContext('sfx.volume', context), 0.4);
  assert.equal(vm.runInNewContext('sfx.sfxVolume', context), 0.2);
  assert.equal(vm.runInNewContext('sfx.musicVolume', context), 0.5, 'music gets its own channel, separate from the master volume');
  assert.equal(stored.get('tinsel-volume'), '0.4');
  assert.equal(stored.get('tinsel-sfx-volume'), '0.2');
  assert.equal(stored.get('tinsel-music-volume'), '0.5');

  // Reopening the panel shows the values the player just picked.
  elements.get('settingsCloseBtn').dispatch('click');
  elements.get('settingsBtn').dispatch('click');
  assert.equal(elements.get('mainVolumeSlider').value, 0.4);
  assert.equal(elements.get('sfxVolumeSlider').value, 0.2);
  assert.equal(elements.get('musicVolumeSlider').value, 0.5);
});

test('Escape closes the settings panel before it ever resumes a paused run', () => {
  const { elements, context, windowHandlers } = createContext('current');
  const settings = elements.get('settingsOverlay');

  elements.get('settingsBtn').dispatch('click');
  pressKey(windowHandlers, 'Escape');
  assert.equal(settings.classList.contains('hidden'), true, 'Escape backs out of settings from the main menu');
  assert.equal(context.__testState(), 'START');

  elements.get('startBtn').dispatch('click');
  elements.get('pauseBtn').dispatch('click');
  elements.get('pauseSettingsBtn').dispatch('click');
  pressKey(windowHandlers, 'Escape');
  assert.equal(settings.classList.contains('hidden'), true, 'the first Escape closes the settings panel');
  assert.equal(context.__testState(), 'PAUSED', 'the run stays paused');
  assert.equal(elements.get('pauseOverlay').classList.contains('hidden'), false);

  pressKey(windowHandlers, 'Escape');
  assert.equal(context.__testState(), 'PLAYING', 'the next Escape resumes, exactly as before');
});

test('the settings panel is translated like the rest of the menus', () => {
  const { elements, context } = createContext('current');
  elements.get('settingsBtn').dispatch('click');
  assert.match(elements.get('settingsTitle').textContent, /SETTINGS/);
  assert.match(elements.get('mainVolumeLabel').textContent, /Main volume/);

  context.TinselI18n.setLanguage('fr');
  assert.equal(elements.get('pauseSettingsBtn').textContent, '⚙️ Réglages');
  assert.match(elements.get('settingsTitle').textContent, /RÉGLAGES/);
  assert.match(elements.get('musicVolumeLabel').textContent, /Musique/);
  assert.match(elements.get('settingsCloseBtn').textContent, /Terminé/);

  context.TinselI18n.setLanguage('en');
  assert.match(elements.get('settingsBtn').textContent, /Settings/);
});
