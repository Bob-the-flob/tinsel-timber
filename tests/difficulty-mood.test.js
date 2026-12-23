'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { createContext } = require('./helpers');

// Records pitches so the Nightfall and Midnight arrangements can be checked.
function boot() {
  const game = createContext('current');
  const pitches = [];
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} });
  const node = () => ({
    gain: param(), Q: param(),
    frequency: { ...param(), setValueAtTime: value => pitches.push(value) },
    connect() {}, disconnect() {}, start() {}, stop() {}
  });
  game.context.window.AudioContext = function () {
    return {
      currentTime: 0, sampleRate: 8000, state: 'running', destination: {}, resume() {},
      createOscillator: node, createGain: node, createBiquadFilter: node, createBufferSource: node,
      createBuffer: (channels, length) => ({ getChannelData: () => new Float32Array(length) })
    };
  };
  game.context.setInterval = () => 0;
  game.context.clearInterval = () => {};
  const run = code => vm.runInNewContext(code, game.context);
  const pick = mode => {
    const select = game.elements.get('difficultySelect');
    select.value = mode;
    select.dispatch('change');
  };
  const layers = () => {
    run('biomeMusic.update(0.05)');
    return [...run('biomeMusic.activeLayerKeys()')];
  };
  const theme = () => ['theme-nightmare', 'theme-helpless']
    .filter(name => game.elements.get('game-container').classList.contains(name));
  return { ...game, run, pick, layers, theme, pitches };
}

test('picking Nightfall or Midnight on the title screen changes the theme music and menu colour', () => {
  const { pick, layers, theme, run } = boot();
  pick('nightmare');
  assert.deepEqual(theme(), ['theme-nightmare']);
  assert.ok(layers().includes('title:nightmare'), 'the pick unlocks audio and starts the variant');

  pick('helpless');
  assert.deepEqual(theme(), ['theme-helpless']);
  assert.ok(layers().includes('title:helpless'));

  for (const mode of ['easy', 'normal', 'hard']) {
    pick(mode);
    assert.deepEqual(theme(), [], `${mode} keeps the usual colours`);
    assert.equal(run('difficultyMood()'), 'normal');
    assert.ok(layers().includes('title'), `${mode} keeps the usual title theme`);
  }
});

test('a harder run keeps its version of each soundtrack, and its colour, until the next pick', () => {
  const { pick, layers, theme, run, elements } = boot();
  pick('helpless');
  elements.get('startBtn').dispatch('click');
  assert.ok(layers().includes('market:helpless'));
  assert.deepEqual(theme(), ['theme-helpless']);

  run("gameState = 'VICTORY'");
  assert.ok(layers().includes('score:helpless'));

  run('returnToMainMenu()');
  assert.ok(layers().includes('title:helpless'));
  assert.deepEqual(theme(), ['theme-helpless']);
});

test('Nightfall plays faster and Midnight slower, both pitched down', () => {
  const firstNote = mode => {
    const { pick, layers, pitches } = boot();
    pick(mode);
    layers();
    return pitches[0];
  };
  const normal = firstNote('normal');
  assert.ok(Math.abs(firstNote('nightmare') / normal - 2 ** (-1 / 12)) < 1e-9);
  assert.ok(firstNote('helpless') < normal * 2 ** (-3.5 / 12));

  const { run } = boot();
  const tempo = mode => run(`biomeMusic.variants.${mode}.tempoMult`);
  assert.equal(tempo('nightmare'), 0.78);
  assert.equal(tempo('helpless'), 2.15);
});
