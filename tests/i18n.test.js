'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { createContext } = require('./helpers');

test('the language switch only appears in the settings menu and translates the game', () => {
  const { elements, context } = createContext('current');

  assert.equal(context.TinselI18n.getLanguage(), 'en', 'English is the default whenever the device is not French');
  for (const removedId of ['languageBtn', 'wardrobeLanguageBtn', 'pauseLanguageBtn', 'victoryLanguageBtn']) {
    assert.equal(elements.get(removedId), undefined, `${removedId} should be removed from its menu`);
  }
  assert.ok(elements.get('settingsLanguageBtn'), 'the language switch stays in the settings menu');
  assert.match(elements.get('settingsLanguageBtn').textContent, /Français/, 'settings offers a French translation');
  assert.match(elements.get('startBtn').textContent, /Start 5-Level Campaign/);

  elements.get('settingsBtn').dispatch('click');
  elements.get('settingsLanguageBtn').dispatch('click');
  assert.equal(context.TinselI18n.getLanguage(), 'fr');
  assert.equal(context.TinselI18n.tr('pause.title'), 'PAUSE');
  assert.match(elements.get('startBtn').textContent, /Démarrer la campagne/);
  assert.match(elements.get('startSubtitle').textContent, /sapin de Noël/);
  assert.match(elements.get('difficultyLabelText').textContent, /Défi/);
  assert.match(elements.get('backToMenuBtn').textContent, /menu principal/);
  assert.match(elements.get('settingsLanguageBtn').textContent, /English/, 'the toggle now offers the way back to English');

  elements.get('settingsLanguageBtn').dispatch('click');
  assert.equal(context.TinselI18n.getLanguage(), 'en');
  assert.match(elements.get('startBtn').textContent, /Start 5-Level Campaign/);
  assert.match(elements.get('settingsLanguageBtn').textContent, /Français/);
});

test('the language choice is remembered on the device and translated strings reach the canvas', () => {
  const stored = new Map();
  const { elements, context } = createContext('current');
  context.localStorage.getItem = key => (stored.has(key) ? stored.get(key) : null);
  context.localStorage.setItem = (key, value) => stored.set(key, String(value));

  elements.get('settingsBtn').dispatch('click');
  elements.get('settingsLanguageBtn').dispatch('click');
  assert.equal(stored.get('ttLanguage'), 'fr', 'the switch should persist like the wardrobe and best score do');
  assert.equal(context.TinselI18n.tr('hud.tree', { fullness: 73 }), '🎄 ARBRE : 73%');
  assert.equal(context.TinselI18n.tr('world.woof'), 'OUAF !');
  assert.equal(context.TinselI18n.getBiomeName({ id: 'metro' }), 'Metro Dig', 'biome names stay recognisable on the map');
  assert.equal(context.TinselI18n.translateEnglish('FELL IN TRENCH!'), 'TOMBÉ DANS LA TRANCHÉE !');
  assert.equal(context.TinselI18n.translateEnglish('Unknown hazard'), 'Unknown hazard', 'unknown text falls back to English');
});

test('companion names, descriptions and actions follow the wardrobe language switch', () => {
  const { elements, context } = createContext('current');
  context.cosmeticsStore.credit(25);
  elements.get('wardrobeBtn').dispatch('click');
  assert.equal(elements.get('companionSectionTitle').textContent, '🐾 Companion Pals');
  assert.equal(elements.get('wName-border-collie').textContent, 'Black & White Dog');

  context.TinselI18n.setLanguage('fr');
  assert.equal(elements.get('companionSectionTitle').textContent, '🐾 Petits compagnons');
  assert.match(elements.get('companionSectionHint').textContent, /trottine derrière vous/);
  assert.equal(elements.get('wName-border-collie').textContent, 'Chien noir et blanc');
  assert.equal(elements.get('wName-ginger-cat').textContent, 'Chat roux');
  assert.match(elements.get('wBlurb-ginger-cat').textContent, /rythme/);
  assert.equal(elements.get('wAct-border-collie').textContent, '✓ Vous suit');
  elements.get('wAct-ginger-cat').dispatch('click');
  assert.equal(elements.get('wAct-border-collie').textContent, 'Me suivre');
  assert.equal(elements.get('wAct-ginger-cat').textContent, '✓ Vous suit');

  context.TinselI18n.setLanguage('en');
  assert.equal(elements.get('wName-ginger-cat').textContent, 'Ginger Cat');
  assert.equal(elements.get('wAct-ginger-cat').textContent, '✓ Following');
});

test('every end screen offers a route back to the main menu', () => {
  const { elements, context } = createContext('current');

  // Pause
  elements.get('startBtn').dispatch('click');
  elements.get('pauseBtn').dispatch('click');
  assert.equal(elements.get('pauseOverlay').classList.contains('hidden'), false);
  elements.get('backToMenuBtn').dispatch('click');
  elements.get('runExitConfirmBtn').dispatch('click');
  assert.equal(context.__testState(), 'START');
  assert.equal(elements.get('startOverlay').classList.contains('hidden'), false);

  // Level gate
  elements.get('startBtn').dispatch('click');
  const levels = context.__testLevels;
  context.__testPlayer.x = levels[0].endX - context.__testPlayer.w + 1;
  context.__testUpdate(0);
  assert.equal(context.__testState(), 'LEVEL_COMPLETE');
  elements.get('levelCompleteMenuBtn').dispatch('click');
  elements.get('runExitConfirmBtn').dispatch('click');
  assert.equal(context.__testState(), 'START');
  assert.equal(elements.get('levelCompleteOverlay').classList.contains('hidden'), true);
  assert.equal(elements.get('startOverlay').classList.contains('hidden'), false);

  // Game over
  elements.get('startBtn').dispatch('click');
  vm.runInNewContext('applyTreeDamage(500, "Test Crash")', context);
  assert.equal(context.__testState(), 'GAMEOVER');
  elements.get('gameOverMenuBtn').dispatch('click');
  assert.equal(context.__testState(), 'START');
  assert.equal(elements.get('gameOverOverlay').classList.contains('hidden'), true);

  // Victory, during the homecoming finale and after the results appear
  elements.get('startBtn').dispatch('click');
  for (let level = 0; level < levels.length; level++) {
    context.__testPlayer.x = levels[level].endX - context.__testPlayer.w + 1;
    context.__testUpdate(0);
    if (level < levels.length - 1) elements.get('continueLevelBtn').dispatch('click');
  }
  assert.equal(context.__testState(), 'VICTORY');
  assert.equal(elements.get('victoryMenuBtn').classList.contains('hidden'), false, 'the finale itself can be left for the menu');
  elements.get('victoryMenuBtn').dispatch('click');
  assert.equal(context.__testState(), 'START');
  assert.equal(elements.get('victoryOverlay').classList.contains('hidden'), true);
  assert.equal(elements.get('pauseBtn').classList.contains('hidden'), true);

  elements.get('startBtn').dispatch('click');
  for (let level = 0; level < levels.length; level++) {
    context.__testPlayer.x = levels[level].endX - context.__testPlayer.w + 1;
    context.__testUpdate(0);
    if (level < levels.length - 1) elements.get('continueLevelBtn').dispatch('click');
  }
  elements.get('skipFinaleBtn').dispatch('click');
  elements.get('victoryMenuBtnFinale').dispatch('click');
  assert.equal(context.__testState(), 'START');
  assert.equal(elements.get('startOverlay').classList.contains('hidden'), false);

  // Wardrobe, which opens over the menu
  elements.get('wardrobeBtn').dispatch('click');
  assert.equal(elements.get('wardrobeOverlay').classList.contains('hidden'), false);
  elements.get('wardrobeMenuBtn').dispatch('click');
  assert.equal(elements.get('wardrobeOverlay').classList.contains('hidden'), true);
  assert.equal(elements.get('startOverlay').classList.contains('hidden'), false);
});

test('switching language keeps an open result screen in sync', () => {
  const { elements, context } = createContext('current');
  elements.get('startBtn').dispatch('click');
  const level = context.__testLevels[0];
  context.__testPlayer.x = level.endX - context.__testPlayer.w + 1;
  context.__testUpdate(0);
  assert.equal(context.__testState(), 'LEVEL_COMPLETE');
  assert.match(elements.get('levelCompleteTitle').textContent, /MARKET MILE CLEARED!/);
  assert.match(elements.get('levelCarryoverSummary').textContent, /Tree: 100%/);

  context.TinselI18n.setLanguage('fr');
  assert.match(elements.get('levelCompleteTitle').textContent, /TERMINÉ/);
  assert.match(elements.get('levelCarryoverSummary').textContent, /Arbre : 100%/);
  assert.match(elements.get('continueLevelBtn').textContent, /Continuer au niveau 2/);
  assert.equal(elements.get('levelCompleteMenuBtn').textContent, '⌂ Retour au menu principal');

  context.TinselI18n.setLanguage('en');
  assert.match(elements.get('levelCompleteTitle').textContent, /MARKET MILE CLEARED!/);
});

test('contextual rest quips are exposed in both languages', () => {
  const { context } = createContext('current');
  const categories = context.TinselI18n.getRestContextCategories();
  assert.deepEqual([...categories].sort(), ['frostbite', 'home', 'lowFullness', 'market', 'metro', 'oldtown', 'warden']);
  const countAll = lang => categories.reduce((sum, cat) => sum + context.TinselI18n.getRestContextQuips(cat).length, 0);

  assert.equal(countAll(), 50, 'English ships 50 contextual rest quips');
  assert.ok(context.TinselI18n.getRestContextQuips('warden').includes('Act casual.'));
  assert.equal(context.TinselI18n.getRestContextQuips('nope').length, 0, 'unknown categories fall back to an empty pool');

  context.TinselI18n.setLanguage('fr');
  assert.equal(countAll(), 50, 'French ships the same 50 contextual rest quips');
  assert.ok(context.TinselI18n.getRestContextQuips('warden')[0].length > 0);
  assert.ok(!context.TinselI18n.getRestContextQuips('warden').includes('Act casual.'), 'French warden lines are translated');
  assert.ok(context.TinselI18n.getRestContextQuips('home').includes('Personne n’a parlé de colline.'));
});
