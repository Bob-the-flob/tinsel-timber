'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { createContext } = require('./helpers');
for (const helperMode of ['current', 'missing', 'stale']) {
  test(`game boots, pauses, and collects baubles with ${helperMode} helper`, () => {
    const { elements, frameQueue, windowHandlers, context } = createContext(helperMode);
    assert.equal(frameQueue.length, 1, 'game loop should start');

    elements.get('startBtn').dispatch('click');
    vm.runInNewContext('window.__testBaubles = baubles;', context);
    assert.equal(elements.get('startOverlay').classList.contains('hidden'), true);
    assert.equal(elements.get('pauseBtn').classList.contains('hidden'), false);

    frameQueue.shift()(16.7);
    assert.equal(frameQueue.length, 1, 'a frame should render and schedule the next frame');

    elements.get('pauseBtn').dispatch('click');
    assert.equal(elements.get('pauseOverlay').classList.contains('hidden'), false);
    elements.get('resumeBtn').dispatch('click');
    assert.equal(elements.get('pauseOverlay').classList.contains('hidden'), true);

    for (const handler of windowHandlers.get('blur') || []) handler();
    assert.equal(elements.get('pauseOverlay').classList.contains('hidden'), false, 'losing focus should pause');
    elements.get('resumeBtn').dispatch('click');

    context.__testPlayer.x = 420;
    frameQueue.shift()(33.4);
    assert.equal(context.__testBaubles[0].collected, true, 'player should collect the first bauble without crashing');
    assert.equal(context.__testPlayer.baubleCombo, 1);
    assert.equal(typeof context.__testLogic.registerBaubleCombo, 'function');

    elements.get('pauseBtn').dispatch('click');
    elements.get('backToMenuBtn').dispatch('click');
  elements.get('runExitConfirmBtn').dispatch('click');
    assert.equal(elements.get('pauseOverlay').classList.contains('hidden'), true);
    assert.equal(elements.get('startOverlay').classList.contains('hidden'), false);
    assert.equal(elements.get('pauseBtn').classList.contains('hidden'), true);
    assert.equal(context.__testState(), 'START');
  });
}

test('campaign advances through all five levels and awards victory at home', () => {
  const { elements, context } = createContext('current');
  assert.equal(context.__testLevels.length, 5);

  elements.get('startBtn').dispatch('click');
  context.__testPlayer.treeFullness = 73;
  context.__testPlayer.collectedBaubles.push({ name: 'Ruby', main: '#ef4444', light: '#fca5a5', dark: '#991b1b' });

  for (let level = 0; level < context.__testLevels.length - 1; level++) {
    context.__testPlayer.x = context.__testLevels[level].endX - context.__testPlayer.w + 1;
    context.__testUpdate(0);
    assert.equal(context.__testState(), 'LEVEL_COMPLETE');
    assert.equal(elements.get('levelCompleteOverlay').classList.contains('hidden'), false);
    assert.match(elements.get('levelCompleteTitle').textContent, new RegExp(context.__testLevels[level].name.toUpperCase()));
    assert.match(elements.get('levelCarryoverSummary').textContent, /Tree: 73%/);

    elements.get('continueLevelBtn').dispatch('click');
    assert.equal(context.__testState(), 'PLAYING');
    assert.equal(context.__testLevelIndex(), level + 1);
    assert.equal(context.__testPlayer.treeFullness, 73, 'tree health should persist between levels');
    assert.equal(context.__testPlayer.collectedBaubles.length, 1, 'collected baubles should persist between levels');
  }

  context.__testPlayer.x = context.__testLevels[4].endX - context.__testPlayer.w + 1;
  context.__testUpdate(0);
  assert.equal(context.__testState(), 'VICTORY');
  assert.equal(elements.get('victoryOverlay').classList.contains('hidden'), false);
  assert.equal(elements.get('victoryTitle').textContent, 'ALL FIVE LEVELS CLEARED!');
  assert.equal(elements.get('finaleStage').classList.contains('hidden'), false, 'the homecoming should play first');
  assert.equal(elements.get('victoryResults').classList.contains('hidden'), true, 'the original score breakdown waits until the finale ends');
  assert.equal(elements.get('statFullnessPct').textContent, '73%');
  assert.equal(elements.get('statBaublesCnt').textContent, '1/75');

  for (let frame = 0; frame < 150; frame++) context.__testUpdateVictorySequence(0.05);
  assert.equal(context.__testVictoryState().lightsOn, true, 'the tree lights should switch on before the results');
  assert.equal(context.__testVictoryState().resultsShown, false);
  for (let frame = 0; frame < 30; frame++) context.__testUpdateVictorySequence(0.05);
  assert.equal(context.__testVictoryState().resultsShown, true);
  assert.equal(elements.get('finaleStage').classList.contains('hidden'), true);
  assert.equal(elements.get('victoryResults').classList.contains('hidden'), false);
});

test('a battered tree still gets every collected bauble in the homecoming and can skip to its score', () => {
  const { elements, context } = createContext('current');
  elements.get('generateLevelBtn').dispatch('click');
  context.__testPlayer.treeFullness = 5;
  context.__testPlayer.collectedBaubles = context.__testBaubles.map(bauble => bauble.color);

  const level = context.__testActiveLevels()[0];
  context.__testPlayer.x = level.endX - context.__testPlayer.w + 1;
  context.__testUpdate(0);

  assert.equal(context.__testVictoryState().fullness, 5);
  assert.equal(context.__testVictoryState().baubleCount, 75);
  assert.equal(elements.get('statFullnessPct').textContent, '5%');
  assert.equal(elements.get('statBaublesCnt').textContent, '75/75');
  assert.match(elements.get('finaleCaption').textContent, /carriers reach/i);

  elements.get('skipFinaleBtn').dispatch('click');
  assert.equal(context.__testVictoryState().lightsOn, true);
  assert.equal(context.__testVictoryState().resultsShown, true);
  assert.equal(elements.get('victoryResults').classList.contains('hidden'), false);
  assert.equal(elements.get('finaleStage').classList.contains('hidden'), true);
  assert.match(elements.get('victorySubtitle').textContent, /brought you home/);
});

test('seeded level generation is repeatable and blank seeds receive a random seed', () => {
  function startWithSeed(seed) {
    const game = createContext('current');
    game.elements.get('levelSeedInput').value = seed;
    game.elements.get('generateLevelBtn').dispatch('click');
    return game;
  }

  const first = startWithSeed('winter-route-42');
  const repeat = startWithSeed('winter-route-42');
  const different = startWithSeed('winter-route-43');

  assert.equal(first.context.__testRunMode(), 'seeded');
  assert.equal(first.context.__testSeed(), 'winter-route-42');
  assert.equal(first.context.__testActiveLevels().length, 1);
  assert.equal(first.context.__testLayout(), repeat.context.__testLayout(), 'matching seeds should produce identical layouts');
  assert.notEqual(first.context.__testLayout(), different.context.__testLayout(), 'different seeds should change the generated layout');
  assert.equal(first.context.__testBaubles.length, 75, 'five biome stretches contribute 15 baubles each');
  assert.equal(first.context.__testBiomeSegments().length, 5);

  const seededLevel = first.context.__testActiveLevels()[0];
  first.context.__testPlayer.x = seededLevel.endX - first.context.__testPlayer.w + 1;
  first.context.__testUpdate(0);
  assert.equal(first.context.__testState(), 'VICTORY');
  assert.equal(first.elements.get('victoryTitle').textContent, 'SEEDED LEVEL COMPLETE!');
  assert.match(first.elements.get('victorySubtitle').textContent, /winter-route-42/);

  first.elements.get('newSeededLevelBtn').dispatch('click');
  assert.equal(first.context.__testState(), 'PLAYING');
  assert.notEqual(first.context.__testSeed(), 'winter-route-42', 'the victory action should launch a new random seed');

  const random = startWithSeed('');
  assert.match(random.context.__testSeed(), /^FIR-[A-Z0-9]+$/);
  assert.equal(random.elements.get('levelSeedInput').value, random.context.__testSeed());
});
