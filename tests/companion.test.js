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

test('every other accessory is drawn to fit the pal wearing it, not at the default dog fit', () => {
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

  const straightStroke = e => e.path.length > 0 && e.path.every(step => step[0] === 'moveTo' || step[0] === 'lineTo');
  // The painted shapes that belong to one accessory, whatever pal wears it.
  const accessoryShapes = (painted, accessoryId) => {
    switch (accessoryId) {
      case 'pal-scarf':
        return painted.filter(e => e.type === 'fill' && e.style === '#dc2626');
      case 'jingly-collar':
        // The red band plus the gold bell (bands are red for quad and penguin alike).
        return painted.filter(e =>
          (e.type === 'fill' && e.style === '#dc2626') ||
          (e.type === 'fill' && e.style === '#fde047' && e.path[0]?.[0] === 'arc'));
      case 'pal-bow':
        return painted.filter(e =>
          (e.type === 'fill' && e.style === '#ef4444' && e.path[0]?.[0] === 'moveTo') ||
          (e.type === 'fill' && e.style === '#fde047' && e.path[0]?.[0] === 'roundRect'));
      case 'pal-earmuffs':
        return painted.filter(e =>
          (e.type === 'stroke' && e.style === '#dc2626' && e.path[0]?.[0] === 'arc') ||
          (e.type === 'fill' && e.style === '#f8fafc' && e.path.length > 0 && e.path.every(step => step[0] === 'arc')));
      case 'pal-antlers':
        // Both passes (dark outline + brown shaft), straight segments only:
        // the dachshund's curved tail is stroked in the same brown.
        return painted.filter(e => e.type === 'stroke' && (e.style === '#92400e' || e.style === '#5f3711') && straightStroke(e));
      case 'pal-cape':
        return painted.filter(e => e.type === 'fill' && e.style === '#7c3aed');
      default:
        return [];
    }
  };
  const ACCESSORIES = ['pal-scarf', 'jingly-collar', 'pal-bow', 'pal-earmuffs', 'pal-antlers', 'pal-cape'];
  const PAL_IDS = context.Cosmetics.COMPANIONS.map(pal => pal.id);

  // Points a path actually passes through (curve end points, not controls).
  const endPoints = shapes => shapes.flatMap(e => e.path.flatMap(step => {
    if (step[0] === 'moveTo' || step[0] === 'lineTo') return [[step[1], step[2]]];
    if (step[0] === 'quadraticCurveTo') return [[step[3], step[4]]];
    return [];
  }));
  // Every coordinate pair in the paths, controls included (for cape extremes).
  const allPoints = shapes => shapes.flatMap(e => e.path.flatMap(step => {
    const pts = [];
    for (let i = 1; i + 1 < step.length; i += 2) pts.push([step[i], step[i + 1]]);
    return pts;
  }));
  const bbox = pts => ({
    minX: Math.min(...pts.map(p => p[0])), maxX: Math.max(...pts.map(p => p[0])),
    minY: Math.min(...pts.map(p => p[1])), maxY: Math.max(...pts.map(p => p[1]))
  });
  const hasPoint = (pts, x, y) => pts.some(([px, py]) => Math.abs(px - x) < 0.01 && Math.abs(py - y) < 0.01);
  // Arc centres/radii of the earmuff cups (the outer puffs).
  const cupCentres = shapes => shapes
    .filter(e => e.type === 'fill' && e.style === '#f8fafc')
    .map(e => e.path[0].slice(1, 4));
  // The bow's gold knot rect, wherever the loops were anchored.
  const bowKnot = shapes => shapes.find(e => e.style === '#fde047').path[0];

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

  // The default dog: same mounting points as always, now properly drawn.
  const dog = id => accessoryShapes(paint('border-collie', id), id);
  const dogScarf = dog('pal-scarf');
  assert.equal(dogScarf.length, 2, 'dog scarf paints a wrap and a tail');
  assert.equal(dogScarf[0].path[0][0], 'moveTo');
  assert.equal(dogScarf[0].path[0][1], 5);
  assert.ok(Math.abs(dogScarf[0].path[0][2] - -22.4) < 0.01, 'dog scarf wrap starts at its neck');
  assert.ok(hasPoint(endPoints([dogScarf[1]]), 18, -13.7), 'dog scarf tail ends in its fringe notch');
  const dogCollar = dog('jingly-collar');
  const dogBand = dogCollar.find(e => e.style === '#dc2626');
  assert.ok(Math.abs(dogBand.path[0][3] - 12.48) < 0.01, 'dog collar band spans its neck (before the slant)');
  assert.deepEqual(dogCollar.find(e => e.style === '#fde047').path, [['arc', 19, -11.2, 2.6, 0, Math.PI * 2]], 'dog bell hangs below its chin');
  assert.deepEqual(bowKnot(dog('pal-bow')), ['roundRect', 11, -31, 4, 4, 1.3], 'dog bow knot sits on its head top');
  assert.ok(hasPoint(endPoints(dog('pal-bow')), 5.1, -29), 'dog bow loops reach their tips');
  assert.deepEqual(cupCentres(dog('pal-earmuffs')), [[7, -26, 3.6], [21, -26, 3.6]], 'dog earmuff cups sit on its head sides');
  const dogAntlerPoints = endPoints(dog('pal-antlers'));
  assert.ok(hasPoint(dogAntlerPoints, 6, -31) && hasPoint(dogAntlerPoints, 0, -42) && hasPoint(dogAntlerPoints, 23, -42), 'dog antlers sprout from its head top');
  const dogCapeBox = bbox(allPoints(dog('pal-cape')));
  assert.ok(Math.abs(dogCapeBox.minX - -14.2) < 0.01 && dogCapeBox.maxX === 9, 'dog cape drapes its back');

  // Pointed-ear pals: cups on the ear bases, bow and antlers between the ears.
  for (const palId of ['ginger-cat', 'red-fox']) {
    assert.deepEqual(cupCentres(accessoryShapes(paint(palId, 'pal-earmuffs'), 'pal-earmuffs')),
      [[9, -27, 3.5], [21, -27, 3.5]], `${palId} earmuffs sit on its ear bases`);
    assert.deepEqual(bowKnot(accessoryShapes(paint(palId, 'pal-bow'), 'pal-bow')),
      ['roundRect', 13, -31, 4, 4, 1.3], `${palId} bow sits between its ears`);
    const antlerPoints = endPoints(accessoryShapes(paint(palId, 'pal-antlers'), 'pal-antlers'));
    assert.ok(hasPoint(antlerPoints, 11, -29) && hasPoint(antlerPoints, 19, -29), `${palId} antlers sprout between its ears`);
  }

  // The rabbit grips its long ears with the earmuff cups (at their bases
  // they'd cover its eye), and tucks bow/antlers between them.
  assert.deepEqual(cupCentres(accessoryShapes(paint('snow-rabbit', 'pal-earmuffs'), 'pal-earmuffs')),
    [[8, -33, 3], [18, -33, 3]], 'rabbit earmuffs grip its ears partway up');
  assert.deepEqual(bowKnot(accessoryShapes(paint('snow-rabbit', 'pal-bow'), 'pal-bow')),
    ['roundRect', 11, -30, 4, 4, 1.3], 'rabbit bow sits between its ears');
  const rabbitAntlerPoints = endPoints(accessoryShapes(paint('snow-rabbit', 'pal-antlers'), 'pal-antlers'));
  assert.ok(hasPoint(rabbitAntlerPoints, 11, -29) && hasPoint(rabbitAntlerPoints, 16, -29), 'rabbit antlers are a narrow pair between its ears');

  // The calf's accessory antlers grow out of its real antler bases and reach
  // past the natural tips, rather than floating at the dog's head top.
  const calfPoints = endPoints(accessoryShapes(paint('reindeer-calf', 'pal-antlers'), 'pal-antlers'));
  assert.ok(hasPoint(calfPoints, 10, -25) && hasPoint(calfPoints, 1, -45) && hasPoint(calfPoints, 11, -46), 'calf antlers grow from its real antler bases past the tips');
  assert.deepEqual(bowKnot(accessoryShapes(paint('reindeer-calf', 'pal-bow'), 'pal-bow')),
    ['roundRect', 12.5, -30, 4, 4, 1.3], 'calf bow sits between its antlers');

  // The dachshund's head gear matches the dog's (same head), but its cape
  // stretches the length of its longer back.
  assert.deepEqual(bowKnot(accessoryShapes(paint('dachshund', 'pal-bow'), 'pal-bow')),
    ['roundRect', 11, -31, 4, 4, 1.3], 'dachshund bow sits on its (dog-shaped) head');
  const longCapeBox = bbox(allPoints(accessoryShapes(paint('dachshund', 'pal-cape'), 'pal-cape')));
  assert.ok(Math.abs(longCapeBox.minX - -19.2) < 0.01, 'dachshund cape starts further back on its long torso');
  assert.ok(longCapeBox.minX < dogCapeBox.minX - 3, 'dachshund cape covers more back than the dog cape');

  // The penguin has no ears or neck: accessories ring/top its upright body,
  // and its cape hangs behind the body instead of across the belly.
  const penguinScarfBox = bbox(endPoints(accessoryShapes(paint('penguin-pal', 'pal-scarf'), 'pal-scarf').slice(0, 1)));
  assert.equal(penguinScarfBox.minX, -11);
  assert.equal(penguinScarfBox.maxX, 11);
  assert.equal(penguinScarfBox.minX + penguinScarfBox.maxX, 0, 'penguin scarf is centred on its body');
  const penguinCollar = accessoryShapes(paint('penguin-pal', 'jingly-collar'), 'jingly-collar');
  assert.equal(penguinCollar[0].path[0][0], 'moveTo');
  assert.equal(penguinCollar[0].path[0][1], -10);
  assert.ok(Math.abs(penguinCollar[0].path[0][2] - -17.8) < 0.01, 'penguin collar rings its body');
  assert.deepEqual(penguinCollar.find(e => e.style === '#fde047').path, [['arc', 1, -12.2, 2.6, 0, Math.PI * 2]], 'penguin bell hangs at its collar centre');
  assert.deepEqual(bowKnot(accessoryShapes(paint('penguin-pal', 'pal-bow'), 'pal-bow')),
    ['roundRect', -2, -33, 4, 4, 1.3], 'penguin bow sits on top of its body');
  assert.deepEqual(cupCentres(accessoryShapes(paint('penguin-pal', 'pal-earmuffs'), 'pal-earmuffs')),
    [[-9.5, -26, 3.5], [9.5, -26, 3.5]], 'penguin earmuffs sit on its upper body sides');
  assert.ok(hasPoint(endPoints(accessoryShapes(paint('penguin-pal', 'pal-antlers'), 'pal-antlers')), -6, -31), 'penguin antlers sprout from the top of its body curve');

  const penguinPainted = paint('penguin-pal', 'pal-cape');
  const capeIndex = penguinPainted.findIndex(e => e.type === 'fill' && e.style === '#7c3aed');
  const bodyIndex = penguinPainted.findIndex(e => e.type === 'fill' && e.style === '#1e293b');
  assert.ok(capeIndex > -1 && bodyIndex > -1 && capeIndex < bodyIndex, 'penguin cape is painted behind its body');
  const penguinCapeBox = bbox(endPoints([penguinPainted[capeIndex]]));
  assert.ok(penguinCapeBox.minX <= -15 && penguinCapeBox.maxX >= 15, 'penguin cape flares out past its body (rx 12.5)');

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
