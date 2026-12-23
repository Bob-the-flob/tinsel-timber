'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createContext, html } = require('./helpers');

function layoutFor(difficulty, seed, helperMode = 'current') {
  const game = createContext(helperMode);
  game.elements.get('difficultySelect').value = difficulty;
  if (seed === null) {
    game.elements.get('startBtn').dispatch('click');
  } else {
    game.elements.get('levelSeedInput').value = seed;
    game.elements.get('generateLevelBtn').dispatch('click');
  }
  return { ...game, layout: JSON.parse(game.context.__testLayout()) };
}

test('nightfall (internal key nightmare) is offered in the picker and labelled in both languages', () => {
  assert.match(html, /id="difficultyNightmare" value="nightmare"/);
  const { elements, context } = createContext('current');
  assert.match(elements.get('difficultyNightmare').textContent, /Nightfall.*1\.6.*half the cocoa & shields/);
  context.TinselI18n.setLanguage('fr');
  assert.match(elements.get('difficultyNightmare').textContent, /Tombée de la nuit.*×1,6.*cacao et boucliers/);
  context.TinselI18n.setLanguage('en');
  assert.match(elements.get('difficultyNightmare').textContent, /Nightfall/);
});

test('easy, normal and hard keep the baseline 4 cocoa and 6 shields per stretch', () => {
  for (const difficulty of ['easy', 'normal', 'hard']) {
    const { layout } = layoutFor(difficulty, 'winter-route-42');
    assert.equal(layout.cocoaStands.length, 20, `${difficulty}: 4 cocoa x 5 stretches`);
    assert.equal(layout.shieldPickups.length, 31, `${difficulty}: 6 shields x 5 stretches + finale hill shield`);
    assert.equal(layout.baubles.length, 75, `${difficulty}: bauble count unchanged`);
  }
  // Hard placement is identical to Normal for the same seed.
  assert.equal(
    layoutFor('hard', 'winter-route-42').layout.cocoaStands.length,
    layoutFor('normal', 'winter-route-42').layout.cocoaStands.length
  );
  assert.deepEqual(
    layoutFor('hard', 'winter-route-42').layout,
    layoutFor('normal', 'winter-route-42').layout,
    'Hard layout must be unchanged from Normal (only damage differs)'
  );
});

test('nightmare halves cocoa and shields per stretch but keeps baubles and the hill shield', () => {
  const { layout } = layoutFor('nightmare', 'winter-route-42');
  assert.equal(layout.cocoaStands.length, 10, 'nightmare: 2 cocoa x 5 stretches (scaled, not removed)');
  assert.equal(layout.shieldPickups.length, 16, 'nightmare: 3 shields x 5 stretches + finale hill shield');
  assert.equal(layout.baubles.length, 75, 'nightmare: bauble count unchanged so the mode stays equally rewarding');
  assert.ok(layout.cocoaStands.length > 0 && layout.shieldPickups.length > 0, 'recovery and protection still exist');
  // Campaign totals: max cocoa heal 10 x 15% = 150% (vs 300% baseline) and
  // 16 shield charges (vs 31) carry between levels, so scarcity compounds.
  assert.equal(layout.cocoaStands.length * 15, 150);
});

test('nightmare campaign runs also scale recovery (carryover compounds over five levels)', () => {
  const { layout } = layoutFor('nightmare', null);
  assert.equal(layout.cocoaStands.length, 10);
  assert.equal(layout.shieldPickups.length, 16);
  assert.equal(layout.baubles.length, 75);
});

test('nightmare spots are a deterministic subset of the baseline layout for the same seed', () => {
  const normal = layoutFor('normal', 'winter-route-42').layout;
  const nightmare = layoutFor('nightmare', 'winter-route-42').layout;

  const normalCocoaX = new Set(normal.cocoaStands.map(s => s.x));
  for (const stand of nightmare.cocoaStands) {
    assert.ok(normalCocoaX.has(stand.x), 'every nightmare cocoa stand sits on a baseline stand spot');
  }
  const normalShieldX = new Set(normal.shieldPickups.map(s => s.x));
  for (const pickup of nightmare.shieldPickups) {
    assert.ok(normalShieldX.has(pickup.x), 'every nightmare shield star sits on a baseline shield spot');
  }
  // Baubles (and every other generated entity) are untouched by the scaling:
  // the RNG stream is preserved, so the reward route is identical.
  assert.deepEqual(nightmare.baubles, normal.baubles, 'bauble positions unchanged on Nightmare');
  assert.deepEqual(nightmare.trenches, normal.trenches, 'hazard layout unchanged on Nightmare');
  assert.deepEqual(nightmare.platforms, normal.platforms, 'platform layout unchanged on Nightmare');
});

test('seeded and daily nightmare layouts are deterministic', () => {
  const first = layoutFor('nightmare', 'winter-route-42');
  const repeat = layoutFor('nightmare', 'winter-route-42');
  const different = layoutFor('nightmare', 'winter-route-43');
  assert.deepEqual(first.layout, repeat.layout, 'same seed + Nightmare replays the same layout');
  assert.notDeepEqual(first.layout, different.layout, 'a different seed changes the Nightmare layout');

  // Daily challenge is a seeded run with the UTC-date seed: same date seed
  // at Nightmare must also replay identically.
  const dailyA = createContext('current');
  dailyA.elements.get('difficultySelect').value = 'nightmare';
  dailyA.elements.get('levelSeedInput').value = '20/12/2026';
  dailyA.elements.get('generateLevelBtn').dispatch('click');
  const dailyB = createContext('current');
  dailyB.elements.get('difficultySelect').value = 'nightmare';
  dailyB.elements.get('levelSeedInput').value = '20/12/2026';
  dailyB.elements.get('generateLevelBtn').dispatch('click');
  assert.equal(dailyA.context.__testLayout(), dailyB.context.__testLayout(), 'daily-date seed replays the same Nightmare layout');
  assert.equal(JSON.parse(dailyA.context.__testLayout()).cocoaStands.length, 10);
});

test('nightfall damage flows through a run and is named on the pause screen', () => {
  const { elements, context } = createContext('current');
  elements.get('difficultySelect').value = 'nightmare';
  elements.get('startBtn').dispatch('click');
  elements.get('pauseBtn').dispatch('click');
  assert.match(elements.get('pauseSummary').textContent, /Nightfall/);
  context.TinselI18n.setLanguage('fr');
  assert.match(elements.get('pauseSummary').textContent, /Tombée de la nuit/);
});

test('in-game hazard damage is scaled 1.6x on Nightfall and shields still absorb one hit', () => {
  const vm = require('node:vm');
  for (const [difficulty, expectedDrop] of [['easy', 14], ['normal', 20], ['hard', 27], ['nightmare', 32]]) {
    const { elements, context } = createContext('current');
    elements.get('difficultySelect').value = difficulty;
    elements.get('startBtn').dispatch('click');
    const player = context.__testPlayer;
    player.treeFullness = 100;
    player.invulnTimer = 0;
    player.shieldCharges = 0;
    vm.runInNewContext('applyTreeDamage(20, "Test Crash")', context);
    assert.equal(player.treeFullness, 100 - expectedDrop, `${difficulty}: 20 base damage should drop ${expectedDrop}`);
  }

  // A shield star still blocks the (larger) Nightmare hit entirely.
  const { elements, context } = createContext('current');
  elements.get('difficultySelect').value = 'nightmare';
  elements.get('startBtn').dispatch('click');
  const player = context.__testPlayer;
  player.treeFullness = 100;
  player.invulnTimer = 0;
  player.shieldCharges = 1;
  vm.runInNewContext('applyTreeDamage(28, "Test Crash")', context);
  assert.equal(player.treeFullness, 100, 'shield absorbs the Nightmare hit');
  assert.equal(player.shieldCharges, 0, 'shield is consumed');
});

test('tuning: Nightmare mistake budget per campaign is roughly half of Hard', () => {
  // Analytic tuning check from the shipped numbers: average hazard hit is
  // ~18 base. Hard: 6 shields + 4 cocoa (60 heal) per level can absorb
  // ~6 + 60/24 ≈ 8 hits/level. Nightmare: 3 shields + 2 cocoa (30 heal)
  // absorbs ~3 + 30/29 ≈ 4 hits/level — tougher, but a clean run that
  // avoids hazards needs no recovery at all, so it stays beatable.
  const { getDifficulty, scaleDamage, getRecoveryCounts } = require('../game-logic.js');
  const hard = getDifficulty('hard');
  const nightmare = getDifficulty('nightmare');
  const avgBase = 18;
  const hardBudget = getRecoveryCounts(hard).shieldStarsPerSegment
    + (getRecoveryCounts(hard).cocoaStandsPerSegment * 15) / scaleDamage(avgBase, hard);
  const nightmareBudget = getRecoveryCounts(nightmare).shieldStarsPerSegment
    + (getRecoveryCounts(nightmare).cocoaStandsPerSegment * 15) / scaleDamage(avgBase, nightmare);
  assert.ok(hardBudget > 7 && hardBudget < 9, `Hard budget ~8 hits/level (got ${hardBudget.toFixed(2)})`);
  assert.ok(nightmareBudget > 3.5 && nightmareBudget < 4.5, `Nightmare budget ~4 hits/level (got ${nightmareBudget.toFixed(2)})`);
  assert.ok(nightmareBudget < hardBudget * 0.6, 'Nightmare absorbs markedly fewer mistakes than Hard');
  // Hits to strip a full tree with no recovery at all:
  assert.equal(Math.ceil(100 / scaleDamage(18, nightmare)), 4, 'four trench hits strip a Nightmare tree');
  assert.equal(Math.ceil(100 / scaleDamage(18, hard)), 5, 'five trench hits strip a Hard tree');
});

test('nightmare still works without the standalone helper script (fallback difficulties)', () => {
  const { layout } = layoutFor('nightmare', 'winter-route-42', 'missing');
  assert.equal(layout.cocoaStands.length, 10, 'fallback helper also scales Nightmare recovery');
  assert.equal(layout.shieldPickups.length, 16);
  assert.equal(layout.baubles.length, 75);
});
