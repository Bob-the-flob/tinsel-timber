'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { createContext, html } = require('./helpers');
const Cosmetics = require('../js/core/cosmetics.js');

function boot(saved) {
  const game = createContext('current', saved);
  const element = id => game.elements.get(id);
  return {
    ...game,
    element,
    text: id => element(id).textContent,
    has: (id, name) => element(id).classList.contains(name),
    hidden: id => element(id).classList.contains('hidden'),
    click: id => element(id).dispatch('click'),
    set(id, checked) { element(id).checked = checked; element(id).dispatch('change'); },
    saved: key => game.context.localStorage.getItem(key),
    run: code => vm.runInNewContext(code, game.context),
    key(code, extra = {}) {
      for (const handler of game.windowHandlers.get('keydown')) {
        handler({ code, key: code, repeat: false, target: null, preventDefault() { extra.prevented = true; } });
      }
      return extra;
    }
  };
}

test('quitting or restarting from pause asks first, then puts the baubles in the jar', () => {
  const game = boot();
  game.click('startBtn');
  game.run('player.collectedBaubles = [BAUBLE_COLORS[0], BAUBLE_COLORS[1], BAUBLE_COLORS[2]];');
  game.click('pauseBtn');

  game.click('backToMenuBtn');
  assert.equal(game.hidden('runExitOverlay'), false);
  assert.match(game.text('runExitText'), /Your 3 baubles/);
  assert.equal(game.context.__testState(), 'PAUSED', 'nothing happens until the player confirms');
  game.click('runExitCancelBtn');
  assert.equal(game.hidden('runExitOverlay'), true);
  assert.equal(game.context.cosmeticsStore.getBank(), 0, 'cancelling banks nothing');

  game.click('restartPausedBtn');
  game.key('Escape');
  assert.equal(game.hidden('runExitOverlay'), true, 'Escape cancels too');
  assert.equal(game.context.__testState(), 'PAUSED', 'and does not resume the run underneath');

  game.click('restartPausedBtn');
  game.click('runExitConfirmBtn');
  assert.equal(game.context.__testState(), 'PLAYING');
  assert.equal(game.context.cosmeticsStore.getBank(), 3);
  assert.equal(game.context.__testPlayer.collectedBaubles.length, 0);

  game.click('pauseBtn');
  game.click('backToMenuBtn');
  assert.match(game.text('runExitText'), /^You won/, 'no bauble promise when there are none');
  game.click('runExitConfirmBtn');
  assert.equal(game.context.__testState(), 'START');
  assert.equal(game.context.cosmeticsStore.getBank(), 3, 'the same baubles are never paid twice');
});

test('the pause screen shows the tree, baubles and time', () => {
  const game = boot();
  game.click('startBtn');
  game.run('player.treeFullness = 64; player.elapsedTime = 75.6; player.collectedBaubles = [BAUBLE_COLORS[0]];');
  game.click('pauseBtn');
  assert.equal(game.text('pauseTree'), '64%');
  assert.match(game.text('pauseBaubles'), /^1\/\d+$/);
  assert.equal(game.text('pauseTime'), '1:15');
});

test('each way to play keeps its own best score, and the old best becomes the campaign one', () => {
  const game = boot({ firHomeBestScore: '9000' });
  assert.match(game.text('startBestScore'), /Campaign 9,000/);

  const finish = () => {
    const levels = game.context.__testActiveLevels();
    game.run(`levelIndex = ${levels.length - 1};`);
    game.context.__testPlayer.x = levels.at(-1).endX - game.context.__testPlayer.w + 1;
    game.context.__testUpdate(0);
    assert.equal(game.context.__testState(), 'VICTORY');
  };

  game.click('generateLevelBtn');
  finish();
  const seeded = Number(game.saved('ttBestSeededV1'));
  assert.ok(seeded > 9000);
  assert.equal(game.saved('ttBestCampaignV1'), null, 'a seeded run never touches the campaign best');
  assert.match(game.text('statBestLabel'), /Seeded/);

  game.click('victoryMenuBtn');
  assert.match(game.text('startBestScore'), /Campaign 9,000 · Seeded/);
  game.click('dailyChallengeBtn');
  finish();
  assert.ok(Number(game.saved('ttBestDailyV1')) > 0);
  assert.equal(Number(game.saved('ttBestSeededV1')), seeded);
});

test('the level cards remember how far the campaign has been taken', () => {
  const game = boot();
  assert.equal(game.has('roadmapItem1', 'is-furthest'), false, 'a new player sees plain cards');
  game.click('startBtn');
  game.context.__testPlayer.x = game.context.__testLevels[0].endX - game.context.__testPlayer.w + 1;
  game.context.__testUpdate(0);

  assert.equal(game.context.__testState(), 'LEVEL_COMPLETE');
  assert.equal(game.has('routeStop1', 'is-done'), true);
  assert.equal(game.has('routeStop2', 'is-next'), true);
  assert.match(game.text('levelNextDanger'), /tram/);

  const later = boot({ ttCampaignClearedV1: game.saved('ttCampaignClearedV1') });
  assert.equal(later.has('roadmapItem1', 'is-cleared'), true);
  assert.equal(later.has('roadmapItem2', 'is-furthest'), true);
  assert.equal(later.text('roadmapLevel1'), '✓ Level 1');
});

test('hiding the campaign removes it from the title screen and features the seeded level', () => {
  const game = boot({ firHomeBestScore: '9000' });
  game.click('settingsBtn');
  assert.equal(game.element('hideCampaignToggle').checked, false);
  game.set('hideCampaignToggle', true);

  assert.equal(game.hidden('startBtn'), true);
  assert.equal(game.hidden('levelRoadmap'), true);
  assert.equal(game.has('seededLevelPicker', 'is-featured'), true);
  assert.doesNotMatch(game.text('startBestScore'), /Campaign/);
  assert.equal(game.saved('ttHideCampaignV1'), 'on');

  const later = boot({ ttHideCampaignV1: 'on' });
  assert.equal(later.hidden('startBtn'), true, 'the choice survives a reload');
  later.click('settingsBtn');
  later.click('settingsLanguageBtn');
  assert.equal(later.text('seededLabel'), 'Jouer un niveau aléatoire ou à graine', 'and a language switch');
  later.set('hideCampaignToggle', false);
  assert.equal(later.hidden('startBtn'), false);
  assert.equal(later.hidden('levelRoadmap'), false);
});

test('mute, screen shake and language can be set from Settings', () => {
  const game = boot();
  game.click('settingsBtn');
  game.set('muteToggle', true);
  assert.equal(game.run('sfx.muted'), true);
  game.key('KeyM');
  assert.equal(game.element('muteToggle').checked, false, 'the M key and the switch stay in step');

  assert.equal(game.run('screenShakeScale()'), 1);
  game.set('reduceShakeToggle', true);
  assert.ok(game.run('screenShakeScale()') < 1);

  game.click('settingsLanguageBtn');
  assert.equal(game.text('settingsTitle'), 'RÉGLAGES');
});

test('menus leave arrow keys and Space to the browser', () => {
  const game = boot();
  assert.equal(game.key('ArrowRight').prevented, undefined);
  game.click('startBtn');
  assert.equal(game.key('ArrowRight').prevented, true, 'but the game still takes them while playing');
});

test('every item sold has a card in its own tab', () => {
  for (const [category, catalog] of Object.entries(Cosmetics.CATALOGS)) {
    const panel = html.slice(html.indexOf(`id="wPanel-${category}"`)).split('</section>')[0];
    for (const item of catalog) assert.ok(panel.includes(`id="wCard-${item.id}"`), `${item.id} is on sale`);
  }
});

test('trying something on changes the picture but never what is worn or owned', () => {
  const game = boot();
  game.click('wardrobeBtn');
  const worn = JSON.stringify(game.context.cosmeticsStore.getEquipped());

  game.click('wTry-santa-costume');
  game.click('wTab-tree');
  assert.equal(game.hidden('wPanel-outfit'), true);
  assert.equal(game.hidden('wPanel-tree'), false);
  game.click('wTry-tall-tree');
  assert.match(game.text('wardrobeTrialText'), /Santa Costumes, Extremely Tall Tree/);
  game.run('renderMenuScene(0.1)');
  assert.equal(JSON.stringify(game.context.cosmeticsStore.getEquipped()), worn);
  assert.equal(game.context.cosmeticsStore.isUnlocked('santa-costume'), false);

  game.click('wardrobeTrialClearBtn');
  assert.match(game.text('wardrobeTrialText'), /Tap a picture/);

  game.click('wTry-tall-tree');
  game.click('wardrobeCloseBtn');
  game.click('wardrobeBtn');
  assert.match(game.text('wardrobeTrialText'), /Tap a picture/, 'a new visit starts from the real look');
});
