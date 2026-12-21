'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { createContext } = require('./helpers');

function makeCanvasAudit() {
  let saveDepth = 0;
  const invalidCalls = [];
  const ctx = new Proxy({}, {
    get(target, property) {
      if (property in target) return target[property];
      if (property === 'createLinearGradient' || property === 'createRadialGradient') {
        return () => ({ addColorStop() {} });
      }
      if (property === 'measureText') return text => ({ width: String(text).length * 6 });
      return (...args) => {
        if (property === 'save') saveDepth += 1;
        if (property === 'restore') saveDepth -= 1;
        for (const arg of args) {
          if (typeof arg === 'number' && !Number.isFinite(arg)) {
            invalidCalls.push(`${String(property)}(${args.join(', ')})`);
          }
        }
      };
    },
    set(target, property, value) {
      if (typeof value === 'number' && !Number.isFinite(value)) {
        invalidCalls.push(`${String(property)}=${value}`);
      }
      target[property] = value;
      return true;
    }
  });
  return { ctx, invalidCalls, getSaveDepth: () => saveDepth };
}

test('homecoming renders every stage cleanly for a sparse tree and a full haul of ornaments', () => {
  const { elements, frameQueue, context } = createContext('current');
  const audit = makeCanvasAudit();
  elements.get('finaleCanvas').context = audit.ctx;
  elements.get('generateLevelBtn').dispatch('click');
  context.__testPlayer.treeFullness = 8;
  context.__testPlayer.collectedBaubles = context.__testBaubles.slice(0, 75).map(bauble => bauble.color);

  const level = context.__testActiveLevels()[0];
  context.__testPlayer.x = level.endX - context.__testPlayer.w + 1;
  context.__testUpdate(0);
  assert.equal(context.__testState(), 'VICTORY');

  assert.equal(frameQueue.length, 2, 'the finale should own a render loop alongside gameplay');
  for (let frame = 0; frame < 180 && !context.__testVictoryState().resultsShown; frame++) {
    const finaleFrame = frameQueue.pop();
    finaleFrame(frame * 50);
  }

  assert.deepEqual(audit.invalidCalls, [], `canvas calls should stay finite: ${audit.invalidCalls.slice(0, 8).join('; ')}`);
  assert.equal(audit.getSaveDepth(), 0, 'canvas save/restore state should balance across all scene stages');
  assert.equal(context.__testVictoryState().resultsShown, true);
  assert.equal(elements.get('statFullnessPct').textContent, '8%');
  assert.equal(elements.get('statBaublesCnt').textContent, '75/75');
});

test('the equipped pet follows the carriers home and settles beside the tree', () => {
  const { elements, context } = createContext('current');
  const scenes = [];
  context.__petScenes = scenes;
  vm.runInNewContext(`const originalCompanionArt = drawCompanion;
    drawCompanion = (c, pose, skin) => {
      window.__petScenes.push({ x: pose.x, species: skin.species });
      originalCompanionArt(c, pose, skin);
    };`, context);
  context.cosmeticsStore.credit(55);
  assert.equal(context.cosmeticsStore.buy('penguin-pal').ok, true);
  elements.get('generateLevelBtn').dispatch('click');
  const level = context.__testActiveLevels()[0];
  context.__testPlayer.x = level.endX - context.__testPlayer.w + 1;
  context.__testUpdate(0);

  context.__testRenderVictorySequence();
  assert.ok(scenes.some(scene => scene.x < 95 && scene.species === 'penguin'), 'the penguin follows on the sidewalk');
  for (let i = 0; i < 120; i++) context.__testUpdateVictorySequence(0.05);
  context.__testRenderVictorySequence();
  assert.ok(scenes.some(scene => scene.x === 622 && scene.species === 'penguin'), 'the penguin joins the warm room');
});

test('a canvas renderer failure still reveals the score instead of leaving an empty scene', () => {
  const { elements, frameQueue, context } = createContext('current');
  context.console = { warn() {} };
  elements.get('finaleCanvas').context = {
    setTransform() { throw new Error('simulated canvas failure'); }
  };
  elements.get('generateLevelBtn').dispatch('click');
  const level = context.__testActiveLevels()[0];
  context.__testPlayer.x = level.endX - context.__testPlayer.w + 1;
  context.__testUpdate(0);

  const finaleFrame = frameQueue.pop();
  finaleFrame(0);
  assert.equal(context.__testVictoryState().resultsShown, true);
  assert.equal(elements.get('finaleStage').classList.contains('hidden'), true);
  assert.equal(elements.get('victoryResults').classList.contains('hidden'), false);
});

test('a full haul stays on the final tree with stable ornament slots', () => {
  const { context } = createContext('current');
  const readPositions = fullness => vm.runInNewContext(
    `Array.from({ length: 75 }, (_, index) => getVictoryOrnamentPosition(index, ${fullness}, 75))`,
    context
  );
  const full = readPositions(100);
  const sparse = readPositions(8);

  assert.equal(full.length, 75);
  for (const ornament of full) {
    assert.ok(Number.isFinite(ornament.x) && Number.isFinite(ornament.y));
    assert.ok(ornament.x >= 25 && ornament.x <= 205, `ornament x stayed on the tree: ${ornament.x}`);
    assert.ok(ornament.y >= 70 && ornament.y <= 225, `ornament y stayed on the tree: ${ornament.y}`);
    assert.ok(ornament.radius > 0);
  }
  for (const ornament of sparse) {
    assert.ok(Number.isFinite(ornament.x) && Number.isFinite(ornament.y) && ornament.radius > 0);
  }
  assert.equal(JSON.stringify(readPositions(100)), JSON.stringify(full), 'slots do not move between finale frames');
});
