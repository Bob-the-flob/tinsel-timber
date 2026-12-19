'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { createContext } = require('./helpers');

function petIn(context) {
  return vm.runInNewContext('companion', context);
}

test('the follower stays behind, mirrors turns, hops with the carriers and resets with a run', () => {
  const { elements, context, windowHandlers } = createContext('current');
  const pet = petIn(context);
  const player = context.__testPlayer;
  assert.equal(pet.x, player.x - 30);
  assert.equal(pet.y, player.y + player.h);
  assert.equal(pet.dir, 1);

  // Even when no simulation is running under the title screen, resize keeps
  // both the grounded carriers and their pet on the sidewalk.
  context.innerHeight += 20;
  windowHandlers.get('resize')[0]();
  assert.equal(pet.y, player.y + player.h);

  elements.get('startBtn').dispatch('click');
  vm.runInNewContext('keys.right = true', context);
  for (let i = 0; i < 20; i++) context.__testUpdate(1 / 60);
  assert.ok(player.x > 150 && pet.x > 120, 'the pet trots after a moving player');
  assert.ok(pet.x < player.x - 10, 'the pet stays to the rear while moving right');
  assert.ok(pet.step > 0, 'movement animates its legs');

  vm.runInNewContext('keys.right = false; keys.left = true', context);
  context.__testUpdate(1 / 60);
  assert.equal(pet.dir, -1, 'the pet turns with the player');
  assert.ok(pet.x > player.x + player.w, 'the pet repositions behind a left-facing player');

  // Its pose follows the player's foot height with a slight delay, including
  // jumps and platforms, without participating in collision calculations.
  const footBeforeJump = pet.y;
  player.vy = -600;
  player.onGround = false;
  context.__testUpdate(1 / 30);
  assert.ok(pet.y < footBeforeJump && pet.y > player.y + player.h);
  assert.equal(player.treeFullness, 100);

  elements.get('pauseBtn').dispatch('click');
  const pausedPose = [pet.x, pet.y, pet.step, pet.time];
  context.__testUpdate(0.5);
  assert.deepEqual([pet.x, pet.y, pet.step, pet.time], pausedPose, 'the pet freezes when paused');
  elements.get('resumeBtn').dispatch('click');
  player.x = 4000; // simulate a teleport/respawn rather than trotting 4,000px
  context.__testUpdate(0);
  assert.ok(Math.abs(pet.x - (player.x + player.w + 30)) < 0.01, 'the pet snaps after a teleport');

  elements.get('pauseBtn').dispatch('click');
  elements.get('backToMenuBtn').dispatch('click');
  assert.equal(pet.x, 120, 'a new run resets the companion pose');
  assert.equal(pet.y, player.y + player.h);
  assert.equal(pet.step, 0);
});

test('a different equipped companion changes only the drawing, not seeded gameplay', () => {
  const dog = createContext('current');
  const cat = createContext('current');
  cat.context.cosmeticsStore.credit(15);
  assert.equal(cat.context.cosmeticsStore.buy('ginger-cat').ok, true);

  for (const run of [dog, cat]) {
    run.elements.get('levelSeedInput').value = 'companion-parity';
    run.elements.get('generateLevelBtn').dispatch('click');
  }
  assert.equal(dog.context.__testLayout(), cat.context.__testLayout(), 'the same seed has the same world and hostile dogs');
  vm.runInNewContext('keys.right = true', dog.context);
  vm.runInNewContext('keys.right = true', cat.context);
  for (let i = 0; i < 60; i++) {
    dog.context.__testUpdate(1 / 60);
    cat.context.__testUpdate(1 / 60);
  }
  const physical = p => [p.x, p.y, p.vx, p.vy, p.onGround, p.treeFullness,
    p.collectedBaubles.length, p.shieldCharges, p.bonusPoints, p.timeBonus];
  assert.deepEqual(physical(dog.context.__testPlayer), physical(cat.context.__testPlayer));
  // Background traffic spawns via Math.random in each VM, so compare the
  // hostile dogs and player rules rather than unrelated random car timers.
  assert.deepEqual(JSON.parse(dog.context.__testLayout()).dogs,
    JSON.parse(cat.context.__testLayout()).dogs);
  assert.equal(dog.context.__testState(), cat.context.__testState());
  assert.equal(dog.context.cosmeticsStore.getEquipped().companion, 'border-collie');
  assert.equal(cat.context.cosmeticsStore.getEquipped().companion, 'ginger-cat');
});

test('the starter dog matches the reference markings without changing the other dogs', () => {
  const { context, elements } = createContext('current');
  const skin = context.Cosmetics.getCompanion('border-collie').render;
  assert.equal(skin.fluffy, true, 'the reference dog gets its own shaggy silhouette');
  assert.equal(skin.whitePaws, true);
  assert.equal(skin.accent, '#64748b', 'fur highlights are grey, not a red collar');
  assert.equal(context.Cosmetics.getCompanion('dachshund').render.fluffy, undefined);
  assert.equal(context.Cosmetics.getCompanion('golden-retriever').render.fluffy, undefined);

  const canvas = elements.get('gameCanvas').getContext('2d');
  const drawn = [];
  let path = [];
  canvas.beginPath = () => { path = []; };
  for (const command of ['moveTo', 'lineTo', 'bezierCurveTo', 'quadraticCurveTo', 'roundRect', 'ellipse']) {
    canvas[command] = (...args) => path.push([command, ...args]);
  }
  canvas.fill = () => drawn.push({ color: canvas.fillStyle, path: path.slice() });
  vm.runInNewContext('drawCompanion(document.getElementById("gameCanvas").getContext("2d"), companion, getCompanionSkin().render)', context);

  const isPath = (color, command) => drawn.some(entry => entry.color === color
    && entry.path.some(part => part[0] === command));
  assert.ok(isPath(skin.tail, 'bezierCurveTo'), 'upturned bushy tail is shaped, not a straight line');
  assert.ok(drawn.filter(entry => entry.color === skin.ear && entry.path.some(part => part[0] === 'moveTo')).length >= 2,
    'two wide pointed ears are visible');
  assert.ok(drawn.some(entry => entry.color === skin.belly && entry.path.filter(part => part[0] === 'lineTo').length > 6),
    'a long white bib runs down from the black chin');
  assert.equal(drawn.filter(entry => entry.color === skin.belly
    && entry.path.some(part => part[0] === 'roundRect')).length, 2, 'two white-tipped paws show below the chest');
  assert.equal(drawn.filter(entry => entry.color === '#8b5e3c').length, 2, 'both brown eyes face the viewer');
  assert.ok(isPath('#3b4250', 'ellipse'), 'the muzzle is charcoal, not white');
  assert.equal(drawn.some(entry => entry.color === '#ef4444'), false, 'no red collar hides the reference markings');
});

test('canvas draws the equipped pet and all species use their own palette', () => {
  const { context, elements } = createContext('current');
  const pet = petIn(context);
  const canvas = elements.get('gameCanvas').getContext('2d');
  const paints = [];
  canvas.fill = () => paints.push(canvas.fillStyle);
  const paintPet = () => {
    paints.length = 0;
    vm.runInNewContext('drawCompanion(document.getElementById("gameCanvas").getContext("2d"), companion, getCompanionSkin().render)', context);
    return paints.slice();
  };
  assert.ok(paintPet().includes('#1f2937'), 'the default dog has a black coat');
  assert.ok(paintPet().includes('#f8fafc'), 'the default dog has white markings');

  const colors = [
    ['ginger-cat', '#f59e0b'], ['snow-rabbit', '#f8fafc'],
    ['dachshund', '#92400e'], ['penguin-pal', '#1e293b'],
    ['reindeer-calf', '#b45309'], ['red-fox', '#ea580c'],
    ['golden-retriever', '#d97706']
  ];
  context.cosmeticsStore.credit(1000);
  for (const [id, body] of colors) {
    assert.equal(context.cosmeticsStore.buy(id).ok, true);
    assert.ok(paintPet().includes(body), `${id} paints its own coat`);
  }

  // The in-run renderer uses the live equipped skin, not the hostile dog art.
  const draws = [];
  vm.runInNewContext(`const paintOriginal = drawCompanion;
    drawCompanion = (c, pose, skin) => {
      window.__petDraws.push({ x: pose.x, species: skin.species, body: skin.body });
      paintOriginal(c, pose, skin);
    };`, Object.assign(context, { __petDraws: draws }));
  elements.get('startBtn').dispatch('click');
  context.__testRender();
  assert.ok(draws.length > 0, 'the main world renders the pet');
  assert.equal(draws.at(-1).x, pet.x);
  assert.equal(draws.at(-1).body, '#d97706');
  assert.equal(draws.at(-1).species, 'dog');
});
