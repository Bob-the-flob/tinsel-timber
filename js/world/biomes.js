// 4B. BIOMES — five themed city districts. Every campaign mini-level is one
    //     biome; seeded routes stitch several stretches together (each with a
    //     minimum length) and their backgrounds blend smoothly at the borders.
    // ----------------------------------------------------------------------------
    const MIN_SEEDED_BIOME_LENGTH = 6000;
    const SEEDED_BIOME_EXTRA_LENGTH = 2800;
    const BIOME_BLEND = 520; // width of the background blend zone around each border
    const HILL_TOP_OFFSET = 220; // height of the Home Stretch final hill plateau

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

    function buildCampaignLevels() {
      const levels = [];
      let x = 150;
      BIOMES.forEach((biome, i) => {
        const endX = x + CAMPAIGN_LEVEL_LENGTHS[i];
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

    const LEVELS = buildCampaignLevels();
    let activeLevels = LEVELS;
    let runMode = 'campaign';
    let activeSeed = '';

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

    function createSeededLevel(seed) {
      const plan = planBiomeSegments(seed);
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

    // --- Biome lookups & blended palettes (backgrounds blend at biome borders) ---

    function biomeIndexAt(x) {
      let idx = 0;
      for (let i = 0; i < biomeSegments.length; i++) {
        if (x >= biomeSegments[i].startX) idx = i;
      }
      return idx;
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

    function skyPaletteAt(x) {
      const mix = biomeMixAt(x);
      return {
        top: mixHexColors(mix, biome => biome.sky.top),
        middle: mixHexColors(mix, biome => biome.sky.middle),
        horizon: mixHexColors(mix, biome => biome.sky.horizon)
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

    // Grades change the actual street elevation. Each ramp raises or lowers the
    // road smoothly, then carries that elevation across the map until another
    // grade changes it again. Paired generated slopes return stretches toward
    // their starting height while still creating real hills and dips in between.
    function terrainElevationAt(x) {
      let elevation = 0;
      for (const feature of sidewalkHazards) {
        if (feature.type !== 'uphill' && feature.type !== 'downhill') continue;
        const t = Math.max(0, Math.min(1, (x - feature.x) / feature.w));
        const eased = t * t * (3 - 2 * t);
        elevation += (feature.type === 'uphill' ? 62 : -62) * eased;
      }
      return elevation;
    }

    function groundYAt(x) {
      return getGroundY() - terrainElevationAt(x);
    }

    // Positive means the ground rises toward increasing world x.
    function terrainSlopeAt(x) {
      let slope = 0;
      for (const feature of sidewalkHazards) {
        if (feature.type !== 'uphill' && feature.type !== 'downhill') continue;
        const t = (x - feature.x) / feature.w;
        if (t <= 0 || t >= 1) continue;
        const direction = feature.type === 'uphill' ? 1 : -1;
        slope += direction * 62 * 6 * t * (1 - t) / feature.w;
      }
      return slope;
    }

    // ----------------------------------------------------------------------------
