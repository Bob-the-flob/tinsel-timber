// 4B. BIOMES — five themed city districts. Every campaign mini-level is one
    //     biome; seeded routes stitch several stretches together (each with a
    //     minimum length) and their backgrounds blend smoothly at the borders.
    // ----------------------------------------------------------------------------
    const MIN_SEEDED_BIOME_LENGTH = 6000;
    const SEEDED_BIOME_EXTRA_LENGTH = 2800;
    const BIOME_BLEND = 520; // width of the background blend zone around each border
    const HILL_TOP_OFFSET = 220; // height of the Home Stretch final hill plateau
    const SKYLINE_PARALLAX = 0.35; // share of the camera's movement the background buildings keep up with

    const BIOMES = Object.freeze([
      Object.freeze({
        id: 'market',
        name: 'Market Mile',
        mechanic: 'Moving crowds, market stalls and shoppers carrying presents',
        atmosphere: 'Warm, lively and welcoming',
        clearMessage: 'The first neighborhood is behind you. Keep the tree steady as the route opens into Old Town.',
        accent: '#4ade80',
        sky: Object.freeze({ top: '#091126', middle: '#16274c', horizon: '#263d6e' }),
        wallColors: Object.freeze(['#2c253d', '#312638', '#1f333d', '#27354f', '#3a2a3d', '#223046']),
        groundTint: '#334155',
        snowTint: '#f8fafc'
      }),
      Object.freeze({
        id: 'oldtown',
        name: 'Old Town Crossings',
        mechanic: 'Narrow passages, passing trams and cobblestone streets',
        atmosphere: 'Traditional European Christmas',
        clearMessage: 'You made it through the traffic and roadworks. The metro dig is next.',
        accent: '#60a5fa',
        sky: Object.freeze({ top: '#10152f', middle: '#20375b', horizon: '#365476' }),
        wallColors: Object.freeze(['#3b2f2f', '#4a3728', '#5b4636', '#2f3a4a', '#453240', '#57412f']),
        groundTint: '#4b5563',
        snowTint: '#eef2f7'
      }),
      Object.freeze({
        id: 'metro',
        name: 'Metro Dig',
        mechanic: 'Moving construction platforms, temporary barriers and timed machinery',
        atmosphere: 'Chaotic urban construction',
        clearMessage: 'The toughest trench is behind you. Stay nimble along Frostbite Boulevard.',
        accent: '#facc15',
        sky: Object.freeze({ top: '#11152a', middle: '#2b3154', horizon: '#495b7a' }),
        wallColors: Object.freeze(['#1e293b', '#27354f', '#334155', '#3f3f46', '#223046', '#2c253d']),
        groundTint: '#3f3f46',
        snowTint: '#dbe4ee'
      }),
      Object.freeze({
        id: 'frostbite',
        name: 'Frostbite Boulevard',
        mechanic: 'Slippery ice, snowdrifts and gusts of wind',
        atmosphere: 'Cold, challenging winter storm',
        clearMessage: 'The city lights are getting warmer. One last neighborhood stands between you and home.',
        accent: '#c084fc',
        sky: Object.freeze({ top: '#19142d', middle: '#3a2d57', horizon: '#68506d' }),
        wallColors: Object.freeze(['#1f3344', '#2b4a5f', '#35566b', '#274152', '#2f4f63', '#1c2f40']),
        groundTint: '#475569',
        snowTint: '#f1f5f9'
      }),
      Object.freeze({
        id: 'home',
        name: 'Home Stretch',
        mechanic: 'Neighbours helping, festive street celebrations and a final hill',
        atmosphere: 'Heartwarming, celebratory finale',
        clearMessage: 'Bring the tree home!',
        accent: '#fb923c',
        sky: Object.freeze({ top: '#27152c', middle: '#59405d', horizon: '#9a6e73' }),
        wallColors: Object.freeze(['#3a2a3d', '#4a3241', '#59405d', '#40304a', '#4c3550', '#332640']),
        groundTint: '#3b4252',
        snowTint: '#fdf6ec'
      })
    ]);

    const BIOME_BY_ID = Object.freeze({
      market: BIOMES[0],
      oldtown: BIOMES[1],
      metro: BIOMES[2],
      frostbite: BIOMES[3],
      home: BIOMES[4]
    });

    // Campaign spans: each mini-level is one biome at ~5x the original level length.
    const CAMPAIGN_LEVEL_LENGTHS = Object.freeze([6750, 8000, 8500, 8000, 5925]);

    const CAMPAIGN_ROUTE = Object.freeze(BIOMES.map((biome, i) =>
      Object.freeze({ biomeId: biome.id, length: CAMPAIGN_LEVEL_LENGTHS[i] })));

    function buildCampaignLevels(route) {
      const levels = [];
      let x = 150;
      route.forEach(({ biomeId, length }) => {
        const biome = BIOME_BY_ID[biomeId];
        const endX = x + length;
        levels.push(Object.freeze({
          name: biome.name,
          biomeId: biome.id,
          startX: x,
          endX,
          clearMessage: biome.clearMessage,
          accent: biome.accent,
          sky: biome.sky
        }));
        x = endX;
      });
      return Object.freeze(levels);
    }

    const LEVELS = buildCampaignLevels(CAMPAIGN_ROUTE);
    let activeLevels = LEVELS;
    let runMode = 'campaign';
    let activeSeed = '';
    // The daily challenge's date (DD/MM/YYYY), captured when the run starts so
    // a run crossing midnight still counts for the day it began. Empty unless
    // the current run is the daily challenge.
    let activeDailyDate = '';
    // True when that day had already ended (played from the calendar or a shared
    // link). It replays the same route but pays no bonus and saves no score.
    let activeDailyPast = false;

    // --- 1 last street: the endless run ---
    // `endlessPlan` holds the stretch specs decided so far — a shuffled lap of
    // the four journey districts with Home Stretch joining about half as often
    // — and `endlessRng` rolls the next lap, so one run seed replays one
    // street. `endlessMaxX` is how far right the carriers have ever reached,
    // for the distance stat on the results card.
    let endlessPlan = [];
    let endlessRng = null;
    let endlessMaxX = 150;

    function isEndlessRun() {
      return runMode === 'endless';
    }

    // One lap: the four journey districts in a seeded shuffle, with Home
    // Stretch spliced in about half the time (never leading the lap), so it
    // appears roughly half as often as any single district. Home Stretch here
    // is the plain street version — neighbours and celebrations, but no final
    // hill and no destination house, because an endless run never arrives home.
    function appendEndlessLap() {
      const journey = ['market', 'oldtown', 'metro', 'frostbite'];
      for (let i = journey.length - 1; i > 0; i--) {
        const j = Math.floor(endlessRng() * (i + 1));
        const swap = journey[i];
        journey[i] = journey[j];
        journey[j] = swap;
      }
      if (endlessRng() < 0.5) {
        journey.splice(1 + Math.floor(endlessRng() * journey.length), 0, 'home');
      }
      for (const biomeId of journey) {
        endlessPlan.push({
          biomeId,
          length: MIN_SEEDED_BIOME_LENGTH + Math.floor(endlessRng() * (SEEDED_BIOME_EXTRA_LENGTH + 1))
        });
      }
    }

    function resetEndlessRoute(seed) {
      endlessRng = createSeededRandom(hashLevelSeed(`endless:${seed}`));
      endlessPlan = [];
      appendEndlessLap();
    }

    // How far the run has got, in metres (50px = 1m — a stretch is ~120–175m).
    function endlessDistanceMetres() {
      return Math.max(0, Math.round((endlessMaxX - 150) / 50));
    }

    function hashLevelSeed(seed) {
      const text = String(seed);
      let hash = 2166136261;
      for (let i = 0; i < text.length; i++) {
        hash ^= text.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
      }
      return (hash >>> 0) || 1;
    }

    function createSeededRandom(seed) {
      let state = seed >>> 0;
      return function () {
        state = (state + 0x6D2B79F5) | 0;
        let value = state;
        value = Math.imul(value ^ (value >>> 15), value | 1);
        value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
      };
    }

    // Seeded routes visit all five biomes: the four journey districts in a seeded
    // shuffle with the Home Stretch finale last. Every stretch keeps a minimum
    // length so no biome flies past in a blink.
    function planBiomeSegments(seedText) {
      const rng = createSeededRandom(hashLevelSeed(`biomes:${seedText}`));
      const journey = ['market', 'oldtown', 'metro', 'frostbite'];
      for (let i = journey.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const swap = journey[i];
        journey[i] = journey[j];
        journey[j] = swap;
      }
      const ids = journey.concat('home');
      return ids.map(id => ({
        biomeId: id,
        length: MIN_SEEDED_BIOME_LENGTH + Math.floor(rng() * (SEEDED_BIOME_EXTRA_LENGTH + 1))
      }));
    }

    // The current run's biome stretches, including any effect that changes them.
    function planRoute() {
      // 1 last street re-rolls its route from the run seed every time the
      // world is (re)built — a restart replays the same street, and the
      // endless mode keeps appending laps from endlessRng while playing.
      if (isEndlessRun()) {
        resetEndlessRoute(activeSeed);
        return endlessPlan.slice();
      }
      let plan = runMode === 'seeded' ? planBiomeSegments(activeSeed) : CAMPAIGN_ROUTE;
      if (hasEffect('onebiome')) {
        const rng = createSeededRandom(hashLevelSeed(`one-biome:${activeSeed}`));
        const { id } = BIOMES[Math.floor(rng() * 4)]; // never the Home Stretch, which still comes last
        plan = plan.map((seg, i) => (i < plan.length - 1 ? { ...seg, biomeId: id } : seg));
      }
      if (hasEffect('sprint')) {
        // The final hill has a fixed size, so the Home Stretch cannot shrink as much.
        plan = plan.map(seg => ({ ...seg, length: Math.round(seg.length * (seg.biomeId === 'home' ? 0.6 : 0.5)) }));
      } else if (hasEffect('marathon')) {
        plan = plan.map(seg => ({ ...seg, length: Math.round(seg.length * 1.6) }));
      }
      return plan;
    }

    function createSeededLevel(seed, plan) {
      let endX = 150;
      for (const seg of plan) endX += seg.length;
      const theme = BIOME_BY_ID[plan[0].biomeId];
      return Object.freeze({
        name: 'Seeded Level',
        startX: 150,
        endX,
        clearMessage: `Seed ${seed} cleared! Try another seed to rearrange the route.`,
        accent: theme.accent,
        sky: theme.sky
      });
    }

    // The endless run's single "level": there is no gate to reach, only a
    // street to survive. Not frozen, but nothing ever finishes at endX — the
    // victory check is bypassed in endless mode, and the HUD reads the
    // current biome stretch instead.
    function createEndlessLevel(plan) {
      let endX = 150;
      for (const seg of plan) endX += seg.length;
      const theme = BIOME_BY_ID[plan[0].biomeId];
      return {
        name: '1 last street',
        biomeId: theme.id,
        startX: 150,
        endX,
        clearMessage: '',
        accent: theme.accent,
        sky: theme.sky
      };
    }

    // --- Biome lookups & blended palettes (backgrounds blend at biome borders) ---

    function biomeIndexAt(x) {
      // Route descriptors stay sorted even when endless entities are unloaded.
      // Binary search keeps sky/ground lookups cheap as the endless route grows.
      let low = 0;
      let high = biomeSegments.length - 1;
      let index = 0;
      while (low <= high) {
        const middle = (low + high) >> 1;
        if (x >= biomeSegments[middle].startX) {
          index = middle;
          low = middle + 1;
        } else {
          high = middle - 1;
        }
      }
      return index;
    }

    function biomeAt(x) {
      if (!biomeSegments.length) return BIOMES[0];
      return biomeSegments[biomeIndexAt(x)].biome;
    }

    // Returns up to two [{ biome, w }] entries whose weights sum to 1. Inside the
    // BIOME_BLEND-wide zone around a border the two biomes cross-fade.
    function biomeMixAt(x) {
      if (!biomeSegments.length) return [{ biome: BIOMES[0], w: 1 }];
      const idx = biomeIndexAt(x);
      const seg = biomeSegments[idx];
      const half = BIOME_BLEND / 2;
      if (idx > 0 && x < seg.startX + half) {
        const t = 0.5 + (x - seg.startX) / BIOME_BLEND;
        return [{ biome: biomeSegments[idx - 1].biome, w: 1 - t }, { biome: seg.biome, w: t }];
      }
      if (idx < biomeSegments.length - 1 && x > seg.endX - half) {
        const t = (x - (seg.endX - half)) / BIOME_BLEND;
        return [{ biome: seg.biome, w: 1 - t }, { biome: biomeSegments[idx + 1].biome, w: t }];
      }
      return [{ biome: seg.biome, w: 1 }];
    }

    function parseHex(hex) {
      const h = hex.replace('#', '');
      return [
        parseInt(h.slice(0, 2), 16),
        parseInt(h.slice(2, 4), 16),
        parseInt(h.slice(4, 6), 16)
      ];
    }

    function mixHexColors(mix, pick) {
      let r = 0, g = 0, b = 0;
      for (const entry of mix) {
        const rgb = parseHex(pick(entry.biome));
        r += rgb[0] * entry.w;
        g += rgb[1] * entry.w;
        b += rgb[2] * entry.w;
      }
      return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
    }

    // --- Difficulty sky: re-hue each biome sky per time-of-day difficulty ---
    // The difficulties are named for times of day (easy = Noon, normal =
    // Afternoon, hard = Dusk, nightmare = Nightfall, helpless = Midnight;
    // keys stay internal — see game-logic.js), so the gameplay sky follows
    // the sun: azure/teal at Noon, a golden horizon in the Afternoon, a rose
    // afterglow at Dusk, indigo with an ember horizon at Nightfall, and muted
    // violet at Midnight. Only hue and saturation change: every stop keeps
    // the exact WCAG relative luminance of the biome colour it came from
    // (lightness is binary-searched to match), so no difficulty gets a
    // brighter or darker sky to read hazards by. Saturation scales each
    // stop's own saturation, preserving each biome's character, and biome
    // borders keep cross-fading because the re-hued palettes blend as before.
    const DIFFICULTY_SKY_TINTS = Object.freeze({
      easy: Object.freeze({
        top: Object.freeze({ hue: 214, saturation: 1.35 }),
        middle: Object.freeze({ hue: 199, saturation: 1.3 }),
        horizon: Object.freeze({ hue: 186, saturation: 1.25 })
      }),
      normal: Object.freeze({
        top: Object.freeze({ hue: 222, saturation: 1.15 }),
        middle: Object.freeze({ hue: 202, saturation: 1.1 }),
        horizon: Object.freeze({ hue: 38, saturation: 1.5 })
      }),
      hard: Object.freeze({
        top: Object.freeze({ hue: 262, saturation: 1.15 }),
        middle: Object.freeze({ hue: 292, saturation: 1.3 }),
        horizon: Object.freeze({ hue: 332, saturation: 1.5 })
      }),
      nightmare: Object.freeze({
        top: Object.freeze({ hue: 238, saturation: 1.1 }),
        middle: Object.freeze({ hue: 256, saturation: 1.2 }),
        horizon: Object.freeze({ hue: 18, saturation: 1.45 })
      }),
      helpless: Object.freeze({
        top: Object.freeze({ hue: 228, saturation: 0.95 }),
        middle: Object.freeze({ hue: 246, saturation: 1 }),
        horizon: Object.freeze({ hue: 264, saturation: 0.85 })
      })
    });

    function relativeLuminance(r, g, b) {
      const channel = v => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
    }

    function rgbToHsl(r, g, b) {
      r /= 255; g /= 255; b /= 255;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      let h = 0;
      let s = 0;
      const l = (max + min) / 2;
      if (max !== min) {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
        else if (max === g) h = (b - r) / d + 2;
        else h = (r - g) / d + 4;
        h *= 60;
      }
      return [h, s, l];
    }

    function hslToRgb(h, s, l) {
      const hue = (((h % 360) + 360) % 360) / 60;
      const chroma = (1 - Math.abs(2 * l - 1)) * s;
      const x = chroma * (1 - Math.abs((hue % 2) - 1));
      const m = l - chroma / 2;
      let rgb;
      if (hue < 1) rgb = [chroma, x, 0];
      else if (hue < 2) rgb = [x, chroma, 0];
      else if (hue < 3) rgb = [0, chroma, x];
      else if (hue < 4) rgb = [0, x, chroma];
      else if (hue < 5) rgb = [x, 0, chroma];
      else rgb = [chroma, 0, x];
      return rgb.map(v => (v + m) * 255);
    }

    function rehueSkyStop(hex, hue, saturationMultiplier) {
      const [r, g, b] = parseHex(hex);
      const targetLuminance = relativeLuminance(r, g, b);
      const [, saturation] = rgbToHsl(r, g, b);
      const targetSaturation = Math.max(0, Math.min(0.9, saturation * saturationMultiplier));
      // Relative luminance rises monotonically with lightness for a fixed
      // hue/saturation, so bisect for the lightness that matches the
      // original stop exactly (before 8-bit rounding).
      let lo = 0;
      let hi = 1;
      for (let i = 0; i < 40; i++) {
        const mid = (lo + hi) / 2;
        const [mr, mg, mb] = hslToRgb(hue, targetSaturation, mid);
        if (relativeLuminance(mr, mg, mb) < targetLuminance) lo = mid;
        else hi = mid;
      }
      const [fr, fg, fb] = hslToRgb(hue, targetSaturation, (lo + hi) / 2);
      const toHex = v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0');
      return `#${toHex(fr)}${toHex(fg)}${toHex(fb)}`;
    }

    // Re-hued sky per difficulty and biome, worked out once at load.
    const DIFFICULTY_SKIES = {};
    for (const [key, tint] of Object.entries(DIFFICULTY_SKY_TINTS)) {
      const byBiome = {};
      for (const biome of BIOMES) {
        byBiome[biome.id] = Object.freeze({
          top: rehueSkyStop(biome.sky.top, tint.top.hue, tint.top.saturation),
          middle: rehueSkyStop(biome.sky.middle, tint.middle.hue, tint.middle.saturation),
          horizon: rehueSkyStop(biome.sky.horizon, tint.horizon.hue, tint.horizon.saturation)
        });
      }
      DIFFICULTY_SKIES[key] = Object.freeze(byBiome);
    }
    Object.freeze(DIFFICULTY_SKIES);

    // The internal difficulty key whose time of day the sky should show:
    // the picker on the title screen, the run's difficulty afterwards.
    // Unknown picks (e.g. a stale saved value) fall back to Afternoon.
    function difficultySkyKey() {
      const picked = gameState === 'START'
        ? document.getElementById('difficultySelect').value
        : (currentDifficulty && currentDifficulty.name ? currentDifficulty.name.toLowerCase() : 'normal');
      return DIFFICULTY_SKY_TINTS[picked] ? picked : 'normal';
    }

    function skyPaletteAt(x) {
      const mix = biomeMixAt(x);
      const skies = DIFFICULTY_SKIES[difficultySkyKey()];
      return {
        top: mixHexColors(mix, biome => skies[biome.id].top),
        middle: mixHexColors(mix, biome => skies[biome.id].middle),
        horizon: mixHexColors(mix, biome => skies[biome.id].horizon)
      };
    }

    function mixedWallColor(x, colorIndex) {
      return mixHexColors(biomeMixAt(x), biome => biome.wallColors[colorIndex % biome.wallColors.length]);
    }

    function groundTintsAt(x) {
      const mix = biomeMixAt(x);
      const oldtownW = mix.find(entry => entry.biome.id === 'oldtown');
      return {
        pavement: mixHexColors(mix, biome => biome.groundTint),
        snow: mixHexColors(mix, biome => biome.snowTint),
        edge: mixHexColors(mix, biome => biome.groundTint),
        cobble: oldtownW ? oldtownW.w : 0
      };
    }

    function makeRandomLevelSeed() {
      let value;
      if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
        const randomValue = new Uint32Array(1);
        window.crypto.getRandomValues(randomValue);
        value = randomValue[0];
      } else {
        value = Math.floor(Math.random() * 0x100000000) >>> 0;
      }
      return `FIR-${value.toString(36).toUpperCase()}`;
    }

    function getGroundY() {
      const offset = viewHeight < 460 ? 78 : BASE_GROUND_OFFSET;
      return viewHeight - offset;
    }

    // ----------------------------------------------------------------------------
