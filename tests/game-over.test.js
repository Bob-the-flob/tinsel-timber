'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createContext } = require('./helpers');

const ROOT = path.join(__dirname, '..');
const run = (context, code) => vm.runInNewContext(code, context);

// Every reason passed to applyTreeDamage, read from the source, so a new hazard
// cannot be added without writing its tip.
const REASONS = [...new Set(['js/game/update.js', 'js/events/street-events.js'].flatMap(file =>
  [...fs.readFileSync(path.join(ROOT, file), 'utf8').matchAll(/applyTreeDamage\(\s*\d+,\s*'([^']+)'/g)].map(m => m[1])))];

function lose(context, reason) {
  run(context, `player.invulnTimer = 0; player.shieldCharges = 0; applyTreeDamage(500, ${JSON.stringify(reason)})`);
  assert.equal(context.__testState(), 'GAMEOVER');
}

test('every hazard has its own tip in both languages, and no tip is left over', () => {
  const { context } = createContext('current');
  const tips = JSON.parse(run(context, 'JSON.stringify(I18N_HAZARD_TIPS)'));
  assert.equal(REASONS.length, 15);
  for (const language of ['en', 'fr']) {
    assert.deepEqual(Object.keys(tips[language]).sort(), [...REASONS].sort(), language);
    assert.equal(new Set(Object.values(tips[language])).size, REASONS.length, `${language} tips are all different`);
  }
  for (const reason of REASONS) assert.notEqual(tips.en[reason], tips.fr[reason]);
});

test('the game over card shows the tip for the final hit and follows the language', () => {
  const { elements, context } = createContext('current');
  const tipEl = elements.get('gameOverTip');
  elements.get('startBtn').dispatch('click');
  lose(context, 'HIT BY ONCOMING CAR!');
  assert.equal(tipEl.classList.contains('hidden'), false);
  assert.match(tipEl.textContent, /green light/);

  run(context, "setLanguage('fr')");
  assert.match(tipEl.textContent, /feu vert/);
  run(context, "setLanguage('en')");

  elements.get('retryBtn').dispatch('click');
  lose(context, 'CLIPPED BY TRAM!');
  assert.match(tipEl.textContent, /roof/, 'the next run shows its own cause');

  elements.get('retryBtn').dispatch('click');
  lose(context, 'Something new');
  assert.equal(tipEl.classList.contains('hidden'), true, 'an unknown cause shows no empty box');
});

test('the sad jingle plays once and stops when the player leaves the screen', () => {
  for (const leave of ['retryBtn', 'gameOverMenuBtn']) {
    const { elements, context } = createContext('current');
    elements.get('startBtn').dispatch('click');
    run(context, `var played = 0; var stopped = 0; var bus;
      sfx.muted = false;
      sfx.ctx = { currentTime: 0, createGain: () => ({ connect() {}, gain: { setValueAtTime() {}, linearRampToValueAtTime(v) { if (v === 0) stopped++; } } }) };
      sfx.playTone = (...args) => { if (args[6]) { played++; bus = args[6]; } };
      sfx.playNoise = () => {};`);
    lose(context, 'FALLING DEBRIS!');
    assert.ok(run(context, 'played') > 0);
    assert.equal(run(context, 'bus === sfx.gameOverBus'), true);
    assert.equal(run(context, 'stopped'), 0);
    elements.get(leave).dispatch('click');
    assert.equal(run(context, 'stopped'), 1, `${leave} cuts it`);
  }
});

test('drawing the picture leaves the run and the player untouched', () => {
  const { elements, context } = createContext('current');
  elements.get('startBtn').dispatch('click');
  lose(context, 'BUMPED COMMUTER!');
  const before = run(context, 'JSON.stringify(player)');
  run(context, 'renderGameOverScreen()');
  assert.equal(run(context, 'JSON.stringify(player)'), before);
});
