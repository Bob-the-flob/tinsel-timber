'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { createContext } = require('./helpers');

function parse(json) {
  return JSON.parse(json);
}

test('the campaign has five biome mini-levels, each roughly five times the original length', () => {
  const { context } = createContext('current');
  const levels = context.__testLevels;
  assert.equal(levels.length, 5);

  assert.equal(
    JSON.stringify(Array.from(levels, l => l.name)),
    JSON.stringify(['Market Mile', 'Old Town Crossings', 'Metro Dig', 'Frostbite Boulevard', 'Home Stretch'])
  );
  assert.equal(
    JSON.stringify(Array.from(context.__testBiomeIds)),
    JSON.stringify(['market', 'oldtown', 'metro', 'frostbite', 'home'])
  );

  // The original level spans before the 5x expansion.
  const originalSpans = [1350, 1600, 1700, 1600, 1185];
  const campaignLengths = context.__testCampaignLengths;
  levels.forEach((level, i) => {
    const span = level.endX - level.startX;
    assert.equal(span, campaignLengths[i]);
    assert.ok(
      span >= originalSpans[i] * 4.8 && span <= originalSpans[i] * 5.2,
      `level ${i + 1} span ${span} should be ~5x the original ${originalSpans[i]}`
    );
    assert.ok(level.startX < level.endX);
    if (i > 0) assert.equal(level.startX, levels[i - 1].endX, 'campaign levels chain end to end');
  });
});

test('campaign runs generate one full biome stretch per mini-level with its signature features', () => {
  const { elements, context } = createContext('current');
  elements.get('startBtn').dispatch('click');

  const segments = context.__testBiomeSegments();
  assert.equal(segments.length, 5);
  segments.forEach((seg, i) => {
    assert.equal(seg.id, context.__testBiomeIds[i], 'campaign segment order matches the five biomes');
    assert.equal(seg.startX, context.__testLevels[i].startX);
    assert.equal(seg.endX, context.__testLevels[i].endX);
  });

  const entities = parse(context.__testEntities());

  // Market Mile: market stalls and shoppers carrying presents.
  assert.ok(entities.marketStalls >= 2, 'Market Mile should have market stalls');
  assert.ok(entities.shoppers >= 2, 'Market Mile should have shoppers carrying presents');

  // Old Town Crossings: narrow passages and passing trams.
  assert.ok(entities.archways >= 1, 'Old Town should have narrow archway passages');
  assert.ok(entities.trams.length >= 1, 'Old Town should have passing trams');

  // Metro Dig: moving construction platforms and timed machinery.
  assert.ok(entities.movingPlatforms.length >= 1, 'Metro Dig should have moving platforms');
  assert.ok(entities.pistons.length >= 1, 'Metro Dig should have timed press machinery');
  assert.ok(entities.barrierCarts.length >= 1, 'Metro Dig should have rolling temporary barriers');

  // Frostbite Boulevard: slippery ice and snowdrifts (gusts tick at runtime).
  const frostbite = segments.find(s => s.id === 'frostbite');
  const iceInFrostbite = entities.icePatches.filter(i => i.x >= frostbite.startX && i.x <= frostbite.endX);
  assert.ok(iceInFrostbite.length >= 3, 'Frostbite Boulevard should be icy');
  const driftsInFrostbite = entities.snowdrifts.filter(d => d.x >= frostbite.startX && d.x <= frostbite.endX);
  assert.ok(driftsInFrostbite.length >= 1, 'Frostbite Boulevard should have snowdrifts');

  // Home Stretch: neighbours, bunting and the final hill up to the house.
  const home = segments.find(s => s.id === 'home');
  const helpersOnRoad = entities.helpers.filter(h => h.x >= home.startX && h.x < home.endX);
  assert.ok(helpersOnRoad.length >= 3, 'Home Stretch should have helping neighbours');
  assert.ok(entities.bunting >= 2, 'Home Stretch should have celebration bunting');
  assert.ok(entities.hillTerraces.length >= 4, 'Home Stretch should end with the final hill');
  assert.ok(
    entities.hillTerraces.every(t => t.x > home.endX - 2000),
    'the hill terraces should sit at the end of the Home Stretch'
  );
  assert.equal(
    Math.max(...entities.hillTerraces.map(t => t.yOffset)),
    220,
    'the hill should climb to the house plateau'
  );
  assert.ok(entities.homeX > home.startX, 'the house sits inside the final biome');
});

test('seeded routes visit all five biomes with minimum lengths and a Home Stretch finale', () => {
  for (const seed of ['winter-route-42', 'holiday-events-7', 'fir-99', 'z']) {
    const { context } = createContext('current');
    const plan = context.__testPlanSeeded(seed);
    assert.equal(plan.length, 5, `seed ${seed} should plan five biome stretches`);

    const minLen = context.__testMinBiomeLength;
    for (const seg of plan) {
      assert.ok(
        seg.length >= minLen,
        `seed ${seed}: ${seg.biomeId} stretch (${seg.length}) must keep the minimum length ${minLen}`
      );
    }

    assert.equal(plan[4].biomeId, 'home', 'the Home Stretch always finishes the route');
    const journey = plan.slice(0, 4).map(s => s.biomeId);
    assert.deepEqual([...journey].sort(), ['frostbite', 'market', 'metro', 'oldtown'], 'all four journey biomes appear once');
    for (let i = 1; i < 4; i++) {
      assert.notEqual(plan[i].biomeId, plan[i - 1].biomeId, 'the same biome never repeats back to back');
    }
  }
});

test('seeded world generation is deterministic and honours the biome plan', () => {
  function startWithSeed(seed) {
    const game = createContext('current');
    game.elements.get('levelSeedInput').value = seed;
    game.elements.get('generateLevelBtn').dispatch('click');
    return game;
  }

  const first = startWithSeed('biome-check-1');
  const repeat = startWithSeed('biome-check-1');
  const different = startWithSeed('biome-check-2');

  assert.equal(first.context.__testLayout(), repeat.context.__testLayout(), 'same seed must regenerate the identical world');
  assert.notEqual(first.context.__testLayout(), different.context.__testLayout(), 'different seeds must rearrange the world');

  const plan = first.context.__testPlanSeeded('biome-check-1');
  const segments = first.context.__testBiomeSegments();
  assert.equal(segments.length, plan.length);
  let cursor = 150;
  plan.forEach((seg, i) => {
    assert.equal(segments[i].id, seg.biomeId);
    assert.equal(segments[i].startX, cursor);
    assert.equal(segments[i].endX, cursor + seg.length);
    cursor += seg.length;
  });

  const totalLength = cursor - 150;
  assert.ok(totalLength >= 30000, `a seeded route should be ~5x the old level length (was ${totalLength})`);
  assert.ok(totalLength <= 45000, `a seeded route should not balloon past ~5x (was ${totalLength})`);
});

test('biome backgrounds blend smoothly across borders', () => {
  const { context } = createContext('current');
  const segments = context.__testBiomeSegments();
  const border = segments[0].endX;

  const deepA = context.__testSkyPalette(segments[0].startX + 2000);
  const deepB = context.__testSkyPalette(segments[1].startX + 2000);
  const justLeft = context.__testSkyPalette(border - 1);
  const justRight = context.__testSkyPalette(border + 1);

  function colorDistance(a, b) {
    const parseRgb = str => str.match(/\d+/g).map(Number);
    const channels = str => [...parseRgb(str.top), ...parseRgb(str.middle), ...parseRgb(str.horizon)];
    const ra = channels(a);
    const rb = channels(b);
    return Math.hypot(...ra.map((v, i) => v - rb[i]));
  }

  assert.ok(colorDistance(deepA, deepB) > 20, 'the two biomes should have visibly different skies');
  assert.ok(
    colorDistance(justLeft, justRight) <= colorDistance(deepA, deepB) * 0.25 + 1,
    'the sky should change only gently across a biome border'
  );

  // Walking through the blend zone drifts from one palette to the other.
  const blendLeft = context.__testSkyPalette(border - 160);
  const blendRight = context.__testSkyPalette(border + 160);
  assert.ok(
    colorDistance(blendLeft, blendRight) > colorDistance(justLeft, justRight),
    'the blend should drift continuously across the border zone'
  );
});

test('market stall awnings and tram roofs are standable one-way platforms', () => {
  const { elements, context } = createContext('current');
  elements.get('startBtn').dispatch('click');

  const entities = JSON.parse(context.__testEntities());
  assert.ok(entities.stallTops.length >= 2, 'the campaign should place market stalls');
  assert.equal(entities.stallTops.length, entities.marketStalls, 'every market stall needs a walkable awning top');
  assert.ok(entities.tramTops.length >= 1, 'the campaign should place trams');
  assert.equal(entities.tramTops.length, entities.trams.length, 'every tram needs a walkable roof');

  const gy = vm.runInNewContext('getGroundY()', context);

  function dropOnto(style, frames) {
    vm.runInNewContext(`(() => {
      const target = platforms.find(p => p.style === '${style}');
      if (target.followTram) {
        // Force the tram to travel so the ride can be observed.
        target.followTram.dwell = 0;
        target.followTram.dir = 1;
        target.followTram.x = target.followTram.minX + 60;
      }
      player.x = (target.followTram ? target.followTram.x : target.x) + 30;
      player.y = ${gy} - target.yOffset - player.h - 110;
      player.vx = 0;
      player.vy = 0;
      player.onGround = false;
      player.ridePlat = null;
    })();`, context);
    for (let i = 0; i < frames; i++) {
      vm.runInNewContext('player.invulnTimer = Math.max(player.invulnTimer, 2);', context);
      context.__testUpdate(0.05);
    }
    return JSON.parse(vm.runInNewContext(`(() => {
      const target = platforms.find(p => p.style === '${style}');
      return JSON.stringify({
        onGround: player.onGround,
        feetY: player.y + player.h,
        surfaceY: ${gy} - target.yOffset,
        rideStyle: player.ridePlat ? player.ridePlat.style : null,
        surfaceX: target.x
      });
    })()`, context));
  }

  // Land on the striped market stall awning and stand there.
  const onStall = dropOnto('stall', 16);
  assert.equal(onStall.onGround, true, 'the player should land on the stall awning');
  assert.ok(Math.abs(onStall.feetY - onStall.surfaceY) < 2, 'the awning should hold the player at its top');
  assert.equal(onStall.rideStyle, 'stall');

  // Land on the tram roof and be carried along while it travels. The tram lives
  // in Old Town, so advance the campaign past the level-1 gate first.
  context.__testPlayer.x = context.__testLevels[0].endX - context.__testPlayer.w + 1;
  context.__testUpdate(0);
  elements.get('continueLevelBtn').dispatch('click');
  const onTram = dropOnto('tram', 26);
  assert.equal(onTram.onGround, true, 'the player should land on the tram roof');
  assert.ok(Math.abs(onTram.feetY - onTram.surfaceY) < 2, 'the tram roof should hold the player at its top');
  assert.equal(onTram.rideStyle, 'tram', 'the rider should stay aboard the moving tram');
  assert.ok(
    onTram.surfaceX > entities.tramTops[0].x + 100,
    `the tram should have travelled a good stretch during the ride (moved to ${onTram.surfaceX})`
  );
});
