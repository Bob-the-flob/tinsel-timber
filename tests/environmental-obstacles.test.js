'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { createContext } = require('./helpers');

const GROUND_TYPES = ['blackIce', 'slush', 'deepSnow', 'snowbank', 'cobbles', 'uphill', 'downhill'];
const MOVING_TYPES = ['snowball', 'snowballKid', 'skier', 'cyclist', 'suitcase', 'cat', 'boxWorker', 'treeCarrier'];

function begin(seed) {
  const game = createContext('current');
  if (seed) {
    game.elements.get('levelSeedInput').value = seed;
    game.elements.get('generateLevelBtn').dispatch('click');
  } else {
    game.elements.get('startBtn').dispatch('click');
  }
  return game;
}

test('snowy street surface and traffic obstacles populate campaign and seeded routes deterministically', () => {
  const first = begin('winter-obstacles-41');
  const repeat = begin('winter-obstacles-41');
  const other = begin('winter-obstacles-42');
  const layout = JSON.parse(first.context.__testLayout());
  const repeated = JSON.parse(repeat.context.__testLayout());
  const changed = JSON.parse(other.context.__testLayout());

  assert.deepEqual([...new Set(layout.sidewalkHazards.map(h => h.type))].sort(), [...GROUND_TYPES].sort());
  assert.deepEqual([...new Set(layout.movingHazards.map(h => h.type))].sort(), [...MOVING_TYPES].sort());
  assert.equal(first.context.__testLayout(), repeat.context.__testLayout(), 'same seed must produce the same obstacle layout');
  assert.notEqual(first.context.__testLayout(), other.context.__testLayout(), 'a different seed should alter obstacle placement');
  assert.ok(layout.movingHazards.some(h => h.type === 'treeCarrier'), 'seeded routes include the opposite-direction tree-carrying gag');
  assert.deepEqual(repeated.sidewalkHazards, layout.sidewalkHazards);
  assert.notDeepEqual(changed.sidewalkHazards, layout.sidewalkHazards);
  assert.doesNotThrow(() => first.context.__testRender(), 'all new hazard art should render on the canvas');
});

test('black ice, slush and deep snow each apply their distinct movement response', () => {
  const iceGame = begin();
  const ice = vm.runInNewContext("sidewalkHazards.find(h => h.type === 'blackIce')", iceGame.context);
  vm.runInNewContext(`player.x = ${ice.x + 10}; player.y = getGroundY() - player.h; player.onGround = true; player.vx = 0;`, iceGame.context);
  iceGame.context.__testUpdate(0.016);
  assert.equal(iceGame.context.__testPlayer.onIce, true, 'black ice engages the low-friction physics');

  const slushGame = begin();
  const slush = vm.runInNewContext("sidewalkHazards.find(h => h.type === 'slush')", slushGame.context);
  vm.runInNewContext(`player.x = ${slush.x + 5}; player.y = getGroundY() - player.h; player.onGround = true; player.vx = 0;`, slushGame.context);
  slushGame.context.__testUpdate(0.016);
  assert.ok(slushGame.context.__testPlayer.slushTimer > 0, 'slush leaves a brief traction penalty after contact');

  const snowGame = begin();
  const drift = vm.runInNewContext("sidewalkHazards.find(h => h.type === 'deepSnow')", snowGame.context);
  vm.runInNewContext(`player.x = ${drift.x + 5}; player.y = getGroundY() - player.h; player.onGround = true; player.vx = 0; keys.right = true;`, snowGame.context);
  snowGame.context.__testUpdate(0.016);
  assert.equal(snowGame.context.__testPlayer.inSnowbank, true, 'deep snow engages the slower walking speed');
});

test('snowbanks stop an unprepared crossing, snowballs grow, and rival tree carriers cause a comic collision', () => {
  const game = begin();
  const { context } = game;
  const bank = vm.runInNewContext("sidewalkHazards.find(h => h.type === 'snowbank')", context);
  vm.runInNewContext(`player.x = ${bank.x - 48}; player.y = getGroundY() - player.h; player.onGround = true; player.facing = 1; player.vx = 140;`, context);
  context.__testUpdate(0.016);
  assert.ok(context.__testPlayer.x < bank.x, 'a snowbank blocks ground-level passage until jumped');

  const ballGame = begin();
  const ball = vm.runInNewContext("movingHazards.find(h => h.type === 'snowball')", ballGame.context);
  const initialSize = ball.size;
  vm.runInNewContext('keys.right = false;', ballGame.context);
  ballGame.context.__testUpdate(1);
  assert.ok(ball.size > initialSize, 'a runaway snowball grows as it rolls');

  const treeGame = begin('head-on-tree-seed');
  const tree = vm.runInNewContext("movingHazards.find(h => h.type === 'treeCarrier')", treeGame.context);
  vm.runInNewContext(`
    player.x = ${tree.x}; player.y = getGroundY() - player.h; player.onGround = true;
    player.treeFullness = 100; player.invulnTimer = 0;
    const rival = movingHazards.find(h => h.type === 'treeCarrier');
    rival.minX = rival.x - 20; rival.maxX = rival.x + 20; rival.speed = 0; rival.dir = -1;
    for (const hazard of movingHazards) if (hazard !== rival) hazard.cooldown = 10;
    for (const pedestrian of pedestrians) pedestrian.x = -1000;
    for (const dog of dogs) dog.x = -1000;
  `, treeGame.context);
  treeGame.context.__testUpdate(0.016);
  assert.ok(treeGame.context.__testPlayer.treeFullness < 100, 'a head-on tree-carrying group collision costs tree fullness');
  assert.ok(treeGame.context.__testPlayer.vx < 0, 'the oncoming tree group knocks the carriers backward');
  assert.equal(
    vm.runInNewContext("floatingTexts.some(item => item.text === 'TWO TREES, ONE SIDEWALK!')", treeGame.context),
    true,
    'the collision displays the comic rival-tree message'
  );
});

test('uphill and downhill grades change the real ground height and reverse with travel direction', () => {
  const seed = 'reversible-hills-5';
  const world = begin(seed);
  const hills = JSON.parse(world.context.__testLayout()).sidewalkHazards;
  const uphill = hills.find(feature => feature.type === 'uphill');
  const downhill = hills.find(feature => feature.type === 'downhill');
  const elevation = (x) => vm.runInNewContext(`groundYAt(${x})`, world.context);

  assert.ok(elevation(uphill.x + uphill.w) < elevation(uphill.x) - 50, 'an uphill ramp raises the road and the following map');
  assert.ok(elevation(downhill.x + downhill.w) > elevation(downhill.x) + 50, 'a downhill ramp lowers the road and the following map');
  assert.ok(Math.abs(elevation(downhill.x + downhill.w + 40) - elevation(downhill.x + downhill.w)) < 0.01, 'the new elevation continues beyond the ramp');

  function velocityOnGrade(feature, moveKey) {
    const game = begin(seed);
    vm.runInNewContext(`
      const grade = sidewalkHazards.find(h => h.type === '${feature.type}');
      player.x = grade.x + grade.w * 0.5 - player.w * 0.5;
      player.y = groundYAt(player.x + player.w * 0.5) - player.h;
      player.onGround = true; player.vx = 0; player.vy = 0;
      keys.left = false; keys.right = false; keys.${moveKey} = true;
      for (const hazard of movingHazards) hazard.cooldown = 100;
      for (const ped of pedestrians) { ped.x = ped.minX = ped.maxX = -1000; }
      for (const dog of dogs) { dog.x = dog.homeX = -1000; dog.range = 0; }
      for (const tram of trams) tram.x = -1000;
    `, game.context);
    game.context.__testUpdate(0.016);
    const footGap = vm.runInNewContext('Math.abs(player.y + player.h - groundYAt(player.x + player.w * 0.5))', game.context);
    assert.ok(footGap < 1, 'the player stays planted on the changing street surface');
    return game.context.__testPlayer.vx;
  }

  const uphillRight = velocityOnGrade(uphill, 'right');
  const uphillLeft = velocityOnGrade(uphill, 'left');
  assert.ok(uphillRight > 0 && uphillLeft < 0);
  assert.ok(Math.abs(uphillLeft) > Math.abs(uphillRight), 'walking back down an uphill is quicker than climbing it');
  const downhillRight = velocityOnGrade(downhill, 'right');
  const downhillLeft = velocityOnGrade(downhill, 'left');
  assert.ok(downhillRight > 0 && downhillLeft < 0);
  assert.ok(Math.abs(downhillRight) > Math.abs(downhillLeft), 'walking back up a downhill slows like an uphill climb');
});
