'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { createContext } = require('./helpers');

const BASE = 'https://example.test/tinsel-timber/';
const run = (context, code) => vm.runInNewContext(code, context, { timeout: 20000 });
const json = (context, code) => JSON.parse(run(context, `JSON.stringify(${code})`));
const isShown = (elements, id) => !elements.get(id).classList.contains('hidden');

// Opens the custom screen and picks these effects.
function open(effects, { route = 'campaign', seed = '', difficulty = 'normal', saved } = {}) {
  const game = createContext('current', saved);
  const { elements } = game;
  elements.get('difficultySelect').value = difficulty;
  elements.get('customBtn').dispatch('click');
  elements.get('customRouteSelect').value = route;
  elements.get('customRouteSelect').dispatch('change');
  elements.get('customSeedInput').value = seed;
  for (const id of effects) elements.get(`effectToggle-${id}`).dispatch('change');
  return game;
}

test('the custom screen allows five effects and never two opposites', () => {
  const { context, elements } = open([]);
  const toggle = id => elements.get(`effectToggle-${id}`);
  assert.equal(isShown(elements, 'startOverlay'), false);
  assert.equal(elements.get('customPlayBtn').disabled, true);

  toggle('heavy').dispatch('change');
  assert.equal(elements.get('customPlayBtn').disabled, false);
  assert.equal(toggle('lowgrav').disabled, true);
  assert.match(elements.get('effectText-lowgrav').textContent, /Heavy tree/);

  for (const id of ['dogs', 'wind', 'glass', 'hidden']) toggle(id).dispatch('change');
  assert.match(elements.get('customCount').textContent, /5 \/ 5/);
  assert.equal(toggle('ice').disabled, true);
  assert.equal(toggle('dogs').disabled, false, 'a picked effect can be taken off');
  toggle('dogs').dispatch('change');
  assert.equal(toggle('ice').disabled, false);

  elements.get('customCloseBtn').dispatch('click');
  assert.equal(isShown(elements, 'startOverlay'), true);
  assert.equal(context.__testState(), 'START');
});

test('custom runs change no record, progress, hint or jar, however they end', () => {
  for (const route of ['campaign', 'seeded']) {
    const { context, elements } = open(['dogs', 'golden'], { route, seed: 'friends' });
    const before = json(context, '({ ...bestScores, campaignLevelsCleared })');
    elements.get('customPlayBtn').dispatch('click');
    assert.equal(context.__testRunMode(), route);
    assert.equal(context.__testState(), 'PLAYING');

    run(context, 'player.collectedBaubles.push(BAUBLE_COLORS[0], BAUBLE_COLORS[1]); player.treeFullness = 40;');
    elements.get('pauseBtn').dispatch('click');
    assert.match(elements.get('pauseSummary').textContent, /Custom challenge/);
    assert.match(elements.get('pauseEffects').textContent, /Dog day.*\n.*Golden baubles/);
    elements.get('restartPausedBtn').dispatch('click');
    assert.doesNotMatch(elements.get('runExitText').textContent, /bauble/);
    elements.get('runExitConfirmBtn').dispatch('click');
    assert.deepEqual(json(context, 'activeEffects'), ['dogs', 'golden'], 'a restart keeps the effects');

    run(context, 'player.collectedBaubles.push(BAUBLE_COLORS[0]); triggerVictory();');
    assert.equal(context.cosmeticsStore.getBank(), 0);
    assert.match(elements.get('victoryTitle').textContent, /CUSTOM CHALLENGE/);
    assert.match(elements.get('victoryBankSummary').textContent, /no records/);
    assert.equal(isShown(elements, 'statBestRow'), false);
    assert.equal(isShown(elements, 'newRecordNotice'), false);
    assert.equal(isShown(elements, 'newSeededLevelBtn'), false);
    elements.get('playAgainBtn').dispatch('click');
    assert.equal(run(context, 'activeCustom'), true);

    run(context, 'player.collectedBaubles.push(BAUBLE_COLORS[0]); triggerGameOver("RUNAWAY SLEDGE!");');
    assert.equal(context.cosmeticsStore.getBank(), 0);
    assert.deepEqual(json(context, '({ ...bestScores, campaignLevelsCleared })'), before);
    assert.equal(context.localStorage.getItem('ttTutorialV1'), null);

    // The next normal run is back to usual.
    elements.get('gameOverMenuBtn').dispatch('click');
    elements.get('startBtn').dispatch('click');
    assert.deepEqual(json(context, '[activeCustom, activeEffects]'), [false, []]);
  }
});

test('a sent challenge opens with the same route, difficulty and effects', async () => {
  for (const route of ['campaign', 'seeded']) {
    const { context, elements } = open(['swap', 'icicles'], { route, difficulty: 'hard' });
    let copied = '';
    context.navigator.clipboard = { writeText: async text => { copied = text; } };
    elements.get('customShareBtn').dispatch('click');
    await new Promise(resolve => setImmediate(resolve));
    assert.match(elements.get('customShareStatus').textContent, /copied/);
    const seed = elements.get('customSeedInput').value;
    assert.equal(Boolean(seed), route === 'seeded', 'a blank seed is replaced by the one that was sent');

    const friend = createContext('current', {}, copied.split('\n').pop());
    assert.match(friend.elements.get('challengeRun').textContent, /Custom challenge/);
    assert.match(friend.elements.get('challengeEffects').textContent, /Swapped controls.*\n.*Icicle alert/);
    assert.equal(isShown(friend.elements, 'challengeScore'), false, 'there is no score to beat yet');
    friend.elements.get('challengePlayBtn').dispatch('click');
    assert.deepEqual(json(friend.context, '[runMode, activeSeed, activeCustom, activeEffects]'),
      [route, seed, true, ['swap', 'icicles']]);
    assert.equal(friend.context.__testDifficulty(), 'hard');
  }
});

test('the end screen shares the effects with the score', () => {
  const { context, elements } = open(['magnet', 'sprint'], { route: 'seeded', seed: 'abc' });
  elements.get('customPlayBtn').dispatch('click');
  const { text, shareUrl } = context.__testVictoryShareData();
  assert.match(text, /Seed: Custom challenge \(abc\)/);
  assert.match(text, /Effects: .*Bauble magnet · .*Sprint/);
  assert.match(shareUrl, /\?seed=abc&effects=magnet\.sprint&difficulty=normal&score=\d+$/);
});

test('links with effects nobody could pick open the title screen', () => {
  for (const effects of ['', 'nope', 'constructor', '__proto__', 'dogs.dogs', 'lowgrav.heavy', 'dogs.', 'dogs,wind',
    'dogs.wind.ice.glass.hidden.swap']) {
    const { elements } = createContext('current', {}, `${BASE}?campaign=1&effects=${effects}`);
    assert.equal(isShown(elements, 'startOverlay'), true, effects);
  }
  // A daily link always has the effect of its day.
  const { context, elements } = createContext('current', {}, `${BASE}?daily=2026-12-20&effects=glass`);
  elements.get('challengePlayBtn').dispatch('click');
  assert.deepEqual(json(context, '[activeCustom, activeEffects]'), [false, []]);
});
