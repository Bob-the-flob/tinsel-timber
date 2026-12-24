'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { createContext, html } = require('./helpers');

// A localStorage stand-in so completion tracking survives the whole test.
function fakeStorage() {
  const data = new Map();
  return {
    data,
    getItem: key => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => { data.set(key, String(value)); },
    removeItem: key => { data.delete(key); }
  };
}

function withStorage(context) {
  const storage = fakeStorage();
  context.localStorage = storage;
  return storage;
}

function startDailyRun(elements) {
  elements.get('dailyChallengeBtn').dispatch('click');
}

function finishDailyRun(context) {
  context.__testEarnAllFeats();
  const player = context.__testPlayer;
  player.x = context.__testActiveLevels()[0].endX - player.w + 1;
  context.__testUpdate(0);
}

test('start screen advertises the daily challenge and ships its module', () => {
  assert.match(html, /id="dailyChallengeBtn"/);
  assert.match(html, /id="dailyChallengeHint"/);
  assert.match(html, /id="victoryDailyNotice"/);
  assert.match(html, /js\/core\/daily-challenge\.js/);
});

test('the daily seed is the UTC date including the year', () => {
  const { context } = createContext('current');
  const seed = context.__testGetDailyChallengeSeed(new Date(Date.UTC(2026, 11, 20, 23, 59)));
  assert.equal(seed, '20/12/2026');
  // New Year's Eve just before the UTC reset still belongs to the old year.
  assert.equal(context.__testGetDailyChallengeSeed(new Date(Date.UTC(2026, 11, 31, 23, 30))), '31/12/2026');
  assert.equal(context.__testGetDailyChallengeSeed(new Date(Date.UTC(2027, 0, 1, 0, 0))), '01/01/2027');
});

test('the daily challenge runs the seeded route for today and records the run date', () => {
  const { context, elements } = createContext('current');
  elements.get('dailyChallengeBtn').dispatch('click');

  const today = context.__testGetDailyChallengeSeed(new Date());
  assert.equal(context.__testRunMode(), 'seeded');
  assert.equal(context.__testSeed(), today);
  assert.equal(context.__testDailyDate(), today);
  assert.equal(context.__testActiveLevels().length, 1);
  assert.equal(context.__testState() !== 'START', true, 'the run should have started');

  // A plain seeded run must not be labelled as the daily challenge.
  elements.get('pauseBtn').dispatch('click');
  elements.get('backToMenuBtn').dispatch('click');
  elements.get('runExitConfirmBtn').dispatch('click');
  elements.get('generateLevelBtn').dispatch('click');
  assert.equal(context.__testDailyDate(), '');
});

test('the daily run keeps the date it started on even after midnight', () => {
  const { context, elements } = createContext('current');
  elements.get('dailyChallengeBtn').dispatch('click');
  const startedOn = context.__testDailyDate();

  // Restarting mid-run re-uses the captured date instead of re-reading the
  // clock, so a run that crosses midnight still counts for its start day.
  elements.get('pauseBtn').dispatch('click');
  elements.get('restartPausedBtn').dispatch('click');
  elements.get('runExitConfirmBtn').dispatch('click');
  assert.equal(context.__testDailyDate(), startedOn);
  assert.equal(context.__testSeed(), startedOn);
  assert.equal(context.__testState() !== 'START', true);
});

test('finishing the daily route pays a once-a-day jar bonus and remembers it', () => {
  const { context, elements } = createContext('current');
  const storage = withStorage(context);
  startDailyRun(elements);
  const today = context.__testDailyDate();
  context.__testPlayer.collectedBaubles.push({ name: 'Ruby', main: '#ef4444', light: '#fca5a5', dark: '#991b1b' });

  finishDailyRun(context);

  assert.equal(context.__testState(), 'VICTORY');
  // One collected bauble (1) plus the 10-bauble daily bonus.
  assert.equal(context.cosmeticsStore.getBank(), 11);
  assert.equal(storage.getItem('ttDailyChallengeV1'), today);
  assert.equal(context.__testIsDailyCompleted(today), true);
  assert.match(elements.get('victoryTitle').textContent, /DAILY CHALLENGE COMPLETE/);
  assert.match(elements.get('victorySubtitle').textContent, new RegExp(today.replace(/\//g, '\\/')));
  assert.match(elements.get('victoryDailyNotice').textContent, /Daily challenge bonus: \+10/);
  assert.equal(elements.get('victoryDailyNotice').classList.contains('hidden'), false);
  assert.match(elements.get('dailyChallengeBtn').textContent, /done/);
});

test('replaying the daily route keeps the bonus out of reach but still lets you finish', () => {
  const { context, elements } = createContext('current');
  withStorage(context);
  startDailyRun(elements);
  const today = context.__testDailyDate();

  finishDailyRun(context);
  const bankAfterFirstClear = context.cosmeticsStore.getBank();

  // Back to the menu and run the same daily route again.
  elements.get('victoryMenuBtn').dispatch('click');
  startDailyRun(elements);
  assert.equal(context.__testDailyDate(), today, 'the replay is still the same daily route');
  finishDailyRun(context);

  assert.equal(context.__testState(), 'VICTORY');
  assert.equal(context.cosmeticsStore.getBank(), bankAfterFirstClear, 'no second bonus');
  assert.match(elements.get('victoryDailyNotice').textContent, /already claimed/);
});

test('a lost daily run does not claim the completion bonus', () => {
  const { context, elements } = createContext('current');
  const storage = withStorage(context);
  elements.get('dailyChallengeBtn').dispatch('click');

  context.__testPlayer.collectedBaubles.push({ name: 'Ruby', main: '#ef4444', light: '#fca5a5', dark: '#991b1b' });
  context.__testPlayer.shieldCharges = 0; // some daily effects start the run with shields
  vm.runInNewContext('applyTreeDamage(500, "Test Crash")', context);

  assert.equal(context.__testState(), 'GAMEOVER');
  assert.equal(context.cosmeticsStore.getBank(), 1, 'only the collected bauble is banked');
  assert.equal(storage.getItem('ttDailyChallengeV1'), null);
  assert.equal(context.__testIsDailyCompleted(context.__testDailyDate()), false);
});

test('share text and card label the daily seed as a dated daily challenge', () => {
  const { context } = createContext('current');
  context.location = { href: 'https://example.test/tinsel-timber' };
  context.__testSetShareState({
    mode: 'seeded',
    seed: '20/12/2026',
    dailyDate: '20/12/2026',
    difficulty: 'Normal'
  });
  const data = context.__testVictoryShareData();

  assert.equal(data.isDaily, true);
  assert.equal(data.seedLabel, '20/12/2026 daily challenge');
  assert.ok(data.text.includes('Seed: 20/12/2026 daily challenge'));
  assert.match(data.text, /daily challenge/i);
  assert.doesNotMatch(data.text, /same seed: 20\/12\/2026!/);
});
