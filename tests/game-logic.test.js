'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { canEndRun, getDifficulty, scaleDamage, registerBaubleCombo, absorbShield, calculateScore } = require('../game-logic.js');

test('only an active run can transition to an end screen', () => {
  assert.equal(canEndRun('PLAYING'), true);
  assert.equal(canEndRun('GAMEOVER'), false);
  assert.equal(canEndRun('VICTORY'), false);
  assert.equal(canEndRun('PAUSED'), false);
  assert.equal(canEndRun('START'), false);
});

test('difficulty scales hazard damage and unknown settings fall back to normal', () => {
  assert.equal(scaleDamage(20, getDifficulty('easy')), 14);
  assert.equal(scaleDamage(20, getDifficulty('normal')), 20);
  assert.equal(scaleDamage(20, getDifficulty('hard')), 27);
  assert.equal(getDifficulty('unexpected').name, 'Normal');
  assert.equal(scaleDamage(0, getDifficulty('easy')), 1);
});

test('bauble streaks reset after their window and award increasing bonus points', () => {
  assert.deepEqual(registerBaubleCombo(0, 0), { combo: 1, timer: 5, points: 0 });
  assert.deepEqual(registerBaubleCombo(1, 2.4), { combo: 2, timer: 5, points: 100 });
  assert.deepEqual(registerBaubleCombo(4, 0), { combo: 1, timer: 5, points: 0 });
});

test('shield charges absorb one hit each', () => {
  assert.deepEqual(absorbShield(2), { absorbed: true, remainingCharges: 1 });
  assert.deepEqual(absorbShield(1), { absorbed: true, remainingCharges: 0 });
  assert.deepEqual(absorbShield(0), { absorbed: false, remainingCharges: 0 });
});

test('score breakdown includes every awarded bonus and sums to the total', () => {
  const score = calculateScore({
    treeFullness: 85,
    collectedBaubleCount: 12,
    totalBaubleCount: 15,
    timeBonus: 1234.6,
    bonusPoints: 300,
    comboPoints: 350
  });

  assert.deepEqual(score, {
    fullnessPoints: 1700,
    baublePoints: 1800,
    timePoints: 1235,
    starPoints: 0,
    extraPoints: 300,
    comboPoints: 350,
    isPerfect: false,
    total: 5385
  });
  assert.equal(
    score.fullnessPoints + score.baublePoints + score.timePoints + score.starPoints + score.extraPoints + score.comboPoints,
    score.total
  );
});

test('perfect-run award requires full tree and every bauble', () => {
  const score = calculateScore({
    treeFullness: 100,
    collectedBaubleCount: 15,
    totalBaubleCount: 15,
    timeBonus: 0,
    bonusPoints: 0
  });
  assert.equal(score.isPerfect, true);
  assert.equal(score.starPoints, 1500);
  assert.equal(score.total, 2000 + 2250 + 1500);

  assert.equal(calculateScore({
    treeFullness: 99,
    collectedBaubleCount: 15,
    totalBaubleCount: 15,
    timeBonus: -10,
    bonusPoints: 0
  }).isPerfect, false);
});
