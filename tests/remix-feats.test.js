'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { createContext, html } = require('./helpers');

const run = (context, code) => vm.runInNewContext(code, context, { timeout: 20000 });
const json = (context, code) => JSON.parse(run(context, `JSON.stringify(${code})`));
const isShown = (elements, id) => !elements.get(id).classList.contains('hidden');

// Teleport through every level of the current run, as the boot tests do.
function playToVictory(context, elements) {
  const levels = json(context, 'activeLevels.map(level => level.endX)');
  levels.forEach((endX, level) => {
    run(context, `player.x = ${endX} - player.w + 1`);
    context.__testUpdate(0);
    if (level < levels.length - 1) elements.get('continueLevelBtn').dispatch('click');
  });
  assert.equal(context.__testState(), 'VICTORY');
}

function startRemix(context, elements, seed) {
  elements.get('levelSeedInput').value = seed;
  elements.get('remixBtn').dispatch('click');
}

const CLASSIC_ORDER = ['market', 'oldtown', 'metro', 'frostbite', 'home'];

test('a remix campaign is five gated levels over the seeded route for its seed', () => {
  const { context, elements } = createContext('current');
  startRemix(context, elements, 'remix-test-seed');

  assert.equal(context.__testRunMode(), 'campaign');
  assert.equal(context.__testSeed(), 'remix-test-seed');
  assert.equal(run(context, 'isRemixRun()'), true);
  const levels = json(context, 'activeLevels.map(level => level.biomeId)');
  assert.equal(levels.length, 5);
  assert.equal(levels[4], 'home', 'the Home Stretch still finishes the route');
  assert.deepEqual([...levels.slice(0, 4)].sort(), ['frostbite', 'market', 'metro', 'oldtown']);
  // The remix route is exactly the seeded plan for the same seed: one seed,
  // one world, whether it is played as a seeded level or a remix campaign.
  assert.deepEqual([...levels], [...context.__testPlanSeeded('remix-test-seed').map(seg => seg.biomeId)]);

  // The same seed rebuilds the same world; another seed shuffles it again.
  const again = createContext('current');
  startRemix(again.context, again.elements, 'remix-test-seed');
  assert.equal(again.context.__testLayout(), context.__testLayout());
  const orders = new Set([levels.join(',')]);
  for (const seed of ['remix-a', 'remix-b', 'remix-c', 'remix-d', 'remix-e']) {
    const other = createContext('current');
    startRemix(other.context, other.elements, seed);
    orders.add(json(other.context, 'activeLevels.map(level => level.biomeId)').join(','));
  }
  assert.ok(orders.size > 1, 'different remix seeds give different orders');

  // The classic campaign is untouched: no seed, the fixed order.
  const classic = createContext('current');
  classic.elements.get('startBtn').dispatch('click');
  assert.deepEqual(json(classic.context, 'activeLevels.map(level => level.biomeId)'), CLASSIC_ORDER);
  assert.equal(run(classic.context, 'isRemixRun()'), false);
  assert.equal(classic.context.__testSeed(), '');
});

test('a blank remix seed is generated, shown in the seed box, and kept on restart', () => {
  const { context, elements } = createContext('current');
  startRemix(context, elements, '');
  assert.match(context.__testSeed(), /^FIR-[A-Z0-9]+$/);
  assert.equal(elements.get('levelSeedInput').value, context.__testSeed());

  run(context, 'player.treeFullness = 73');
  run(context, `player.x = activeLevels[0].endX - player.w + 1`);
  context.__testUpdate(0);
  assert.equal(context.__testState(), 'LEVEL_COMPLETE');
  elements.get('continueLevelBtn').dispatch('click');
  assert.equal(context.__testPlayer.treeFullness, 73, 'remix levels carry the tree over like the campaign');

  elements.get('pauseBtn').dispatch('click');
  assert.match(elements.get('pauseSummary').textContent, new RegExp(context.__testSeed()));
  elements.get('restartPausedBtn').dispatch('click');
  elements.get('runExitConfirmBtn').dispatch('click');
  assert.equal(context.__testState(), 'PLAYING');
  assert.equal(context.__testSeed(), elements.get('levelSeedInput').value);
  assert.equal(run(context, 'isRemixRun()'), true);
  assert.equal(json(context, 'levelIndex'), 0);
});

test('a remix victory scores as a remix and does not tick the classic roadmap', () => {
  const { context, elements } = createContext('current');
  startRemix(context, elements, 'remix-score-seed');
  playToVictory(context, elements);

  assert.ok(run(context, 'bestScores.remix') > 0);
  assert.equal(run(context, 'bestScores.campaign'), 0, 'a remix is not comparable with the classic route');
  assert.equal(run(context, 'campaignLevelsCleared'), 0, 'the roadmap describes the classic order only');
  assert.match(elements.get('victorySubtitle').textContent, /Remix seed remix-score-seed/);
  assert.match(elements.get('startBestScore').textContent, /Remix/);
});

test('hiding the campaign hides the remix button too', () => {
  const { context, elements } = createContext('current');
  run(context, "setPreference('hideCampaign', true)");
  assert.equal(elements.get('remixBtn').classList.contains('hidden'), true);
  assert.equal(elements.get('startBtn').classList.contains('hidden'), true);
  run(context, "setPreference('hideCampaign', false)");
  assert.equal(elements.get('remixBtn').classList.contains('hidden'), false);
});

test('remix share links round-trip and play as a remix campaign', () => {
  const { context } = createContext('current');
  const url = run(context, "buildRunUrl({ mode: 'remix', seed: 'abc-123', effects: [], difficulty: 'hard', score: 123 })");
  assert.match(url, /\?remix=abc-123&difficulty=hard&score=123$/);
  assert.deepEqual(json(context, `parseRunShareUrl(${JSON.stringify(url)})`), {
    mode: 'remix', seed: 'abc-123', effects: [], difficulty: 'hard', score: 123
  });
  assert.equal(run(context, "parseRunShareUrl('https://example.test/?remix=')"), null);
  assert.equal(run(context, `parseRunShareUrl('https://example.test/?remix=${'x'.repeat(33)}')`), null);

  const opened = createContext('current', {}, 'https://example.test/tinsel-timber/?remix=abc-123&difficulty=hard');
  assert.equal(isShown(opened.elements, 'challengeOverlay'), true);
  assert.match(opened.elements.get('challengeRun').textContent, /Remix campaign: abc-123/);
  opened.elements.get('challengePlayBtn').dispatch('click');
  assert.equal(opened.context.__testRunMode(), 'campaign');
  assert.equal(opened.context.__testSeed(), 'abc-123');
  assert.equal(run(opened.context, 'isRemixRun()'), true);
  assert.equal(opened.context.__testDifficulty(), 'hard');
});

test('feats pay baubles into the jar once, with a line on the victory screen', () => {
  const { context, elements } = createContext('current');
  const qualify = () => {
    run(context, 'player.treeFullness = 90');
    run(context, 'for (let i = 0; i < 60; i++) player.collectedBaubles.push(BAUBLE_COLORS[0])');
    run(context, 'player.maxBaubleCombo = 10');
  };

  elements.get('startBtn').dispatch('click');
  qualify();
  playToVictory(context, elements);

  assert.deepEqual(json(context, 'featsEarned').sort(), ['bauble60', 'homeSafe', 'streak10', 'untouched']);
  // 60 banked baubles plus feats: 10 + 15 + 15 + 25.
  assert.equal(context.cosmeticsStore.getBank(), 60 + 65);
  assert.match(elements.get('victoryFeats').textContent, /Safe & sound/);
  assert.match(elements.get('victoryFeats').textContent, /Untouched/);
  assert.equal(isShown(elements, 'victoryFeats'), true);
  assert.match(elements.get('featsBtn').textContent, /Feats · 4\/7/);
  assert.deepEqual(JSON.parse(run(context, "readSaved('ttFeatsV1')")).sort(),
    ['bauble60', 'homeSafe', 'streak10', 'untouched']);

  // The same qualifying run again pays only the banked baubles, no second feat payout.
  elements.get('victoryMenuBtn').dispatch('click');
  elements.get('startBtn').dispatch('click');
  qualify();
  playToVictory(context, elements);
  assert.equal(context.cosmeticsStore.getBank(), 60 + 65 + 60, 'feats are one-time');
  assert.equal(isShown(elements, 'victoryFeats'), false);
});

test('night owl and golden star feats need their qualifying finishes', () => {
  const { context, elements } = createContext('current');
  elements.get('difficultySelect').value = 'nightmare';
  elements.get('startBtn').dispatch('click');
  run(context, 'player.collectedBaubles = baubles.map(bauble => bauble.color)');
  playToVictory(context, elements);

  const earned = json(context, 'featsEarned');
  assert.ok(earned.includes('nightOwl'), 'a Nightfall finish earns Night owl');
  assert.ok(earned.includes('goldenStar'), 'a perfect tree with every bauble earns Golden star');
  assert.ok(earned.includes('untouched'), 'teleporting home took no hits');
});

test('losing with a full haul earns So close, and custom challenges earn no feats', () => {
  const lost = createContext('current');
  lost.elements.get('startBtn').dispatch('click');
  run(lost.context, 'for (let i = 0; i < 40; i++) player.collectedBaubles.push(BAUBLE_COLORS[0])');
  run(lost.context, 'player.shieldCharges = 0; player.invulnTimer = 0; applyTreeDamage(500, "Test Crash")');
  assert.equal(lost.context.__testState(), 'GAMEOVER');
  assert.deepEqual(json(lost.context, 'featsEarned'), ['bank40']);
  assert.equal(lost.context.cosmeticsStore.getBank(), 40 + 10);
  assert.match(lost.elements.get('gameOverFeats').textContent, /So close/);
  assert.equal(isShown(lost.elements, 'gameOverFeats'), true);

  const custom = createContext('current');
  run(custom.context, "startRun({ mode: 'seeded', seed: 'feat-custom', effects: ['golden'] })");
  run(custom.context, 'for (let i = 0; i < 60; i++) player.collectedBaubles.push(BAUBLE_COLORS[0])');
  run(custom.context, 'player.maxBaubleCombo = 10');
  run(custom.context, 'player.x = activeLevels[0].endX - player.w + 1');
  custom.context.__testUpdate(0);
  assert.equal(custom.context.__testState(), 'VICTORY');
  assert.deepEqual(json(custom.context, 'featsEarned'), [], 'custom runs bank nothing, feats included');
  assert.equal(custom.context.cosmeticsStore.getBank(), 0);
});

test('the feats screen lists every feat with its reward and follows the language', () => {
  const saved = { ttFeatsV1: JSON.stringify(['homeSafe', 'bank40']) };
  const { context, elements } = createContext('current', saved);
  assert.match(elements.get('featsBtn').textContent, /Feats · 2\/7/);

  const featIds = json(context, 'FEAT_DEFINITIONS.map(feat => feat.id)');
  assert.equal(featIds.length, 7);
  for (const id of featIds) {
    assert.match(html, new RegExp(`id="featName-${id}"`), `${id} needs its row on the page`);
    assert.match(html, new RegExp(`id="featText-${id}"`));
    assert.match(html, new RegExp(`id="featState-${id}"`));
  }

  elements.get('featsBtn').dispatch('click');
  assert.equal(isShown(elements, 'featsOverlay'), true);
  assert.equal(elements.get('featName-homeSafe').textContent, '🌲 Safe & sound');
  assert.equal(elements.get('featState-homeSafe').textContent, '✓ Done');
  assert.equal(elements.get('featState-untouched').textContent, '+25 🔮');
  assert.match(elements.get('featText-nightOwl').textContent, /Nightfall or Midnight/);

  context.TinselI18n.setLanguage('fr');
  assert.equal(elements.get('featsTitle').textContent, '🏅 DÉFIS');
  assert.equal(elements.get('featName-homeSafe').textContent, '🌲 Sain et sauf');
  assert.match(elements.get('featsBtn').textContent, /Défis · 2\/7/);
});

test('escape closes the feats screen back to the title screen', () => {
  const { context, elements, windowHandlers } = createContext('current');
  elements.get('featsBtn').dispatch('click');
  assert.equal(isShown(elements, 'featsOverlay'), true);
  for (const handler of windowHandlers.get('keydown') || []) {
    handler({ code: 'Escape', key: 'Escape', repeat: false, target: {}, preventDefault() {} });
  }
  assert.equal(isShown(elements, 'featsOverlay'), false);
  assert.equal(isShown(elements, 'startOverlay'), true);
});

test('every remix and feat string exists in both languages', () => {
  const { context } = createContext('current');
  const keys = [
    'start.remixBtn', 'start.featsBtn', 'start.best.remix', 'pause.levelRemix',
    'danger.market', 'levelComplete.remixNext', 'victory.subtitleRemix',
    'victory.statBest.remix', 'challenge.remix', 'challenge.customRemix',
    'share.remixSeed', 'share.challengeRemix',
    'feats.title', 'feats.hint', 'feats.closeBtn', 'feats.earned', 'feats.done', 'feats.reward'
  ];
  for (const feat of json(context, 'FEAT_DEFINITIONS')) {
    keys.push(`feats.${feat.id}.name`, `feats.${feat.id}.text`);
  }
  for (const language of ['en', 'fr']) {
    context.TinselI18n.setLanguage(language);
    for (const key of keys) assert.notEqual(context.TinselI18n.tr(key), key, `${key} (${language})`);
  }
});
