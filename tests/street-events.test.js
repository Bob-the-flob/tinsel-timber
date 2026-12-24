'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { createContext } = require('./helpers');

const EVENT_IDS = [
  'santa', 'blizzard', 'dogwalker', 'carolers', 'snowfall',
  'sledge', 'delivery', 'reindeer', 'snowplough', 'lights'
];

function snapshot(context) {
  return JSON.parse(context.__testStreetEvents());
}

test('all ten street events are defined and every one can run without crashing', () => {
  const { elements, context } = createContext('current');
  assert.deepEqual([...context.__testEventIds].sort(), [...EVENT_IDS].sort());

  elements.get('startBtn').dispatch('click');
  context.__testPlayer.treeFullness = 5000;

  for (const id of EVENT_IDS) {
    assert.equal(context.__testForceEvent(id), true, `force event ${id}`);
    let snap = snapshot(context);
    assert.equal(snap.active, id, `${id} should be the active event`);
    assert.equal(snap.phase, 'active');

    // Let each event simulate for a moment; nothing should throw.
    for (let i = 0; i < 3; i++) context.__testUpdate(0.5);

    snap = snapshot(context);
    assert.equal(snap.active, id, `${id} should still be running after 1.5s`);
    assert.equal(context.__testState(), 'PLAYING', `${id} should not end the run by itself`);
  }
});

test('street events warn first and trigger roughly every 30–60 seconds', () => {
  const { elements, context } = createContext('current');
  elements.get('startBtn').dispatch('click');
  context.__testPlayer.treeFullness = 5000;

  let warnedAt = null;
  let firstTriggerAt = null;
  for (let i = 0; i < 140 && firstTriggerAt === null; i++) {
    context.__testUpdate(0.5);
    const snap = snapshot(context);
    if (warnedAt === null && snap.phase === 'warning') warnedAt = context.__testPlayer.elapsedTime;
    if (snap.history.length >= 1) firstTriggerAt = snap.times[0];
  }

  assert.ok(warnedAt !== null, 'the event should show a warning phase first');
  assert.ok(firstTriggerAt !== null, 'an event should trigger within 70 seconds');
  assert.ok(warnedAt < firstTriggerAt, 'the warning must precede the trigger');
  assert.ok(
    firstTriggerAt >= 30 && firstTriggerAt <= 63,
    `first trigger should land in the 30–60s window (was ${firstTriggerAt}s)`
  );

  let secondTriggerAt = null;
  for (let i = 0; i < 140 && secondTriggerAt === null; i++) {
    context.__testUpdate(0.5);
    const snap = snapshot(context);
    if (snap.history.length >= 2) secondTriggerAt = snap.times[1];
  }

  assert.ok(secondTriggerAt !== null, 'a second event should trigger');
  const gap = secondTriggerAt - firstTriggerAt;
  assert.ok(gap >= 29 && gap <= 62, `consecutive events should stay 30–60s apart (was ${gap}s)`);
});

test('seeded runs replay the identical street event schedule', () => {
  function run(seed) {
    const game = createContext('current');
    game.elements.get('levelSeedInput').value = seed;
    game.elements.get('generateLevelBtn').dispatch('click');
    game.context.__testPlayer.treeFullness = 5000;
    for (let i = 0; i < 300; i++) game.context.__testUpdate(0.5);
    return game.context.__testStreetEvents();
  }

  const first = run('holiday-events-7');
  const repeat = run('holiday-events-7');
  const different = run('holiday-events-8');

  const firstSnap = JSON.parse(first);
  assert.ok(firstSnap.history.length >= 1, 'events should trigger within 150 seconds');
  assert.equal(first, repeat, 'the same seed must replay the same events at the same times');
  assert.notEqual(first, different, 'a different seed should produce a different event schedule');
});

test('Christmas Lights Switch-On doubles bauble points for its duration', () => {
  const { elements, context } = createContext('current');
  elements.get('startBtn').dispatch('click');
  // resetGame rebuilds the bauble list, so re-point the exposed reference.
  vm.runInNewContext('window.__testBaubles = baubles;', context);

  assert.equal(context.__testForceEvent('lights'), true);
  assert.equal(snapshot(context).lightsOn, true);

  const bauble = context.__testBaubles[0];
  bauble.collected = false;
  context.__testPlayer.bonusPoints = 0;
  context.__testPlayer.x = bauble.x - context.__testPlayer.w + 6;
  context.__testUpdate(0);

  assert.equal(bauble.collected, true, 'the bauble should be collected');
  assert.equal(context.__testPlayer.bonusPoints, 150, 'double value adds a 150 point light bonus');
});

test('Christmas Carollers restore tree fullness while the carriers rest beside them', () => {
  const { elements, context } = createContext('current');
  elements.get('startBtn').dispatch('click');

  assert.equal(context.__testForceEvent('carolers'), true);
  const carolerX = snapshot(context).carolers[0];
  assert.ok(Number.isFinite(carolerX), 'carollers should spawn');

  context.__testPlayer.x = carolerX - 40;
  context.__testPlayer.isResting = true;
  context.__testPlayer.restTimer = 1.5;
  context.__testPlayer.treeFullness = 60;
  context.__testPlayer.invulnTimer = 5; // ignore the ambient commuter patrol nearby
  context.__testUpdate(0.5);

  assert.ok(
    context.__testPlayer.treeFullness > 60,
    `resting near carollers should heal (was ${context.__testPlayer.treeFullness}%)`
  );
});

test('a sudden blizzard pushes the carriers with the wind', () => {
  const { elements, context } = createContext('current');
  elements.get('startBtn').dispatch('click');

  assert.equal(context.__testForceEvent('blizzard'), true);
  const wind = snapshot(context).wind;
  assert.ok(wind !== 0, 'the blizzard should set a wind direction');

  context.__testPlayer.vx = 0;
  context.__testUpdate(0.5);

  assert.ok(
    Math.abs(context.__testPlayer.vx) > 100,
    `the wind should visibly push the player (vx was ${context.__testPlayer.vx})`
  );
  assert.ok(
    Math.sign(context.__testPlayer.vx) === Math.sign(wind),
    'the push should follow the wind direction'
  );
});

test('rooftop snowfall drops its drift from a real background rooftop', () => {
  const { elements, context } = createContext('current');
  elements.get('startBtn').dispatch('click');
  context.__testPlayer.treeFullness = 5000;

  assert.equal(context.__testForceEvent('snowfall'), true);

  const gy = vm.runInNewContext('getGroundY()', context);
  const started = snapshot(context);
  assert.equal(started.snowfall, 'shake');
  assert.ok(started.snowfallRoof, 'the drift should hang off a background building');

  // The chosen roof belongs to a building that really is in the skyline…
  const roof = started.snowfallRoof;
  const skyline = JSON.parse(context.__testLayout()).buildings;
  const building = skyline.find(b => b.x === roof.buildingX && b.w === roof.buildingW);
  assert.ok(building, 'the rooftop must belong to a generated skyline building');
  assert.equal(roof.buildingH, building.h);

  // …and the drift sits on top of it, at whatever height that building is,
  // rather than on a ledge drawn at a fixed height above the street.
  assert.equal(
    roof.y,
    gy - building.h - 6 - started.snowfallPile.h,
    'the drift should rest on that roof'
  );
  const { camera, parallax } = vm.runInNewContext(
    '({ camera: cameraX, parallax: SKYLINE_PARALLAX })', context
  );
  const buildingLeft = roof.buildingX + camera * parallax;
  assert.ok(
    roof.x >= buildingLeft && roof.x <= buildingLeft + roof.buildingW,
    `the drift (x=${roof.x}) should sit within its roof (${buildingLeft}–${buildingLeft + roof.buildingW})`
  );

  // Once it lets go it starts falling from that same rooftop.
  context.__testUpdate(1.35); // ends the 1.3s shake
  const falling = snapshot(context);
  assert.equal(falling.snowfall, 'fall');
  assert.ok(
    Math.abs(falling.snowfallPile.x - falling.snowfallRoof.x) <= 4 &&
    Math.abs(falling.snowfallPile.y - falling.snowfallRoof.y) <= 4,
    'the falling drift should start where the rooftop drift was'
  );

  // And it still lands on the street and leaves a snowbank behind.
  let guard = 0;
  while (snapshot(context).snowfall === 'fall' && guard++ < 200) context.__testUpdate(0.05);
  const landed = snapshot(context);
  assert.equal(landed.snowfall, 'landed');
  assert.equal(landed.snowbanks, 1, 'the landed drift should leave a snowbank');
});
