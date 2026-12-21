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

test('50 contextual rest quips ship in both languages with the prompt examples', () => {
  const { context } = createContext('current');
  const quips = context.__testRestContextQuips;
  const expectedCounts = {
    lowFullness: 10,
    market: 6,
    oldtown: 6,
    metro: 8,
    frostbite: 6,
    home: 8,
    warden: 6
  };
  assert.deepEqual(Object.keys(quips.en).sort(), Object.keys(expectedCounts).sort());
  assert.deepEqual(Object.keys(quips.fr).sort(), Object.keys(expectedCounts).sort());

  let total = 0;
  for (const [category, count] of Object.entries(expectedCounts)) {
    assert.equal(quips.en[category].length, count, `en ${category} count`);
    assert.equal(quips.fr[category].length, count, `fr ${category} count`);
    total += count;
    for (const [index, line] of quips.en[category].entries()) {
      assert.equal(typeof line, 'string');
      assert.ok(line.trim().length > 0, `${category}[${index}] should not be blank`);
      assert.notEqual(quips.fr[category][index], line, `${category}[${index}] needs a real French line`);
    }
  }
  assert.equal(total, 50, 'exactly 50 contextual quips');
  assert.equal(new Set(Object.values(quips.en).flat()).size, 50, 'no duplicated English lines');
  assert.equal(new Set(Object.values(quips.fr).flat()).size, 50, 'no duplicated French lines');

  // The seed examples from the design brief, verbatim in English.
  assert.ok(quips.en.lowFullness.includes("It's… very airy now."));
  assert.ok(quips.en.lowFullness.includes('The lights will show up better.'));
  assert.ok(quips.en.metro.includes('That hole was not here yesterday.'));
  assert.ok(quips.en.home.includes('Nobody mentioned a hill.'));
  assert.ok(quips.en.home.includes('Not on this street. Hold on.'));
  assert.ok(quips.en.warden.includes('Act casual.'));

  assert.equal(context.__testRestConstants.lowFullnessMax, 35);
  assert.equal(context.__testRestConstants.wardenNearbyDist, 280);
  assert.equal(context.__testRestConstants.hardLandingVy, 750);
});

test('contextual quips react to low fullness, biome and a nearby warden via the seeded rest RNG', () => {
  const { elements, context } = createContext('current');
  elements.get('startBtn').dispatch('click');
  vm.runInNewContext('dogs.length = 0; pedestrians.length = 0; wardens.length = 0; streetEvents.nextIn = 999;', context);
  const segments = context.__testBiomeSegments();
  const quips = context.__testRestContextQuips.en;

  const collectUntil = (category, setup, id, attempts = 60) => {
    vm.runInNewContext(setup, context);
    const seen = new Set();
    let categorySeen = null;
    for (let i = 0; i < attempts; i++) {
      context.__testForceRestAnimation(id, {});
      const state = restState(context);
      categorySeen = state.contextCategory;
      for (const bubble of state.bubbles) seen.add(bubble.text);
      if (quips[category].some(line => seen.has(line))) break;
    }
    assert.equal(categorySeen, category, `${id} forcings should snapshot the ${category} context`);
    assert.ok(
      quips[category].some(line => seen.has(line)),
      `expected a ${category} quip within ${attempts} forced rests, saw: ${[...seen].join(' | ')}`
    );
    return seen;
  };

  const metro = segments.find(s => s.id === 'metro');
  collectUntil('metro', `player.treeFullness = 100; player.x = ${metro.startX + 200}; wardens.length = 0;`, 'rubHands');

  const home = segments.find(s => s.id === 'home');
  collectUntil('home', `player.treeFullness = 100; player.x = ${home.startX + 200}; wardens.length = 0;`, 'rubHands');

  // A stripped tree pre-empts even a signature-line animation most rests.
  collectUntil('lowFullness', 'player.treeFullness = 20; wardens.length = 0;', 'quickStretch', 30);

  // The low-fullness threshold is inclusive: 35% counts, 36% does not.
  vm.runInNewContext('player.treeFullness = 35; wardens.length = 0;', context);
  context.__testForceRestAnimation('rubHands', {});
  assert.equal(restState(context).contextCategory, 'lowFullness');
  vm.runInNewContext(`player.treeFullness = 36; player.x = ${segments[0].startX + 200};`, context);
  context.__testForceRestAnimation('rubHands', {});
  assert.equal(restState(context).contextCategory, segments[0].id);

  // A warden bearing down always gets the pointed line, from the carrier on
  // the warden's side, instead of the animation's signature bubble.
  vm.runInNewContext('player.treeFullness = 100; wardens.length = 0; wardens.push({ x: player.x - 120, y: getGroundY() - 54, w: 30, h: 54, active: true });', context);
  context.__testForceRestAnimation('quickStretch', {});
  let state = restState(context);
  assert.equal(state.contextCategory, 'warden');
  assert.equal(state.wardenSide, -1);
  assert.equal(state.bubbles.length, 1);
  assert.ok(quips.warden.includes(state.bubbles[0].text));
  assert.equal(state.bubbles[0].carrier, 0, 'the rear carrier speaks up when the warden approaches from the left');

  // A distant warden does not trigger it: signature dialogue plays as usual.
  vm.runInNewContext('wardens[0].x = player.x + 620;', context);
  context.__testForceRestAnimation('quickStretch', {});
  state = restState(context);
  assert.notEqual(state.contextCategory, 'warden');
  assert.deepEqual(state.bubbles.map(b => b.text), ['I just heard something pop.', "You're taking the couch tonight."]);

  // The picker returns the French pool once the game is in French.
  context.TinselI18n.setLanguage('fr');
  const frenchPick = context.__testPickContextualQuip('metro', 4242);
  assert.ok(context.__testRestContextQuips.fr.metro.includes(frenchPick), 'French picker should draw from the French pool');
  context.TinselI18n.setLanguage('en');

  // Same seed, same contextual sequence: rest bubbles replay identically.
  function sampleContextSequence(seed) {
    const game = createContext('current');
    game.elements.get('levelSeedInput').value = seed;
    game.elements.get('generateLevelBtn').dispatch('click');
    vm.runInNewContext('dogs.length = 0; pedestrians.length = 0; wardens.length = 0; streetEvents.nextIn = 999;', game.context);
    const metroSeg = game.context.__testBiomeSegments().find(s => s.id === 'metro');
    vm.runInNewContext(`player.treeFullness = 100; player.x = ${metroSeg.startX + 200};`, game.context);
    const seq = [];
    for (let i = 0; i < 50; i++) {
      vm.runInNewContext('player.isResting = true; player.restTimer = REST_DURATION; startRestAnimation();', game.context);
      seq.push(restState(game.context).bubbles.map(b => b.text));
    }
    return seq.flat();
  }
  const firstRun = sampleContextSequence('context-quips-2026');
  const repeatRun = sampleContextSequence('context-quips-2026');
  assert.deepEqual(firstRun, repeatRun, 'seeded contextual quips must replay identically');
  assert.ok(firstRun.some(line => quips.metro.includes(line)), 'a seeded run in Metro Dig should surface metro quips');
});

test('rests puff breath from both carriers and the pal, three exhales per pause', () => {
  const { elements, context } = createContext('current');
  elements.get('startBtn').dispatch('click');
  vm.runInNewContext('dogs.length = 0; pedestrians.length = 0; wardens.length = 0; streetEvents.nextIn = 999; particles.length = 0;', context);
  vm.runInNewContext('player.treeFullness = 100; companion.x = player.x - 70; companion.y = player.y + player.h; companion.dir = -1;', context);
  const player = context.__testPlayer;
  const footY = player.y + player.h;
  const mouths = [
    { x: player.x + 11 + 8, y: footY - 38 },          // rear carrier, facing right
    { x: player.x + player.w - 21 - 8, y: footY - 38 }, // front carrier, facing left
    { x: player.x - 70 - 13, y: footY - 20 }              // pal, facing left
  ];

  context.__testForceRestAnimation('rubHands', {});
  for (const elapsed of [0.20, 0.70, 1.22]) {
    vm.runInNewContext(`restAnim.elapsed = ${elapsed}; updateRestAnimations(0.05);`, context);
  }
  const particles = JSON.parse(vm.runInNewContext('JSON.stringify(particles)', context));
  const breaths = particles.filter(p => p.grow === 4.5 && p.color === '#f8fafc' && p.gravity === -16);
  assert.equal(breaths.length, 9, 'three exhales × two carriers + pal per 1.5s rest');
  for (const mouth of mouths) {
    assert.ok(
      breaths.some(p => Math.abs(p.x - mouth.x) < 1 && Math.abs(p.y - mouth.y) < 1),
      `expected a breath puff at (${mouth.x}, ${mouth.y})`
    );
  }
  for (const puff of breaths) {
    assert.ok(puff.vy < 0, 'breath puffs should drift upward');
    assert.ok(puff.size >= 1.8 && puff.size <= 2.5, 'breaths stay tiny');
  }

  // Below the hard-landing threshold nothing spawns; at it, the party exhales.
  vm.runInNewContext('particles.length = 0;', context);
  assert.equal(vm.runInNewContext('spawnHardLandingBreathPuffs(749)', context), false);
  assert.equal(JSON.parse(vm.runInNewContext('particles.length', context)), 0);
  assert.equal(vm.runInNewContext('spawnHardLandingBreathPuffs(750)', context), true);
  assert.equal(JSON.parse(vm.runInNewContext('particles.length', context)), 3);
});

test('hard landings puff breath cosmetically while soft landings do not', () => {
  const { elements, context } = createContext('current');
  elements.get('startBtn').dispatch('click');
  vm.runInNewContext('dogs.length = 0; pedestrians.length = 0; wardens.length = 0; streetEvents.nextIn = 999;', context);

  function land(speed) {
    vm.runInNewContext(`
      particles.length = 0;
      player.isResting = false;
      player.restTimer = 0;
      player.x = 150;
      player.y = getGroundY() - player.h - 6;
      player.vy = ${speed};
      player.vx = 0;
      player.onGround = false;
      player.invulnTimer = 0;
      player.treeFullness = 100;
      companion.x = 80;
      companion.y = getGroundY();
      companion.dir = 1;
    `, context);
    context.__testUpdate(0.05);
    return JSON.parse(vm.runInNewContext('JSON.stringify({ particles, onGround: player.onGround, treeFullness: player.treeFullness })', context));
  }

  const breathOf = particles => particles.filter(p => p.grow === 4.5 && p.color === '#f8fafc' && p.gravity === -16);

  const soft = land(180);
  assert.equal(soft.onGround, true);
  assert.equal(breathOf(soft.particles).length, 0, 'a gentle touchdown stays quiet');
  assert.equal(soft.treeFullness, 100);

  const hard = land(820);
  assert.equal(hard.onGround, true);
  const breaths = breathOf(hard.particles);
  assert.equal(breaths.length, 3, 'hard landing: both carriers and the pal exhale');
  assert.ok(breaths.some(p => Math.abs(p.x - (150 + 11 + 8)) < 2), 'rear carrier breath puff');
  assert.ok(breaths.some(p => Math.abs(p.x - (150 + 96 - 21 - 8)) < 2), 'front carrier breath puff');
  assert.ok(breaths.some(p => Math.abs(p.x - (80 + 13)) < 2), 'pal breath puff');
  assert.equal(hard.treeFullness, 100, 'breath puffs must never change gameplay state');
});
