'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { createContext } = require('./helpers');
const { calculateEndlessScore } = require('../game-logic.js');

function boot(saved) {
  const game = createContext('current', saved);
  const element = id => game.elements.get(id);
  return {
    ...game,
    element,
    text: id => element(id).textContent,
    has: (id, name) => element(id).classList.contains(name),
    hidden: id => element(id).classList.contains('hidden'),
    click: id => element(id).dispatch('click'),
    saved: key => game.context.localStorage.getItem(key),
    run: code => vm.runInNewContext(code, game.context),
    lose(reason = 'FELL IN TRENCH!') {
      this.run(`player.invulnTimer = 0; player.shieldCharges = 0; applyTreeDamage(500, ${JSON.stringify(reason)})`);
      assert.equal(this.context.__testState(), 'GAMEOVER');
    }
  };
}

test('the endless score pays baubles, streaks and bonuses only', () => {
  const score = calculateEndlessScore({ collectedBaubleCount: 10, bonusPoints: 350, comboPoints: 400 });
  assert.equal(score.baublePoints, 1500);
  assert.equal(score.total, 1500 + 350 + 400);
  assert.equal(calculateEndlessScore({ collectedBaubleCount: 0 }).total, 0);
  // No time bonus, tree payout or finish multiplier can creep in: dying fast
  // must not outscore a long survivor, and there is no finish to multiply.
  assert.equal('timePoints' in score, false);
  assert.equal('fullnessPoints' in score, false);
  assert.equal('finishBonus' in score, false);
});

test('the title screen starts a 1 last street run with its own single stretch', () => {
  const game = boot();
  assert.match(game.text('endlessBtn'), /1 last street/);

  game.click('endlessBtn');
  assert.equal(game.context.__testRunMode(), 'endless');
  assert.equal(game.context.__testState(), 'PLAYING');
  assert.equal(game.context.__testActiveLevels().length, 1, 'there is no level gate to reach');
  assert.ok(game.run('activeSeed.length') > 0, 'each visit gets a seed');
  assert.ok(game.run('biomeSegments.length') >= 4, 'a first lap of stretches is laid out');

  // The endless street never builds the finale hill or its trench.
  assert.equal(game.run("trenches.some(t => t.label === 'HOME HILL')"), false);
});

test('losing records the score in the endless category and shows the results card', () => {
  const game = boot();
  game.click('endlessBtn');
  game.run('player.collectedBaubles.push(BAUBLE_COLORS[0], BAUBLE_COLORS[1]); player.bonusPoints = 100;');
  game.lose();

  assert.equal(game.saved('ttBestEndlessV1'), '400', '2 baubles × 150 + 100 bonus');
  assert.equal(game.saved('ttBestCampaignV1'), null, 'the campaign best is untouched');
  assert.equal(game.saved('ttBestSeededV1'), null);
  assert.equal(game.hidden('gameOverEndlessStats'), false, 'the endless card is shown');
  assert.equal(game.text('gameOverScoreVal'), '400');
  assert.match(game.text('gameOverDistanceVal'), /m$/);
  assert.equal(game.has('gameOverRecordNotice', 'hidden'), false, 'a first score is a record');

  // A worse second run never overwrites it, and says so.
  game.click('retryBtn');
  game.lose('CLIPPED BY TRAM!');
  assert.equal(game.saved('ttBestEndlessV1'), '400');
  assert.equal(game.has('gameOverRecordNotice', 'hidden'), true);
  assert.equal(game.text('gameOverBestVal'), '400');
});

test('quitting from the pause screen shows the endless score screen and saves it', () => {
  const game = boot();
  game.click('endlessBtn');
  game.run('player.collectedBaubles.push(BAUBLE_COLORS[0]);');

  game.click('pauseBtn');
  game.click('backToMenuBtn');
  assert.equal(game.hidden('runExitOverlay'), false);
  assert.match(game.text('runExitScoreNote'), /150/, 'the prompt says what leaving is worth');
  assert.equal(game.context.__testState(), 'PAUSED');

  game.click('runExitConfirmBtn');
  // The score screen appears instead of dropping straight to the menu.
  assert.equal(game.context.__testState(), 'GAMEOVER');
  assert.equal(game.hidden('gameOverOverlay'), false);
  assert.equal(game.hidden('gameOverEndlessStats'), false);
  assert.equal(game.text('gameOverScoreVal'), '150');
  assert.equal(game.saved('ttBestEndlessV1'), '150');

  game.click('gameOverMenuBtn');
  assert.equal(game.context.__testState(), 'START');
  assert.match(game.text('startBestScore'), /1 last street 150/);

  // The note never lingers for other modes, which still leave directly.
  game.click('startBtn');
  game.click('pauseBtn');
  game.click('backToMenuBtn');
  assert.equal(game.hidden('runExitScoreNote'), true);
  game.click('runExitConfirmBtn');
  assert.equal(game.context.__testState(), 'START');
});

test('the endless score screen words itself for a quit and finishes the chosen action', () => {
  const game = boot();
  game.click('endlessBtn');
  game.run('player.collectedBaubles.push(BAUBLE_COLORS[0], BAUBLE_COLORS[1]); player.bonusPoints = 0;');

  // "Restart Run" from pause leads to the score card first...
  game.click('pauseBtn');
  game.click('restartPausedBtn');
  game.click('runExitConfirmBtn');
  assert.equal(game.context.__testState(), 'GAMEOVER');
  assert.match(game.text('gameOverTitle'), /RUN ENDED/);
  assert.match(game.text('gameOverReason'), /left 1 last street/i);
  assert.equal(game.has('gameOverTip', 'hidden'), true, 'a quit has no hazard tip');
  assert.equal(game.context.cosmeticsStore.getBank(), 2, 'baubles banked exactly once');

  // ...and Try Again there restarts the run without banking again.
  game.click('retryBtn');
  assert.equal(game.context.__testState(), 'PLAYING');
  assert.equal(game.context.cosmeticsStore.getBank(), 2);

  // A real defeat still words and runs the card as a defeat.
  game.run('player.invulnTimer = 0; player.shieldCharges = 0; applyTreeDamage(500, "FELL IN TRENCH!")');
  assert.equal(game.context.__testState(), 'GAMEOVER');
  assert.match(game.text('gameOverTitle'), /TREE COMPLETELY STRIPPED/);
  assert.match(game.text('gameOverReason'), /lost all its branches/);
  assert.equal(game.context.cosmeticsStore.getBank(), 2, 'the fresh run had no baubles to bank');
});

test('endless runs show a bauble count with no total', () => {
  const game = boot();
  game.click('endlessBtn');
  game.run('player.collectedBaubles.push(BAUBLE_COLORS[0], BAUBLE_COLORS[1], BAUBLE_COLORS[2]);');

  // HUD: the canvas line drops the /total once the street is endless.
  const texts = [];
  game.element('gameCanvas').getContext().fillText = text => texts.push(String(text));
  game.run('render()');
  assert.equal(texts.find(text => text.startsWith('🔮')), '🔮 3');

  // Pause screen follows the same rule.
  game.click('pauseBtn');
  assert.equal(game.text('pauseBaubles'), '3');
  game.click('resumeBtn');

  // Campaign runs keep the collected/total form.
  const campaign = boot();
  campaign.click('startBtn');
  campaign.run('player.collectedBaubles.push(BAUBLE_COLORS[0]);');
  const campaignTexts = [];
  campaign.element('gameCanvas').getContext().fillText = text => campaignTexts.push(String(text));
  campaign.run('render()');
  assert.match(campaignTexts.find(text => text.startsWith('🔮')), /\/\d+$/);
});

test('the street grows ahead of the carriers and can never be finished', () => {
  const game = boot();
  game.click('endlessBtn');

  const stretchesBefore = game.context.__testBiomeSegments().length;
  const oldEnd = game.run('activeLevels[0].endX');

  // Walk up to the current end of the world: the next stretch appears while
  // the end is still a couple of screens away.
  game.run('player.x = worldWidth - 1200; player.y = getGroundY() - player.h; player.vy = 0; player.onGround = true;');
  game.context.__testUpdate(0);
  const stretchesAfter = game.context.__testBiomeSegments().length;
  assert.ok(stretchesAfter > stretchesBefore, `world grew from ${stretchesBefore} to ${stretchesAfter} stretches`);
  assert.ok(game.run('worldWidth') > oldEnd, 'the street is longer than before');
  assert.equal(game.context.__testState(), 'PLAYING');

  // Reaching where the old world ended must not trigger victory: 1 last
  // street only ever ends in defeat.
  game.run(`player.x = ${oldEnd} + 8; player.y = getGroundY() - player.h; player.vy = 0; player.onGround = true;`);
  game.context.__testUpdate(0);
  assert.notEqual(game.context.__testState(), 'VICTORY');
  assert.equal(game.context.__testState(), 'PLAYING');

  // And the run still ends properly when the tree is stripped. Pin the score
  // inputs first: the test position may have bumped into a bauble or cocoa.
  game.run('player.collectedBaubles = [BAUBLE_COLORS[0]]; player.bonusPoints = 0; player.baubleComboPoints = 0;');
  game.lose('DOG TUGGED BRANCHES!');
  assert.equal(game.saved('ttBestEndlessV1'), '150');
});
