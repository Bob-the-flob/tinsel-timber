'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createContext, html } = require('./helpers');

test('victory screen offers share, copy-text, and share-image actions', () => {
  for (const id of ['shareScoreBtn', 'copyScoreTextBtn', 'shareScoreImageBtn', 'shareScoreStatus']) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
  assert.match(html, /js\/rendering\/share-score\.js/);
});

test('share copy contains score, challenge difficulty, same seed, bauble count, star, and link', () => {
  const { context } = createContext('current');
  context.location = { href: 'https://example.test/tinsel-timber' };
  context.__testSetShareState({ mode: 'seeded', seed: 'winter-route-42', difficulty: 'Hard' });
  const data = context.__testVictoryShareData();

  assert.equal(data.seedLabel, 'winter-route-42');
  assert.equal(data.difficulty, 'Hard');
  assert.ok(data.text.includes(`Score: ${data.scoreLabel}`));
  assert.match(data.text, /Difficulty: Hard/);
  assert.match(data.text, /Seed: winter-route-42/);
  assert.match(data.text, /same seed: winter-route-42/i);
  assert.match(data.text, /Baubles: 0\/75/);
  assert.match(data.text, /Golden star: Not this time/);
  assert.equal(data.text.split('\n').at(-1), data.shareUrl);
});

test('campaign shares identify the run as Campaign and invite a campaign rematch', () => {
  const { context } = createContext('current');
  context.__testSetShareState({ mode: 'campaign', seed: '', difficulty: 'Normal' });
  const data = context.__testVictoryShareData();

  assert.equal(data.seedLabel, 'Campaign');
  assert.match(data.text, /Seed: Campaign/);
  assert.match(data.text, /Take on the campaign and beat my score/);
  assert.doesNotMatch(data.text, /same seed/i);
});
