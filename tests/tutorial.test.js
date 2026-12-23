'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { createContext } = require('./helpers');

const run = (context, code) => vm.runInNewContext(code, context);

function boot(saved = {}) {
  const game = createContext('current');
  const stored = new Map(Object.entries(saved));
  game.context.localStorage.getItem = key => (stored.has(key) ? stored.get(key) : null);
  game.context.localStorage.setItem = (key, value) => stored.set(key, String(value));
  const hintEl = game.elements.get('tutorialHint');
  return {
    ...game,
    stored,
    click: id => game.elements.get(id).dispatch('click'),
    run: code => run(game.context, code),
    hint: () => (hintEl.classList.contains('is-visible') ? hintEl.textContent : ''),
    step(dt = 0.01) { game.context.__testUpdate(dt); return this.hint(); },
    toMenu() { this.click('pauseBtn'); this.click('backToMenuBtn'); this.click('runExitConfirmBtn'); }
  };
}

// Leave only what the hint under test needs, so no hazard interferes.
const CLEAR_STREET = `dogs = []; pedestrians = []; fallingHazards = []; candyCanePickups = [];
  cocoaStands = []; streetEvents.nextIn = 9999;`;

test('hints show in the first campaign run only, including for existing players', () => {
  const game = boot({ firHomeBestScore: '5000', ttDailyChallengeV1: '01/01/2026' });
  game.click('startBtn');
  assert.match(game.step(), /to move/, 'a player with older saves still gets the hints once');
  assert.equal(game.stored.get('ttTutorialV1'), 'seen');

  game.click('pauseBtn');
  game.click('restartPausedBtn');
  game.click('runExitConfirmBtn');
  assert.equal(game.step(), '', 'a restart is a new run, so it has no hints');

  const later = boot(Object.fromEntries(game.stored));
  later.click('startBtn');
  assert.equal(later.step(), '', 'nor does a later visit');
});

test('seeded and daily runs never show hints and never use up the campaign showing', () => {
  const game = boot();
  for (const id of ['generateLevelBtn', 'dailyChallengeBtn']) {
    game.click(id);
    assert.equal(game.step(), '');
    game.run('player.treeFullness = 50; player.candyCaneCharges = 1; player.workTimer = 8');
    assert.equal(game.step(), '');
    assert.equal(game.stored.has('ttTutorialV1'), false);
    game.toMenu();
  }
  game.click('startBtn');
  assert.match(game.step(), /to move/);

  // Leaving the first campaign run for a seeded one drops its hints.
  game.toMenu();
  assert.equal(game.step(), '');
  game.click('generateLevelBtn');
  assert.equal(game.step(), '');
});

test('blocked storage falls back to one showing per session', () => {
  const game = boot();
  const blocked = () => { throw new Error('blocked'); };
  game.context.localStorage.getItem = blocked;
  game.context.localStorage.setItem = blocked;
  game.click('startBtn');
  assert.match(game.step(), /to move/);
  game.toMenu();
  game.click('startBtn');
  assert.equal(game.step(), '');
});

test('each hint appears when its rule first matters and clears once handled', () => {
  const game = boot();
  game.click('startBtn');
  game.run(CLEAR_STREET);
  assert.match(game.step(), /to move/);

  game.run('player.x = tutorial.startX + 70');
  game.step();
  game.run('player.x = tutorial.trench.x - player.w - 200');
  assert.match(game.step(), /Space to jump/);
  game.run('player.x = tutorial.trench.x + tutorial.trench.w + 5');
  assert.equal(game.step(), '');
  game.run('player.x = trenches[1].x - player.w - 200');
  assert.equal(game.step(), '', 'the second pit is not explained again');

  game.run('player.workTimer = REST_INTERVAL - 2.5');
  assert.match(game.step(), /Rest coming/);
  game.run('player.isResting = true; player.restTimer = 1');
  assert.equal(game.step(), '');
  game.run('player.isResting = false; player.workTimer = REST_INTERVAL - 2.5');
  assert.equal(game.step(), '', 'only the first countdown gets a hint');
  game.run('player.workTimer = 0');

  game.run('player.x = tutorial.crossing.x - player.w - 100');
  assert.match(game.step(), /Wait for green/);
  game.run('player.x = tutorial.crossing.x + tutorial.crossing.w + 5');
  assert.equal(game.step(), '');

  game.run('player.candyCaneCharges = 1');
  assert.match(game.step(), /mid-air/);
  game.run('player.candyCaneFlickTimer = 0.22');
  assert.equal(game.step(), '');

  game.run('player.invulnTimer = 0; player.shieldCharges = 1; applyTreeDamage(10, "x")');
  assert.equal(game.step(), '', 'a blocked hit costs nothing, so there is nothing to explain');
  game.run('player.invulnTimer = 0; applyTreeDamage(10, "x")');
  assert.match(game.step(), /Tree at 0%/);
  for (let i = 0; i < 110; i++) game.step(0.05);
  assert.equal(game.hint(), '', 'timed hints leave by themselves');
  assert.equal(game.run('tutorial.active'), false, 'the tutorial ends with its last hint');
});

test('an urgent hint takes over, and the interrupted one returns only if there is time to read it', () => {
  for (const [shownFirst, returns] of [[1, true], [4, false]]) {
    const game = boot();
    game.click('startBtn');
    game.run(CLEAR_STREET);
    game.run('player.x = tutorial.trench.x + tutorial.trench.w + 5; player.treeFullness = 80');
    for (let t = 0; t < shownFirst; t += 0.05) assert.match(game.step(0.05), /Tree at 0%/);
    game.run('player.workTimer = REST_INTERVAL - 2.5');
    assert.match(game.step(), /Rest coming/);
    game.run('player.isResting = true; player.restTimer = 1');
    assert.equal(/Tree at 0%/.test(game.step()), returns);
  }
});

test('hints hide while paused, follow the language, and name the touch buttons on touch', () => {
  const game = boot();
  game.click('startBtn');
  game.step();
  game.click('pauseBtn');
  assert.equal(game.step(), '');
  game.context.TinselI18n.setLanguage('fr');
  game.click('resumeBtn');
  assert.match(game.step(), /pour bouger/);
  game.elements.get('touchControls').classList.add('force-touch');
  assert.match(game.step(), /Maintenez ▶/);
});

test('How to Play opens from the title and pause screens, and Escape backs out one step', () => {
  const { elements, context, windowHandlers } = boot();
  const overlay = elements.get('howToPlayOverlay');
  const press = code => {
    let prevented = false;
    for (const handler of windowHandlers.get('keydown')) {
      handler({ code, key: code, repeat: false, target: null, preventDefault() { prevented = true; } });
    }
    return prevented;
  };
  const isOpen = () => !overlay.classList.contains('hidden');

  elements.get('howToPlayBtn').dispatch('click');
  assert.equal(isOpen(), true);
  assert.equal(press('ArrowDown'), false, 'arrow keys are left alone so the panel can scroll');
  elements.get('howToPlayCloseBtn').dispatch('click');
  assert.equal(isOpen(), false);
  assert.equal(context.__testState(), 'START');

  elements.get('startBtn').dispatch('click');
  elements.get('pauseBtn').dispatch('click');
  elements.get('pauseHowToPlayBtn').dispatch('click');
  assert.equal(isOpen(), true);
  press('Escape');
  assert.equal(isOpen(), false);
  assert.equal(context.__testState(), 'PAUSED', 'closing the panel does not resume the run');
  press('Escape');
  assert.equal(context.__testState(), 'PLAYING');
});

test('every How to Play entry has a slot on the page and text in both languages', () => {
  const { elements, context } = boot();
  const table = JSON.parse(run(context, 'JSON.stringify(I18N_HOW_TO)'));
  assert.deepEqual(Object.keys(table.fr.cards), Object.keys(table.en.cards));
  assert.deepEqual(Object.keys(table.fr.controls), Object.keys(table.en.controls));
  assert.deepEqual(
    JSON.parse(run(context, 'JSON.stringify(Object.keys(HOW_TO_ICONS))')).sort(),
    Object.keys(table.en.cards).sort(),
    'every card has a picture'
  );
  for (const language of ['en', 'fr']) {
    context.TinselI18n.setLanguage(language);
    for (const [id, [title, text]] of Object.entries(table[language].cards)) {
      assert.equal(elements.get(`howToTitle-${id}`).textContent, title);
      assert.equal(elements.get(`howToText-${id}`).textContent, text);
      assert.ok(elements.get(`howToIcon-${id}`), `${id} needs an icon canvas`);
    }
    for (const id of Object.keys(table[language].controls)) {
      assert.equal(elements.get(`howToControl-${id}`).textContent, table[language].controls[id][0]);
    }
  }
  const english = JSON.parse(run(context, 'JSON.stringify(I18N_STRINGS.en)'));
  const french = JSON.parse(run(context, 'JSON.stringify(I18N_STRINGS.fr)'));
  for (const key of Object.keys(english).filter(key => /^(tutorial|howTo|start)\./.test(key))) {
    assert.ok(french[key], `${key} needs a French version`);
  }
});
