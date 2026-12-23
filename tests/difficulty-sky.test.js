'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createContext } = require('./helpers');

// Internal difficulty keys; their display names are times of day
// (Noon, Afternoon, Dusk, Nightfall, Midnight).
const KEYS = ['easy', 'normal', 'hard', 'nightmare', 'helpless'];
const STOPS = ['top', 'middle', 'horizon'];

function parseColor(str) {
  if (str.startsWith('#')) {
    return [1, 3, 5].map(i => parseInt(str.slice(i, i + 2), 16));
  }
  return str.match(/\d+/g).map(Number);
}

function relativeLuminance([r, g, b]) {
  const channel = v => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function bootWith(key) {
  const game = createContext('current');
  game.elements.get('difficultySelect').value = key;
  const segments = game.context.__testBiomeSegments();
  const sampleX = segments[0].startX + 2000;
  return { ...game, segments, sampleX };
}

test('each difficulty re-hues the sky to a distinct time of day', () => {
  const palettes = {};
  for (const key of KEYS) {
    const game = bootWith(key);
    assert.equal(game.context.__testDifficultySkyKey(), key, `${key}: title-screen sky follows the picker`);
    palettes[key] = game.context.__testSkyPalette(game.sampleX);
  }
  const horizons = new Set(KEYS.map(key => palettes[key].horizon));
  assert.equal(horizons.size, KEYS.length, 'every time of day has its own horizon colour');
  const whole = new Set(KEYS.map(key => JSON.stringify(palettes[key])));
  assert.equal(whole.size, KEYS.length, 'every time of day has its own full sky palette');
});

test('sky re-huing preserves the luminance of every biome sky stop', () => {
  // The time-of-day hue must never brighten or darken a stop: a hazard has
  // to be exactly as readable at Midnight as at Noon.
  for (const key of KEYS) {
    const game = bootWith(key);
    const skiesByBiome = Object.fromEntries(game.context.__testBiomeSkies().map(b => [b.id, b.sky]));
    for (const segment of game.segments) {
      const x = segment.startX + Math.min(2000, (segment.endX - segment.startX) / 2);
      const palette = game.context.__testSkyPalette(x);
      const original = skiesByBiome[segment.id];
      for (const stop of STOPS) {
        const expected = relativeLuminance(parseColor(original[stop]));
        const actual = relativeLuminance(parseColor(palette[stop]));
        assert.ok(
          Math.abs(actual - expected) <= 0.0025,
          `${key} ${segment.id} ${stop}: luminance ${actual.toFixed(4)} should match baseline ${expected.toFixed(4)}`
        );
      }
    }
  }
});

test('the sky follows the picker on the title screen and the run difficulty in game', () => {
  const game = bootWith('nightmare');
  const titlePalette = game.context.__testSkyPalette(game.sampleX);
  game.elements.get('startBtn').dispatch('click');
  assert.equal(game.context.__testDifficultySkyKey(), 'nightmare', 'in-game sky keeps the run difficulty');
  assert.deepEqual(
    game.context.__testSkyPalette(game.sampleX),
    titlePalette,
    'the sky does not change when the run starts'
  );

  const noon = bootWith('easy');
  noon.elements.get('startBtn').dispatch('click');
  assert.equal(noon.context.__testDifficultySkyKey(), 'easy');
  assert.notDeepEqual(
    noon.context.__testSkyPalette(noon.sampleX),
    titlePalette,
    'Noon and Nightfall skies differ in game too'
  );
});

test('biome borders still blend gently under a tinted sky', () => {
  const game = bootWith('nightmare');
  const border = game.segments[0].endX;

  const deepA = game.context.__testSkyPalette(game.segments[0].startX + 2000);
  const deepB = game.context.__testSkyPalette(game.segments[1].startX + 2000);
  const justLeft = game.context.__testSkyPalette(border - 1);
  const justRight = game.context.__testSkyPalette(border + 1);

  const distance = (a, b) => Math.hypot(
    ...STOPS.flatMap(stop => {
      const ca = parseColor(a[stop]);
      const cb = parseColor(b[stop]);
      return ca.map((v, i) => v - cb[i]);
    })
  );

  assert.ok(distance(deepA, deepB) > 20, 'the two biomes should still have visibly different skies');
  assert.ok(
    distance(justLeft, justRight) <= distance(deepA, deepB) * 0.25 + 1,
    'the sky should change only gently across a biome border'
  );
});
