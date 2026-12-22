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

// The test hook builds its stories with phase 0.7s and a 7.2s loop, so a cycle
// position u is reached at t = u * 7.2 - 0.7 (wrapped into loop >= 1 only where
// a test says so). Unless told otherwise the window is still far up the street.
function routineAt(context, kind, u, distance = -2000) {
  return pose(context, kind, distance, u * 7.2 - 0.7 + 7.2);
}

function wrappingAt(context, u, distance = 2000) {
  return routineAt(context, 'wrapping', u, distance);
}

const ALL_KINDS = ['baking', 'cat', 'curtains', 'dancing', 'dog', 'heart', 'kid', 'tree', 'wrapping'];
const range = (from, to, step) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
// The first distance, walking in from the left, at which something is true.
const firstWhere = (check) => range(-700, 0, 5).find(check);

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

  // Every named vignette shows up, and Frostbite alone shows all of them.
  const kinds = new Set(stories.map(s => s.kind));
  assert.deepEqual([...kinds].sort(), ALL_KINDS);
  assert.deepEqual(Object.keys(counts.frostbite).sort(), ALL_KINDS);

  // Hearts need frost to be drawn in, so they belong to Frostbite only.
  assert.ok(counts.frostbite.heart >= 2, 'Frostbite should hold a few frost hearts');
  assert.deepEqual(stories.filter(s => s.kind === 'heart' && s.biomeId !== 'frostbite'), []);

  // Next-door neighbours are never up to the same thing.
  const street = stories.slice().sort((a, b) => a.x - b.x);
  for (let i = 1; i < street.length; i++) {
    assert.notEqual(street[i].kind, street[i - 1].kind, `two ${street[i].kind} windows in a row at ${street[i].x}`);
  }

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

test('every story goes by in its own stretch of the street, and in plain sight', () => {
  // The skyline slides at its own pace, so a window's own x says little about
  // where the carriers are when it passes. Walk there and see.
  for (const game of [startCampaign(), startSeeded('window-check-1'), startSeeded('window-check-2')]) {
    for (const width of [600, 1280]) {
      const passes = JSON.parse(vm.runInContext(`(() => {
        const passes = [];
        for (const building of buildings) {
          for (const win of building.windows) {
            if (!win.story) continue;
            let x = 150;
            const ahead = () => building.x + win.rx + 8
              + Math.max(0, x - ${width} * 0.34) * SKYLINE_PARALLAX - (x + player.w / 2);
            while (x < HOME_X && ahead() > 0) x += 10;
            const hill = platforms.find(p => p.style === 'hill' && x >= p.x && x <= p.x + p.w);
            passes.push({
              kind: win.story.kind,
              biomeId: win.story.biomeId,
              reached: x < HOME_X,
              around: [x - 400, x, x + 400].map(at => biomeAt(at).id),
              clearance: building.h - win.ry - 22 - (hill ? hill.yOffset : 0)
            });
          }
        }
        return JSON.stringify(passes);
      })()`, game.context));
      assert.ok(passes.length >= 35);
      for (const pass of passes) {
        const where = `${pass.kind} (${pass.biomeId}, ${width}px wide)`;
        assert.ok(pass.reached, `${where} should come past before the front door`);
        assert.ok(pass.around.includes(pass.biomeId), `${where} came past in ${pass.around[1]}`);
        assert.ok(pass.clearance > 0, `${where} should not be hidden behind the final hill`);
      }
    }
  }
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

test('a frost heart is rubbed, drawn and signed with a face, then waves you by', () => {
  const { context } = startCampaign();
  const alone = u => routineAt(context, 'heart', u);

  // Left alone: rub a patch, draw the heart, look out, let the frost return.
  assert.ok(alone(0.2).marks[0].wipe > 0 && alone(0.2).marks[0].heart === 0, 'the patch is rubbed first');
  assert.equal(alone(0.45).marks[0].wipe, 1);
  assert.ok(alone(0.45).marks[0].heart > 0.2 && alone(0.45).marks[0].heart < 0.8, 'then the heart is traced');
  assert.ok(alone(0.45).pointing > 0.9, 'with one finger');
  assert.equal(alone(0.45).face, 0, 'nobody shows until the heart is done');
  assert.equal(alone(0.75).marks[0].heart, 1);
  assert.equal(alone(0.75).face, 1, 'then a face appears in the patch');
  assert.ok(alone(0.985).marks[0].clear < 0.01, 'and it all frosts over before the next time round');

  // Walking up plays the same story for you, whatever they were up to.
  for (const t of [1, 3.3, 5.9]) {
    const forYou = distance => {
      const p = pose(context, 'heart', distance, t);
      return { ...p, ...p.marks[1] };
    };
    assert.ok(forYou(-450).wipe > 0 && forYou(-450).heart === 0);
    assert.ok(forYou(-280).wipe === 1 && forYou(-280).heart > 0 && forYou(-280).heart < 1);
    assert.ok(forYou(-280).face < 0.01 && forYou(-280).wave === 0);
    const beneath = forYou(0);
    assert.deepEqual([beneath.heart, beneath.face, beneath.wave], [1, 1, 1]);
    assert.ok(Math.hypot(beneath.hand.x - 10.5, beneath.hand.y - 19.8) < 7.4, 'the hand waves inside the cleared patch');
    // Behind you it frosts over; it is never rubbed out backwards.
    assert.deepEqual([forYou(420).wipe, forYou(420).heart], [1, 1]);
    assert.ok(forYou(420).clear > 0 && forYou(420).clear < 1);
    assert.equal(forYou(700).clear, 0);
  }
  const waves = range(0, 1, 0.05).map(t => pose(context, 'heart', 0, t).hand.x);
  assert.ok(Math.max(...waves) - Math.min(...waves) > 3, 'the wave is wide enough to read');
});

test('the dog thumps its tail alone, then pricks up, barks and jumps up at the glass', () => {
  const { context } = startCampaign();
  const over = (distance, field, seconds = 6) =>
    range(0, seconds, 1 / 60).map(t => pose(context, 'dog', distance, t)[field]);

  const thumps = over(-2000, 'thump');
  assert.ok(Math.max(...thumps) > 0.9 && Math.min(...thumps) === 0, 'the tail lifts and smacks the sill');
  for (const field of ['ears', 'jaw', 'wag', 'rear', 'crouch']) {
    assert.ok(over(-2000, field).every(value => Math.abs(value) === 0), `no ${field} while nobody is about`);
  }

  // Ears, then barking, then a crouch, then up.
  const ears = firstWhere(d => pose(context, 'dog', d, 1).ears > 0.5);
  const barks = firstWhere(d => Math.max(...over(d, 'jaw', 1.2)) > 0.5);
  const crouch = firstWhere(d => pose(context, 'dog', d, 1).crouch > 0.5);
  const rear = firstWhere(d => pose(context, 'dog', d, 1).rear > 0.5);
  assert.ok(ears < barks && barks < crouch && crouch < rear, `ears ${ears}, barks ${barks}, crouch ${crouch}, up ${rear}`);

  // Underneath: paws up, still barking, tail going several times a second.
  assert.ok(pose(context, 'dog', 0, 1).rear >= 1);
  assert.ok(Math.max(...over(0, 'jaw', 1.2)) > 0.9);
  const wag = over(0, 'wag', 1);
  const swings = wag.filter((value, i) => i > 0 && Math.sign(value) !== Math.sign(wag[i - 1])).length;
  assert.ok(swings >= 5, `a frantic tail changes direction constantly (got ${swings})`);
  assert.ok(over(0, 'thump').every(value => value === 0), 'and no longer thumps the sill');

  assert.equal(pose(context, 'dog', 420, 1).rear, 0, 'it drops back down once you have passed');
  assert.ok(pose(context, 'dog', 420, 1).ears > 0.5, 'but listens after you a little longer');
});

test('the tree is decorated in order, and yours is noticed in two stages', () => {
  const { context } = startCampaign();
  const alone = u => routineAt(context, 'tree', u);
  const spots = JSON.parse(vm.runInContext('JSON.stringify(WINDOW_TREE_SPOTS)', context));

  const hanging = alone(0.265);
  const spot = spots[hanging.spot];
  assert.ok(Math.hypot(hanging.hand.x - spot.x, hanging.hand.y - spot.y) < 0.5, 'the hand reaches the branch');
  assert.ok(hanging.carrying === 1 && hanging.hung === 0);
  assert.ok(alone(0.31).carrying === 0 && alone(0.31).hung === 1, 'and leaves the bauble there');

  assert.equal(alone(0.4).topperTilt, 0, 'the topper sits still until it is touched');
  const wobble = range(0.53, 0.66, 0.005).map(u => alone(u).topperTilt);
  assert.ok(Math.max(...wobble) > 0.2 && Math.min(...wobble) < -0.2, 'then wobbles both ways');
  assert.ok(alone(0.58).stretch > 0.95 && alone(0.58).hand.y < 8, 'at full stretch');
  assert.ok(Math.abs(alone(0.9).topperTilt) === 0);
  assert.deepEqual([alone(0.9).hips, alone(0.9).step], [1, 1], 'then a step back, hands on hips');
  assert.deepEqual([alone(0.58).hips, alone(0.58).step], [0, 0]);

  // The next time round is another branch, and each branch changes colour.
  const next = pose(context, 'tree', -2000, 0.3 * 7.2 - 0.7 + 2 * 7.2);
  assert.notEqual(next.spot, alone(0.3).spot);
  for (const turn of range(0, 12, 1)) {
    assert.notEqual(context.windowTreeBauble(turn), context.windowTreeBauble(turn + spots.length));
  }

  // Stage one: they turn round. Stage two: they point, and company leans in.
  const turned = firstWhere(d => Math.abs(pose(context, 'tree', d, 1).turn) < 0.1);
  const pointed = firstWhere(d => pose(context, 'tree', d, 1).point > 0.5);
  assert.ok(turned + 60 < pointed, `turn first (${turned}), point later (${pointed})`);
  assert.equal(pose(context, 'tree', turned, 1).point, 0);
  assert.equal(pose(context, 'tree', turned, 1).friend, 0, 'they are still alone when they first look round');
  const beneath = pose(context, 'tree', 0, 1);
  assert.ok(beneath.point === 1 && beneath.friend >= 1);
  assert.ok(pose(context, 'tree', -180, 1).hand.x + 2 < beneath.hand.x, 'the arm follows you along the street');
  assert.deepEqual([pose(context, 'tree', -180, 1).pointAfter, beneath.pointAfter], [0, 0]);
  assert.equal(pose(context, 'tree', 180, 1).pointAfter, 1, 'and the other one points after you once you are past');
});

test('nothing hangs itself on the tree while the decorator is turned to you', () => {
  const { context } = startCampaign();
  const pace = vm.runInContext('WINDOW_STORY_PACE', context);
  // Whatever they are in the middle of when you turn up, walking by leaves the
  // tree just as it was, and they carry on from the same point afterwards.
  for (const u of range(0, 0.98, 0.02)) {
    const start = u * 7.2 - 0.7 + 7.2;
    const during = distance => pose(context, 'tree', distance, start + (distance + 460) / pace);
    const arriving = during(-460);
    for (const distance of range(-460, 460, 20)) {
      const now = during(distance);
      assert.ok(now.carrying < 0.01 && Math.abs(now.swing) < 0.01, `hands off the baubles (u ${u}, ${distance}px)`);
      assert.deepEqual([now.loop, now.spot], [arriving.loop, arriving.spot]);
      assert.ok(Math.abs(now.hung - arriving.hung) < 1e-6, `a bauble moved by itself (u ${u}, ${distance}px)`);
    }
    // Far behind you they are exactly as long into the routine as they would
    // have been without the interruption, less the time it took you to pass.
    const later = pose(context, 'tree', 2000, start + 932 / pace);
    const undisturbed = pose(context, 'tree', -2000, start);
    for (const field of ['step', 'hips', 'stretch', 'stoop', 'carrying', 'hung', 'topperTilt']) {
      assert.ok(Math.abs(later[field] - undisturbed[field]) < 1e-6, `${field} should resume where it stopped (u ${u})`);
    }
  }
});

test('the couple sway in hold, and one twirls under a raised arm as you pass', () => {
  const { context } = startCampaign();
  const sway = range(0, 6, 0.05).map(t => pose(context, 'dancing', -2000, t).sway);
  assert.ok(Math.max(...sway) > 0.95 && Math.min(...sway) < -0.95, 'a full sway each way');
  const hold = pose(context, 'dancing', -2000, 1);
  assert.deepEqual([hold.raise, hold.twirl], [0, 0]);
  assert.ok(hold.turn < -0.9 && hold.turn > -1.2, 'facing their partner');

  // The arm goes up before the turn starts, and both are done beneath you.
  const raised = firstWhere(d => pose(context, 'dancing', d, 1).raise > 0.5);
  const twirling = firstWhere(d => pose(context, 'dancing', d, 1).twirl > 0.5);
  assert.ok(raised < twirling, `arm up (${raised}) before the twirl (${twirling})`);
  assert.deepEqual([pose(context, 'dancing', 0, 1).raise, pose(context, 'dancing', 0, 1).twirl], [1, 1]);

  // Walking by turns them, and so does standing still to watch.
  const spin = (d, t) => pose(context, 'dancing', d, t).spin;
  assert.ok(spin(90, 1) - spin(-90, 1) > Math.PI);
  const quarters = new Set(range(0, 3.2, 0.05).map(t => {
    const { turn } = pose(context, 'dancing', 0, t);
    return `${Math.cos(turn) > 0} ${Math.sin(turn) > 0}`;
  }));
  assert.equal(quarters.size, 4, 'the twirl shows every side');
});

test('the baker opens the oven for the tray, and holds a gingerbread figure up to you', () => {
  const { context } = startCampaign();
  const alone = u => routineAt(context, 'baking', u);

  assert.ok(alone(0.1).grip > 0.5 && alone(0.1).door === 0, 'a mitt takes the handle before the door moves');
  assert.deepEqual([alone(0.21).door, alone(0.21).tray], [1, 0]);
  assert.ok(alone(0.2).glow > alone(0.5).glow + 0.2, 'heat pulses out as the door drops');
  assert.ok(alone(0.5).glow > alone(0).glow + 0.4, 'and the kitchen stays bright while it is open');
  assert.deepEqual([alone(0.5).tray, alone(0.5).hold], [1, 1]);
  assert.ok(alone(0.5).sniff > 0.9);
  assert.deepEqual([alone(0.98).door, alone(0.98).tray, alone(0.98).offer], [0, 0, 0]);

  // However the routine and your arrival overlap, the tray never passes
  // through a closed door, and there is always a figure for you at the end.
  for (const u of range(0, 1, 0.02)) {
    for (const distance of range(-600, 600, 25)) {
      const p = routineAt(context, 'baking', u, distance);
      if (p.tray > 0) assert.equal(p.door, 1, `tray out with the door at ${p.door} (u ${u}, ${distance}px)`);
    }
    const beneath = routineAt(context, 'baking', u, 0);
    assert.ok(beneath.tray === 1 && beneath.hold === 1 && beneath.offer >= 1);
    assert.equal(beneath.bend, 0, 'standing up straight to show it off');
  }
  const wiggle = range(0, 1, 0.05).map(t => pose(context, 'baking', 0, t).wiggle);
  assert.ok(Math.max(...wiggle) - Math.min(...wiggle) > 1.5, 'proudly wiggled');
});

test('the new scenes never jump, freeze or draw nonsense', () => {
  const { context } = startCampaign();
  const scenes = ['heart', 'dog', 'tree', 'dancing', 'baking'];
  // Counters and free-running angles may wrap, and how far the latest bauble
  // has been hung starts again with each new bauble.
  const free = new Set(['loop', 'spot', 'phase', 'spin', 'turn', 'hung', 'settled']);
  const flatten = p => Object.fromEntries(Object.entries(p).flatMap(([key, value]) => {
    if (free.has(key)) return [];
    if (typeof value === 'number') return [[key, value]];
    if (key === 'hand') return [['hand.x', value.x / 8], ['hand.y', value.y / 8]];
    // Layers of drawing only count for as much as can be seen of them.
    if (key === 'marks') return value.flatMap((m, i) => [[`wipe${i}`, m.wipe * m.clear], [`heart${i}`, m.heart * m.clear]]);
    return [];
  }));
  const frame = 1 / 120;
  const walks = {
    'left alone': i => [-2000, i * frame],
    'walked past': i => [-640 + i * frame * 192, 3 + i * frame],
    'walked back past': i => [640 - i * frame * 192, 3 + i * frame]
  };
  for (const kind of scenes) {
    for (const [name, at] of Object.entries(walks)) {
      let previous = null;
      for (let i = 0; i < 2 * 7.2 / frame; i++) {
        const now = flatten(pose(context, kind, ...at(i)));
        for (const [key, value] of Object.entries(now)) {
          assert.ok(Number.isFinite(value), `${kind}.${key} should be a number`);
          if (previous) {
            assert.ok(Math.abs(value - previous[key]) < 0.24,
              `${kind}.${key} jumps ${previous[key].toFixed(2)} -> ${value.toFixed(2)} ${name} (${at(i)})`);
          }
        }
        previous = now;
      }
    }
    // Stop anywhere on the way past and something still moves.
    for (const distance of range(-540, 540, 60)) {
      const still = range(0, 3, 0.25).map(t => JSON.stringify(flatten(pose(context, kind, distance, t))));
      assert.ok(new Set(still).size > 6, `${kind} freezes when you stand ${distance}px away`);
    }
  }

  // A real canvas silently drops calls with NaN in them, so use a strict one.
  let depth = 0;
  const check = (name, args) => {
    for (const arg of args) {
      assert.ok(typeof arg !== 'number' || Number.isFinite(arg), `${name}(${args.join(', ')})`);
      assert.ok(!/NaN|undefined/.test(String(arg)), `${name}(${args.join(', ')})`);
    }
  };
  const canvas = new Proxy({}, {
    get: (_, name) => (...args) => {
      check(String(name), args);
      if (name === 'save') depth++;
      if (name === 'restore') depth--;
      if (name === 'arc') assert.ok(args[2] >= 0, 'a radius is never negative');
      if (name === 'ellipse') assert.ok(args[2] >= 0 && args[3] >= 0, 'a radius is never negative');
      return { addColorStop: (...stop) => check('addColorStop', stop) };
    },
    set: (_, name, value) => {
      check(String(name), [value]);
      if (name === 'globalAlpha') assert.ok(value >= 0 && value <= 1, `globalAlpha ${value}`);
      return true;
    }
  });
  const draw = vm.runInContext('(canvas, story, distance, time) => { globalTime = time; drawWarmWindow(canvas, 0, 0, 21, 29, story, distance); }', context);
  for (const kind of scenes) {
    for (const variant of [0, 1, 2, 3, 4]) {
      for (const distance of range(-600, 600, 40)) {
        for (const time of range(0, 9.6, 0.8)) {
          draw(canvas, { kind, variant, phase: 2.1, period: 9.6, frost: 0.7 }, distance, time);
          assert.equal(depth, 0, `${kind} should leave the canvas as it found it`);
        }
      }
    }
  }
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
