'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { createContext, html } = require('./helpers');

const run = (context, code) => vm.runInNewContext(code, context, { timeout: 20000 });
const json = (context, code) => JSON.parse(run(context, `JSON.stringify(${code})`));

// A started custom run with these effects.
function customRun(effects, { mode = 'seeded', seed = 'effects-test', difficulty = 'normal' } = {}) {
  const game = createContext('current');
  game.elements.get('difficultySelect').value = difficulty;
  run(game.context, `startRun(${JSON.stringify({ mode, seed, effects })})`);
  return game.context;
}

const effects = json(createContext('current').context, 'RUN_EFFECTS');

test('31 daily effects and 7 custom-only ones, each named in both languages', () => {
  const { context } = createContext('current');
  const ids = effects.map(effect => effect.id);
  const daily = json(context, 'DAILY_EFFECTS');
  assert.equal(new Set(ids).size, 38);
  assert.equal(daily.length, 31);
  assert.equal(new Set(daily).size, 31);
  assert.ok(daily.every(id => ids.includes(id)));
  for (const language of ['en', 'fr']) {
    const texts = json(context, `I18N_EFFECTS.${language}`);
    assert.deepEqual(Object.keys(texts).sort(), [...ids].sort());
    assert.ok(Object.values(texts).every(([name, text]) => name && /\.$/.test(text)));
  }
  for (const { id, opposite } of effects) {
    assert.match(html, new RegExp(`id="effectToggle-${id}"`));
    if (opposite) assert.equal(effects.find(effect => effect.id === opposite).opposite, id);
  }
});

test('the day of the month picks the daily effect, from launch day on', () => {
  const { context } = createContext('current');
  const effectOf = seed => run(context, `dailyEffectId('${seed}')`);
  assert.equal(effectOf('23/12/2026'), '');
  assert.equal(effectOf('24/12/2026'), 'reindeer');
  assert.equal(effectOf('01/01/2027'), 'lowgrav');
  assert.equal(effectOf('31/01/2027'), 'frenzy');
  assert.equal(effectOf('01/02/2027'), 'lowgrav');
});

test('Midnight cancels helping effects in the daily challenge but not in a custom one', () => {
  const { context, elements } = createContext('current');
  const daily = (seed, difficulty) => {
    elements.get('difficultySelect').value = difficulty;
    run(context, `startRun({ mode: 'seeded', seed: '${seed}', daily: true })`);
    return json(context, '[hasEffect(activeEffects[0]), player.shieldCharges, player.candyCaneCharges]');
  };
  assert.deepEqual(daily('25/12/2026', 'normal'), [true, 3, 3]);
  assert.deepEqual(daily('25/12/2026', 'helpless'), [false, 0, 0]);
  assert.equal(daily('24/12/2026', 'helpless')[0], true, 'effects that give no help stay');

  const custom = customRun(['present', 'canes', 'stars', 'cocoafest', 'evergreen'], { difficulty: 'helpless' });
  assert.ok(json(custom, 'activeEffects').every(id => run(custom, `hasEffect('${id}')`)));
  assert.equal(run(custom, 'player.shieldCharges'), 3);
  assert.ok(run(custom, 'candyCanePickups.length && cocoaStands.length && shieldPickups.length'));
  run(custom, 'player.treeFullness = 50; for (let i = 0; i < 85; i++) updateNeedleEffects(0.05);');
  assert.equal(run(custom, 'player.treeFullness'), 51, 'the tree grows back even at Midnight');
});

test('effects add to a seeded route without moving what was there', () => {
  const lists = '{ dogs, pedestrians, cocoaStands, shieldPickups, candyCanePickups, fallingHazards, trenches, platforms, baubles }';
  const plain = JSON.parse(run(customRun([]), `JSON.stringify(${lists})`));
  const changed = {
    dogs: ['dogs', 2], crowds: ['pedestrians', 2], cocoafest: ['cocoaStands', 2],
    stars: ['shieldPickups', null], canes: ['candyCanePickups', 5], icicles: ['fallingHazards', null], roadworks: ['trenches', null]
  };
  for (const [id, [list, factor]] of Object.entries(changed)) {
    const route = JSON.parse(run(customRun([id]), `JSON.stringify(${lists})`));
    for (const [name, items] of Object.entries(plain)) {
      if (name === list) continue;
      assert.deepEqual(route[name], items, `${id} should leave ${name} alone`);
    }
    if (factor) assert.equal(route[list].length, plain[list].length * factor, id);
    else assert.ok(route[list].length > plain[list].length, id);
    if (id !== 'canes') {
      const kept = new Set(route[list].map(item => JSON.stringify(item)));
      assert.ok(plain[list].every(item => kept.has(JSON.stringify(item))), `${id} keeps the usual ones`);
    }
  }
  const segments = run(customRun([]), 'biomeSegments.length');
  assert.equal(run(customRun(['cocoaless']), 'cocoaStands.length'), segments);
});

test('route effects change its length and areas, and it still ends at home', () => {
  const lengthOf = list => run(customRun(list), 'activeLevels[0].endX - activeLevels[0].startX');
  const usual = lengthOf([]);
  assert.ok(lengthOf(['sprint']) < usual * 0.56);
  assert.ok(lengthOf(['marathon']) > usual * 1.58);
  const areas = json(customRun(['onebiome']), 'biomeSegments.map(seg => seg.biomeId)');
  assert.equal(areas.pop(), 'home');
  assert.equal(new Set(areas).size, 1);
  assert.equal(run(customRun(['sprint', 'onebiome'], { mode: 'campaign', seed: '' }), 'activeLevels.length'), 5);
});

test('every pit can be cleared with the lowest, slowest jump', () => {
  for (const seed of ['pit-a', 'pit-b', 'pit-c', 'a']) {
    const context = customRun(['heavy', 'boots', 'roadworks'], { seed });
    const { trenches, snowdrifts, reach } = json(context, `{
      trenches, snowdrifts, reach: runMoveSpeed() * 2 * -JUMP_VELOCITY / runGravity()
    }`);
    // The final hill is climbed by its terraces, not jumped.
    for (const pit of trenches.filter(({ label }) => label !== 'HOME HILL')) {
      // The feet are 28 px narrower than the carriers and only need to touch the far side.
      assert.ok(pit.w - (96 - 28) < reach, `${seed}: ${pit.w} px pit`);
      assert.ok(snowdrifts.every(drift => drift.x > pit.x + pit.w || drift.x + drift.w < pit.x), 'no drift slows the jump');
    }
  }
});

test('hits cost double on a dry tree and end the run on a glass one, unless shielded', () => {
  const hit = (list, shields = 0) => {
    const context = customRun(list);
    run(context, `player.shieldCharges = ${shields}; player.invulnTimer = 0; applyTreeDamage(10, 'FALLING DEBRIS!', 0);`);
    return json(context, '[player.treeFullness, gameState]');
  };
  assert.deepEqual(hit([]), [90, 'PLAYING']);
  assert.deepEqual(hit(['dry']), [80, 'PLAYING']);
  assert.deepEqual(hit(['glass']), [0, 'GAMEOVER']);
  assert.deepEqual(hit(['glass'], 1), [100, 'PLAYING']);
});

test('dropping needles never end a run by themselves', () => {
  const context = customRun(['needles']);
  run(context, 'player.treeFullness = 2; for (let i = 0; i < 400; i++) updateNeedleEffects(0.05);');
  assert.deepEqual(json(context, '[player.treeFullness, gameState]'), [1, 'PLAYING']);
});

test('movement effects change jumps, speed, rests and controls', () => {
  const rules = list => json(customRun(list), '[runGravity() / GRAVITY, runMoveSpeed() / MOVE_SPEED, runRestInterval(), player.w]');
  assert.deepEqual(rules([]), [1, 1, 10, 96]);
  assert.deepEqual(rules(['lowgrav', 'espresso', 'tired', 'giant']), [0.6, 1.3, 6, 144]);
  assert.deepEqual(rules(['heavy', 'boots', 'norest']).slice(0, 3), [1.4, 0.8, null]); // Infinity has no JSON form

  const swapped = customRun(['swap', 'norest']);
  run(swapped, 'keys.left = true; for (let i = 0; i < 20; i++) update(0.016);');
  assert.ok(run(swapped, 'player.vx') > 0);

  const spring = customRun(['spring']);
  const airJumps = run(spring, `
    let jumps = 0;
    const press = () => { keys.jumpJustPressed = true; const before = player.vy; update(0.016); if (player.vy < before) jumps++; };
    update(0.016); press();
    for (let i = 0; i < 20; i++) update(0.016);
    press(); press(); jumps;`);
  assert.equal(airJumps, 2, 'the ground jump and one more');
});

test('golden baubles score double, and the magnet pulls them in', () => {
  const collect = list => {
    const context = customRun(list);
    run(context, 'const b = baubles[0]; player.x = b.x - 30; player.y = getGroundY() - player.h; b.yOffset = 30; update(0.001);');
    return json(context, '[player.collectedBaubles.length, player.bonusPoints]');
  };
  assert.deepEqual(collect([]), [1, 0]);
  assert.deepEqual(collect(['golden']), [1, 150]);

  const context = customRun(['magnet']);
  run(context, 'player.x = baubles[0].x - 250; baubles[0].yOffset = 30;');
  assert.ok(run(context, 'const from = baubles[0].x; update(0.016); baubles[0].x < from'));
});

test('the reindeer day only ever schedules reindeer, and the frenzy shortens the wait', () => {
  const stampede = customRun(['reindeer', 'frenzy']);
  const picks = json(stampede, 'Array.from({ length: 12 }, () => [pickStreetEventType().id, drawStreetEventDelay()])');
  assert.ok(picks.every(([id, delay]) => id === 'reindeer' && delay >= 15 && delay <= 20));
});

test('traffic follows the seed in every mode', () => {
  const traffic = (mode, seed, idle) => {
    const { context } = createContext('current');
    run(context, `for (let i = 0; i < ${idle}; i++) update(0.05);
      startRun({ mode: '${mode}', seed: '${seed}' });
      window.seen = [];
      const push = cars.push.bind(cars);
      cars.push = car => { seen.push([Math.round(car.roadX), car.speed, car.color]); return push(car); };
      player.workTimer = -999;
      for (let i = 0; i < 900; i++) update(0.05);`);
    return run(context, 'JSON.stringify(seen)');
  };
  for (const [mode, seed] of [['campaign', ''], ['seeded', 'cars']]) {
    const first = traffic(mode, seed, 0);
    assert.ok(JSON.parse(first).length > 10);
    assert.equal(traffic(mode, seed, 37), first, `${mode} traffic repeats`);
  }
  assert.notEqual(traffic('seeded', 'other', 0), traffic('seeded', 'cars', 0));
});

test('moving platforms start in the same place however long the title screen was open', () => {
  const positions = idle => {
    const { context } = createContext('current');
    run(context, `for (let i = 0; i < ${idle}; i++) update(0.05); startNewRun(); update(0.016);`);
    return run(context, 'JSON.stringify(platforms.filter(p => p.motion).map(p => [p.x, p.yOffset]))');
  };
  assert.equal(positions(41), positions(0));
});

test('all effects draw and update without errors on every difficulty', () => {
  for (const difficulty of ['normal', 'helpless']) {
    for (const { id } of effects) {
      const context = customRun([id], { difficulty });
      run(context, 'keys.right = true; for (let i = 0; i < 40; i++) { player.treeFullness = 100; update(0.05); render(); }');
      assert.equal(run(context, 'gameState'), 'PLAYING', id);
    }
  }
});
