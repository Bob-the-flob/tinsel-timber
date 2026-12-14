'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const inlineScripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)]
  .map(match => match[1]).filter(script => script.trim());
const helperScript = fs.readFileSync(path.join(root, 'game-logic.js'), 'utf8');

function createContext(includeHelper) {
  const windowHandlers = new Map();
  const documentHandlers = new Map();
  const frameQueue = [];
  const elements = new Map();
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);

  function makeCanvasContext() {
    return new Proxy({}, {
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
  }

  for (const id of ids) {
    const markup = html.match(new RegExp(`<[^>]*\\bid="${id}"[^>]*>`))?.[0] || '';
    const initialClasses = markup.match(/\bclass="([^"]*)"/)?.[1].split(/\s+/).filter(Boolean) || [];
    const classes = new Set(initialClasses);
    const listeners = new Map();
    const element = {
      id,
      value: id === 'difficultySelect' ? 'normal' : '',
      textContent: '',
      style: {},
      classList: {
        add: name => classes.add(name),
        remove: name => classes.delete(name),
        contains: name => classes.has(name),
        toggle(name, force) {
          const shouldAdd = force === undefined ? !classes.has(name) : force;
          if (shouldAdd) classes.add(name);
          else classes.delete(name);
          return shouldAdd;
        }
      },
      addEventListener(type, handler) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(handler);
      },
      dispatch(type, event = {}) {
        for (const handler of listeners.get(type) || []) handler({ preventDefault() {}, ...event });
      },
      focus() {},
      getBoundingClientRect() { return { top: 0, bottom: 80, left: 0, right: 80 }; },
      getContext() { return this.context || (this.context = makeCanvasContext()); }
    };
    elements.set(id, element);
  }

  const document = {
    hidden: false,
    getElementById: id => elements.get(id) || null,
    addEventListener(type, handler) {
      if (!documentHandlers.has(type)) documentHandlers.set(type, []);
      documentHandlers.get(type).push(handler);
    }
  };
  const context = {
    document,
    navigator: { maxTouchPoints: 0 },
    innerWidth: 1280,
    innerHeight: 720,
    devicePixelRatio: 1,
    visualViewport: { addEventListener() {} },
    localStorage: { getItem() { return null; }, setItem() {} },
    requestAnimationFrame: handler => frameQueue.push(handler),
    addEventListener(type, handler) {
      if (!windowHandlers.has(type)) windowHandlers.set(type, []);
      windowHandlers.get(type).push(handler);
    }
  };
  context.window = context;
  context.globalThis = context;
  if (includeHelper) vm.runInNewContext(helperScript, context, { timeout: 2000 });
  for (const script of inlineScripts) vm.runInNewContext(script, context, { timeout: 2000 });

  return { elements, frameQueue, windowHandlers, documentHandlers };
}

for (const includeHelper of [true, false]) {
  test(`game boots and pause/resume works (helper script ${includeHelper ? 'present' : 'missing'})`, () => {
    const { elements, frameQueue, windowHandlers } = createContext(includeHelper);
    assert.equal(frameQueue.length, 1, 'game loop should start');

    elements.get('startBtn').dispatch('click');
    assert.equal(elements.get('startOverlay').classList.contains('hidden'), true);
    assert.equal(elements.get('pauseBtn').classList.contains('hidden'), false);

    frameQueue.shift()(16.7);
    assert.equal(frameQueue.length, 1, 'a frame should render and schedule the next frame');

    elements.get('pauseBtn').dispatch('click');
    assert.equal(elements.get('pauseOverlay').classList.contains('hidden'), false);
    elements.get('resumeBtn').dispatch('click');
    assert.equal(elements.get('pauseOverlay').classList.contains('hidden'), true);

    for (const handler of windowHandlers.get('blur') || []) handler();
    assert.equal(elements.get('pauseOverlay').classList.contains('hidden'), false, 'losing focus should pause');
  });
}
