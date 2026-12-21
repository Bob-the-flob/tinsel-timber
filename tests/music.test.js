'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createContext, html, root } = require('./helpers');

// Minimal stand-in for the Web Audio graph. Every unknown property is a no-op
// AudioParam-like object, so the real instrument code runs unchanged.
function fakeParam() {
  return {
    value: 0,
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
    setTargetAtTime() {}
  };
}

function fakeNode() {
  return {
    frequency: fakeParam(),
    gain: fakeParam(),
    Q: fakeParam(),
    type: 'sine',
    connect() {},
    disconnect() {},
    start() {},
    stop() {}
  };
}

class FakeAudioContext {
  constructor() {
    this.currentTime = 0;
    this.sampleRate = 44100;
    this.state = 'running';
    this.destination = fakeNode();
  }

  resume() {}
  createGain() { return fakeNode(); }
  createOscillator() { return fakeNode(); }
  createBiquadFilter() { return fakeNode(); }
  createBufferSource() { return fakeNode(); }
  createBuffer(channels, length) {
    return { getChannelData: () => new Float32Array(length) };
  }
}

// Boots the game with a fake audio context and returns helpers that advance a
// simulated clock, so fades and scheduling run exactly as they would in a browser.
function bootWithAudio() {
  const { context } = createContext('current');
  const audio = new FakeAudioContext();
  context.AudioContext = function () { return audio; };
  context.setInterval = () => 1;
  context.clearInterval = () => {};
  vm.runInNewContext('sfx.unlock()', context);
  const frame = (seconds = 0.1) => {
    audio.currentTime += seconds;
    vm.runInNewContext(`biomeMusic.update(${seconds})`, context);
  };
  const frames = (count, seconds = 0.1) => {
    for (let i = 0; i < count; i++) frame(seconds);
  };
  const run = code => vm.runInNewContext(code, context);
  return { context, audio, frame, frames, run };
}

test('all eight soundtracks from the audio lab are present and playable', () => {
  const { context } = createContext('current');
  const tracks = vm.runInNewContext('biomeMusic.tracks', context);
  assert.deepEqual(
    Object.keys(tracks).sort(),
    ['ending', 'frostbite', 'homestretch', 'market', 'metro', 'oldtown', 'score', 'title']
  );
  for (const [key, track] of Object.entries(tracks)) {
    assert.ok(track.stepMs > 0, `${key} has a step length`);
    assert.ok(track.totalSteps > 0, `${key} has a loop length`);
    assert.equal(typeof track.tick, 'function', `${key} has a scheduler tick`);
  }
});

test('every campaign biome maps to its own soundtrack', () => {
  const { context } = createContext('current');
  const biomeTracks = vm.runInNewContext('biomeMusic.biomeTracks', context);
  assert.deepEqual(
    { ...biomeTracks },
    { market: 'market', oldtown: 'oldtown', metro: 'metro', frostbite: 'frostbite', home: 'homestretch' }
  );
});

test('title, run, homecoming and results pick the right soundtrack for the game state', () => {
  const { run } = bootWithAudio();
  run("gameState = 'START'");
  assert.deepEqual({ ...run('biomeMusic.weightsForState()') }, { title: 1 });

  run("gameState = 'VICTORY'; startVictorySequence({ fullness: 60, collectedBaubles: [], hasGoldenStar: false, resultsSubtitle: '' })");
  assert.deepEqual({ ...run('biomeMusic.weightsForState()') }, { ending: 1 }, 'homecoming plays the end sequence theme');
  run('victorySequence.resultsShown = true');
  assert.deepEqual({ ...run('biomeMusic.weightsForState()') }, { score: 1 }, 'results play the score theme');

  run("gameState = 'GAMEOVER'");
  assert.deepEqual({ ...run('biomeMusic.weightsForState()') }, {}, 'game over fades the music out');
});

test('a run plays the music of the biome the carrier is in', () => {
  const { run } = bootWithAudio();
  run("gameState = 'PLAYING'; player.x = 150;");
  assert.deepEqual({ ...run('biomeMusic.weightsForState()') }, { market: 1 });

  const frostbiteX = run("biomeSegments.find(s => s.biome.id === 'frostbite').startX + 600");
  run(`player.x = ${frostbiteX}`);
  assert.deepEqual({ ...run('biomeMusic.weightsForState()') }, { frostbite: 1 });
});

test('approaching a border crossfades the outgoing and incoming biome tracks', () => {
  const { run, frames } = bootWithAudio();
  run("gameState = 'PLAYING'; player.x = 150;");
  const border = Number(run("biomeSegments.find(s => s.biome.id === 'oldtown').startX"));
  const width = Number(run('player.w'));

  // Well outside the blend zone: only Market Mile.
  run(`player.x = ${border - 400 - width / 2}`);
  assert.deepEqual({ ...run('biomeMusic.weightsForState()') }, { market: 1 });

  // Inside the approach zone both tracks share the weight, and the incoming one
  // grows the closer the carrier gets to the border.
  run(`player.x = ${border - 200 - width / 2}`);
  const farWeights = { ...run('biomeMusic.weightsForState()') };
  run(`player.x = ${border - 60 - width / 2}`);
  const nearWeights = { ...run('biomeMusic.weightsForState()') };
  assert.ok(farWeights.market > 0 && farWeights.oldtown > 0, 'both tracks are audible in the blend zone');
  assert.ok(Math.abs(farWeights.market + farWeights.oldtown - 1) < 1e-9, 'weights sum to one');
  assert.ok(nearWeights.oldtown > farWeights.oldtown, 'the incoming track gains as the carrier approaches');
  assert.ok(nearWeights.market < farWeights.market, 'the outgoing track fades as the carrier approaches');

  // Walking through the border fades Market Mile out and Old Town in gradually.
  run(`player.x = ${border - width / 2 - 40}`);
  frames(5);
  const early = Number(run("biomeMusic.activeLayerKeys().includes('market') ? 1 : 0"));
  assert.equal(early, 1, 'Market Mile is still audible just before the border');
  run(`player.x = ${border + 200}`);
  frames(10);
  const keys = [...run('biomeMusic.activeLayerKeys()')];
  assert.ok(keys.includes('oldtown'), 'Old Town fades in past the border');
  assert.ok(keys.includes('market'), 'Market Mile is still fading out, not cut off');

  // Once well inside Old Town (past the blend zone), the outgoing track fades
  // to silence and its scheduler is retired.
  run(`player.x = ${border + 400}`);
  frames(300);
  assert.deepEqual([...run('biomeMusic.activeLayerKeys()')], ['oldtown']);
});

test('the gain curve keeps two crossfading tracks at equal power', () => {
  const { context } = createContext('current');
  const gainForWeight = vm.runInNewContext('biomeMusic.gainForWeight', context);
  for (const w of [0, 0.25, 0.5, 0.8, 1]) {
    const outgoing = gainForWeight(1 - w);
    const incoming = gainForWeight(w);
    assert.ok(Math.abs(outgoing * outgoing + incoming * incoming - 1) < 1e-9, `power is constant at w=${w}`);
  }
});

test('pausing ducks the music and the mute toggle silences it', () => {
  const { run, frames } = bootWithAudio();
  run("gameState = 'PLAYING'; player.x = 150;");
  frames(60);
  const playingLevel = Number(run('biomeMusic.busGain()'));
  assert.ok(playingLevel > 0.3, 'music is audible while playing');

  run("gameState = 'PAUSED'");
  frames(60);
  const pausedLevel = Number(run('biomeMusic.busGain()'));
  assert.ok(pausedLevel < playingLevel * 0.6, 'pause lowers the music');

  run("gameState = 'PLAYING'");
  run('sfx.toggleMute()');
  frames(60);
  assert.ok(Number(run('biomeMusic.busGain()')) < 0.01, 'muting silences the music');
  run('sfx.toggleMute()');
  frames(60);
  assert.ok(Number(run('biomeMusic.busGain()')) > 0.3, 'unmuting brings it back');
});

test('the music volume slider scales the music bus without touching the mute toggle', () => {
  const { run, frames } = bootWithAudio();
  run("gameState = 'PLAYING'; player.x = 150;");
  frames(60);
  const fullLevel = Number(run('biomeMusic.busGain()'));
  assert.ok(fullLevel > 0.3, 'music is audible at the default volume');

  run('sfx.setMusicVolume(0.5)');
  frames(60);
  const halfLevel = Number(run('biomeMusic.busGain()'));
  assert.ok(halfLevel > 0.1 && halfLevel < fullLevel * 0.6, 'the music slider lowers only the music bus');

  run('sfx.setMusicVolume(0)');
  frames(60);
  assert.ok(Number(run('biomeMusic.busGain()')) < 0.01, 'zero music volume silences the soundtrack');

  run('sfx.setMusicVolume(1)');
  frames(60);
  assert.ok(Number(run('biomeMusic.busGain()')) > 0.3, 'the slider restores the full level');
});

test('music stays silent until the audio context exists', () => {
  const { context } = createContext('current');
  vm.runInNewContext("biomeMusic.update(0.1)", context);
  assert.deepEqual([...vm.runInNewContext('biomeMusic.activeLayerKeys()', context)], []);
});

test('the music module is loaded in the page and precached for offline play', () => {
  const scripts = [...html.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map(([, src]) => src);
  const musicIndex = scripts.indexOf('js/core/music.js');
  assert.ok(musicIndex > scripts.indexOf('js/core/audio.js'), 'music loads after the sound engine');
  assert.ok(musicIndex < scripts.indexOf('js/core/boot.js'), 'music loads before the game loop starts');

  const worker = fs.readFileSync(path.join(root, 'service-worker.js'), 'utf8');
  assert.match(worker, /'\.\/js\/core\/music\.js'/);
  assert.ok(fs.existsSync(path.join(root, 'js/core/music.js')));
});
