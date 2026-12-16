'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const inlineScripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)]
  .map(match => match[1]).filter(script => script.trim());
const helperScript = fs.readFileSync(path.join(root, 'game-logic.js'), 'utf8');

function createContext(helperMode) {
  const windowHandlers = new Map();
  const documentHandlers = new Map();
  const frameQueue = [];
  const elements = new Map();
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);

  function makeCanvasContext() {
    return new Proxy({}, {
      get(target, property) {
        if (property in target) return target[property];
        if (property === 'createLinearGradient' || property === 'createRadialGradient') {
          return () => ({ addColorStop() {} });
        }
        return () => {};
      },
      set(target, property, value) {
        target[property] = value;
        return true;
      }
    });
  }

  for (const id of ids) {
    const markup = html.match(new RegExp(`<[^>]*\\bid="${id}"[^>]*>`))?.[0] || '';
    const initialClasses = markup.match(/\bclass="([^"]*)"/)?.[1].split(/\s+/).filter(Boolean) || [];
    const classes = new Set(initialClasses);
    const listeners = new Map();
    const element = {
      id,
      value: id === 'difficultySelect' ? 'normal' : '',
      textContent: '',
      style: {},
      classList: {
        add: name => classes.add(name),
        remove: name => classes.delete(name),
        contains: name => classes.has(name),
        toggle(name, force) {
          const shouldAdd = force === undefined ? !classes.has(name) : force;
          if (shouldAdd) classes.add(name);
          else classes.delete(name);
          return shouldAdd;
        }
      },
      addEventListener(type, handler) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(handler);
      },
      dispatch(type, event = {}) {
        for (const handler of listeners.get(type) || []) handler({ preventDefault() {}, ...event });
      },
      focus() {},
      getBoundingClientRect() { return { top: 0, bottom: 80, left: 0, right: 80 }; },
      getContext() { return this.context || (this.context = makeCanvasContext()); }
    };
    elements.set(id, element);
  }

  const document = {
    hidden: false,
    getElementById: id => elements.get(id) || null,
    addEventListener(type, handler) {
      if (!documentHandlers.has(type)) documentHandlers.set(type, []);
      documentHandlers.get(type).push(handler);
    }
  };
  const context = {
    document,
    navigator: { maxTouchPoints: 0 },
    innerWidth: 1280,
    innerHeight: 720,
    devicePixelRatio: 1,
    visualViewport: { addEventListener() {} },
    localStorage: { getItem() { return null; }, setItem() {} },
    requestAnimationFrame: handler => frameQueue.push(handler),
    addEventListener(type, handler) {
      if (!windowHandlers.has(type)) windowHandlers.set(type, []);
      windowHandlers.get(type).push(handler);
    }
  };
  context.window = context;
  context.globalThis = context;
  if (helperMode === 'current') {
    vm.runInNewContext(helperScript, context, { timeout: 2000 });
  } else if (helperMode === 'stale') {
    vm.runInNewContext(`window.GameLogic = {
      canEndRun: state => state === 'PLAYING',
      getDifficulty: () => ({ name: 'Normal', damageMultiplier: 1 }),
      scaleDamage: amount => amount,
      calculateScore: () => ({ fullnessPoints: 0, baublePoints: 0, timePoints: 0, starPoints: 0, extraPoints: 0, isPerfect: false, total: 0 })
    };`, context, { timeout: 2000 });
  }
  for (const script of inlineScripts) vm.runInNewContext(script, context, { timeout: 2000 });
  vm.runInNewContext('window.__testBaubles = baubles; window.__testPlayer = player; window.__testLogic = gameLogic; window.__testLevels = LEVELS; window.__testActiveLevels = () => activeLevels; window.__testSeed = () => activeSeed; window.__testRunMode = () => runMode; window.__testLayout = () => JSON.stringify({ trenches, platforms, icePatches, cocoaStands, trafficCrossings, dogs, pedestrians, fallingHazards, baubles, shieldPickups, buildings }); window.__testLevelIndex = () => levelIndex; window.__testUpdate = update; window.__testState = () => gameState;', context);

  return { elements, frameQueue, windowHandlers, documentHandlers, context };
}

for (const helperMode of ['current', 'missing', 'stale']) {
  test(`game boots, pauses, and collects baubles with ${helperMode} helper`, () => {
    const { elements, frameQueue, windowHandlers, context } = createContext(helperMode);
    assert.equal(frameQueue.length, 1, 'game loop should start');

    elements.get('startBtn').dispatch('click');
    vm.runInNewContext('window.__testBaubles = baubles;', context);
    assert.equal(elements.get('startOverlay').classList.contains('hidden'), true);
    assert.equal(elements.get('pauseBtn').classList.contains('hidden'), false);

    frameQueue.shift()(16.7);
    assert.equal(frameQueue.length, 1, 'a frame should render and schedule the next frame');

    elements.get('pauseBtn').dispatch('click');
    assert.equal(elements.get('pauseOverlay').classList.contains('hidden'), false);
    elements.get('resumeBtn').dispatch('click');
    assert.equal(elements.get('pauseOverlay').classList.contains('hidden'), true);

    for (const handler of windowHandlers.get('blur') || []) handler();
    assert.equal(elements.get('pauseOverlay').classList.contains('hidden'), false, 'losing focus should pause');
    elements.get('resumeBtn').dispatch('click');

    context.__testPlayer.x = 420;
    frameQueue.shift()(33.4);
    assert.equal(context.__testBaubles[0].collected, true, 'player should collect the first bauble without crashing');
    assert.equal(context.__testPlayer.baubleCombo, 1);
    assert.equal(typeof context.__testLogic.registerBaubleCombo, 'function');

    elements.get('pauseBtn').dispatch('click');
    elements.get('backToMenuBtn').dispatch('click');
    assert.equal(elements.get('pauseOverlay').classList.contains('hidden'), true);
    assert.equal(elements.get('startOverlay').classList.contains('hidden'), false);
    assert.equal(elements.get('pauseBtn').classList.contains('hidden'), true);
    assert.equal(context.__testState(), 'START');
  });
}

test('campaign advances through all five levels and awards victory at home', () => {
  const { elements, context } = createContext('current');
  assert.equal(context.__testLevels.length, 5);

  elements.get('startBtn').dispatch('click');
  context.__testPlayer.treeFullness = 73;
  context.__testPlayer.collectedBaubles.push({ name: 'Ruby', main: '#ef4444', light: '#fca5a5', dark: '#991b1b' });

  for (let level = 0; level < context.__testLevels.length - 1; level++) {
    context.__testPlayer.x = context.__testLevels[level].endX - context.__testPlayer.w + 1;
    context.__testUpdate(0);
    assert.equal(context.__testState(), 'LEVEL_COMPLETE');
    assert.equal(elements.get('levelCompleteOverlay').classList.contains('hidden'), false);
    assert.match(elements.get('levelCompleteTitle').textContent, new RegExp(context.__testLevels[level].name.toUpperCase()));
    assert.match(elements.get('levelCarryoverSummary').textContent, /Tree: 73%/);

    elements.get('continueLevelBtn').dispatch('click');
    assert.equal(context.__testState(), 'PLAYING');
    assert.equal(context.__testLevelIndex(), level + 1);
    assert.equal(context.__testPlayer.treeFullness, 73, 'tree health should persist between levels');
    assert.equal(context.__testPlayer.collectedBaubles.length, 1, 'collected baubles should persist between levels');
  }

  context.__testPlayer.x = context.__testLevels[4].endX - context.__testPlayer.w + 1;
  context.__testUpdate(0);
  assert.equal(context.__testState(), 'VICTORY');
  assert.equal(elements.get('victoryOverlay').classList.contains('hidden'), false);
  assert.equal(elements.get('victoryTitle').textContent, 'ALL FIVE LEVELS CLEARED!');
});

test('seeded level generation is repeatable and blank seeds receive a random seed', () => {
  function startWithSeed(seed) {
    const game = createContext('current');
    game.elements.get('levelSeedInput').value = seed;
    game.elements.get('generateLevelBtn').dispatch('click');
    return game;
  }

  const first = startWithSeed('winter-route-42');
  const repeat = startWithSeed('winter-route-42');
  const different = startWithSeed('winter-route-43');

  assert.equal(first.context.__testRunMode(), 'seeded');
  assert.equal(first.context.__testSeed(), 'winter-route-42');
  assert.equal(first.context.__testActiveLevels().length, 1);
  assert.equal(first.context.__testLayout(), repeat.context.__testLayout(), 'matching seeds should produce identical layouts');
  assert.notEqual(first.context.__testLayout(), different.context.__testLayout(), 'different seeds should change the generated layout');
  assert.equal(first.context.__testBaubles.length, 15);

  const seededLevel = first.context.__testActiveLevels()[0];
  first.context.__testPlayer.x = seededLevel.endX - first.context.__testPlayer.w + 1;
  first.context.__testUpdate(0);
  assert.equal(first.context.__testState(), 'VICTORY');
  assert.equal(first.elements.get('victoryTitle').textContent, 'SEEDED LEVEL COMPLETE!');
  assert.match(first.elements.get('victorySubtitle').textContent, /winter-route-42/);

  first.elements.get('newSeededLevelBtn').dispatch('click');
  assert.equal(first.context.__testState(), 'PLAYING');
  assert.notEqual(first.context.__testSeed(), 'winter-route-42', 'the victory action should launch a new random seed');

  const random = startWithSeed('');
  assert.match(random.context.__testSeed(), /^FIR-[A-Z0-9]+$/);
  assert.equal(random.elements.get('levelSeedInput').value, random.context.__testSeed());
});
