'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { createContext } = require('./helpers');

const run = (context, code) => vm.runInNewContext(code, context, { timeout: 20000 });
const isShown = (elements, id) => !elements.get(id).classList.contains('hidden');
const SCORES = 'ttDailyScoresV1';

// Opens the calendar with the clock stopped at noon UTC on `today` (YYYY-MM-DD).
function open(today, saved) {
  const game = createContext('current', saved);
  run(game.context, `
    const RealDate = Date;
    Date = class extends RealDate {
      constructor(...args) { super(...(args.length ? args : [Date.now()])); }
      static now() { return RealDate.parse('${today}T12:00:00Z'); }
    };`);
  game.elements.get('calendarBtn').dispatch('click');
  return game;
}

test('the calendar shows each day, its effect and its best score', () => {
  const saved = { [SCORES]: JSON.stringify({ '2026-12-20': { score: 41000, difficulty: 'hard' } }), ttBestDailyV1: '90000' };
  const { elements } = open('2026-12-25', saved);
  const day = number => elements.get(`calendarDay${number}`);
  assert.match(elements.get('calendarMonth').textContent, /December 2026/);
  assert.equal(day(1).style.gridColumnStart, '2', '1 December 2026 is a Tuesday');
  assert.equal(day(19).disabled, true, 'before the first daily');
  assert.equal(day(26).disabled, true, 'still to come');
  assert.match(day(20).textContent, /41K/);
  assert.match(day(24).ariaLabel, /24\/12\/2026.*Reindeer stampede/);
  assert.match(elements.get('calendarDate').textContent, /25\/12\/2026 · today/);
  assert.match(elements.get('calendarEffect').textContent, /Early present/);
  assert.match(elements.get('calendarAllTime').textContent, /90,000/);
  assert.equal(elements.get('calendarPrevBtn').disabled, true);
  assert.equal(elements.get('calendarNextBtn').disabled, true);

  day(20).dispatch('click');
  assert.match(elements.get('calendarScore').textContent, /41,000 \(Dusk\)/);
  assert.equal(isShown(elements, 'calendarPastHint'), true);
  assert.equal(isShown(elements, 'calendarEffect'), false, 'that day had no effect');
});

test('months can be browsed back to the first daily and never past today', () => {
  const { elements } = open('2027-02-10');
  assert.match(elements.get('calendarMonth').textContent, /February 2027/);
  assert.equal(isShown(elements, 'calendarDay29'), false);
  elements.get('calendarPrevBtn').dispatch('click');
  elements.get('calendarPrevBtn').dispatch('click');
  assert.match(elements.get('calendarMonth').textContent, /December 2026/);
  assert.equal(elements.get('calendarPrevBtn').disabled, true);
  elements.get('calendarNextBtn').dispatch('click');
  assert.match(elements.get('calendarMonth').textContent, /January 2027/);
  assert.equal(isShown(elements, 'calendarDay31'), true);
  assert.equal(elements.get('calendarNextBtn').disabled, false);
});

test('only a score set on the day itself is saved', () => {
  const { context, elements } = open('2026-12-25');
  const saved = () => JSON.parse(context.localStorage.getItem(SCORES) || '{}');
  elements.get('calendarPlayBtn').dispatch('click');
  assert.equal(isShown(elements, 'calendarOverlay'), false);
  run(context, 'triggerVictory()');
  const today = saved()['2026-12-25'];
  assert.ok(today.score > 0);
  assert.equal(today.difficulty, 'normal');
  assert.match(elements.get('victoryDailyNotice').textContent, /best score of the day/);

  // A worse run on the same day keeps the best.
  run(context, 'startDailyChallenge(); player.treeFullness = 1; player.timeBonus = 0; triggerVictory()');
  assert.deepEqual(saved()['2026-12-25'], today);

  elements.get('victoryMenuBtn').dispatch('click');
  elements.get('calendarBtn').dispatch('click');
  elements.get('calendarDay24').dispatch('click');
  const best = run(context, 'bestScores.daily');
  elements.get('calendarPlayBtn').dispatch('click');
  assert.deepEqual(JSON.parse(run(context, 'JSON.stringify([activeSeed, activeEffects])')), ['24/12/2026', ['reindeer']]);
  run(context, 'player.bonusPoints = 999999; triggerVictory()');
  assert.deepEqual(Object.keys(saved()), ['2026-12-25']);
  assert.equal(run(context, 'bestScores.daily'), best);
  assert.equal(isShown(elements, 'statBestRow'), false);
});

test('restarting a daily after its day has ended counts as playing a past day', () => {
  const { context } = open('2026-12-25');
  run(context, `startDailyChallenge();
    Date.now = () => RealDate.parse('2026-12-26T00:01:00Z');`);
  assert.equal(run(context, 'activeDailyPast'), false, 'the run under way still counts');
  run(context, 'restartCurrentRun()');
  assert.equal(run(context, 'activeDailyPast'), true);
});

test('the Midnight note follows the picked difficulty', () => {
  const { elements } = open('2026-12-25');
  assert.doesNotMatch(elements.get('calendarEffect').textContent, /Midnight/);
  elements.get('difficultySelect').value = 'helpless';
  elements.get('difficultySelect').dispatch('change');
  assert.match(elements.get('calendarEffect').textContent, /no effect in Midnight mode/);
  assert.match(elements.get('dailyEffectLine').textContent, /no effect in Midnight mode/);
});

test('damaged saved scores are ignored', () => {
  for (const value of ['nonsense', 'null', '[]', '{"2026-12-24":5}', '{"2026-12-24":{"score":"x"}}']) {
    const { elements } = open('2026-12-25', { [SCORES]: value });
    elements.get('calendarDay24').dispatch('click');
    assert.match(elements.get('calendarScore').textContent, /No score/, value);
  }
});
