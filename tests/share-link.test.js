'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { createContext } = require('./helpers');

const BASE = 'https://example.test/tinsel-timber/';
const open = (query, saved) => createContext('current', saved, BASE + query);
const isShown = (elements, id) => !elements.get(id).classList.contains('hidden');
const run = (context, code) => vm.runInNewContext(code, context);

function shareUrl(state) {
  const { context } = open('?seed=old-link&score=1#top');
  context.__testSetShareState(state);
  return context.__testVictoryShareData();
}

test('a shared link opens the challenge screen and one tap starts that run', () => {
  const cases = [
    { mode: 'seeded', seed: 'snow & ice? é+#1!', difficulty: 'Hard' },
    { mode: 'seeded', seed: '20/12/2025', dailyDate: '20/12/2025', difficulty: 'Nightmare' },
    { mode: 'campaign', seed: '', difficulty: 'Helpless' }
  ];
  for (const state of cases) {
    const shared = shareUrl(state);
    assert.doesNotMatch(shared.shareUrl, /old-link|#/);
    assert.ok(shared.text.endsWith(`\n${shared.shareUrl}`));

    const { context, elements } = createContext('current', {}, shared.shareUrl);
    assert.equal(isShown(elements, 'challengeOverlay'), true);
    assert.equal(isShown(elements, 'startOverlay'), false);
    assert.equal(context.__testState(), 'START', 'nothing runs before the tap');
    assert.ok(elements.get('challengeScore').textContent.includes(shared.scoreLabel));
    assert.ok(elements.get('challengeScore').textContent.includes(`(${shared.difficulty})`), 'uses the player-facing name');

    elements.get('challengePlayBtn').dispatch('click');
    assert.equal(context.__testState(), 'PLAYING');
    assert.equal(isShown(elements, 'challengeOverlay'), false);
    assert.equal(context.__testRunMode(), state.mode);
    assert.equal(context.__testSeed(), state.seed);
    assert.equal(context.__testDailyDate(), state.dailyDate || '');
    assert.equal(context.__testDifficulty(), state.difficulty.toLowerCase());
  }
});

test('the player can change the difficulty before starting', () => {
  const { context, elements } = open('?seed=abc&difficulty=hard');
  assert.equal(elements.get('difficultySelect').value, 'hard');
  elements.get('difficultySelect').value = 'easy';
  elements.get('challengePlayBtn').dispatch('click');
  assert.equal(context.__testDifficulty(), 'easy');
});

test('declining restores the title screen, the difficulty and a clean address', () => {
  const { context, elements } = open('?seed=abc&difficulty=nightmare&score=5&utm=x');
  elements.get('challengeMenuBtn').dispatch('click');
  assert.equal(isShown(elements, 'startOverlay'), true);
  assert.equal(isShown(elements, 'challengeOverlay'), false);
  assert.equal(elements.get('difficultySelect').value, 'normal');
  assert.equal(context.location.href, `${BASE}?utm=x`);
});

test('the link survives a reload during the run and is cleared at the main menu', () => {
  const { context, elements } = open('?seed=abc');
  elements.get('challengePlayBtn').dispatch('click');
  assert.match(context.location.href, /seed=abc/);
  elements.get('pauseBtn').dispatch('click');
  elements.get('backToMenuBtn').dispatch('click');
  elements.get('runExitConfirmBtn').dispatch('click');
  assert.equal(context.location.href, BASE);
});

test('malformed links open the normal title screen', () => {
  for (const query of ['', '?seed=', '?seed=%20', `?seed=${'x'.repeat(33)}`, '?daily=2025-02-31',
    '?daily=9999-01-01', '?daily=20/12/2025', '?campaign=0', '?score=5&difficulty=hard']) {
    const { elements } = open(query);
    assert.equal(isShown(elements, 'startOverlay'), true, query);
    assert.equal(isShown(elements, 'challengeOverlay'), false, query);
    assert.equal(elements.get('difficultySelect').value, 'normal', query);
  }
});

test('an unknown difficulty or score is ignored without losing the run', () => {
  const { elements } = open('?seed=abc&difficulty=constructor&score=-1e9');
  assert.equal(isShown(elements, 'challengeOverlay'), true);
  assert.equal(isShown(elements, 'challengeScore'), false);
  assert.equal(elements.get('difficultySelect').value, 'normal');
});

test('a past daily pays no bonus, even after a restart, and keeps today\'s completion', () => {
  const { context, elements } = open('?daily=2025-12-20');
  const today = context.__testGetDailyChallengeSeed(new Date());
  context.__testMarkDailyCompleted(today);
  assert.match(elements.get('challengeRun').textContent, /Past daily challenge: 20\/12\/2025/);
  assert.equal(isShown(elements, 'challengeHint'), true);
  elements.get('challengePlayBtn').dispatch('click');
  elements.get('pauseBtn').dispatch('click');
  elements.get('restartPausedBtn').dispatch('click');
  elements.get('runExitConfirmBtn').dispatch('click');
  context.__testEarnAllFeats();
  run(context, 'triggerVictory()');
  assert.equal(context.cosmeticsStore.getBank(), 0);
  assert.equal(context.__testIsDailyCompleted(today), true);
  assert.match(elements.get('victorySubtitle').textContent, /no bonus/);
  assert.equal(isShown(elements, 'victoryDailyNotice'), false);
});

test('today\'s daily link still pays the daily bonus', () => {
  const { context, elements } = open(`?daily=${new Date().toISOString().slice(0, 10)}`);
  assert.equal(isShown(elements, 'challengeHint'), false);
  elements.get('challengePlayBtn').dispatch('click');
  context.__testEarnAllFeats();
  run(context, 'triggerVictory()');
  assert.equal(context.cosmeticsStore.getBank(), 10);
});

test('sharing without a share sheet copies the text and link', async () => {
  const { context, elements } = open('');
  let copied = '';
  context.navigator.clipboard = { writeText: async text => { copied = text; } };
  elements.get('shareScoreBtn').dispatch('click');
  await new Promise(resolve => setImmediate(resolve));
  assert.match(copied, /\?campaign=1&difficulty=normal&score=\d+$/);
  assert.match(elements.get('shareScoreStatus').textContent, /copied/);
});

test('the QR code grows with the link and refuses text that cannot fit', () => {
  const { context } = open('');
  assert.equal(context.__testQrModules('A'.repeat(14)).length, 21, 'version 1-M holds 14 bytes');
  assert.equal(context.__testQrModules('A'.repeat(15)).length, 25);
  assert.equal(context.__testQrModules('A'.repeat(2331)).length, 177, 'version 40-M holds 2331 bytes');
  assert.equal(context.__testQrModules('A'.repeat(2332)), null);
});
