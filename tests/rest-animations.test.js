'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { createContext } = require('./helpers');

const EXPECTED_IDS = [
  'rubHands',
  'drinkThermos',
  'adjustGloves',
  'shakeSnow',
  'straightenTree',
  'complainHeavy',
  'annoyedLook',
  'scareDogs',
  'blowHandsStamp',
  'pullScarf',
  'quickStretch',
  'pickNeedle',
  'branchSmack',
  'peekBranches',
  'rockPaperScissors',
  'shareThermos',
  'passMitten',
  'shooBird',
  'checkWatchPhone',
  'slipIce'
];

const EXPECTED_QUIPS = [
  "You said it wasn't that heavy.",
  'Are we nearly there?',
  "Next year we're buying a plastic one.",
  "I can't feel my fingers.",
  'Did you remember the tree stand?'
];

function restState(context) {
  return JSON.parse(context.__testRestState());
}

function makeStrictCanvasAudit() {
  let saveDepth = 0;
  const badCalls = [];
  const drawnTexts = [];
  const ctx = new Proxy({}, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
        return () => ({ addColorStop() {} });
      }
      if (prop === 'measureText') {
        return text => ({ width: String(text).length * 6 });
      }
      return (...args) => {
        if (prop === 'save') saveDepth += 1;
        if (prop === 'restore') saveDepth -= 1;
        if (prop === 'fillText') drawnTexts.push(String(args[0]));
        for (const arg of args) {
          if (typeof arg === 'number' && !Number.isFinite(arg)) {
            badCalls.push(`${String(prop)}(${args.join(', ')})`);
          }
        }
      };
    },
    set(target, prop, value) {
      if (prop === 'globalAlpha' && typeof value === 'number' && !Number.isFinite(value)) {
        badCalls.push(`globalAlpha=${value}`);
      }
      target[prop] = value;
      return true;
    }
  });
  return { ctx, getDepth: () => saveDepth, badCalls, drawnTexts };
}

test('all 20 resting animations and variants render cleanly with balanced canvas state', () => {
  const { elements, context } = createContext('current');
  assert.deepEqual([...context.__testRestAnimationIds].sort(), [...EXPECTED_IDS].sort());
  assert.deepEqual([...context.__testRestGeneralQuips], EXPECTED_QUIPS);

  elements.get('startBtn').dispatch('click');
  const audit = makeStrictCanvasAudit();
  context.__auditCtx = audit.ctx;
  context.__testPlayer.treeFullness = 100;
  context.__testPlayer.invulnTimer = 0;
  context.__testPlayer.collectedBaubles.push({ name: 'Ruby', main: '#ef4444', light: '#fca5a5', dark: '#991b1b' });

  const variants = [
    ...EXPECTED_IDS.map(id => [id, {}]),
    ['pickNeedle', { needleSpot: 'sleeve' }],
    ['pickNeedle', { needleSpot: 'hat' }],
    ['pickNeedle', { needleSpot: 'mouth' }],
    ['checkWatchPhone', { device: 'watch' }],
    ['checkWatchPhone', { device: 'phone' }],
    ['shooBird', { birdKind: 'pigeon' }],
    ['shooBird', { birdKind: 'crow' }],
    ['shareThermos', { shareAccepted: true }],
    ['shareThermos', { shareAccepted: false }],
    ['rockPaperScissors', { rpsWinner: 0 }],
    ['rockPaperScissors', { rpsWinner: 1 }],
    ['scareDogs', { dogSide: -1 }],
    ['scareDogs', { dogSide: 1 }]
  ];

  // Clear nearby hazards so invulnerability flicker never hides drawPlayerAndTree.
  vm.runInNewContext('dogs.length = 0; pedestrians.length = 0;', context);

  // Verify walking pose and pose-free NPC call both render cleanly.
  vm.runInNewContext(`
    drawPlayerAndTree(__auditCtx, player);
    player.facing = -1;
    drawPlayerAndTree(__auditCtx, player);
    player.facing = 1;
    drawCarrierCharacter(__auditCtx, 120, 400, '#be123c', '#f8fafc', 1.4, false);
  `, context);
  assert.equal(audit.getDepth(), 0);

  for (const [id, overrides] of variants) {
    assert.equal(context.__testForceRestAnimation(id, overrides), true, `force ${id}`);
    // Step through 10 slices across the 1.5s rest, rendering via both strict audit and full render().
    for (let step = 0; step < 10; step++) {
      vm.runInNewContext(
        `restAnim.elapsed = ${step * 0.15}; player.restTimer = ${Math.max(0.05, 1.5 - step * 0.15)}; updateRestAnimations(0.05); drawPlayerAndTree(__auditCtx, player); drawRestSpeechBubbles(__auditCtx, player);`,
        context
      );
      context.__testRender();
      assert.equal(audit.getDepth(), 0, `save/restore must stay balanced for ${id} step ${step}`);
    }
  }

  // Also test bare-stick tree (0% fullness) and narrow viewport bubble clamping.
  context.__testPlayer.treeFullness = 0;
  vm.runInNewContext('viewWidth = 320;', context);
  context.__testForceRestAnimation('checkWatchPhone', {});
  vm.runInNewContext('restAnim.elapsed = 0.45; updateRestAnimations(0.4); drawPlayerAndTree(__auditCtx, player); drawRestSpeechBubbles(__auditCtx, player);', context);
  context.__testForceRestAnimation('branchSmack', {});
  vm.runInNewContext('restAnim.elapsed = 0.45; updateRestAnimations(0.4); drawPlayerAndTree(__auditCtx, player); drawRestSpeechBubbles(__auditCtx, player);', context);
  assert.equal(audit.getDepth(), 0);
  assert.ok(audit.drawnTexts.some(t => t.includes('foliage')), 'speech bubble text should be drawn');
  assert.deepEqual(audit.badCalls, [], `no NaN/Infinity arguments allowed: ${audit.badCalls.join('; ')}`);
});

test('resting animations preserve 10s/1.5s timing and player gameplay state', () => {
  const { elements, context } = createContext('current');
  assert.equal(context.__testRestTiming.interval, 10.0);
  assert.equal(context.__testRestTiming.duration, 1.5);

  elements.get('startBtn').dispatch('click');
  vm.runInNewContext('dogs.length = 0; pedestrians.length = 0; streetEvents.nextIn = 999;', context);
  context.__testPlayer.treeFullness = 84;
  context.__testPlayer.x = 220;
  context.__testPlayer.workTimer = 9.95;

  context.__testUpdate(0.1);
  assert.equal(context.__testPlayer.isResting, true);
  assert.equal(context.__testPlayer.restTimer, 1.5);
  assert.equal(context.__testPlayer.vx, 0);
  assert.equal(context.__testPlayer.treeFullness, 84);
  const started = restState(context);
  assert.equal(started.active, true);
  assert.ok(EXPECTED_IDS.includes(started.id));

  // Stay resting until 1.5s elapses, then resume cleanly without altering x or fullness.
  for (let i = 0; i < 14; i++) context.__testUpdate(0.1);
  assert.equal(context.__testPlayer.isResting, true);
  context.__testUpdate(0.15);
  assert.equal(context.__testPlayer.isResting, false);
  assert.equal(restState(context).active, false);
  assert.equal(context.__testPlayer.treeFullness, 84);
  assert.equal(context.__testPlayer.x, 220);

  // Externally setting player.isResting = true also attaches an animation cleanly.
  context.__testPlayer.isResting = true;
  context.__testPlayer.restTimer = 0.8;
  context.__testUpdate(0.05);
  assert.equal(restState(context).active, true);
  context.__testPlayer.isResting = false;
  context.__testUpdate(0.05);
  assert.equal(restState(context).active, false);
});

test('signature dialogue lines, two-line banter, italic emphasis, and lingering bubbles work', () => {
  const { elements, context } = createContext('current');
  elements.get('startBtn').dispatch('click');
  vm.runInNewContext('dogs.length = 0; pedestrians.length = 0;', context);

  const expectedLines = {
    quickStretch: ['I just heard something pop.', "You're taking the couch tonight."],
    branchSmack: ['Hey! Watch the foliage.'],
    peekBranches: ['Is the top bent, or is it just me?'],
    rockPaperScissors: ['Best two out of three?'],
    shooBird: ["It's *not* yours yet!"],
    checkWatchPhone: ["We've been walking for ten minutes. Feels like an hour."],
    slipIce: ['Whoa, whoa—got it!', 'My heart just stopped.']
  };

  for (const [id, lines] of Object.entries(expectedLines)) {
    context.__testForceRestAnimation(id, {});
    const state = restState(context);
    assert.deepEqual(state.bubbles.map(b => b.text), lines, `dialogue mismatch for ${id}`);
    if (lines.length === 2) {
      assert.notEqual(state.bubbles[0].carrier, state.bubbles[1].carrier, `${id} banter should alternate carriers`);
      assert.ok(state.bubbles[1].delay > state.bubbles[0].delay, `${id} reply should follow first line`);
    }
    if (id === 'rockPaperScissors') {
      assert.equal(state.bubbles[0].carrier, 1 - state.rpsWinner, 'RPS loser should ask for best two out of three');
    }
  }

  // Italic parsing for "It's *not* yours yet!"
  assert.deepEqual(JSON.parse(context.__testParseStyled("It's *not* yours yet!")), [
    { text: "It's ", italic: false },
    { text: 'not', italic: true },
    { text: ' yours yet!', italic: false }
  ]);

  // Bubbles remain alive briefly past the 1.5s rest so players can finish reading, then expire.
  context.__testForceRestAnimation('checkWatchPhone', {});
  for (let i = 0; i < 16; i++) context.__testUpdate(0.1);
  assert.equal(context.__testPlayer.isResting, false);
  assert.equal(restState(context).bubbles.length, 1, 'long speech bubble should linger briefly after rest');
  for (let i = 0; i < 20; i++) context.__testUpdate(0.1);
  assert.equal(restState(context).bubbles.length, 0, 'speech bubble should expire cleanly');

  // Resetting the game clears both active rest animation and lingering bubbles.
  context.__testForceRestAnimation('slipIce', {});
  vm.runInNewContext('resetGame();', context);
  assert.equal(restState(context).active, false);
  assert.equal(restState(context).bubbles.length, 0);
});

test('approaching dogs trigger scareDogs on start and mid-rest without reducing dog damage', () => {
  const { elements, context } = createContext('current');
  elements.get('startBtn').dispatch('click');
  vm.runInNewContext('pedestrians.length = 0; streetEvents.nextIn = 999;', context);

  // Place a dog approaching from the left when rest begins.
  vm.runInNewContext(`
    player.x = 500;
    player.invulnTimer = 0;
    player.treeFullness = 100;
    dogs.length = 0;
    dogs.push({ x: 360, homeX: 360, range: 120, w: 34, h: 24, dir: 1, state: 'PATROL', barkTimer: 0, biteCooldown: 0 });
    player.workTimer = 10;
  `, context);
  context.__testUpdate(0.05);
  let state = restState(context);
  assert.equal(state.id, 'scareDogs');
  assert.equal(state.dogSide, -1);

  // Dog walker event dog approaching from the right interrupts an ongoing idle rest animation.
  vm.runInNewContext(`
    dogs.length = 0;
    player.isResting = true;
    player.restTimer = 1.4;
    startRestAnimation(null);
  `, context);
  assert.notEqual(restState(context).id, 'scareDogs', 'no dog nearby means scareDogs is skipped');

  assert.equal(context.__testForceEvent('dogwalker'), true);
  vm.runInNewContext(`
    streetEvents.dogWalker.x = player.x + 190;
    streetEvents.dogWalker.dogs.forEach((d, i) => { d.x = player.x + 170 + i * 20; d.biteCooldown = 0; });
  `, context);
  context.__testUpdate(0.05);
  state = restState(context);
  assert.equal(state.id, 'scareDogs', 'approaching dog walker dog should reactively switch to scareDogs');
  assert.equal(state.dogSide, 1);

  // Gameplay invariant: dogs still deal normal damage if they reach the resting duo.
  vm.runInNewContext(`
    player.treeFullness = 100;
    player.invulnTimer = 0;
    streetEvents.dogWalker.dogs[0].x = player.x + 20;
    streetEvents.dogWalker.dogs[0].biteCooldown = 0;
  `, context);
  context.__testUpdate(0.016);
  assert.ok(context.__testPlayer.treeFullness < 100, 'trying to scare dogs must not remove their damage');
});

test('random selection avoids immediate repeats, boosts slipIce on ice, and replays identically for a seed', () => {
  function sampleSequence(seed, count, onIce = false) {
    const game = createContext('current');
    game.elements.get('levelSeedInput').value = seed;
    game.elements.get('generateLevelBtn').dispatch('click');
    vm.runInNewContext('dogs.length = 0; pedestrians.length = 0; streetEvents.nextIn = 999;', game.context);
    game.context.__testPlayer.onIce = onIce;
    const seq = [];
    for (let i = 0; i < count; i++) {
      vm.runInNewContext('player.isResting = true; player.restTimer = REST_DURATION; startRestAnimation();', game.context);
      const st = restState(game.context);
      seq.push({ id: st.id, bubbles: st.bubbles.map(b => b.text) });
    }
    return seq;
  }

  const first = sampleSequence('cozy-rest-2026', 60, false);
  const repeat = sampleSequence('cozy-rest-2026', 60, false);
  const other = sampleSequence('cozy-rest-9999', 60, false);

  assert.deepEqual(first, repeat, 'same seed must replay the exact rest animation & dialogue sequence');
  assert.notDeepEqual(first, other, 'different seeds should produce different rest sequences');

  // Never pick scareDogs when no dog is nearby, and avoid repeating any ID within the last 3 rests.
  for (let i = 0; i < first.length; i++) {
    assert.notEqual(first[i].id, 'scareDogs');
    for (let back = 1; back <= 3 && i - back >= 0; back++) {
      assert.notEqual(first[i].id, first[i - back].id, `rest ${i} repeated ${first[i].id} after only ${back}`);
    }
  }

  // Over a large sample, every general quip appears and some rests remain without a bubble.
  const seenQuips = new Set();
  let silentCount = 0;
  for (const seed of ['q-a', 'q-b', 'q-c', 'q-d']) {
    for (const entry of sampleSequence(seed, 50, false)) {
      if (entry.bubbles.length === 0) silentCount += 1;
      for (const text of entry.bubbles) {
        if (EXPECTED_QUIPS.includes(text)) seenQuips.add(text);
      }
    }
  }
  assert.deepEqual([...seenQuips].sort(), [...EXPECTED_QUIPS].sort(), 'all five occasional quips should appear');
  assert.ok(silentCount > 20, `speech bubbles should be occasional (got ${silentCount} quiet rests out of 200)`);

  // Standing on ice significantly increases slipIce selection rate.
  const drySlips = sampleSequence('ice-check', 160, false).filter(e => e.id === 'slipIce').length;
  const icySlips = sampleSequence('ice-check', 160, true).filter(e => e.id === 'slipIce').length;
  assert.ok(icySlips > drySlips, `slipIce should trigger more often on ice (${icySlips} vs ${drySlips})`);
});
