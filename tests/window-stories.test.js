'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { createContext } = require('./helpers');

function startCampaign() {
  const game = createContext('current');
  game.elements.get('startBtn').dispatch('click');
  return game;
}

function startSeeded(seed) {
  const game = createContext('current');
  game.elements.get('levelSeedInput').value = seed;
  game.elements.get('generateLevelBtn').dispatch('click');
  return game;
}

function pose(context, kind, distance, time, variant = 0) {
  return context.__testWindowStoryPose(kind, distance, time, variant);
}

// The test hook builds its wrapping story with phase 0.7s and a 7.2s loop, so
// a cycle position u is reached at t = u * 7.2 - 0.7 (wrapped into loop >= 1
// only where a test says so).
function wrappingAt(context, u, distance = 2000) {
  const t = u * 7.2 - 0.7 + 7.2;
  return pose(context, 'wrapping', distance, t);
}

test('campaign places warm-window stories in every biome, densest in Frostbite', () => {
  const { context } = startCampaign();
  const stories = JSON.parse(context.__testWindowStories());
  const counts = context.__testWindowStoryCounts();

  const totals = Object.fromEntries(
    Object.entries(counts).map(([biome, kinds]) => [
      biome,
      Object.values(kinds).reduce((sum, n) => sum + n, 0)
    ])
  );
  assert.deepEqual(
    Object.keys(totals).sort(),
    ['frostbite', 'home', 'market', 'metro', 'oldtown'],
    'every biome should have at least one story window'
  );
  assert.ok(totals.frostbite >= 10, `Frostbite should be the densest (got ${totals.frostbite})`);
  assert.ok(totals.frostbite > totals.market, 'Frostbite should beat Market Mile');
  assert.ok(totals.frostbite > totals.oldtown, 'Frostbite should beat Old Town');
  assert.ok(totals.market >= 6 && totals.oldtown >= 6, 'Market Mile and Old Town should both be well sprinkled');
  assert.ok(totals.metro >= 4, 'Metro Dig still gets a few windows home among the digging');
  assert.ok(stories.length >= 35, `a whole campaign should hold a few dozen stories (got ${stories.length})`);

  // Every named vignette shows up, and Frostbite alone shows all four.
  const kinds = new Set(stories.map(s => s.kind));
  assert.deepEqual([...kinds].sort(), ['cat', 'curtains', 'kid', 'wrapping']);
  assert.deepEqual(Object.keys(counts.frostbite).sort(), ['cat', 'curtains', 'kid', 'wrapping']);

  // The stories sit on real lit, warm windows and never share a window.
  const layout = JSON.parse(context.__testLayout());
  const storyWindows = [];
  for (const building of layout.buildings) {
    for (const win of building.windows) {
      if (win.story) storyWindows.push(win);
    }
  }
  assert.equal(storyWindows.length, stories.length, 'each story belongs to exactly one window');
  for (const win of storyWindows) {
    assert.equal(win.lit, true, 'a story window must be lit');
    assert.equal(win.warm, true, 'a story window must be warmly lit');
  }
  const xs = stories.map(s => s.x).sort((a, b) => a - b);
  assert.equal(new Set(xs).size, xs.length, 'no two stories share a window position');
  for (let i = 1; i < xs.length; i++) {
    assert.ok(xs[i] - xs[i - 1] > 200, `stories should be spread out, not clustered (${xs[i - 1]} -> ${xs[i]})`);
  }

  // Frostbite panes are frosty; warmer districts stay mostly clear.
  for (const story of stories) {
    if (story.biomeId === 'frostbite') {
      assert.ok(story.frost >= 0.55, 'Frostbite windows should be properly frosted');
    } else {
      assert.ok(story.frost <= 0.3, `a ${story.biomeId} window should be fairly clear`);
    }
  }
});

test('seeded routes reshuffle the stories but keep the Frostbite cluster', () => {
  const a = startSeeded('window-check-1');
  const b = startSeeded('window-check-1');
  const c = startSeeded('window-check-2');

  assert.equal(
    a.context.__testWindowStories(),
    b.context.__testWindowStories(),
    'the same seed should place the same window stories'
  );
  assert.notEqual(
    a.context.__testWindowStories(),
    c.context.__testWindowStories(),
    'a different seed should rearrange the window stories'
  );

  const counts = c.context.__testWindowStoryCounts();
  const total = biome => Object.values(counts[biome] || {}).reduce((sum, n) => sum + n, 0);
  assert.ok(total('frostbite') >= 10, 'Frostbite stays dense wherever the shuffle puts it');
  assert.ok(total('market') >= 6 && total('oldtown') >= 6, 'Market Mile and Old Town stay sprinkled');
  assert.ok(total('home') >= 5, 'the Home Stretch keeps its welcoming windows');
});

test('the kid looks down at play, then pops up and waves as the tree passes', () => {
  const { context } = startCampaign();

  const far = pose(context, 'kid', -2000, 1.3);
  assert.equal(far.rise, 0, 'far away the kid is down below the sill');
  assert.equal(far.wave, 0);
  assert.equal(far.headDown, 1, 'far away the kid is looking down at play');

  const approaching = pose(context, 'kid', -300, 1.3);
  assert.ok(approaching.rise > 0.15, 'the kid starts to pop up as the carriers near');
  assert.ok(approaching.wave > 0, 'the kid starts waving before you are underneath');

  const beneath = pose(context, 'kid', 0, 1.3);
  assert.equal(beneath.rise, 1, 'directly beneath, the kid is fully up');
  assert.equal(beneath.wave, 1, 'directly beneath, the kid waves at full tilt');
  assert.equal(beneath.headDown, 0);

  // The wave itself oscillates, and the kid bounces while excited.
  const angles = [0, 0.35, 0.7, 1.05].map(t => pose(context, 'kid', 0, t).waveAngle);
  assert.ok(Math.max(...angles) - Math.min(...angles) > 0.5, 'the waving arm swings back and forth');
  const bounces = [0, 0.3, 0.6, 0.9, 1.2].map(t => pose(context, 'kid', 0, t).bounce);
  assert.ok(Math.max(...bounces) > 0.7, 'the kid bounces with excitement up close');
  assert.equal(pose(context, 'kid', -2000, 0.3).bounce, 0, 'no bouncing at a distance');

  // Attention is symmetric: once you are well past, they settle back down.
  const gone = pose(context, 'kid', 2000, 1.3);
  assert.equal(gone.rise, 0);
  assert.equal(gone.wave, 0);
});

test('households turn to watch: cat tracks you, curtains part', () => {
  const { context } = startCampaign();

  // The cat looks toward the carriers from either side, and only while near.
  assert.ok(pose(context, 'cat', -260, 1).look < -0.3, 'cat watches left as you approach from there');
  assert.ok(pose(context, 'cat', 260, 1).look > 0.3, 'cat watches right after you pass');
  assert.equal(pose(context, 'cat', -2000, 1).look, 0, 'cat faces the room when nobody is near');
  assert.equal(pose(context, 'cat', -2000, 1).alert, 0);
  assert.equal(pose(context, 'cat', 0, 1).alert, 1, 'ears prick when you are underneath');
  assert.ok(pose(context, 'cat', 0, 1).earPrick > pose(context, 'cat', -2000, 1).earPrick);

  // Left alone the cat grooms; noticed, it stops grooming to watch.
  let groomTime = null;
  for (let t = 0; t < 12 && groomTime === null; t += 0.1) {
    if (pose(context, 'cat', -2000, t).groom > 0.5) groomTime = t;
  }
  assert.notEqual(groomTime, null, 'the cat should groom at some point when left alone');
  assert.equal(pose(context, 'cat', 0, groomTime).groom, 0, 'grooming stops when you pass beneath');

  // Slow blinks and a flicking tail happen on their own cycle.
  let sawBlink = false;
  for (let t = 0; t < 8 && !sawBlink; t += 0.05) {
    sawBlink = pose(context, 'cat', -2000, t).blink > 0.8;
  }
  assert.ok(sawBlink, 'the cat should blink slowly now and then');
  const tailA = pose(context, 'cat', -2000, 1).tailAngle;
  const tailB = pose(context, 'cat', -2000, 2.2).tailAngle;
  assert.ok(Math.abs(tailA - tailB) > 0.1, 'the tail tip should flick over time');

  // Curtains: a sliver when far, parting steadily as you near, wide beneath.
  const farOpen = pose(context, 'curtains', -2000, 1.3).open;
  assert.ok(farOpen < 0.2, `curtains start mostly drawn (got ${farOpen})`);
  assert.equal(pose(context, 'curtains', -2000, 1.3).rise, 0, 'nobody is at the gap when far away');
  let previous = -1;
  for (const dist of [430, 320, 200, 80, 0]) {
    const open = pose(context, 'curtains', -dist, 1.3).open;
    assert.ok(open >= previous, `curtains should part steadily (dist ${dist}: ${open} after ${previous})`);
    previous = open;
  }
  const beneath = pose(context, 'curtains', 0, 1.3);
  assert.ok(beneath.open > 0.85, 'the watcher throws the curtains wide as you pass');
  assert.equal(beneath.rise, 1, 'the watcher has risen into the gap');
  assert.ok(Math.abs(beneath.headTilt) < 0.01, 'head is level when you are directly below');
  assert.ok(pose(context, 'curtains', -200, 1.3).headTilt < 0, 'head tilts toward approaching carriers');
  assert.ok(pose(context, 'curtains', 200, 1.3).headTilt > 0, 'head tilts back as they pass');
});

test('the wrapper works through a whole present, in order, loop after loop', () => {
  const { context } = startCampaign();

  // Sheet pulled in across the loop boundary, then kept ready.
  assert.ok(wrappingAt(context, 0.97).sheetIn < wrappingAt(context, 0.02).sheetIn,
    'a fresh sheet slides in as one loop becomes the next');
  assert.equal(wrappingAt(context, 0.5).sheetIn, 1);

  // Left flap folds before the right flap.
  assert.equal(wrappingAt(context, 0.38).flapL, 1);
  assert.equal(wrappingAt(context, 0.38).flapR, 0);
  assert.equal(wrappingAt(context, 0.56).flapR, 1);
  assert.ok(wrappingAt(context, 0.56).flapL < 0.2, 'the left flap is already folded flat by then');

  // Tape comes after the folds; the finished gift slides away last.
  assert.equal(wrappingAt(context, 0.6).tape, 0);
  assert.ok(wrappingAt(context, 0.72).tape > 0, 'a tape strip appears mid-wrap');
  assert.equal(wrappingAt(context, 0.85).tape, 1);
  assert.equal(wrappingAt(context, 0.7).giftSlide, 0);
  assert.ok(wrappingAt(context, 0.88).giftSlide > 0, 'the gift starts to slide away');
  assert.equal(wrappingAt(context, 0.96).giftSlide, 1);
  assert.ok(wrappingAt(context, 0.9).finished > wrappingAt(context, 0.7).finished,
    'a finished present joins the stack as it slides away');

  // The right hand reaches out to the dispenser, then returns to the gift top.
  assert.ok(wrappingAt(context, 0.68).rightHand.x > wrappingAt(context, 0.5).rightHand.x,
    'the right hand reaches further right for the tape');
  assert.ok(wrappingAt(context, 0.68).rightHand.x > wrappingAt(context, 0.85).rightHand.x,
    'then comes back to press the tape on the gift');
  assert.ok(
    Math.abs(wrappingAt(context, 0.2).leftHand.x - wrappingAt(context, 0.5).leftHand.x) > 0.02,
    'the hands move while smoothing and folding'
  );

  // Each loop wraps a different coloured present, and the loop index advances.
  const first = wrappingAt(context, 0.5);
  const t0 = 0.5 * 7.2 - 0.7 + 7.2;
  const second = pose(context, 'wrapping', -2000, t0 + 7.2);
  assert.equal(second.loop, first.loop + 1);
  assert.notEqual(second.giftIndex, first.giftIndex, 'the next loop wraps a new colour');

  // Noticing the carriers pauses the wrapping: head up, hands resting.
  const busy = wrappingAt(context, 0.4, -2000);
  const paused = wrappingAt(context, 0.4, 0);
  assert.equal(busy.lookUp, 0);
  assert.equal(paused.lookUp, 1, 'the wrapper looks up from the wrapping as you pass');
  assert.ok(paused.lean < busy.lean, 'and sits back from the table to watch');
  assert.ok(paused.leftHand.y > busy.leftHand.y, 'hands come to rest lower, on the sill');
});

test('rendering story windows while passing them is pure background life', () => {
  const { context } = startCampaign();

  vm.runInNewContext(`(() => {
    const story = windowStories[0];
    player.x = story.x + 40;
    player.y = getGroundY() - player.h;
    player.vx = 0;
    player.vy = 0;
    player.onGround = true;
  })();`, context);

  const before = JSON.parse(context.__testWindowStories());
  for (let i = 0; i < 40; i++) {
    context.__testUpdate(0.05);
    context.__testRender();
  }
  assert.deepEqual(
    JSON.parse(context.__testWindowStories()),
    before,
    'walking past story windows must not change them (no pickups, no state)'
  );

  // Paused/idle rendering at several distances also stays draw-only.
  for (const dist of [-300, 0, 300]) {
    const p = pose(context, 'kid', dist, 2);
    assert.ok(p.notice >= 0 && p.notice <= 1);
  }
});
