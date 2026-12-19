'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { createContext } = require('./helpers');

const POWER_UP_IDS = [
  'gloves', 'boots', 'magnet', 'scarf', 'netting',
  'gingerbread', 'bell', 'golden', 'carrot'
];

function evaluate(context, source) {
  return vm.runInNewContext(source, context, { timeout: 2000 });
}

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

function festiveSnapshot(context) {
  return JSON.parse(context.__testFestiveState());
}

function resetIsolated(context) {
  evaluate(context, `(() => {
    resetFestiveAdventures();
    clearStreetEventEntities();
    streetEvents.phase = 'idle';
    streetEvents.active = null;
    streetEvents.warningDef = null;
    streetEvents.nextIn = 999;
    biomeWind.strength = 0;
    player.x = 150;
    player.y = getGroundY() - player.h;
    player.vx = 0;
    player.vy = 0;
    player.onGround = true;
    player.ridePlat = null;
    player.treeFullness = 100;
    player.invulnTimer = 0;
    player.shieldCharges = 0;
    player.collectedBaubles = [];
    player.baubleCombo = 0;
    player.baubleComboTimer = 0;
    player.baubleComboPoints = 0;
    player.bonusPoints = 0;
    player.workTimer = 0;
    player.isResting = false;
    player.restTimer = 0;
    player.elapsedTime = 0;
    keys.left = false;
    keys.right = false;
    keys.up = false;
    keys.jumpJustPressed = false;
  })()`);
}

test('festive generation is seeded, additive, and covers every new content family', () => {
  const first = startSeeded('festive-routes-42');
  const repeat = startSeeded('festive-routes-42');
  const different = startSeeded('festive-routes-43');

  assert.equal(first.context.__testBaubles.length, 75, 'the original collectible count is untouched');
  assert.deepEqual([...first.context.__testPowerUpIds].sort(), [...POWER_UP_IDS].sort());
  assert.equal(
    JSON.parse(first.context.__testLayout()).festive && true,
    true,
    'festive content is part of the deterministic layout snapshot'
  );
  assert.equal(first.context.__testLayout(), repeat.context.__testLayout());
  assert.notEqual(first.context.__testLayout(), different.context.__testLayout());

  for (const seed of ['winter-route-42', 'holiday-events-7', 'fir-99', 'z']) {
    const game = startSeeded(seed);
    const snapshot = festiveSnapshot(game.context);
    assert.equal(snapshot.routes.length, 5, `${seed}: one optional fork per biome`);
    assert.equal(snapshot.restSpots.length, 10, `${seed}: two rest destinations per biome`);
    assert.equal(snapshot.surfaces.length, 15, `${seed}: three local surfaces per biome`);
    assert.ok(snapshot.actors.length >= 15, `${seed}: new street life is populated`);
    assert.ok(snapshot.pickups.length >= 5, `${seed}: every rooftop route has a power-up`);
    assert.equal(snapshot.bonuses.filter(bonus => bonus.routeId).length, 20, 'four bonus baubles per fork');
    for (const fork of snapshot.routes) {
      const platformCount = evaluate(game.context, `platforms.filter(p => p.routeId === ${JSON.stringify(fork.id)}).length`);
      assert.equal(platformCount, 8, 'each fork has two entry, four upper, and two exit planks');
      assert.equal(snapshot.pickups.filter(pickup => pickup.routeId === fork.id).length, 1);
    }
  }

  const campaign = festiveSnapshot(startCampaign().context);
  assert.deepEqual([...new Set(campaign.surfaces.map(patch => patch.type))].sort(), [
    'blackice', 'cobble', 'deepSnow', 'downhill', 'slush', 'uphill'
  ]);
  assert.deepEqual([...new Set(campaign.actors.map(actor => actor.type))].sort(), [
    'cat', 'cyclist', 'skier', 'snowball', 'suitcase', 'tree'
  ]);
  assert.deepEqual([...new Set(campaign.restSpots.map(spot => spot.type))].sort(), [
    'bench', 'fireplace', 'lamp', 'tree'
  ]);
});

test('every festive pickup collects automatically and applies its own rule', () => {
  const { context } = startCampaign();
  for (const id of POWER_UP_IDS) {
    resetIsolated(context);
    evaluate(context, `(() => {
      player.treeFullness = 50;
      spawnFestivePowerUp(player.x + player.w * 0.5, player.h * 0.5, ${JSON.stringify(id)}, 0);
    })()`);
    context.__testUpdate(0);
    const snapshot = festiveSnapshot(context);
    assert.equal(snapshot.pickups.length, 1, id);
    assert.equal(snapshot.pickups[0].collected, true, `${id} should be collected on contact`);
    if (id === 'gingerbread') {
      assert.equal(context.__testPlayer.treeFullness, 60, 'gingerbread restores 10% immediately');
      assert.equal(snapshot.timers.gingerbread, undefined, 'instant pickups need no timer');
    } else if (id === 'carrot') {
      assert.equal(snapshot.timers.carrot, 1, 'the carrot is held until a reindeer approaches');
    } else {
      assert.ok(snapshot.timers[id] > 0, `${id} should start its timed effect`);
    }
  }
});

test('power-up timers expire in play and freeze while paused', () => {
  const { elements, context } = startCampaign();
  resetIsolated(context);
  evaluate(context, `activateFestivePowerUp('gloves', 2, false)`);
  context.__testUpdate(0.5);
  assert.equal(festiveSnapshot(context).timers.gloves, 1.5);

  elements.get('pauseBtn').dispatch('click');
  context.__testUpdate(5);
  assert.equal(festiveSnapshot(context).timers.gloves, 1.5, 'pause must not consume a boost');
  elements.get('resumeBtn').dispatch('click');
  context.__testUpdate(2);
  assert.equal(festiveSnapshot(context).timers.gloves, 0, 'the boost expires after its active duration');
});

test('tree netting halves damage and grippy gloves soften knockback without replacing shields', () => {
  const { context } = startCampaign();
  resetIsolated(context);
  const ordinary = evaluate(context, `(() => {
    applyTreeDamage(20, 'TEST', -140);
    return { fullness: player.treeFullness, vx: player.vx };
  })()`);
  assert.equal(ordinary.fullness, 80);
  assert.equal(ordinary.vx, -140);

  resetIsolated(context);
  const protectedResult = evaluate(context, `(() => {
    activateFestivePowerUp('netting', 15, false);
    activateFestivePowerUp('gloves', 15, false);
    applyTreeDamage(20, 'TEST', -140);
    return { fullness: player.treeFullness, vx: player.vx };
  })()`);
  assert.equal(protectedResult.fullness, 90, '20 damage becomes 10 with netting');
  assert.equal(protectedResult.vx, -63, 'gloves reduce knockback to 45%');

  resetIsolated(context);
  const shielded = evaluate(context, `(() => {
    player.shieldCharges = 1;
    activateFestivePowerUp('netting', 15, false);
    applyTreeDamage(20, 'TEST', -140);
    return { fullness: player.treeFullness, shields: player.shieldCharges };
  })()`);
  assert.equal(shielded.fullness, 100, 'the original shield still absorbs the whole hit first');
  assert.equal(shielded.shields, 0);
});

test('winter boots increase jump velocity and a woolly scarf blocks event wind', () => {
  const { context } = startCampaign();
  resetIsolated(context);
  evaluate(context, `keys.jumpJustPressed = true`);
  context.__testUpdate(0);
  assert.equal(context.__testPlayer.vy, -690);

  resetIsolated(context);
  evaluate(context, `activateFestivePowerUp('boots', 15, false); keys.jumpJustPressed = true`);
  context.__testUpdate(0);
  assert.ok(Math.abs(context.__testPlayer.vy - (-690 * 1.16)) < 0.0001);

  resetIsolated(context);
  assert.equal(context.__testForceEvent('blizzard'), true);
  evaluate(context, `activateFestivePowerUp('scarf', 20, false); player.vx = 0`);
  context.__testUpdate(0.5);
  assert.equal(context.__testPlayer.vx, 0, 'the scarf prevents the blizzard push');
  evaluate(context, `festivePowerUpTimers.scarf = 0; player.vx = 0`);
  context.__testUpdate(0.5);
  assert.notEqual(context.__testPlayer.vx, 0, 'the same wind works again after the scarf expires');
});

test('the festive magnet pulls baubles and the golden bauble stacks with Christmas lights', () => {
  const { context } = startCampaign();
  resetIsolated(context);
  const before = evaluate(context, `(() => {
    baubles.forEach(b => { b.collected = true; });
    const b = baubles[0];
    b.collected = false;
    b.x = player.x + player.w * 0.5 + 220;
    b.yOffset = 220;
    activateFestivePowerUp('magnet', 10, false);
    return { x: b.x, yOffset: b.yOffset };
  })()`);
  context.__testUpdate(0.1);
  const after = evaluate(context, `({ x: baubles[0].x, yOffset: baubles[0].yOffset, collected: baubles[0].collected })`);
  assert.ok(after.x < before.x, 'the magnet pulls the bauble horizontally');
  assert.ok(after.yOffset < before.yOffset, 'the magnet also pulls it toward the carriers');
  assert.equal(after.collected, false, 'this test bauble is pulled but not yet collected');

  resetIsolated(context);
  evaluate(context, `(() => {
    baubles.forEach(b => { b.collected = true; });
    const b = baubles[0];
    b.collected = false;
    b.x = player.x + player.w * 0.5;
    b.yOffset = player.h * 0.5;
    activateFestivePowerUp('golden', 10, false);
  })()`);
  context.__testUpdate(0);
  assert.equal(context.__testPlayer.bonusPoints, 150, 'golden doubles the base bauble value');

  context.__testForceEvent('lights');
  evaluate(context, `(() => {
    const b = baubles[1];
    b.collected = false;
    b.x = player.x + player.w * 0.5;
    b.yOffset = player.h * 0.5;
  })()`);
  context.__testUpdate(0);
  assert.equal(context.__testPlayer.bonusPoints, 450, 'lights and golden stack to triple value: 150 + 300');
});

test('the Christmas bell distracts dogs and the held carrot safely distracts a reindeer', () => {
  const bellGame = startCampaign();
  resetIsolated(bellGame.context);
  evaluate(bellGame.context, `(() => {
    const dog = dogs[0];
    player.x = dog.x;
    player.y = getGroundY() - player.h;
    player.invulnTimer = 5;
    activateFestivePowerUp('bell', 8, false);
  })()`);
  bellGame.context.__testUpdate(0);
  assert.equal(evaluate(bellGame.context, `dogs[0].state`), 'DISTRACTED');

  const carrotGame = startCampaign();
  resetIsolated(carrotGame.context);
  carrotGame.context.__testForceEvent('reindeer');
  evaluate(carrotGame.context, `(() => {
    streetEvents.reindeer.x = player.x + player.w * 0.5 + 100;
    player.invulnTimer = 5;
    activateFestivePowerUp('carrot', 0, false);
  })()`);
  carrotGame.context.__testUpdate(0);
  assert.equal(festiveSnapshot(carrotGame.context).timers.carrot, 0, 'the carrot is consumed on approach');
  assert.equal(evaluate(carrotGame.context, `streetEvents.reindeer.distractedTimer`), 3.5);
  carrotGame.context.__testUpdate(0.5);
  assert.equal(carrotGame.context.__testPlayer.treeFullness, 100, 'the distracted reindeer cannot charge into the player');
});

test('route planks stay intangible on the street, then support an opted-in rooftop run and rewards', () => {
  const { context } = startCampaign();
  evaluate(context, `streetEvents.nextIn = 999; player.invulnTimer = 999`);
  const forkId = evaluate(context, `festiveRouteForks[0].id`);
  assert.equal(evaluate(context, `isFestiveRoutePlatformSolid(platforms.find(p => p.routeId === '${forkId}'))`), false);

  evaluate(context, `(() => {
    const fork = festiveRouteForks[0];
    player.x = fork.startX + 40;
    player.y = getGroundY() - player.h;
    player.onGround = true;
    armFestiveRouteAtPlayer();
  })()`);
  assert.equal(festiveSnapshot(context).state.activeRouteId, forkId);
  assert.equal(evaluate(context, `isFestiveRoutePlatformSolid(platforms.find(p => p.routeId === '${forkId}'))`), true);

  evaluate(context, `(() => {
    const fork = festiveRouteForks[0];
    const plank = platforms.find(p => p.routeId === fork.id && p.routePart === 'upper');
    player.x = plank.x + 20;
    player.y = getGroundY() - plank.yOffset - player.h - 80;
    player.vx = 0;
    player.vy = 0;
    player.onGround = false;
    player.ridePlat = null;
  })()`);
  for (let frame = 0; frame < 20; frame++) context.__testUpdate(0.05);
  const landing = evaluate(context, `(() => ({
    onGround: player.onGround,
    feet: player.y + player.h,
    surface: player.ridePlat ? getGroundY() - player.ridePlat.yOffset : null,
    routeId: player.ridePlat ? player.ridePlat.routeId : null
  }))()`);
  assert.equal(landing.onGround, true);
  assert.equal(landing.routeId, forkId);
  assert.ok(Math.abs(landing.feet - landing.surface) < 2, 'the rooftop plank supports the carriers');
  assert.equal(evaluate(context, `festiveRouteForks[0].upperVisited`), true, 'landing on an upper plank records real route progress');

  evaluate(context, `(() => {
    cocoaStands = [];
    baubles.forEach(b => { b.collected = true; });
    festivePowerUpPickups.forEach(p => { p.collected = true; });
    const bonus = festiveRouteBonuses.find(b => b.routeId === '${forkId}');
    bonus.collected = false;
    bonus.revealed = true;
    bonus.life = Infinity;
    player.collectedBaubles = [];
    player.x = bonus.x - player.w * 0.5;
    player.y = getGroundY() - bonus.yOffset - player.h * 0.5;
    player.vx = 0;
    player.vy = 0;
    player.onGround = false;
    player.ridePlat = null;
    player.bonusPoints = 0;
  })()`);
  context.__testUpdate(0);
  assert.equal(context.__testPlayer.bonusPoints, 200, 'route baubles award bonus points, not extra core ornaments');
  assert.equal(context.__testPlayer.collectedBaubles.length, 0, 'the original wardrobe and Golden Star counts stay separate');

  evaluate(context, `(() => {
    const fork = festiveRouteForks[0];
    player.x = fork.endX + 120;
    player.y = getGroundY() - player.h;
    player.vx = 0;
    player.vy = 0;
    player.onGround = true;
    player.ridePlat = null;
    player.bonusPoints = 0;
  })()`);
  context.__testUpdate(0);
  assert.equal(context.__testPlayer.bonusPoints, 100, 'finishing the elevated route awards its completion bonus');
  assert.equal(evaluate(context, `festiveRouteForks[0].completed`), true);
  assert.equal(festiveSnapshot(context).state.activeRouteId, null);
});

test('arming a rooftop without reaching its upper planks does not award the completion bonus', () => {
  const { context } = startCampaign();
  evaluate(context, `(() => {
    const fork = festiveRouteForks[0];
    player.x = fork.startX + 40;
    player.y = getGroundY() - player.h;
    player.onGround = true;
    armFestiveRouteAtPlayer();
    player.x = fork.endX + 120;
    player.y = getGroundY() - player.h;
    player.onGround = true;
    player.ridePlat = null;
    player.bonusPoints = 0;
    updateFestiveRoutes();
  })()`);
  assert.equal(context.__testPlayer.bonusPoints, 0);
  assert.equal(evaluate(context, `festiveRouteForks[0].upperVisited`), false);
  assert.equal(evaluate(context, `festiveRouteForks[0].completed`), true);
});

test('new surfaces set distinct movement states and loose cobbles cause a small bump', () => {
  const { context } = startCampaign();
  const expectations = {
    blackice: ['onBlackIce', true],
    slush: ['onSlush', true],
    deepSnow: ['inDeepSnow', true],
    uphill: ['slopeDir', 1],
    downhill: ['slopeDir', -1],
    cobble: ['surfaceType', 'cobble']
  };
  for (const [type, [property, expected]] of Object.entries(expectations)) {
    resetIsolated(context);
    const result = evaluate(context, `(() => {
      festiveSurfacePatches = [{ x: player.x + player.w * 0.5 - 50, w: 100, type: '${type}', phase: 0 }];
      updateFestiveSurfaces(0, getGroundY());
      return { value: ${property === 'surfaceType' ? 'festiveAdventureState.surfaceType' : `player.${property}`} };
    })()`);
    assert.equal(result.value, expected, type);
  }

  resetIsolated(context);
  const rooftop = evaluate(context, `(() => {
    player.y = getGroundY() - 132 - player.h;
    player.onGround = true;
    festiveSurfacePatches = [{ x: player.x + player.w * 0.5 - 50, w: 100, type: 'blackice', phase: 0 }];
    updateFestiveSurfaces(0, getGroundY());
    return player.onBlackIce;
  })()`);
  assert.equal(rooftop, false, 'street ice must not make an elevated rooftop slippery');

  resetIsolated(context);
  const bump = evaluate(context, `(() => {
    festiveSurfacePatches = [{ x: player.x + player.w * 0.5 - 50, w: 100, type: 'cobble', phase: 0 }];
    player.vx = 100;
    festiveAdventureState.cobbleTimer = 0.01;
    updateFestiveSurfaces(0.02, getGroundY());
    return { vy: player.vy, onGround: player.onGround };
  })()`);
  assert.ok(bump.vy < 0);
  assert.equal(bump.onGround, false);
});

test('all six new street actors can move, collide, and use the existing damage rules', () => {
  const { context } = startCampaign();
  for (const type of ['suitcase', 'cyclist', 'tree', 'skier', 'snowball', 'cat']) {
    resetIsolated(context);
    const result = evaluate(context, `(() => {
      const actor = addFestiveStreetActor('${type}', player.x + 20, '${type}' === 'cat' ? 100 : 0, 1);
      updateFestiveStreetActors(0, getGroundY());
      return { fullness: player.treeFullness, damage: actor.damage, mode: actor.mode };
    })()`);
    assert.equal(result.fullness, 100 - result.damage, `${type} uses its telegraphed damage value`);
    if (type === 'cat') assert.equal(result.mode, 'darting', 'a nearby cat darts across the pavement');
  }
});

test('rest destinations grant their location bonus once per mandatory rest', () => {
  const { context } = startCampaign();
  const expected = { bench: 53, fireplace: 50, lamp: 50, tree: 55 };
  for (const type of Object.keys(expected)) {
    resetIsolated(context);
    const result = evaluate(context, `(() => {
      player.treeFullness = 50;
      player.isResting = true;
      player.elapsedTime = 10;
      festiveRestSpots = [{ id: 'rest-test', type: '${type}', x: player.x + player.w * 0.5 - 34, w: 68, phase: 0, lastRestAt: -1 }];
      festiveRouteBonuses = [{ x: player.x + player.w * 0.5, yOffset: 46, r: 10, value: 75, bobPhase: 0, revealed: false, life: 0, collected: false, spotId: 'rest-test', routeId: null }];
      updateFestiveSurfaces(0, getGroundY());
      const applied = applyFestiveRestSpotBonus();
      const secondApplication = applyFestiveRestSpotBonus();
      return {
        applied, secondApplication,
        fullness: player.treeFullness,
        scarf: festivePowerUpTimers.scarf,
        revealed: festiveRouteBonuses[0].revealed,
        life: festiveRouteBonuses[0].life
      };
    })()`);
    assert.equal(result.applied, true, type);
    assert.equal(result.secondApplication, false, `${type} cannot be triggered twice in one rest`);
    assert.equal(result.fullness, expected[type], type);
    if (type === 'fireplace') assert.equal(result.scarf, 8);
    if (type === 'lamp') {
      assert.equal(result.revealed, true);
      assert.equal(result.life, 12);
    }
  }
});

test('mandatory rests trigger spot bonuses and restside cocoa improves the original stand', () => {
  const { context } = startCampaign();
  resetIsolated(context);
  evaluate(context, `(() => {
    player.treeFullness = 50;
    player.workTimer = REST_INTERVAL - 0.01;
    festiveRestSpots = [{ id: 'bench-test', type: 'bench', x: player.x + player.w * 0.5 - 34, w: 68, phase: 0, lastRestAt: -1 }];
  })()`);
  context.__testUpdate(0.02);
  assert.equal(context.__testPlayer.isResting, true);
  assert.equal(context.__testPlayer.treeFullness, 53, 'the bench bonus fires when the mandatory rest begins');

  resetIsolated(context);
  evaluate(context, `(() => {
    player.treeFullness = 50;
    cocoaStands = [{ x: player.x + player.w * 0.5 - 32, used: false }];
  })()`);
  context.__testUpdate(0);
  assert.equal(context.__testPlayer.treeFullness, 65, 'ordinary cocoa still heals 15%');
  assert.equal(context.__testPlayer.bonusPoints, 100);

  resetIsolated(context);
  evaluate(context, `(() => {
    player.treeFullness = 50;
    player.workTimer = REST_INTERVAL - 0.01;
    cocoaStands = [{ x: player.x + player.w * 0.5 - 32, used: false }];
  })()`);
  context.__testUpdate(0.02);
  assert.equal(context.__testPlayer.treeFullness, 70, 'resting at cocoa heals 20%');
  assert.equal(context.__testPlayer.bonusPoints, 150);
});

test('orientation changes preserve a grounded rider’s height on rooftop planks', () => {
  const game = startCampaign();
  evaluate(game.context, `(() => {
    const plank = platforms.find(p => p.style === 'route' && p.routePart === 'upper');
    player.x = plank.x + 20;
    player.y = getGroundY() - plank.yOffset - player.h;
    player.onGround = true;
    player.ridePlat = plank;
  })()`);
  game.context.innerWidth = 390;
  game.context.innerHeight = 844;
  for (const handler of game.windowHandlers.get('resize') || []) handler();
  const result = evaluate(game.context, `(() => ({
    feet: player.y + player.h,
    surface: getGroundY() - player.ridePlat.yOffset,
    viewWidth,
    viewScale
  }))()`);
  assert.equal(result.viewWidth, 600);
  assert.equal(result.viewScale, 0.65);
  assert.ok(Math.abs(result.feet - result.surface) < 0.0001, 'the rider stays on the same plank after resizing');
});

test('all festive art and the compact HUD render cleanly together', () => {
  const { context } = startCampaign();
  evaluate(context, `(() => {
    for (const def of FESTIVE_POWER_UPS) {
      if (def.id !== 'gingerbread') activateFestivePowerUp(def.id, 5, false);
    }
    for (const bonus of festiveRouteBonuses) {
      if (!bonus.routeId) { bonus.revealed = true; bonus.life = 12; }
    }
    const fork = festiveRouteForks[0];
    player.x = fork.startX + 40;
    player.y = getGroundY() - player.h;
    player.onGround = true;
    armFestiveRouteAtPlayer();
    cameraX = 0;
    viewWidth = worldWidth + 500;
    const c = canvas.getContext('2d');
    const gy = getGroundY();
    for (const actor of festiveStreetActors) drawFestiveStreetActor(c, actor, gy);
    for (const spot of festiveRestSpots) drawFestiveRestSpot(c, spot, gy);
    for (const plank of platforms.filter(p => p.style === 'route')) drawFestiveRoutePlatform(c, plank, gy);
    drawFestiveSurfaces(c, gy);
    drawFestiveAdventures(c, gy);
    drawFestivePowerUpAura(c, player);
    drawFestiveAdventureHUD(c);
    viewWidth = 600;
    viewHeight = 800;
    cameraX = fork.startX - 100;
    player.y = getGroundY() - player.h;
  })()`);
  assert.doesNotThrow(() => context.__testRender());
});
