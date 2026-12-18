'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { createContext } = require('./helpers');

const COLORS = [
  { name: 'Ruby', main: '#ef4444', light: '#fca5a5', dark: '#991b1b' },
  { name: 'Gold', main: '#eab308', light: '#fef08a', dark: '#854d0e' },
  { name: 'Sapphire', main: '#3b82f6', light: '#93c5fd', dark: '#1e40af' }
];

function makeStrictCanvasAudit() {
  let saveDepth = 0;
  const badCalls = [];
  const ctx = new Proxy({}, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') {
        return () => ({ addColorStop() {} });
      }
      if (prop === 'measureText') return text => ({ width: String(text).length * 6 });
      return (...args) => {
        if (prop === 'save') saveDepth += 1;
        if (prop === 'restore') saveDepth -= 1;
        for (const arg of args) {
          if (typeof arg === 'number' && !Number.isFinite(arg)) {
            badCalls.push(`${String(prop)}(${args.join(', ')})`);
          }
        }
      };
    },
    set(target, prop, value) {
      if (typeof value === 'number' && !Number.isFinite(value)) {
        badCalls.push(`${String(prop)}=${value}`);
      }
      target[prop] = value;
      return true;
    }
  });
  return { ctx, getDepth: () => saveDepth, badCalls };
}

function beginVictory(game, fullness, baubleCount) {
  const { elements, context } = game;
  elements.get('startBtn').dispatch('click');
  context.__testPlayer.treeFullness = fullness;
  context.__testPlayer.collectedBaubles = Array.from(
    { length: baubleCount },
    (_, i) => COLORS[i % COLORS.length]
  );
  vm.runInNewContext('triggerVictory();', context);
}

test('homecoming plays every beat in order, preserves the run snapshot, then reveals the same scores', () => {
  const game = createContext('current');
  const { context, elements } = game;
  const totalBaubles = context.__testBaubles.length;
  context.__soundCalls = [];
  vm.runInNewContext(`
    ['sfxHomecomingDoor', 'sfxHomecomingStruggle', 'sfxBauble', 'sfxLightsChime', 'sfxHomecomingFlourish', 'sfxVictory'].forEach(name => {
      sfx[name] = () => window.__soundCalls.push(name);
    });
  `, context);
  beginVictory(game, 8, totalBaubles);

  const initial = context.__testHomecomingState();
  assert.equal(context.__testState(), 'VICTORY');
  assert.equal(initial.active, true);
  assert.equal(initial.fullness, 8);
  assert.equal(initial.baubles.length, totalBaubles);
  assert.equal(initial.ornamentOverload, true, 'a bare tree with a huge haul gets the comic ending');
  assert.equal(elements.get('homecomingOverlay').classList.contains('hidden'), false);
  assert.equal(elements.get('victoryOverlay').classList.contains('hidden'), true);
  assert.equal(context.__soundCalls.includes('sfxHomecomingFlourish'), false, 'music waits for the flourish beat');
  assert.equal(context.__soundCalls.includes('sfxVictory'), false, 'the old instant-results jingle does not play at the trigger');
  const displayedScore = elements.get('statTotalScore').textContent;
  const displayedFullnessPoints = elements.get('statFullnessPts').textContent;

  // Later changes to the live player must not rewrite the ending or its score.
  context.__testPlayer.treeFullness = 100;
  context.__testPlayer.collectedBaubles = [];

  const audit = makeStrictCanvasAudit();
  context.__auditCtx = audit.ctx;
  const expectedPhases = context.__testHomecomingPhases().map(phase => phase.id);
  const seenPhases = [expectedPhases[0]];
  const viewports = [[1280, 720], [390, 844], [844, 390], [320, 568]];
  let previousPlaced = 0;
  let frames = 0;
  while (context.__testHomecomingState().active && frames < 300) {
    context.__testUpdateHomecoming(0.05);
    const state = context.__testHomecomingState();
    const phaseId = expectedPhases[state.phaseIndex];
    if (seenPhases[seenPhases.length - 1] !== phaseId) {
      seenPhases.push(phaseId);
      const [width, height] = viewports[seenPhases.length % viewports.length];
      vm.runInNewContext(`viewWidth = ${width}; viewHeight = ${height};`, context);
    }
    assert.ok(state.placedBaubles >= previousPlaced, 'ornaments never disappear during placement');
    previousPlaced = state.placedBaubles;
    if (state.active) vm.runInNewContext('renderHomecoming(__auditCtx);', context);
    assert.equal(audit.getDepth(), 0, `balanced canvas state in ${phaseId}`);
    frames += 1;
  }

  assert.ok(frames < 300, 'celebration finishes automatically');
  assert.deepEqual(seenPhases, Array.from(expectedPhases));
  assert.equal(context.__testHomecomingState().fullness, 8);
  assert.equal(context.__testHomecomingState().baubles.length, totalBaubles);
  assert.equal(context.__testHomecomingState().placedBaubles, totalBaubles);
  assert.equal(context.__testHomecomingState().lightsOn, true);
  assert.equal(elements.get('homecomingOverlay').classList.contains('hidden'), true);
  assert.equal(elements.get('victoryOverlay').classList.contains('hidden'), false);
  assert.equal(elements.get('statTotalScore').textContent, displayedScore);
  assert.equal(elements.get('statFullnessPts').textContent, displayedFullnessPoints);
  assert.equal(context.__testPlayer.treeFullness, 100, 'celebration does not mutate gameplay state');
  for (const sound of ['sfxHomecomingDoor', 'sfxHomecomingStruggle', 'sfxBauble', 'sfxLightsChime', 'sfxHomecomingFlourish']) {
    assert.equal(context.__soundCalls.filter(call => call === sound).length, 1, `${sound} plays once`);
  }
  assert.equal(context.__soundCalls.includes('sfxVictory'), false);
  assert.deepEqual(audit.badCalls, [], `no invalid canvas values: ${audit.badCalls.join('; ')}`);
});

test('slow frames use wall time while blur and tab hiding prevent a return-trip time jump', () => {
  const game = createContext('current');
  const { context, frameQueue, documentHandlers } = game;
  beginVictory(game, 65, 4);
  frameQueue.shift()(1000);
  frameQueue.shift()(2000);
  assert.equal(context.__testHomecomingState().elapsed, 1);
  frameQueue.shift()(5000);
  assert.equal(context.__testHomecomingState().elapsed, 4, 'slow rendering does not stretch the short cinematic');
  assert.equal(context.__testPlayer.elapsedTime, 0, 'victory and cinematic time never alter run scoring time');

  context.document.hidden = true;
  for (const handler of documentHandlers.get('visibilitychange')) handler();
  context.document.hidden = false;
  frameQueue.shift()(6000);
  assert.equal(context.__testHomecomingState().elapsed, 4, 'the first frame after a hidden tab has a zero delta');
  frameQueue.shift()(6500);
  assert.equal(context.__testHomecomingState().elapsed, 4.5);
});

test('skip, restart, and reduced-motion paths always leave the correct screen visible', () => {
  const game = createContext('current');
  const { context, elements } = game;
  beginVictory(game, 55, 3);
  assert.equal(elements.get('game-container').classList.contains('homecoming-active'), true);
  elements.get('skipHomecomingBtn').dispatch('click');
  assert.equal(elements.get('game-container').classList.contains('homecoming-active'), false);
  assert.equal(context.__testHomecomingState().active, false);
  assert.equal(elements.get('homecomingOverlay').classList.contains('hidden'), true);
  assert.equal(elements.get('victoryOverlay').classList.contains('hidden'), false);

  elements.get('playAgainBtn').dispatch('click');
  assert.equal(context.__testState(), 'PLAYING');
  assert.equal(context.__testHomecomingState().active, false);
  assert.equal(elements.get('homecomingOverlay').classList.contains('hidden'), true);
  assert.equal(elements.get('victoryOverlay').classList.contains('hidden'), true);
  assert.equal(context.__testPlayer.treeFullness, 100);
  assert.equal(context.__testPlayer.collectedBaubles.length, 0);

  context.matchMedia = () => ({ matches: true });
  beginVictory(game, 42, 2);
  assert.equal(context.__testHomecomingState().reducedMotion, true);
  assert.equal(context.__testHomecomingState().active, false);
  assert.equal(elements.get('homecomingOverlay').classList.contains('hidden'), true);
  assert.equal(elements.get('victoryOverlay').classList.contains('hidden'), false, 'reduced motion goes straight to the decorated results');
});

test('better runs produce a bigger celebration and bare-tree hauls get specific comic captions', () => {
  const { context } = createContext('current');
  context.__perfect = vm.runInNewContext(
    'createHomecomingState(100, new Array(75).fill(BAUBLE_COLORS[0]), 75, true, false)', context
  );
  context.__overload = vm.runInNewContext(
    'createHomecomingState(5, new Array(75).fill(BAUBLE_COLORS[0]), 75, false, false)', context
  );
  context.__terrible = vm.runInNewContext('createHomecomingState(5, [], 75, false, false)', context);
  assert.ok(context.__perfect.quality > context.__overload.quality);
  assert.ok(context.__overload.quality > context.__terrible.quality);
  assert.equal(context.__perfect.hasGoldenStar, true);
  assert.equal(context.__overload.ornamentOverload, true);
  assert.equal(context.__terrible.ornamentOverload, false);

  context.__overload.phaseIndex = 5;
  context.__terrible.phaseIndex = 5;
  context.__perfect.phaseIndex = 7;
  assert.match(vm.runInNewContext('getHomecomingCaption(__overload)', context), /last forty baubles on a stick/);
  assert.match(vm.runInNewContext('getHomecomingCaption(__terrible)', context), /Not a single bauble/);
  assert.match(vm.runInNewContext('getHomecomingCaption(__perfect)', context), /golden-star finale/);
});

test('shared tree artwork places exactly the collected ornaments progressively', () => {
  const { context } = createContext('current');
  const audit = makeStrictCanvasAudit();
  context.__auditCtx = audit.ctx;
  context.__treeList = COLORS.slice(0, 3);
  context.__baubleDraws = 0;
  vm.runInNewContext(`
    drawBauble = () => { window.__baubleDraws += 1; };
    drawVictoryTreeArt(__auditCtx, 230, 290, 10, __treeList, false, { placementProgress: 0 });
  `, context);
  assert.equal(context.__baubleDraws, 0);
  vm.runInNewContext('drawVictoryTreeArt(__auditCtx, 230, 290, 10, __treeList, false, { placementProgress: 0.5 });', context);
  assert.equal(context.__baubleDraws, 2, 'half placement draws the first ornament fully and the second halfway');
  vm.runInNewContext(`
    drawVictoryTreeArt(__auditCtx, 230, 290, 10, __treeList, false, {
      placementProgress: 1,
      ornamentOverload: true,
      lightsOn: true,
      quality: 0.4
    });
  `, context);
  assert.equal(context.__baubleDraws, 5, 'three ornaments at full placement plus the two earlier partial-placement draws');
  assert.equal(audit.getDepth(), 0);
  assert.deepEqual(audit.badCalls, []);
});
