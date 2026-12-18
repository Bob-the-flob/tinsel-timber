'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const Cosmetics = require('../js/core/cosmetics.js');
const { createContext } = require('./helpers');

function fakeStorage(initial) {
  const map = new Map(Object.entries(initial || {}));
  return {
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); }
  };
}

test('the cosmetic catalog covers eight outfits and eight trees priced by rarity', () => {
  assert.equal(Cosmetics.OUTFITS.length, 8);
  assert.equal(Cosmetics.TREES.length, 8);

  const ids = [...Cosmetics.OUTFITS, ...Cosmetics.TREES].map(item => item.id);
  assert.equal(new Set(ids).size, ids.length, 'cosmetic ids must be unique');

  const rarityRank = { Free: 0, Common: 1, Uncommon: 2, Rare: 3, Epic: 4 };
  for (const catalog of [Cosmetics.OUTFITS, Cosmetics.TREES]) {
    assert.equal(catalog[0].cost, 0, 'the classic default look is free');
    for (const item of catalog) {
      assert.ok(item.name && item.blurb, `${item.id} needs a name and blurb`);
      assert.ok(rarityRank[item.rarity] !== undefined, `${item.id} has a known rarity`);
      if (item.cost > 0) {
        assert.ok(rarityRank[item.rarity] > 0, `${item.id} is a paid cosmetic`);
      }
      // The rarer the cosmetic, the higher its cost.
      for (const other of catalog) {
        if (rarityRank[other.rarity] > rarityRank[item.rarity]) {
          assert.ok(other.cost > item.cost, `${other.id} must cost more than ${item.id}`);
        }
      }
    }
  }

  // Outfits expose a full palette for both carriers.
  for (const outfit of Cosmetics.OUTFITS) {
    assert.equal(outfit.carriers.length, 2, `${outfit.id} styles both carriers`);
    for (const palette of outfit.carriers) {
      for (const key of ['jacket', 'trim', 'scarf', 'glove', 'legs']) {
        assert.match(palette[key], /^#[0-9a-f]{6}$/i, `${outfit.id}.${key} is a hex colour`);
      }
    }
  }

  // Trees expose four foliage tiers and a trunk colour.
  for (const tree of Cosmetics.TREES) {
    assert.equal(tree.render.foliage.length, 4, `${tree.id} has four foliage tiers`);
    for (const color of tree.render.foliage) {
      assert.match(color, /^#[0-9a-f]{6}$/i, `${tree.id} foliage colours are hex`);
    }
    assert.match(tree.render.trunk, /^#[0-9a-f]{6}$/i);
    assert.ok(tree.render.size > 0);
  }

  // Cosmetics are presentational only — no stats ride along on a skin.
  for (const item of [...Cosmetics.OUTFITS, ...Cosmetics.TREES]) {
    for (const banned of ['damage', 'speed', 'hitbox', 'collision', 'score', 'physics']) {
      assert.equal(item[banned], undefined, `${item.id} must not carry ${banned}`);
    }
  }
});

test('unlocks, equipped skins, and the bauble jar persist on the device', () => {
  const storage = fakeStorage();
  const store = Cosmetics.createStore(storage);

  assert.equal(store.getBank(), 0);
  assert.deepEqual(store.getUnlocked(), ['classic-jacket', 'norway-spruce']);
  assert.deepEqual(store.getEquipped(), { outfit: 'classic-jacket', tree: 'norway-spruce' });

  assert.equal(store.credit(60), 60);
  const bought = store.buy('christmas-jumper'); // costs 15
  assert.equal(bought.ok, true);
  assert.equal(store.getBank(), 45);
  assert.equal(store.getEquipped().outfit, 'christmas-jumper', 'buying equips the new look');

  // A fresh store over the same storage (a page reload) restores everything.
  const reloaded = Cosmetics.createStore(storage);
  assert.equal(reloaded.getBank(), 45);
  assert.equal(reloaded.isUnlocked('christmas-jumper'), true);
  assert.equal(reloaded.getEquipped().outfit, 'christmas-jumper');
});

test('purchases cost baubles and never go negative', () => {
  const store = Cosmetics.createStore(fakeStorage());

  const tooPoor = store.buy('santa-costume');
  assert.deepEqual(tooPoor, { ok: false, reason: 'insufficient_funds' });
  assert.equal(store.isUnlocked('santa-costume'), false);

  store.credit(120);
  assert.equal(store.buy('santa-costume').ok, true);
  assert.equal(store.getBank(), 0);
  assert.equal(store.getEquipped().outfit, 'santa-costume');

  assert.equal(store.buy('santa-costume').reason, 'already_unlocked');
  assert.equal(store.buy('not-a-skin').reason, 'unknown_item');
  assert.equal(store.credit(-50), 0, 'negative credits are ignored');
  assert.equal(store.credit(NaN), 0, 'junk credits are ignored');
});

test('equipping is limited to unlocked cosmetics', () => {
  const store = Cosmetics.createStore(fakeStorage());

  assert.equal(store.equip('elf-costume').reason, 'not_unlocked');
  assert.equal(store.equip('blue-spruce').reason, 'not_unlocked');
  assert.equal(store.equip('not-a-skin').reason, 'unknown_item');
  assert.equal(store.equip('classic-jacket').ok, true);

  store.credit(60);
  assert.equal(store.buy('elf-costume').ok, true);
  assert.equal(store.getEquipped().outfit, 'elf-costume');
  assert.equal(store.equip('classic-jacket').ok, true);
  assert.equal(store.getEquipped().outfit, 'classic-jacket');
  assert.equal(store.isUnlocked('elf-costume'), true, 're-equipping never re-buys');
});

test('blocked or corrupt storage falls back to a safe in-memory wardrobe', () => {
  const corrupt = Cosmetics.createStore({
    getItem: () => '{not-json',
    setItem: () => {}
  });
  assert.equal(corrupt.getBank(), 0);
  assert.deepEqual(corrupt.getEquipped(), { outfit: 'classic-jacket', tree: 'norway-spruce' });
  corrupt.credit(10);
  assert.equal(corrupt.getBank(), 10, 'the in-memory jar still works');

  const hostile = Cosmetics.createStore({
    getItem: () => { throw new Error('SecurityError'); },
    setItem: () => { throw new Error('SecurityError'); }
  });
  hostile.credit(25);
  assert.equal(hostile.getBank(), 25);
  assert.equal(hostile.buy('wonky-bargain').ok, true); // costs 10
  assert.equal(hostile.getEquipped().tree, 'wonky-bargain');
});

test('wardrobe opens from the title screen, lists the catalog, and buys with banked baubles', () => {
  const { elements, context } = createContext('current');

  assert.equal(elements.get('wardrobeOverlay').classList.contains('hidden'), true);
  assert.match(elements.get('wardrobeBtn').textContent, /🔮 0/);

  elements.get('wardrobeBtn').dispatch('click');
  assert.equal(elements.get('wardrobeOverlay').classList.contains('hidden'), false);
  assert.equal(elements.get('startOverlay').classList.contains('hidden'), true);

  // The catalog is rendered from the cosmetics module.
  assert.equal(elements.get('wName-santa-costume').textContent, 'Santa Costumes');
  assert.equal(elements.get('wName-tall-tree').textContent, 'Extremely Tall Tree');
  assert.equal(elements.get('wMeta-christmas-jumper').textContent, 'Common · 🔮 15');
  assert.equal(elements.get('wAct-classic-jacket').classList.contains('is-equipped'), true);

  // An empty jar cannot buy anything.
  const locked = elements.get('wAct-christmas-jumper');
  assert.equal(locked.disabled, true);
  assert.equal(locked.classList.contains('is-locked'), true);

  // Bank some baubles, reopen, and buy through the UI.
  context.cosmeticsStore.credit(50);
  elements.get('wardrobeCloseBtn').dispatch('click');
  assert.equal(elements.get('startOverlay').classList.contains('hidden'), false);
  elements.get('wardrobeBtn').dispatch('click');

  const buyBtn = elements.get('wAct-christmas-jumper');
  assert.equal(buyBtn.disabled, false);
  assert.equal(buyBtn.classList.contains('is-buyable'), true);
  buyBtn.dispatch('click');

  assert.equal(context.cosmeticsStore.getBank(), 35);
  assert.equal(context.cosmeticsStore.getEquipped().outfit, 'christmas-jumper');
  assert.equal(elements.get('wAct-christmas-jumper').classList.contains('is-equipped'), true);
  assert.equal(elements.get('wCard-christmas-jumper').classList.contains('is-equipped'), true);
  assert.match(elements.get('wardrobeBtn').textContent, /🔮 35/);

  // The equipped outfit drives the carrier artwork.
  assert.equal(vm.runInNewContext('getCarrierStyle(0).jacket', context), '#b91c1c');
  assert.equal(vm.runInNewContext('getTreeSkin().id', context), 'norway-spruce');
});

test('every outfit and tree variety renders cleanly in play and on the results tree', () => {
  const { elements, context, frameQueue } = createContext('current');
  elements.get('startBtn').dispatch('click');
  context.cosmeticsStore.credit(10000);

  for (const item of [...Cosmetics.OUTFITS, ...Cosmetics.TREES]) {
    if (context.cosmeticsStore.isUnlocked(item.id)) {
      assert.equal(context.cosmeticsStore.equip(item.id).ok, true, `equip ${item.id}`);
    } else {
      assert.equal(context.cosmeticsStore.buy(item.id).ok, true, `buy ${item.id}`);
    }
    // One gameplay frame with this skin equipped (walk pose + carried tree)…
    frameQueue.shift()(16.7);
    assert.equal(frameQueue.length, 1, 'the loop keeps scheduling');
    // …plus the results-screen illustration (fullness, ornaments, lights).
    vm.runInNewContext(
      'renderVictoryTreeIllustration(75, [{ name: "Ruby", main: "#ef4444", light: "#fca5a5", dark: "#991b1b" }], false, { lightsOn: true, lightTime: 1 })',
      context
    );
  }

  // All cosmetics are affordable after the big credit; nothing was left locked.
  assert.equal(context.cosmeticsStore.getUnlocked().length, Cosmetics.OUTFITS.length + Cosmetics.TREES.length);
});

test('a lost run banks its collected baubles', () => {
  const { elements, context } = createContext('current');
  elements.get('startBtn').dispatch('click');
  context.__testPlayer.collectedBaubles.push(
    { name: 'Ruby', main: '#ef4444', light: '#fca5a5', dark: '#991b1b' },
    { name: 'Gold', main: '#eab308', light: '#fef08a', dark: '#854d0e' }
  );

  vm.runInNewContext('applyTreeDamage(500, "Test Crash")', context);
  assert.equal(context.__testState(), 'GAMEOVER');
  assert.equal(context.cosmeticsStore.getBank(), 2);
  assert.match(elements.get('gameOverBankSummary').textContent, /2 baubles banked for the wardrobe · jar: 2/);
  assert.match(elements.get('wardrobeBtn').textContent, /🔮 2/);
});

test('a victory banks its collected baubles and reports the jar', () => {
  const { elements, context } = createContext('current');
  elements.get('startBtn').dispatch('click');
  context.__testPlayer.collectedBaubles.push({ name: 'Ruby', main: '#ef4444', light: '#fca5a5', dark: '#991b1b' });

  for (let level = 0; level < 5; level++) {
    context.__testPlayer.x = context.__testLevels[level].endX - context.__testPlayer.w + 1;
    context.__testUpdate(0);
    if (level < 4) elements.get('continueLevelBtn').dispatch('click');
  }

  assert.equal(context.__testState(), 'VICTORY');
  assert.equal(context.cosmeticsStore.getBank(), 1);
  assert.match(elements.get('victoryBankSummary').textContent, /1 bauble banked for the wardrobe · jar: 1/);
  assert.match(elements.get('wardrobeBtn').textContent, /🔮 1/);
});
