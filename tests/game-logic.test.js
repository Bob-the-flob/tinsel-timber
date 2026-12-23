'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { canEndRun, getDifficulty, scaleDamage, getRecoveryCounts, registerBaubleCombo, absorbShield, calculateScore } = require('../game-logic.js');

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

test('nightmare deals about 1.6x damage while hard stays unchanged', () => {
  assert.equal(getDifficulty('hard').damageMultiplier, 1.35, 'Dusk (internal key hard) must retain its existing meaning');
  assert.equal(getDifficulty('nightmare').name, 'Nightmare', 'internal name is the stable key; the display name Nightfall lives in i18n');
  assert.equal(getDifficulty('nightmare').damageMultiplier, 1.6);
  assert.equal(scaleDamage(20, getDifficulty('nightmare')), 32);
  assert.equal(scaleDamage(18, getDifficulty('nightmare')), 29, 'trench hit: 18 -> 29');
  assert.equal(scaleDamage(28, getDifficulty('nightmare')), 45, 'car hit: 28 -> 45');
  assert.ok(scaleDamage(20, getDifficulty('nightmare')) > scaleDamage(20, getDifficulty('hard')));
});

test('nightmare halves cocoa and shield recovery per stretch, others keep the baseline', () => {
  for (const key of ['easy', 'normal', 'hard']) {
    assert.deepEqual(getRecoveryCounts(getDifficulty(key)), { cocoaStandsPerSegment: 4, shieldStarsPerSegment: 6 }, `${key} placement unchanged`);
  }
  assert.deepEqual(getRecoveryCounts(getDifficulty('nightmare')), { cocoaStandsPerSegment: 2, shieldStarsPerSegment: 3 });
  // Recovery is scaled, never removed, and never above the baseline.
  assert.deepEqual(getRecoveryCounts(null), { cocoaStandsPerSegment: 4, shieldStarsPerSegment: 6 });
  assert.deepEqual(getRecoveryCounts({ name: 'Normal', damageMultiplier: 1 }), { cocoaStandsPerSegment: 4, shieldStarsPerSegment: 6 }, 'stale difficulty objects fall back to baseline');
  assert.deepEqual(getRecoveryCounts({ cocoaStandsPerSegment: 0, shieldStarsPerSegment: 99 }), { cocoaStandsPerSegment: 1, shieldStarsPerSegment: 6 });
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
    finishBonus: 0,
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
