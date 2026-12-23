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
  elements.get('runExitConfirmBtn').dispatch('click');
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

test('the companion jumper is clipped to each torso and uses a tailored cut', () => {
  const { context, elements } = createContext('current');
  const canvas = elements.get('gameCanvas').getContext('2d');
  let path, paths, clips;
  canvas.beginPath = () => { path = []; };
  for (const method of ['ellipse', 'moveTo', 'quadraticCurveTo']) {
    canvas[method] = (...args) => path.push([method, ...args]);
  }
  canvas.clip = () => clips.push(path);
  canvas.fill = () => {
    if (canvas.fillStyle === '#b91c1c') paths.push(path);
  };
  const paint = () => {
    paths = [];
    clips = [];
    vm.runInNewContext('drawCompanion(document.getElementById("gameCanvas").getContext("2d"), companion, getCompanionSkin().render)', context);
  };
  paint();
  assert.equal(paths.length, 0, 'no jumper is drawn until equipped');
  context.cosmeticsStore.credit(2000);
  assert.ok(context.cosmeticsStore.buy('pal-jumper').ok);
  const cuts = new Set();
  for (const id of ['border-collie', 'ginger-cat', 'snow-rabbit', 'dachshund',
    'penguin-pal', 'reindeer-calf', 'red-fox', 'golden-retriever']) {
    if (id !== 'border-collie') assert.ok(context.cosmeticsStore.buy(id).ok);
    paint();
    assert.equal(paths.length, 1, `${id} wears one jumper`);
    assert.equal(clips[0][0][0], 'ellipse', 'knit stays inside the torso');
    assert.equal(clips[1], paths[0], 'trim stays inside the jumper');
    cuts.add(JSON.stringify(paths[0]));
  }
  assert.equal(cuts.size, 7, 'only the two dogs with the same body share a cut');
});

test('every other accessory is anchored to the pal wearing it, not drawn at the default dog fit', () => {
  const { context, elements } = createContext('current');
  const canvas = elements.get('gameCanvas').getContext('2d');

  // Record every painted shape with the style it was painted in, so each
  // accessory can be picked out of the pal's own body paint by its colours.
  const events = [];
  let path = [];
  canvas.beginPath = () => { path = []; };
  for (const method of ['moveTo', 'lineTo', 'arc', 'ellipse', 'quadraticCurveTo', 'bezierCurveTo', 'closePath', 'roundRect']) {
    canvas[method] = (...args) => path.push([method, ...args]);
  }
  canvas.fill = () => events.push({ type: 'fill', style: canvas.fillStyle, path: path.slice() });
  canvas.stroke = () => events.push({ type: 'stroke', style: canvas.strokeStyle, path: path.slice() });
  canvas.fillRect = (...args) => events.push({ type: 'fillRect', style: canvas.fillStyle, path: [['fillRect', ...args]] });

  context.cosmeticsStore.credit(5000);
  for (const pal of context.Cosmetics.COMPANIONS) {
    if (!context.cosmeticsStore.isUnlocked(pal.id)) assert.ok(context.cosmeticsStore.buy(pal.id).ok);
  }
  for (const item of context.Cosmetics.COMPANION_ACCESSORIES) {
    if (!context.cosmeticsStore.isUnlocked(item.id)) assert.ok(context.cosmeticsStore.buy(item.id).ok);
  }

  const paint = (companionId, accessoryId) => {
    assert.ok(context.cosmeticsStore.equip(companionId).ok);
    assert.ok(context.cosmeticsStore.equip(accessoryId).ok);
    events.length = 0;
    vm.runInNewContext('drawCompanion(document.getElementById("gameCanvas").getContext("2d"), companion, getCompanionSkin().render)', context);
    return events.slice();
  };

  // The painted shapes that belong to one accessory, whatever pal wears it.
  const accessoryShapes = (painted, accessoryId) => {
    switch (accessoryId) {
      case 'pal-scarf':
        return painted.filter(e => e.style === '#dc2626' && e.type !== 'stroke');
      case 'jingly-collar':
        return painted.filter(e => (e.type === 'stroke' && e.style === '#fde047') || (e.type === 'fill' && e.style === '#fef08a'));
      case 'pal-bow':
        return painted.filter(e =>
          (e.type === 'fill' && e.style === '#ef4444' && e.path[0]?.[0] === 'ellipse') ||
          (e.type === 'fill' && e.style === '#fde047' && e.path[0]?.[0] === 'arc'));
      case 'pal-earmuffs':
        return painted.filter(e =>
          (e.type === 'stroke' && e.style === '#dc2626') ||
          (e.type === 'fill' && e.style === '#f8fafc' && e.path.length > 0 && e.path.every(step => step[0] === 'arc')));
      case 'pal-antlers':
        // Straight segments only: the dachshund's curved tail happens to be
        // stroked in the same brown as the accessory antlers.
        return painted.filter(e => e.type === 'stroke' && e.style === '#92400e' &&
          e.path.every(step => step[0] === 'moveTo' || step[0] === 'lineTo'));
      case 'pal-cape':
        return painted.filter(e => e.type === 'fill' && e.style === '#7c3aed');
      default:
        return [];
    }
  };
  const ACCESSORIES = ['pal-scarf', 'jingly-collar', 'pal-bow', 'pal-earmuffs', 'pal-antlers', 'pal-cape'];
  const PAL_IDS = context.Cosmetics.COMPANIONS.map(pal => pal.id);

  // Every accessory shows up, with sane coordinates, on every single pal.
  for (const palId of PAL_IDS) {
    for (const accessoryId of ACCESSORIES) {
      const shapes = accessoryShapes(paint(palId, accessoryId), accessoryId);
      assert.ok(shapes.length > 0, `${palId} visibly wears ${accessoryId}`);
      for (const shape of shapes) {
        for (const step of shape.path) {
          for (const arg of step.slice(1)) {
            assert.ok(Number.isFinite(arg), `${palId}/${accessoryId} paints a finite coordinate`);
          }
        }
      }
    }
  }

  // The default dog keeps the exact fit it has always had.
  const dog = id => accessoryShapes(paint('border-collie', id), id);
  assert.deepEqual(dog('pal-scarf').map(e => e.path), [
    [['roundRect', 5, -24, 15, 4, 2]],
    [['fillRect', 16, -21, 4, 10]]
  ]);
  assert.deepEqual(dog('jingly-collar').map(e => e.path), [
    [['ellipse', 14, -16, 8, 3, 0, 0, Math.PI * 2]],
    [['arc', 20, -13, 2, 0, Math.PI * 2]]
  ]);
  assert.deepEqual(dog('pal-bow').map(e => e.path), [
    [['ellipse', 10, -29, 4, 2.6, -0.5, 0, Math.PI * 2], ['ellipse', 16, -29, 4, 2.6, 0.5, 0, Math.PI * 2]],
    [['arc', 13, -29, 1.8, 0, Math.PI * 2]]
  ]);
  assert.deepEqual(dog('pal-earmuffs').map(e => e.path), [
    [['arc', 12, -28, 8, Math.PI, 0]],
    [['arc', 4, -28, 4, 0, Math.PI * 2], ['arc', 20, -28, 4, 0, Math.PI * 2]]
  ]);
  assert.deepEqual(dog('pal-antlers')[0].path, [['moveTo', 6, -31], ['lineTo', 3, -39], ['lineTo', 0, -42]]);
  assert.deepEqual(dog('pal-cape')[0].path, [
    ['moveTo', -12, -21], ['lineTo', 9, -21], ['lineTo', 2, -7], ['lineTo', -9, -11], ['closePath']
  ]);

  // Pointed-ear pals: cups on the ear bases, bow and antlers between the ears.
  for (const palId of ['ginger-cat', 'red-fox']) {
    const cups = accessoryShapes(paint(palId, 'pal-earmuffs'), 'pal-earmuffs');
    assert.deepEqual(cups.at(-1).path, [['arc', 9, -27, 3.5, 0, Math.PI * 2], ['arc', 21, -27, 3.5, 0, Math.PI * 2]], `${palId} earmuffs sit on its ear bases`);
    const bowKnot = accessoryShapes(paint(palId, 'pal-bow'), 'pal-bow').at(-1).path;
    assert.deepEqual(bowKnot, [['arc', 15, -29, 1.8, 0, Math.PI * 2]], `${palId} bow sits between its ears`);
    const antlers = accessoryShapes(paint(palId, 'pal-antlers'), 'pal-antlers');
    assert.deepEqual(antlers[0].path[0], ['moveTo', 11, -29], `${palId} antlers sprout between its ears`);
    assert.deepEqual(antlers[2].path[0], ['moveTo', 19, -29], `${palId} antlers sprout between its ears`);
  }

  // The rabbit tucks everything between its long ears instead of over them.
  const rabbitCups = accessoryShapes(paint('snow-rabbit', 'pal-earmuffs'), 'pal-earmuffs').at(-1).path;
  assert.deepEqual(rabbitCups, [['arc', 9, -26, 3.5, 0, Math.PI * 2], ['arc', 17, -26, 3.5, 0, Math.PI * 2]], 'rabbit earmuffs sit at its ear bases');
  assert.deepEqual(accessoryShapes(paint('snow-rabbit', 'pal-bow'), 'pal-bow').at(-1).path,
    [['arc', 13, -28, 1.8, 0, Math.PI * 2]], 'rabbit bow sits between its ears');
  const rabbitAntlers = accessoryShapes(paint('snow-rabbit', 'pal-antlers'), 'pal-antlers');
  assert.equal(rabbitAntlers[2].path[0][1] - rabbitAntlers[0].path[0][1], 5, 'rabbit antlers are a narrow pair between its ears');

  // The calf's accessory antlers grow out of its real antler bases and reach
  // past the natural tips, rather than floating at the dog's head top.
  const calfAntlers = accessoryShapes(paint('reindeer-calf', 'pal-antlers'), 'pal-antlers');
  assert.deepEqual(calfAntlers[0].path, [['moveTo', 10, -25], ['lineTo', 6, -38], ['lineTo', 3, -41], ['lineTo', 1, -45]]);
  const calfTipY = Math.min(...calfAntlers.flatMap(e => e.path.map(step => step[2])));
  assert.ok(calfTipY < -42, 'calf accessory antlers extend beyond its natural tips');
  assert.deepEqual(accessoryShapes(paint('reindeer-calf', 'pal-bow'), 'pal-bow').at(-1).path,
    [['arc', 14.5, -28, 1.8, 0, Math.PI * 2]], 'calf bow sits between its antlers');

  // The dachshund's head gear matches the dog's (same head), but its cape
  // stretches the length of its longer back.
  assert.deepEqual(accessoryShapes(paint('dachshund', 'pal-bow'), 'pal-bow').at(-1).path,
    [['arc', 13, -29, 1.8, 0, Math.PI * 2]], 'dachshund bow sits on its (dog-shaped) head');
  const longCape = accessoryShapes(paint('dachshund', 'pal-cape'), 'pal-cape')[0].path;
  assert.equal(longCape[0][1], -17, 'dachshund cape starts further back on its long torso');
  assert.ok(longCape[0][1] < dog('pal-cape')[0].path[0][1], 'dachshund cape covers more back than the dog cape');

  // The penguin has no ears or neck: accessories ring/top its upright body,
  // and its cape hangs behind the body instead of across the belly.
  const penguinScarf = accessoryShapes(paint('penguin-pal', 'pal-scarf'), 'pal-scarf');
  assert.deepEqual(penguinScarf[0].path, [['roundRect', -11, -18, 22, 4, 2]], 'penguin scarf rings its body');
  assert.equal(penguinScarf[0].path[0][1] + penguinScarf[0].path[0][3] / 2, 0, 'penguin scarf is centred on its body');
  assert.deepEqual(accessoryShapes(paint('penguin-pal', 'jingly-collar'), 'jingly-collar')[0].path,
    [['ellipse', 0, -17, 10, 3, 0, 0, Math.PI * 2]], 'penguin collar rings its body');
  assert.deepEqual(accessoryShapes(paint('penguin-pal', 'pal-bow'), 'pal-bow').at(-1).path,
    [['arc', 0, -31, 1.8, 0, Math.PI * 2]], 'penguin bow sits on top of its body');
  const penguinCups = accessoryShapes(paint('penguin-pal', 'pal-earmuffs'), 'pal-earmuffs');
  assert.deepEqual(penguinCups.at(-1).path, [['arc', -9.5, -26, 3.5, 0, Math.PI * 2], ['arc', 9.5, -26, 3.5, 0, Math.PI * 2]], 'penguin earmuffs sit on its upper body sides');
  assert.deepEqual(accessoryShapes(paint('penguin-pal', 'pal-antlers'), 'pal-antlers')[0].path[0],
    ['moveTo', -6, -31], 'penguin antlers sprout from the top of its body curve');

  const penguinPainted = paint('penguin-pal', 'pal-cape');
  const capeIndex = penguinPainted.findIndex(e => e.type === 'fill' && e.style === '#7c3aed');
  const bodyIndex = penguinPainted.findIndex(e => e.type === 'fill' && e.style === '#1e293b');
  assert.ok(capeIndex > -1 && bodyIndex > -1 && capeIndex < bodyIndex, 'penguin cape is painted behind its body');
  const penguinCapeXs = penguinPainted[capeIndex].path.filter(step => step[0] === 'moveTo' || step[0] === 'lineTo').map(step => step[1]);
  assert.ok(Math.min(...penguinCapeXs) <= -15 && Math.max(...penguinCapeXs) >= 15, 'penguin cape flares out past its body (rx 12.5)');

  // No non-dog pal still wears the plain default-dog coordinates for a head
  // accessory. Dog-species pals legitimately match: their heads are drawn at
  // the same local coords and their different sizes come from the outer
  // scale in drawCompanion (the dachshund's fit diverges at the cape, above).
  for (const palId of PAL_IDS.filter(id => id !== 'border-collie')) {
    const isDogHead = context.Cosmetics.getCompanion(palId).render.species === 'dog';
    for (const accessoryId of ['pal-bow', 'pal-earmuffs', 'pal-antlers']) {
      const mine = JSON.stringify(accessoryShapes(paint(palId, accessoryId), accessoryId).map(e => e.path));
      const defaults = JSON.stringify(dog(accessoryId).map(e => e.path));
      if (isDogHead) {
        assert.equal(mine, defaults, `${palId} ${accessoryId} matches the dog on their shared head`);
      } else {
        assert.notEqual(mine, defaults, `${palId} ${accessoryId} is re-anchored from the default dog fit`);
      }
    }
  }
});
