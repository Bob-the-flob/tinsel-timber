'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { createContext } = require('./helpers');
const run = (context, code) => vm.runInNewContext(code, context);

test('candy canes spawn per biome at each difficulty and seeded layouts replay', () => {
  const { context, elements } = createContext('current');
  elements.get('startBtn').dispatch('click');
  for (const difficulty of ['normal', 'nightmare']) {
    run(context, `runMode = 'seeded'; activeSeed = 'cane-test'; currentDifficulty = gameLogic.getDifficulty('${difficulty}'); buildWorld()`);
    const layout = run(context, `JSON.stringify({candyCanePickups, segments: biomeSegments.map(s => [s.startX, s.endX])})`);
    const { candyCanePickups, segments } = JSON.parse(layout);
    for (const [start, end] of segments) {
      const count = candyCanePickups.filter(c => c.x >= start && c.x < end).length;
      assert.ok(count >= (difficulty === 'normal' ? 2 : 1) && count <= (difficulty === 'normal' ? 3 : 2));
    }
    run(context, 'buildWorld()');
    assert.equal(run(context, `JSON.stringify({candyCanePickups, segments: biomeSegments.map(s => [s.startX, s.endX])})`), layout);
  }
});

test('canes stack, power repeated airborne jumps, and reset with a new run', () => {
  const { context, elements } = createContext('current');
  elements.get('startBtn').dispatch('click');
  run(context, `
    dogs = []; pedestrians = []; trafficCrossings = []; fallingHazards = [];
    candyCanePickups = Array.from({length: 3}, () => ({x: player.x + player.w / 2, yOffset: 45, r: 30, collected: false, bobPhase: 0}));
  `);
  context.__testUpdate(0.01);
  assert.equal(run(context, 'player.candyCaneCharges'), 3);
  run(context, 'player.onGround = true; player.coyoteTimer = 0.12; keys.jumpJustPressed = true');
  context.__testUpdate(0.01);
  assert.equal(run(context, 'player.candyCaneCharges'), 3, 'ground jump is free');
  for (let left = 2; left >= 0; left--) {
    run(context, 'keys.jumpJustPressed = true');
    context.__testUpdate(0.01);
    assert.equal(run(context, 'player.candyCaneCharges'), left);
    assert.ok(run(context, 'player.vy < 0'));
  }
  run(context, 'player.vy = 100; keys.jumpJustPressed = true');
  context.__testUpdate(0.01);
  assert.ok(run(context, 'player.vy > 0'), 'no free jump after charges run out');
  run(context, 'player.candyCaneCharges = 3; resetGame()');
  assert.equal(run(context, 'player.candyCaneCharges'), 0);
});
