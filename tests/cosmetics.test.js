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

function makeBaubleRecorder() {
  const fills = [];
  const pathMethods = new Set([
    'moveTo', 'lineTo', 'arc', 'ellipse', 'quadraticCurveTo', 'bezierCurveTo', 'closePath'
  ]);
  let currentPath = [];
  const target = {
    createRadialGradient() { return { addColorStop() {} }; },
    createLinearGradient() { return { addColorStop() {} }; }
  };
  const context = new Proxy(target, {
    get(object, property) {
      if (property in object) return object[property];
      return (...args) => {
        if (property === 'beginPath') currentPath = [];
        else if (pathMethods.has(property)) currentPath.push([property, ...args]);
        if (property === 'fill') fills.push(currentPath.map(step => step.slice()));
      };
    },
    set(object, property, value) {
      object[property] = value;
      return true;
    }
  });
  return { context, fills };
}

test('the cosmetic catalog covers outfits, trees, and companions priced by rarity', () => {
  assert.equal(Cosmetics.OUTFITS.length, 12);
  assert.equal(Cosmetics.TREES.length, 12);
  assert.equal(Cosmetics.COMPANIONS.length, 12);
  assert.equal(Cosmetics.COMPANIONS[0].id, Cosmetics.DEFAULT_COMPANION_ID);
  assert.equal(Cosmetics.COMPANIONS[0].render.species, 'dog');
  assert.equal(Cosmetics.COMPANIONS[0].render.body, '#1f2937');
  assert.equal(Cosmetics.COMPANIONS[0].render.belly, '#f8fafc');
  for (const category of ['TOPPERS', 'BAUBLE_SETS', 'COMPANION_ACCESSORIES']) {
    assert.equal(Cosmetics[category].length, 12, `${category} has twelve choices`);
    assert.equal(Cosmetics[category][0].cost, 0);
  }

  const allCatalogs = Object.values(Cosmetics.CATALOGS);
  for (const [category, catalog] of Object.entries(Cosmetics.CATALOGS)) {
    assert.equal(catalog.length, 12, `${category} has twelve choices`);
  }
  const ids = allCatalogs.flat().map(item => item.id);
  assert.equal(new Set(ids).size, ids.length, 'cosmetic ids must be unique');

  const rarityRank = { Free: 0, Common: 1, Uncommon: 2, Rare: 3, Epic: 4, Legendary: 5 };
  for (const catalog of allCatalogs) {
    assert.equal(catalog[0].cost, 0, 'the default look is free');
    // Every category sells exactly four items above the old Epic ceiling.
    assert.equal(
      catalog.filter(item => item.rarity === 'Legendary').length,
      4,
      'four Legendary unlocks per category'
    );
    const epicMax = Math.max(...catalog.filter(item => item.rarity === 'Epic').map(item => item.cost));
    for (const item of catalog.filter(entry => entry.rarity === 'Legendary')) {
      assert.ok(item.cost > epicMax, `${item.id} costs more than every Epic item`);
    }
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

  // Companions contain drawing data only, including distinct silhouettes.
  assert.ok(new Set(Cosmetics.COMPANIONS.map(pal => pal.render.species)).size >= 5);
  for (const pal of Cosmetics.COMPANIONS) {
    for (const key of ['body', 'belly', 'ear', 'tail', 'accent']) {
      assert.match(pal.render[key], /^#[0-9a-f]{6}$/i, `${pal.id}.${key} is a hex colour`);
    }
    assert.ok(pal.render.size > 0);
    assert.equal(Cosmetics.getCost(pal.id), pal.cost);
  }

  // Cosmetics are presentational only — no stats ride along on a skin.
  for (const item of allCatalogs.flat()) {
    for (const banned of ['damage', 'speed', 'hitbox', 'collision', 'score', 'physics']) {
      assert.equal(item[banned], undefined, `${item.id} must not carry ${banned}`);
    }
  }
});

test('each bauble set draws a distinct filled silhouette', () => {
  const { context } = createContext('current');
  const color = { name: 'Ruby', main: '#ef4444', light: '#fca5a5', dark: '#991b1b' };
  const silhouettes = Cosmetics.BAUBLE_SETS.map(item => {
    const recorder = makeBaubleRecorder();
    context.__baubleRecorder = recorder.context;
    context.__baubleColor = color;
    context.__baubleStyle = item.render;
    vm.runInNewContext(
      'drawBauble(__baubleRecorder, 0, 0, 10, __baubleColor, __baubleStyle)',
      context
    );
    assert.ok(recorder.fills.length > 0, `${item.id} fills its ornament shape`);
    return JSON.stringify(recorder.fills[0]);
  });

  assert.equal(
    new Set(silhouettes).size,
    Cosmetics.BAUBLE_SETS.length,
    'sets must change the outline, not just paint a pattern on one sphere'
  );
});

test('a perfect run gilds the equipped topper without replacing its silhouette', () => {
  const { context } = createContext('current');
  context.cosmeticsStore.credit(40);
  assert.equal(context.cosmeticsStore.buy('santa-hat-topper').ok, true);
  context.__topperCalls = [];
  vm.runInNewContext(`
    const originalTopper = drawTreeTopper;
    drawTreeTopper = (...args) => {
      window.__topperCalls.push({ golden: args[4], style: getTreeTopperSkin().render });
      originalTopper(...args);
    };
    drawVictoryTree(document.getElementById('treeShowcaseCanvas').getContext('2d'),
      { x: 0, y: 0, width: 230, height: 290 }, 100, [], true);
  `, context);
  assert.equal(context.__topperCalls.length, 1);
  assert.equal(context.__topperCalls[0].style, 'santa-hat');
  assert.equal(context.__topperCalls[0].golden, true);
});

test('the empty topper slot stays bare unless a perfect run adds a golden star', () => {
  const { context } = createContext('current');
  assert.equal(context.cosmeticsStore.equip('no-topper').ok, true);

  const normal = makeBaubleRecorder();
  context.__topperRecorder = normal.context;
  vm.runInNewContext('drawTreeTopper(__topperRecorder, 0, 0, 1, false)', context);
  assert.equal(normal.fills.length, 0, 'no topper should draw no decoration');

  const perfect = makeBaubleRecorder();
  context.__topperRecorder = perfect.context;
  vm.runInNewContext('drawTreeTopper(__topperRecorder, 0, 0, 1, true)', context);
  assert.ok(perfect.fills.length > 0, 'the perfect-run fallback should draw a star');
});

test('the empty topper choice persists without becoming a paid unlock', () => {
  const storage = fakeStorage();
  const store = Cosmetics.createStore(storage);
  assert.equal(store.equip('no-topper').ok, true);

  const reloaded = Cosmetics.createStore(storage);
  assert.equal(reloaded.getEquipped().topper, 'no-topper');
  assert.equal(reloaded.isUnlocked('no-topper'), true);
  assert.equal(reloaded.getUnlocked().includes('no-topper'), false);
  assert.equal(reloaded.equip('plain-star').ok, true);
});

test('unlocks, equipped skins, and the bauble jar persist on the device', () => {
  const storage = fakeStorage();
  const store = Cosmetics.createStore(storage);

  assert.equal(store.getBank(), 0);
  assert.deepEqual(store.getUnlocked(), ['classic-jacket', 'norway-spruce', 'border-collie', 'plain-star', 'classic-baubles', 'no-accessory']);
  assert.deepEqual(store.getEquipped(), { outfit: 'classic-jacket', tree: 'norway-spruce', companion: 'border-collie', topper: 'plain-star', baubleSet: 'classic-baubles', companionAccessory: 'no-accessory' });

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

  reloaded.credit(500);
  assert.equal(reloaded.buy('traffic-cone').ok, true);
  assert.equal(reloaded.buy('gingerbread-set').ok, true);
  assert.equal(reloaded.buy('pal-jumper').ok, true);
  const savedExtras = Cosmetics.createStore(storage);
  assert.equal(savedExtras.getEquipped().topper, 'traffic-cone');
  assert.equal(savedExtras.getEquipped().baubleSet, 'gingerbread-set');
  assert.equal(savedExtras.getEquipped().companionAccessory, 'pal-jumper');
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

test('older saves gain the default dog without losing their jar, outfit, or tree', () => {
  const storage = fakeStorage({
    [Cosmetics.STORAGE_KEY]: JSON.stringify({
      bank: 42,
      unlocked: ['classic-jacket', 'norway-spruce', 'elf-costume', 'blue-spruce'],
      outfit: 'elf-costume',
      tree: 'blue-spruce'
    })
  });
  const store = Cosmetics.createStore(storage);
  assert.equal(store.getBank(), 42);
  assert.deepEqual(store.getEquipped(), { outfit: 'elf-costume', tree: 'blue-spruce', companion: 'border-collie', topper: 'plain-star', baubleSet: 'classic-baubles', companionAccessory: 'no-accessory' });
  assert.equal(store.isUnlocked('border-collie'), true);
  assert.equal(store.isUnlocked('elf-costume'), true);
  assert.equal(store.isUnlocked('blue-spruce'), true);
  assert.equal(store.credit(1), 43);
  assert.equal(Cosmetics.createStore(storage).getEquipped().companion, 'border-collie');

  // Reject tampered IDs and an equipped pal that hasn't been unlocked.
  const tampered = Cosmetics.createStore(fakeStorage({
    [Cosmetics.STORAGE_KEY]: JSON.stringify({
      unlocked: ['not-a-skin', 'ginger-cat', 'ginger-cat'],
      companion: 'red-fox',
      outfit: 'ginger-cat',
      tree: 'not-a-skin'
    })
  }));
  assert.deepEqual(tampered.getUnlocked(), ['classic-jacket', 'norway-spruce', 'border-collie', 'plain-star', 'classic-baubles', 'no-accessory', 'ginger-cat']);
  assert.deepEqual(tampered.getEquipped(), { outfit: 'classic-jacket', tree: 'norway-spruce', companion: 'border-collie', topper: 'plain-star', baubleSet: 'classic-baubles', companionAccessory: 'no-accessory' });
});

test('companion purchases auto-equip, persist, and do not change the other categories', () => {
  const storage = fakeStorage();
  const store = Cosmetics.createStore(storage);
  assert.equal(store.equip('ginger-cat').reason, 'not_unlocked');
  assert.equal(store.buy('ginger-cat').reason, 'insufficient_funds');
  store.credit(40);
  assert.equal(store.buy('ginger-cat').ok, true);
  assert.equal(store.getBank(), 25);
  assert.deepEqual(store.getEquipped(), { outfit: 'classic-jacket', tree: 'norway-spruce', companion: 'ginger-cat', topper: 'plain-star', baubleSet: 'classic-baubles', companionAccessory: 'no-accessory' });
  assert.equal(store.buy('ginger-cat').reason, 'already_unlocked');
  assert.equal(store.equip('border-collie').ok, true);
  assert.equal(store.getEquipped().companion, 'border-collie');
  assert.equal(store.equip('ginger-cat').ok, true);
  assert.equal(Cosmetics.createStore(storage).getEquipped().companion, 'ginger-cat');
  assert.equal(Cosmetics.createStore(storage).getBank(), 25);
});

test('blocked or corrupt storage falls back to a safe in-memory wardrobe', () => {
  const corrupt = Cosmetics.createStore({
    getItem: () => '{not-json',
    setItem: () => {}
  });
  assert.equal(corrupt.getBank(), 0);
  assert.deepEqual(corrupt.getEquipped(), { outfit: 'classic-jacket', tree: 'norway-spruce', companion: 'border-collie', topper: 'plain-star', baubleSet: 'classic-baubles', companionAccessory: 'no-accessory' });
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
  assert.equal(elements.get('wName-border-collie').textContent, 'Black & White Dog');
  assert.equal(elements.get('wName-ginger-cat').textContent, 'Ginger Cat');
  assert.equal(elements.get('wName-traffic-cone').textContent, 'Traffic Cone');
  assert.equal(elements.get('wName-gingerbread-set').textContent, 'Gingerbread Ornaments');
  assert.equal(elements.get('wName-pal-jumper').textContent, 'Companion-Sized Christmas Jumper');
  assert.equal(elements.get('wMeta-christmas-jumper').textContent, 'Common · 🔮 15');
  assert.equal(elements.get('wMeta-ginger-cat').textContent, 'Common · 🔮 15');
  assert.equal(elements.get('wAct-classic-jacket').classList.contains('is-equipped'), true);
  assert.equal(elements.get('wAct-border-collie').textContent, '✓ Following');
  elements.get('wTab-companion').dispatch('click');
  for (const pal of Cosmetics.COMPANIONS) {
    assert.equal(elements.get(`wName-${pal.id}`).textContent, pal.name);
    assert.ok(elements.get(`wAct-${pal.id}`).textContent, `${pal.id} has an action`);
    assert.ok(elements.get(`wSwatch-${pal.id}`).context, `${pal.id} previews its actual art`);
  }
  elements.get('wTab-baubleSet').dispatch('click');
  for (const set of Cosmetics.BAUBLE_SETS) {
    assert.equal(elements.get(`wName-${set.id}`).textContent, set.name);
    assert.ok(elements.get(`wAct-${set.id}`).textContent, `${set.id} has an action`);
    assert.ok(elements.get(`wSwatch-${set.id}`).context, `${set.id} previews its actual silhouette`);
  }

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

  // A newly bought pal starts following immediately and can be swapped back.
  elements.get('wAct-ginger-cat').dispatch('click');
  assert.equal(context.cosmeticsStore.getBank(), 20);
  assert.equal(context.cosmeticsStore.getEquipped().companion, 'ginger-cat');
  assert.equal(elements.get('wCard-ginger-cat').classList.contains('is-equipped'), true);
  assert.equal(elements.get('wAct-ginger-cat').textContent, '✓ Following');
  assert.equal(elements.get('wAct-border-collie').textContent, 'Follow me');
  elements.get('wAct-border-collie').dispatch('click');
  assert.equal(context.cosmeticsStore.getEquipped().companion, 'border-collie');
  assert.equal(context.cosmeticsStore.getBank(), 20, 're-equipping never re-buys');

  // The equipped skins drive the carriers, tree and follower artwork.
  assert.equal(vm.runInNewContext('getCarrierStyle(0).jacket', context), '#b91c1c');
  assert.equal(vm.runInNewContext('getTreeSkin().id', context), 'norway-spruce');
  assert.equal(vm.runInNewContext('getCompanionSkin().id', context), 'border-collie');
});

test('every cosmetic slot renders cleanly in play and on the results tree', () => {
  const { elements, context, frameQueue } = createContext('current');
  elements.get('startBtn').dispatch('click');
  context.cosmeticsStore.credit(10000);

  for (const item of Object.values(Cosmetics.CATALOGS).flat()) {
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
  assert.equal(context.cosmeticsStore.getUnlocked().length,
    Object.values(Cosmetics.CATALOGS).reduce((total, catalog) => total + catalog.length, 0));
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
  context.__testEarnAllFeats();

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
