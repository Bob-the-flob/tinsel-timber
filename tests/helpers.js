'use strict';

/**
 * Shared DOM-free harness for booting index.html inside a vm context.
 * Extracted so both the boot tests and the street-event tests can drive the game.
 */

const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameScripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)]
  .map(([, attributes, inline]) => {
    const src = attributes.match(/\bsrc="([^"]+)"/)?.[1];
    return src ? fs.readFileSync(path.join(root, src), 'utf8') : inline;
  }).filter(script => script.trim());
const helperScript = fs.readFileSync(path.join(root, 'game-logic.js'), 'utf8');

// `saved` is a plain object of localStorage values present before the game loads.
// `href` is the address the page is opened from (for shared run links).
function createContext(helperMode, saved = {}, href = 'https://example.test/tinsel-timber/') {
  const stored = new Map(Object.entries(saved));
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
      width: Number(markup.match(/\bwidth="(\d+)"/)?.[1] || 0),
      height: Number(markup.match(/\bheight="(\d+)"/)?.[1] || 0),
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
  const location = { href };
  const context = {
    document,
    URL,
    location,
    history: { replaceState: (state, title, url) => { location.href = url; } },
    navigator: { maxTouchPoints: 0 },
    innerWidth: 1280,
    innerHeight: 720,
    devicePixelRatio: 1,
    visualViewport: { addEventListener() {} },
    localStorage: {
      getItem: key => (stored.has(key) ? stored.get(key) : null),
      setItem: (key, value) => { stored.set(key, String(value)); }
    },
    requestAnimationFrame: handler => frameQueue.push(handler),
    addEventListener(type, handler) {
      if (!windowHandlers.has(type)) windowHandlers.set(type, []);
      windowHandlers.get(type).push(handler);
    }
  };
  context.window = context;
  context.globalThis = context;
  if (helperMode === 'current') {
    vm.runInNewContext(helperScript, context, { timeout: 2000 });
  } else if (helperMode === 'stale') {
    vm.runInNewContext(`window.GameLogic = {
      canEndRun: state => state === 'PLAYING',
      getDifficulty: () => ({ name: 'Normal', damageMultiplier: 1 }),
      scaleDamage: amount => amount,
      calculateScore: () => ({ fullnessPoints: 0, baublePoints: 0, timePoints: 0, starPoints: 0, extraPoints: 0, isPerfect: false, total: 0 })
    };`, context, { timeout: 2000 });
  }
  for (const script of gameScripts) vm.runInNewContext(script, context, { timeout: 2000 });
  vm.runInNewContext(`window.__testBaubles = baubles;
    window.__testPlayer = player;
    window.__testLogic = gameLogic;
    window.__testLevels = LEVELS;
    window.__testActiveLevels = () => activeLevels;
    window.__testSeed = () => activeSeed;
    window.__testRunMode = () => runMode;
    window.__testLayout = () => JSON.stringify({
      trenches,
      platforms: platforms.map(p => ({ x: p.x, yOffset: p.yOffset, w: p.w, style: p.style, motion: p.motion ? p.motion.axis : null, tramX: p.followTram ? p.followTram.x : null })),
      icePatches, cocoaStands, trafficCrossings, dogs, pedestrians, fallingHazards, baubles, shieldPickups, buildings,
      biomeSegments: biomeSegments.map(s => [s.biomeId, s.startX, s.endX]),
      marketStalls, archways, trams, pistons, barrierCarts, snowdrifts, helpers, bunting, lampPosts
    });
    window.__testBiomeSegments = () => biomeSegments.map(s => ({ id: s.biome.id, name: s.biome.name, startX: s.startX, endX: s.endX }));
    window.__testBiomeIds = BIOMES.map(b => b.id);
    window.__testBiomeNames = BIOMES.map(b => b.name);
    window.__testPlanSeeded = seedText => planBiomeSegments(seedText).map(s => ({ biomeId: s.biomeId, length: s.length }));
    window.__testSkyPalette = x => skyPaletteAt(x);
    window.__testDifficultySkyKey = () => difficultySkyKey();
    window.__testBiomeSkies = () => BIOMES.map(b => ({ id: b.id, sky: b.sky }));
    window.__testBiomeAt = x => biomeAt(x).id;
    window.__testMinBiomeLength = MIN_SEEDED_BIOME_LENGTH;
    window.__testCampaignLengths = CAMPAIGN_LEVEL_LENGTHS.slice();
    window.__testEntities = () => JSON.stringify({
      marketStalls: marketStalls.length,
      shoppers: pedestrians.filter(p => p.carrying === 'present').length,
      archways: archways.length,
      trams: trams.map(t => ({ x: t.x, minX: t.minX, maxX: t.maxX })),
      pistons: pistons.map(p => ({ x: p.x, period: p.period })),
      barrierCarts: barrierCarts.map(c => ({ x: c.x, minX: c.minX, maxX: c.maxX })),
      snowdrifts: snowdrifts.map(d => ({ x: d.x, w: d.w })),
      helpers: helpers.map(h => ({ x: h.x, yOffset: h.yOffset, used: h.used })),
      bunting: bunting.length,
      movingPlatforms: platforms.filter(p => p.motion).map(p => ({ x: p.x, motion: p.motion.axis })),
      stallTops: platforms.filter(p => p.style === 'stall').map(p => ({ x: p.x, yOffset: p.yOffset, w: p.w })),
      tramTops: platforms.filter(p => p.style === 'tram').map(p => ({ x: p.x, yOffset: p.yOffset, w: p.w })),
      hillTerraces: platforms.filter(p => p.style === 'hill').map(p => ({ x: p.x, yOffset: p.yOffset, w: p.w })),
      icePatches: icePatches.map(i => ({ x: i.x, w: i.w })),
      homeX: HOME_X,
      worldWidth
    });
    window.__testWindowStories = () => JSON.stringify(windowStories.map(s => ({
      kind: s.kind,
      biomeId: s.biomeId,
      x: s.x,
      variant: s.variant,
      period: Number(s.period.toFixed(3)),
      frost: Number(s.frost.toFixed(3))
    })));
    window.__testWindowStoryPose = (kind, distance, time, variant = 0) =>
      evaluateWindowStory({ kind, phase: 0.7, period: 7.2, variant, frost: 0.5 }, distance, time);
    window.__testWindowStoryCounts = () => {
      const counts = {};
      for (const s of windowStories) {
        counts[s.biomeId] = counts[s.biomeId] || {};
        counts[s.biomeId][s.kind] = (counts[s.biomeId][s.kind] || 0) + 1;
      }
      return counts;
    };
    window.__testLevelIndex = () => levelIndex;
    window.__testUpdate = update;
    window.__testState = () => gameState;
    window.__testEventIds = STREET_EVENTS.map(event => event.id);
    window.__testStreetEvents = () => JSON.stringify({
      phase: streetEvents.phase,
      nextIn: Number(streetEvents.nextIn.toFixed(3)),
      warning: streetEvents.warningDef ? streetEvents.warningDef.def.id : null,
      warningTimer: Number(streetEvents.warningTimer.toFixed(3)),
      active: streetEvents.active ? streetEvents.active.id : null,
      activeTimer: Number(streetEvents.activeTimer.toFixed(3)),
      history: streetEvents.history.slice(),
      times: streetEvents.triggerTimes.slice(),
      wind: streetEvents.wind,
      lightsOn: streetEvents.lightsOn,
      sleigh: !!streetEvents.sleigh,
      dogWalker: !!streetEvents.dogWalker,
      carolers: streetEvents.carolers.map(c => Math.round(c.x)),
      snowfall: streetEvents.snowfall ? streetEvents.snowfall.state : null,
      snowfallRoof: streetEvents.snowfall && streetEvents.snowfall.building
        ? (() => {
          const roof = snowfallRoofPoint(streetEvents.snowfall.building);
          return {
            buildingX: streetEvents.snowfall.building.x,
            buildingW: streetEvents.snowfall.building.w,
            buildingH: streetEvents.snowfall.building.h,
            x: Math.round(roof.x),
            y: Math.round(roof.y)
          };
        })()
        : null,
      snowfallPile: streetEvents.snowfall
        ? {
          x: Math.round(streetEvents.snowfall.pile.x),
          y: Math.round(streetEvents.snowfall.pile.y),
          w: streetEvents.snowfall.pile.w,
          h: streetEvents.snowfall.pile.h,
          hit: streetEvents.snowfall.pile.hit
        }
        : null,
      sledge: !!streetEvents.sledge,
      delivery: !!streetEvents.delivery,
      boxes: streetEvents.presentBoxes.length,
      reindeer: !!streetEvents.reindeer,
      plough: !!streetEvents.plough,
      snowbanks: streetEvents.snowbanks.length,
      goldenBaubles: streetEvents.eventBaubles.length
    });
    window.__testForceEvent = id => {
      const def = STREET_EVENTS.find(event => event.id === id);
      if (!def) return false;
      clearStreetEventEntities();
      streetEvents.warningDef = { def, paramSeed: hashLevelSeed('force-' + id) >>> 0 };
      streetEvents.phase = 'warning';
      streetEvents.warningTimer = 0;
      activateStreetEvent();
      return true;
    };
    window.__testRestAnimationIds = REST_ANIMATIONS.map(a => a.id);
    window.__testRestGeneralQuips = REST_GENERAL_QUIPS.slice();
    window.__testRestContextQuips = I18N_REST_CONTEXT_QUIPS;
    window.__testRestConstants = {
      lowFullnessMax: REST_LOW_FULLNESS_MAX,
      wardenNearbyDist: REST_WARDEN_NEARBY_DIST,
      hardLandingVy: HARD_LANDING_VY
    };
    window.__testPickContextualQuip = (category, seed) => pickContextualQuip(createSeededRandom(seed), category);
    window.__testRestTiming = { interval: REST_INTERVAL, duration: REST_DURATION };
    window.__testRestState = () => JSON.stringify({
      active: restAnim.active,
      forced: restAnim.forced,
      id: restAnim.id,
      elapsed: Number(restAnim.elapsed.toFixed(3)),
      duration: Number(restAnim.duration.toFixed(3)),
      actor: restAnim.actor,
      dogSide: restAnim.dogSide,
      needleSpot: restAnim.needleSpot,
      device: restAnim.device,
      birdKind: restAnim.birdKind,
      shareAccepted: restAnim.shareAccepted,
      rpsWinner: restAnim.rpsWinner,
      contextCategory: restAnim.contextCategory,
      wardenSide: restAnim.wardenSide,
      lastContextKey: restAnim.lastContextKey,
      hadBubble: restAnim.hadBubble,
      recent: restAnim.recent.slice(),
      bubbles: restBubbles.map(b => ({
        carrier: b.carrier,
        text: b.text,
        delay: b.delay,
        age: Number(b.age.toFixed(3)),
        duration: b.duration
      }))
    });
    window.__testForceRestAnimation = (id, overrides) => {
      player.isResting = true;
      player.restTimer = REST_DURATION;
      startRestAnimation(id, { clearBubbles: true });
      if (overrides && typeof overrides === 'object') Object.assign(restAnim, overrides);
      return restAnim.id === id;
    };
    window.__testRender = render;
    window.__testVictoryState = () => victorySequence ? ({
      time: victorySequence.time,
      fullness: victorySequence.fullness,
      baubleCount: victorySequence.baubles.length,
      lightsOn: victorySequence.lightsOn,
      resultsShown: victorySequence.resultsShown
    }) : null;
    window.__testVictoryShareData = getVictoryShareData;
    window.__testSetShareState = ({ mode, seed, difficulty, dailyDate }) => {
      runMode = mode;
      activeSeed = seed;
      // Daily-challenge runs carry the date the run started on.
      activeDailyDate = dailyDate || '';
      currentDifficulty = gameLogic.getDifficulty(String(difficulty).toLowerCase());
    };
    window.__testDailyDate = () => activeDailyDate;
    window.__testGetDailyChallengeSeed = now => getDailyChallengeSeed(now);
    window.__testIsDailyCompleted = seed => isDailyChallengeCompleted(seed);
    window.__testMarkDailyCompleted = seed => markDailyChallengeCompleted(seed);
    window.__testDifficulty = () => currentDifficulty.name.toLowerCase();
    window.__testQrModules = createQrModules;
    window.__testUpdateVictorySequence = updateVictorySequence;
    window.__testRenderVictorySequence = renderVictorySequence;
    window.__testParseStyled = text => JSON.stringify(parseStyledSegments(text));`, context, { timeout: 2000 });

  return { elements, frameQueue, windowHandlers, documentHandlers, context };
}

module.exports = { root, html, helperScript, createContext };
