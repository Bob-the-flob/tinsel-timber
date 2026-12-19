'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createContext, html } = require('./helpers');

test('victory screen offers share and image-share actions (without a redundant copy button)', () => {
  for (const id of ['shareScoreBtn', 'shareScoreImageBtn', 'shareScoreStatus']) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
  assert.doesNotMatch(html, /id="copyScoreTextBtn"/);
  assert.match(html, /js\/rendering\/share-score\.js/);
});

test('share text contains score, challenge difficulty, same seed, bauble count, star, and link', () => {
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
  assert.match(data.text, /Companion: Black & White Dog/);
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

test('image action passes the generated PNG to the native device share API', async () => {
  const { context, elements } = createContext('current');
  let sharedPayload;
  const paintedText = [];
  const fakeDrawingContext = new Proxy({ fillText: text => paintedText.push(text) }, {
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
  context.document.createElement = tag => {
    assert.equal(tag, 'canvas');
    return {
      width: 0,
      height: 0,
      getContext: () => fakeDrawingContext,
      toDataURL: () => `data:image/png;base64,${Buffer.from('fake-png').toString('base64')}`
    };
  };
  context.Blob = Blob;
  context.File = File;
  context.atob = atob;
  context.Uint8Array = Uint8Array;
  context.navigator.canShare = payload => Boolean(payload.files?.length);
  context.navigator.share = payload => {
    sharedPayload = payload;
    return Promise.resolve();
  };
  context.cosmeticsStore.credit(15);
  assert.equal(context.cosmeticsStore.buy('ginger-cat').ok, true);

  elements.get('shareScoreImageBtn').dispatch('click');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(sharedPayload.files[0].name, 'tinsel-timber-score.png');
  assert.equal(sharedPayload.files[0].type, 'image/png');
  assert.match(sharedPayload.text, /Score:/);
  assert.match(sharedPayload.text, /Companion: Ginger Cat/);
  assert.ok(paintedText.some(line => line.includes('Companion: Ginger Cat')), 'the score image names the equipped pet');
  assert.ok(paintedText.some(line => line.includes('Outfit: Classic Winter Jackets')), 'the score image names the outfit');
  assert.ok(paintedText.some(line => line.includes('Tree: Traditional Norway Spruce')), 'the score image names the tree');
  assert.equal(elements.get('shareScoreStatus').textContent, 'Ready to share — happy carrying!');
});
