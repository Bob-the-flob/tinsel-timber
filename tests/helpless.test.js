'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { createContext, html } = require('./helpers');
const { getDifficulty, scaleDamage, getRecoveryCounts, calculateScore } = require('../game-logic.js');

function boot({ difficulty = 'helpless', start = 'startBtn', seed = '', helperMode = 'current' } = {}) {
  const game = createContext(helperMode);
  game.run = code => vm.runInNewContext(code, game.context);
  game.click = id => game.elements.get(id).dispatch('click');
  game.text = id => game.elements.get(id).textContent;
  game.jar = () => game.context.cosmeticsStore.getBank();
  game.elements.get('difficultySelect').value = difficulty;
  game.elements.get('levelSeedInput').value = seed;
  game.click(start);
  game.layout = JSON.parse(game.context.__testLayout());
  game.collect = count => game.run(`for (let i = 0; i < ${count}; i++) player.collectedBaubles.push(BAUBLE_COLORS[0]);`);
  game.finish = () => {
    game.context.__testEarnAllFeats();
    game.run('levelIndex = activeLevels.length - 1; player.x = activeLevels[levelIndex].endX - player.w + 1;');
    game.context.__testUpdate(0);
    assert.equal(game.context.__testState(), 'VICTORY');
  };
  return game;
}

test('midnight (internal key helpless) is offered in the picker and named in both languages', () => {
  assert.match(html, /id="difficultyHelpless" value="helpless"/);
  const game = boot();
  assert.match(game.text('difficultyHelpless'), /Midnight/);
  game.click('pauseBtn');
  assert.match(game.text('pauseSummary'), /Midnight/);
  game.context.TinselI18n.setLanguage('fr');
  assert.match(game.text('difficultyHelpless'), /Minuit/);
  assert.match(game.text('pauseSummary'), /Minuit/);
});

test('midnight deals exactly Dusk damage', () => {
  for (const amount of [5, 10, 14, 18, 20, 28]) {
    assert.equal(scaleDamage(amount, getDifficulty('helpless')), scaleDamage(amount, getDifficulty('hard')));
  }
  const game = boot();
  game.run('player.treeFullness = 100; player.invulnTimer = 0; applyTreeDamage(20, "Test Crash")');
  assert.equal(game.context.__testPlayer.treeFullness, 73);
});

test('campaign, seeded and daily routes have no cocoa, shields or candy canes', () => {
  assert.deepEqual(getRecoveryCounts(getDifficulty('helpless')), { cocoaStandsPerSegment: 0, shieldStarsPerSegment: 0 });
  const routes = [
    { start: 'startBtn' },
    { start: 'generateLevelBtn', seed: 'winter-route-42' },
    { start: 'dailyChallengeBtn' },
    { start: 'startBtn', helperMode: 'missing' }
  ];
  for (const route of routes) {
    const game = boot(route);
    assert.equal(game.layout.cocoaStands.length, 0);
    assert.equal(game.layout.shieldPickups.length, 0, 'including the finale hill shield');
    assert.equal(game.run('candyCanePickups.length'), 0);
    assert.equal(game.layout.baubles.length, 75);
  }
});

test('the rest of the route is the same as on Hard', () => {
  const route = { start: 'generateLevelBtn', seed: 'winter-route-42' };
  const pickups = { cocoaStands: [], shieldPickups: [] };
  const helpless = boot(route).layout;
  const hard = boot({ ...route, difficulty: 'hard' }).layout;
  assert.deepEqual({ ...helpless, ...pickups }, { ...hard, ...pickups });
});

test('neighbours still cheer and give points, but never heal', () => {
  for (const [difficulty, expected] of [['hard', 58], ['helpless', 50]]) {
    const game = boot({ difficulty });
    game.run(`player.treeFullness = 50; player.invulnTimer = 5; player.bonusPoints = 0;
      helpers.length = 0; helpers.push({ x: player.x, yOffset: 0, used: false, phase: 0 });`);
    game.context.__testUpdate(0);
    assert.equal(game.context.__testPlayer.treeFullness, expected, difficulty);
    assert.equal(game.context.__testPlayer.bonusPoints, 50, difficulty);
  }
});

test('resting beside the carollers does not heal', () => {
  const game = boot();
  assert.equal(game.context.__testForceEvent('carolers'), true);
  game.run(`player.x = streetEvents.carolers[0].x - 40; player.isResting = true; player.restTimer = 1.5;
    player.treeFullness = 60; player.invulnTimer = 5;`);
  game.context.__testUpdate(0.5);
  assert.equal(game.context.__testPlayer.treeFullness, 60);
});

test('finishing doubles the banked baubles and the whole score, streaks included', () => {
  const results = {};
  for (const difficulty of ['hard', 'helpless']) {
    const game = boot({ difficulty });
    game.collect(3);
    game.run('player.baubleComboPoints = 250; player.timeBonus = 1000; player.bonusPoints = 50;');
    game.finish();
    results[difficulty] = {
      jar: game.jar(),
      score: game.run('calculateRunScore()'),
      best: game.run('bestScores.campaign'),
      shared: game.context.__testVictoryShareData().score.total,
      row: game.elements.get('finishBonusRow').style.display
    };
    if (difficulty === 'helpless') {
      assert.match(game.text('victoryBankSummary'), /3 × 2 = 6 baubles.*jar: 6/);
      assert.match(game.text('statFinishLabel'), /Midnight.*×2/);
      assert.equal(game.text('statTotalScore'), game.run('formatScore(calculateRunScore().total)'));
      game.context.TinselI18n.setLanguage('fr');
      assert.match(game.text('victoryBankSummary'), /3 × 2 = 6 boules/);
      game.click('victoryMenuBtn');
      assert.equal(game.jar(), 6, 'going home afterwards pays nothing more');
    }
  }
  const { hard, helpless } = results;
  assert.equal(hard.jar, 3);
  assert.equal(helpless.jar, 6);
  assert.equal(helpless.score.total, hard.score.total * 2);
  assert.equal(helpless.score.finishBonus, hard.score.total, 'the bonus row accounts for the doubling');
  assert.equal(helpless.score.comboPoints, 250);
  assert.equal(helpless.best, helpless.score.total);
  assert.equal(helpless.shared, helpless.score.total);
  assert.equal(hard.row, 'none');
  assert.equal(helpless.row, 'flex');
});

test('the results count up to the doubled score', () => {
  const game = boot();
  game.collect(2);
  game.finish();
  game.click('skipFinaleBtn');
  game.run('if (scoreCountUp) drawScoreCountUp(60);');
  assert.equal(game.text('statTotalScore'), game.run('formatScore(calculateRunScore().total)'));
});

test('the daily bonus itself is not doubled', () => {
  const game = boot({ start: 'dailyChallengeBtn' });
  game.collect(2);
  game.finish();
  assert.equal(game.jar(), 2 * 2 + 10);
});

test('losing, quitting or restarting banks the baubles without doubling', () => {
  const lost = boot();
  lost.collect(3);
  lost.run('player.invulnTimer = 0; applyTreeDamage(500, "Test Crash")');
  assert.equal(lost.context.__testState(), 'GAMEOVER');
  assert.equal(lost.jar(), 3);
  assert.match(lost.text('gameOverBankSummary'), /3 baubles banked/);

  for (const button of ['backToMenuBtn', 'restartPausedBtn']) {
    const left = boot();
    left.collect(3);
    left.click('pauseBtn');
    left.click(button);
    left.click('runExitConfirmBtn');
    assert.equal(left.jar(), 3, button);
  }
});

test('leaving at a level gate before the end is not a finish', () => {
  const game = boot();
  game.collect(3);
  game.run('player.x = activeLevels[0].endX - player.w + 1');
  game.context.__testUpdate(0);
  assert.equal(game.context.__testState(), 'LEVEL_COMPLETE');
  game.click('levelCompleteMenuBtn');
  game.click('runExitConfirmBtn');
  assert.equal(game.jar(), 3);
});

test('the first-damage hint does not send Midnight players looking for cocoa', () => {
  const game = boot();
  game.run("showTutorialHint({ id: 'hit' })");
  assert.match(game.text('tutorialHint'), /Nothing restores it/);
  assert.doesNotMatch(game.text('tutorialHint'), /[Cc]ocoa/);
});

test('scores are only multiplied when asked', () => {
  const run = { treeFullness: 40, collectedBaubleCount: 5, totalBaubleCount: 75, timeBonus: 10.4, bonusPoints: 50, comboPoints: 100 };
  const plain = calculateScore(run);
  assert.equal(plain.finishBonus, 0);
  assert.equal(calculateScore({ ...run, finishMultiplier: 2 }).total, plain.total * 2);
});
