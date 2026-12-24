// 5. LEVEL GENERATION & RESET
    // ----------------------------------------------------------------------------
    // Endless route descriptors stay cheap; the entities belonging to a stretch
    // are the part that gets unloaded. Collection flags are kept separately so
    // a deterministic rebuild never pays for the same pickup twice.
    let endlessCollectedState = new Map();

    function endlessSeedBase() {
      return activeSeed ? `seed:${activeSeed}` : 'campaign';
    }

    function resetGame() {
      sfx.stopGameOver();
      const gy = getGroundY();

      player.w = hasEffect('giant') ? 144 : PLAYER_WIDTH;
      player.h = hasEffect('giant') ? 78 : PLAYER_HEIGHT;
      player.x = 150;
      player.y = gy - player.h;
      player.vx = 0;
      player.vy = 0;
      player.facing = 1;
      player.onGround = true;
      player.coyoteTimer = 0;
      player.jumpBufferTimer = 0;
      player.walkCycle = 0;

      player.treeFullness = 100;
      player.invulnTimer = 0;
      player.collectedBaubles = [];
      player.baubleCombo = 0;
      player.baubleComboTimer = 0;
      player.baubleComboPoints = 0;
      player.shieldCharges = hasEffect('present') ? 3 : 0;
      player.candyCaneCharges = hasEffect('present') ? 3 : 0;
      player.candyCaneFlickTimer = 0;
      player.springReady = true;
      player.needleTimer = 0;
      player.onIce = false;
      player.inSnowbank = false;
      player.ridePlat = null;

      player.workTimer = 0;
      player.isResting = false;
      player.restTimer = 0;
      player.lastWarningSec = 4;

      player.timeBonus = 27500;
      player.bonusPoints = 0;
      player.elapsedTime = 0;

      cameraX = 0;
      shakeTime = 0;
      particles = [];
      floatingTexts = [];
      cars = [];
      wardens = [];
      // 1 last street measures the run from where the carriers start.
      endlessMaxX = 150;

      // Ambient snowfall
      snowflakes = [];
      for (let i = 0; i < 150; i++) {
        snowflakes.push({
          x: Math.random() * 1600,
          y: Math.random() * 900,
          r: 1.5 + Math.random() * 3.0,
          speedY: 32 + Math.random() * 55,
          speedX: -18 - Math.random() * 25,
          phase: Math.random() * Math.PI * 2
        });
      }

      // Generate the whole world from the run's seeds: biome stretches with
      // their signature features, hazards, collectibles and scenery.
      buildWorld();
      resetCompanion(); // Visual pose only; never a spawned world entity.

      // Roll the random street event schedule for this run (seeded runs replay
      // the exact same events; campaign runs randomise theirs).
      initStreetEvents();
      resetRestAnimations();
    }

    function buildWorld() {
      const isSeeded = runMode === 'seeded';
      const seedBase = (isSeeded || isEndlessRun()) && activeSeed ? `seed:${activeSeed}` : 'campaign';
      const plan = planRoute();
      if (isEndlessRun()) {
        endlessCollectedState = new Map();
        endlessPruneCursor = 0;
        endlessLastWindowIndex = -1;
      }

      // Lay out the biome stretches end to end. The campaign plays them as five
      // sequential mini-levels; seeded runs blend their backgrounds at the borders.
      // In endless mode the descriptors also carry a loaded flag: they are only
      // route metadata, while the stretch's entities can be unloaded independently.
      biomeSegments = [];
      let cursor = 150;
      for (const spec of plan) {
        const biome = BIOME_BY_ID[spec.biomeId];
        const startX = cursor;
        const endX = cursor + spec.length;
        const segment = { biome, biomeId: biome.id, startX, endX };
        if (isEndlessRun()) {
          segment.index = biomeSegments.length;
          segment.loaded = false;
        }
        biomeSegments.push(segment);
        cursor = endX;
      }

      HOME_X = cursor - 35;
      worldWidth = cursor + 315;

      trenches = [];
      platforms = [];
      icePatches = [];
      cocoaStands = [];
      trafficCrossings = [];
      dogs = [];
      pedestrians = [];
      fallingHazards = [];
      baubles = [];
      shieldPickups = [];
      candyCanePickups = [];
      marketStalls = [];
      archways = [];
      trams = [];
      pistons = [];
      barrierCarts = [];
      snowdrifts = [];
      helpers = [];
      bunting = [];
      buildings = [];
      lampPosts = [];
      windowStories = [];

      if (isEndlessRun()) {
        // Each endless stretch is built in an isolated content bundle. That makes
        // a later reload identical to the first load, even after neighbours have
        // been unloaded, and lets the bundle include its skyline and windows.
        biomeSegments.forEach((seg, i) => loadEndlessSegment(i, seedBase));
      } else {
        biomeSegments.forEach((seg, i) => {
          generateSegmentContent(seg, i, createSeededRandom(hashLevelSeed(`${seedBase}:segment:${i}`)));
          addEffectContent(seg, createSeededRandom(hashLevelSeed(`${seedBase}:effects:${i}`)));
          fillSegmentCandyCanes(seg, i, seedBase);
        });
      }

      // The endless street never arrives home, so it gets no final hill.
      if (!isEndlessRun()) buildFinalHill();

      // Cars follow the seed in every mode: each crossing has its own random stream,
      // so the traffic is the same however long the player takes to get there.
      // Endless bundles assign their own per-stretch streams above.
      if (!isEndlessRun()) {
        trafficCrossings.forEach((tc, i) => {
          tc.rng = createSeededRandom(hashLevelSeed(`${seedBase}:cars:${i}`));
          if (hasEffect('rush')) tc.greenDuration *= 0.7;
        });
      }

      // A lower or slower jump cannot clear a pit from inside a snowdrift. The
      // endless bundle applies this locally so a reload cannot depend on neighbours.
      if (!isEndlessRun() && (hasEffect('heavy') || hasEffect('boots'))) {
        snowdrifts = snowdrifts.filter(drift =>
          trenches.every(t => drift.x > t.x + t.w + 60 || drift.x + drift.w < t.x - 60));
      }

      if (hasEffect('golden')) {
        for (const b of baubles) b.color = BAUBLE_COLORS.find(color => color.name === 'Gold');
      }

      trenches.sort((a, b) => a.x - b.x);
      baubles.sort((a, b) => a.x - b.x);

      // Build continuous ground segments around the trenches.
      rebuildGroundSegments();
      if (!isEndlessRun() && hasEffect('ice')) {
        icePatches = groundSegments.map(({ x, w }) => ({ x, w }));
      }

      if (!isEndlessRun()) {
        // Seed the skyline too, so the same seed reproduces both the route and scenery.
        buildings = [];
        extendSkyline(createSeededRandom(hashLevelSeed(`${seedBase}:skyline`)));

        // Warm lit windows: see assignWindowStories below. The array is rebuilt
        // from scratch here; endless bundles own their window stories instead.
        windowStories = [];
        assignWindowStories(biomeSegments, `${seedBase}:window-life`);
        buildLampPosts();
      }

      // Frostbite gust timing is seeded as well, so replays follow the same winds.
      biomeWind.rng = createSeededRandom(hashLevelSeed(`${seedBase}:wind`));
      biomeWind.timer = 6;
      biomeWind.gustTimer = 0;
      biomeWind.strength = 0;
      lastBiomeId = '';
    }

    // Warm lit windows that notice you passing: a few apartments get a tiny,
    // purely decorative vignette (someone wrapping presents, a cat on the
    // sill, curtains parting, a kid waving at the tree, a dog at the glass, a
    // tree being decorated, a couple dancing, gingerbread out of the oven). A
    // separate seeded stream picks the windows, so the skyline above — and
    // every gameplay layout — stays exactly as it was. Frostbite Boulevard,
    // where everyone is home keeping warm, gets the densest cluster of
    // stories and is the only place hearts are drawn in the frost; Metro Dig
    // gets the fewest. The stories themselves live on the window objects
    // (`win.story`) and are only ever read by the renderer: no hitboxes, no
    // collectibles, no popups, nothing for the simulation to touch.
    // `segments` is every stretch on a fresh build, or just the stretch an
    // endless run appended; `rngKey` names the random stream so a new
    // stretch never replays the stories already placed.
    function assignWindowStories(segments, rngKey) {
      const storyRng = createSeededRandom(hashLevelSeed(rngKey));
      const storyBags = {
        market: ['wrapping', 'cat', 'curtains', 'kid', 'dog', 'tree', 'dancing', 'baking'],
        oldtown: ['wrapping', 'cat', 'curtains', 'kid', 'dog', 'tree', 'dancing', 'baking'],
        metro: ['curtains', 'kid', 'dog', 'dancing', 'baking'],
        frostbite: ['heart', 'heart', 'heart', 'wrapping', 'cat', 'cat', 'curtains', 'kid', 'dog', 'tree', 'dancing', 'baking'],
        home: ['cat', 'curtains', 'kid', 'dog', 'tree', 'dancing', 'baking']
      };
      // The longer routines get a longer loop, so nobody has to rush.
      const storyPeriods = { wrapping: [6.4, 2.2], heart: [9, 3], tree: [8.5, 3], baking: [8.5, 3] };
      // The skyline drifts along with the camera, so a window comes past the
      // carriers well after they have walked beyond its own x. Stories belong to
      // the stretch the carriers are in at that moment: that is what puts frosty
      // panes on Frostbite Boulevard rather than a biome or two further on.
      const skylinePace = 1 - SKYLINE_PARALLAX;
      const terraces = platforms.filter(p => p.style === 'hill');
      const storyCandidates = [];
      for (const building of buildings) {
        for (const win of building.windows) {
          const wx = building.x + win.rx;
          const passedAt = wx / skylinePace;
          if (!win.lit || !win.warm || win.story) continue;
          if (wx < 260 || passedAt > HOME_X - 350) continue;
          // Lower floors only: near street level, where a passer-by would
          // actually catch the scene, and clear of the roof snow line — but
          // high enough to show over the terraces of the final hill.
          if (win.ry < building.h * 0.34 || win.ry + 22 > building.h - 16) continue;
          if (terraces.some(p => passedAt > p.x - 200 && passedAt < p.x + p.w + 60
            && building.h - win.ry - 30 < p.yOffset)) continue;
          storyCandidates.push({ win, x: wx });
        }
      }
      storyCandidates.sort((a, b) => a.x - b.x);
      for (const seg of segments) {
        const bag = storyBags[seg.biomeId].slice();
        const nextDoor = windowStories.length ? windowStories[windowStories.length - 1].kind : null;
        // Seeded shuffle: every stretch shows a mix of stories, in no fixed
        // order, dealt again if two neighbours would be up to the same thing.
        do {
          for (let i = bag.length - 1; i > 0; i--) {
            const j = Math.floor(storyRng() * (i + 1));
            const swap = bag[i];
            bag[i] = bag[j];
            bag[j] = swap;
          }
        } while (bag.some((kind, i) => kind === (i ? bag[i - 1] : nextDoor)));
        const span = seg.endX - seg.startX;
        bag.forEach((kind, slot) => {
          const target = (seg.startX + ((slot + 0.5) / bag.length) * span
            + (storyRng() - 0.5) * Math.min(620, (span / bag.length) * 0.55)) * skylinePace;
          let best = null;
          let bestDist = 260; // no window this far off the mark will do
          for (const candidate of storyCandidates) {
            const dist = Math.abs(candidate.x - target);
            if (dist >= bestDist || candidate.win.story) continue;
            // Never closer than a couple of windows to another story.
            if (windowStories.some(story => Math.abs(story.x - candidate.x) <= 200)) continue;
            best = candidate;
            bestDist = dist;
          }
          if (!best) return;
          const frost = seg.biomeId === 'frostbite'
            ? 0.55 + storyRng() * 0.4
            : storyRng() * 0.3;
          const [shortest, spread] = storyPeriods[kind] || [5, 3];
          best.win.story = {
            kind,
            biomeId: seg.biomeId,
            phase: storyRng() * Math.PI * 2,
            period: shortest + storyRng() * spread,
            variant: Math.floor(storyRng() * 5),
            frost,
            x: best.x
          };
          windowStories.push(best.win.story);
        });
      }
    }

    function buildLampPosts(firstX = 320, lastX = HOME_X - 180) {
      // Street lamp posts along solid sidewalks. An endless bundle supplies its
      // own range, preserving the global 340px rhythm without walking the prefix.
      lampPosts = [];
      const firstLamp = firstX <= 320 ? 320 : 320 + Math.ceil((firstX - 320) / 340) * 340;
      for (let lx = firstLamp; lx < lastX; lx += 340) {
        const nearHole = trenches.some(t => lx > t.x - 45 && lx < t.x + t.w + 45);
        const nearRoad = trafficCrossings.some(tc => lx > tc.x - 30 && lx < tc.x + tc.w + 30);
        if (!nearHole && !nearRoad) {
          lampPosts.push({ x: lx });
        }
      }
    }

    // Where a stretch's content goes: clear of its borders and of the final hill.
    // The endless street has no hill to keep clear of, so its Home Stretch
    // content uses the same margin as every other district.
    function segmentZone(seg) {
      const start = seg.startX + 340;
      const end = seg.biomeId === 'home' && !isEndlessRun()
        ? Math.min(seg.endX - 300, HOME_X - 1720)
        : seg.endX - 300;
      return { start, end };
    }

    // Continuous ground segments around the trenches. Rebuilt from scratch
    // whenever the street grows (the endless mode appends stretches mid-run).
    function rebuildGroundSegments() {
      groundSegments = [];
      let gc = -100;
      for (const tr of trenches) {
        groundSegments.push({ x: gc, w: tr.x - gc });
        gc = tr.x + tr.w;
      }
      groundSegments.push({ x: gc, w: worldWidth - gc + 400 });
    }

    // Campaign and seeded skylines continue past the current end of the world.
    // Endless mode uses the cell-based generator below instead, so each stretch
    // can be rebuilt without depending on the buildings already in memory.
    function extendSkyline(rng) {
      let buildingX = buildings.length
        ? buildings[buildings.length - 1].x + buildings[buildings.length - 1].w + 14
        : -120;
      while (buildingX < worldWidth + 300) {
        const width = 135 + Math.floor(rng() * 95);
        const height = 185 + Math.floor(rng() * 175);
        const windows = [];
        const cols = Math.floor((width - 28) / 30);
        const rows = Math.floor((height - 55) / 38);
        for (let row = 0; row < rows; row++) {
          for (let col = 0; col < cols; col++) {
            windows.push({
              rx: 18 + col * 30,
              ry: 24 + row * 38,
              lit: rng() > 0.32,
              warm: rng() > 0.25
            });
          }
        }
        buildings.push({
          x: buildingX,
          w: width,
          h: height,
          colorIndex: buildings.length % 6,
          windows,
          hasWreath: rng() > 0.45,
          hasGarland: rng() > 0.4
        });
        buildingX += width + 14;
      }
    }

    // Candy cane hooks for one stretch. Its own random stream, so laying out
    // a later stretch (endless mode) never disturbs the ones already placed.
    function fillSegmentCandyCanes(seg, index, seedBase) {
      // Separate random stream keeps existing seeded terrain and collectibles unchanged.
      const caneRng = createSeededRandom(hashLevelSeed(`${seedBase}:candy-cane:${index}`));
      const nightmare = currentDifficulty && currentDifficulty.name === 'Nightmare';
      const caneRush = hasEffect('canes');
      const count = isHelplessRun() && !caneRush
        ? 0
        : ((nightmare ? 1 : 2) + Math.floor(caneRng() * 2)) * (caneRush ? 5 : 1);
      const { start, end } = segmentZone(seg);
      for (let j = 0; j < count; j++) {
        candyCanePickups.push({ x: start + ((j + 0.5) / count) * (end - start),
          yOffset: 55, r: 16, collected: false, bobPhase: caneRng() * Math.PI * 2 });
      }
    }

    // The arrays below are swapped while an endless stretch is generated. This
    // keeps a stretch's random choices independent of which neighbours happen
    // to be loaded at that moment, which is what makes backtracking reproducible.
    const ENDLESS_CONTENT_KEYS = [
      'trenches', 'platforms', 'icePatches', 'cocoaStands', 'trafficCrossings',
      'dogs', 'pedestrians', 'fallingHazards', 'baubles', 'shieldPickups',
      'candyCanePickups', 'marketStalls', 'archways', 'trams', 'pistons',
      'barrierCarts', 'snowdrifts', 'helpers', 'bunting'
    ];
    const ENDLESS_COLLECTIBLE_FLAGS = {
      baubles: 'collected',
      shieldPickups: 'collected',
      candyCanePickups: 'collected',
      cocoaStands: 'used',
      helpers: 'used'
    };
    let endlessPruneCursor = 0;
    let endlessLastWindowIndex = -1;

    function endlessWorldSlots() {
      return [
        { key: 'trenches', get: () => trenches, set: value => { trenches = value; } },
        { key: 'platforms', get: () => platforms, set: value => { platforms = value; } },
        { key: 'icePatches', get: () => icePatches, set: value => { icePatches = value; } },
        { key: 'cocoaStands', get: () => cocoaStands, set: value => { cocoaStands = value; } },
        { key: 'trafficCrossings', get: () => trafficCrossings, set: value => { trafficCrossings = value; } },
        { key: 'dogs', get: () => dogs, set: value => { dogs = value; } },
        { key: 'pedestrians', get: () => pedestrians, set: value => { pedestrians = value; } },
        { key: 'fallingHazards', get: () => fallingHazards, set: value => { fallingHazards = value; } },
        { key: 'baubles', get: () => baubles, set: value => { baubles = value; } },
        { key: 'shieldPickups', get: () => shieldPickups, set: value => { shieldPickups = value; } },
        { key: 'candyCanePickups', get: () => candyCanePickups, set: value => { candyCanePickups = value; } },
        { key: 'marketStalls', get: () => marketStalls, set: value => { marketStalls = value; } },
        { key: 'archways', get: () => archways, set: value => { archways = value; } },
        { key: 'trams', get: () => trams, set: value => { trams = value; } },
        { key: 'pistons', get: () => pistons, set: value => { pistons = value; } },
        { key: 'barrierCarts', get: () => barrierCarts, set: value => { barrierCarts = value; } },
        { key: 'snowdrifts', get: () => snowdrifts, set: value => { snowdrifts = value; } },
        { key: 'helpers', get: () => helpers, set: value => { helpers = value; } },
        { key: 'bunting', get: () => bunting, set: value => { bunting = value; } },
        { key: 'buildings', get: () => buildings, set: value => { buildings = value; } },
        { key: 'lampPosts', get: () => lampPosts, set: value => { lampPosts = value; } },
        { key: 'windowStories', get: () => windowStories, set: value => { windowStories = value; } }
      ];
    }

    function setEndlessMetadata(object, key, value) {
      if (!object || (typeof object !== 'object' && typeof object !== 'function')) return;
      Object.defineProperty(object, key, {
        value, writable: true, configurable: true, enumerable: false
      });
    }

    function endlessSegmentOf(entity) {
      if (!entity) return -1;
      if (Number.isInteger(entity.__endlessSegment)) return entity.__endlessSegment;
      if (entity.tc) {
        const crossingIndex = endlessSegmentOf(entity.tc);
        if (crossingIndex >= 0) return crossingIndex;
      }
      const x = Number.isFinite(entity.x) ? entity.x : entity.x0;
      return Number.isFinite(x) ? biomeIndexAt(x) : -1;
    }

    function isEndlessSegmentLoaded(index) {
      return !isEndlessRun() || Boolean(index >= 0 && biomeSegments[index] && biomeSegments[index].loaded);
    }

    function endlessStateFor(index, create = false) {
      let state = endlessCollectedState.get(index);
      if (!state && create) {
        state = {
          baubles: new Set(),
          shieldPickups: new Set(),
          candyCanePickups: new Set(),
          cocoaStands: new Set(),
          helpers: new Set()
        };
        endlessCollectedState.set(index, state);
      }
      return state;
    }

    // IDs survive magnet movement and sorting. The original-x key is a fallback
    // for entities made by older callers or tests which did not receive an ID.
    function endlessEntityKeys(entity) {
      const keys = [];
      if (entity.__endlessId) keys.push(`id:${entity.__endlessId}`);
      const originX = Number.isFinite(entity.__endlessOriginX) ? entity.__endlessOriginX : entity.x;
      if (Number.isFinite(originX)) keys.push(`x:${Math.round(originX * 1000)}`);
      return keys;
    }

    function recordEndlessCollected(entity, key) {
      if (!isEndlessRun()) return;
      const index = endlessSegmentOf(entity);
      if (index < 0) return;
      const state = endlessStateFor(index, true);
      for (const entityKey of endlessEntityKeys(entity)) state[key].add(entityKey);
    }

    function captureEndlessCollectedState(index) {
      let state = endlessStateFor(index);
      const slots = endlessWorldSlots();
      for (const [key, flag] of Object.entries(ENDLESS_COLLECTIBLE_FLAGS)) {
        const slot = slots.find(item => item.key === key);
        for (const entity of slot.get()) {
          if (endlessSegmentOf(entity) !== index || !entity[flag]) continue;
          // Do not allocate five empty Sets for every stretch merely because it
          // was unloaded; only actual one-shot state needs to be retained.
          if (!state) state = endlessStateFor(index, true);
          for (const entityKey of endlessEntityKeys(entity)) state[key].add(entityKey);
        }
      }
    }

    function applyEndlessCollectedState(index, bundle) {
      const state = endlessStateFor(index);
      if (!state) return;
      for (const [key, flag] of Object.entries(ENDLESS_COLLECTIBLE_FLAGS)) {
        for (const entity of bundle[key] || []) {
          if (endlessEntityKeys(entity).some(entityKey => state[key].has(entityKey))) {
            entity[flag] = true;
          }
        }
      }
    }

    function tagEndlessBundle(bundle, index) {
      for (const key of ENDLESS_CONTENT_KEYS) {
        (bundle[key] || []).forEach((entity, position) => {
          setEndlessMetadata(entity, '__endlessSegment', index);
          const originX = Number.isFinite(entity.x) ? entity.x : entity.x0;
          if (Number.isFinite(originX)) setEndlessMetadata(entity, '__endlessOriginX', originX);
          setEndlessMetadata(entity, '__endlessId', `${index}:${key}:${position}`);
        });
      }
      (bundle.buildings || []).forEach((building, position) => {
        setEndlessMetadata(building, '__endlessSegment', index);
        setEndlessMetadata(building, '__endlessOriginX', building.x);
        setEndlessMetadata(building, '__endlessId', `building:${index}:${building.__endlessCell ?? position}`);
        for (const win of building.windows) {
          if (win.story) {
            setEndlessMetadata(win.story, '__endlessSegment', index);
            setEndlessMetadata(win.story, '__endlessOriginX', win.story.x);
          }
        }
      });
      (bundle.windowStories || []).forEach((story, position) => {
        setEndlessMetadata(story, '__endlessSegment', index);
        setEndlessMetadata(story, '__endlessOriginX', story.x);
        setEndlessMetadata(story, '__endlessId', `story:${index}:${position}`);
      });
      (bundle.lampPosts || []).forEach(lamp => {
        setEndlessMetadata(lamp, '__endlessSegment', index);
        setEndlessMetadata(lamp, '__endlessOriginX', lamp.x);
        setEndlessMetadata(lamp, '__endlessId', `lamp:${index}:${lamp.x}`);
      });
    }

    // Endless skylines use fixed cells in parallax space. A cell belongs to the
    // stretch the carriers are in when that cell passes them, rather than to the
    // stretch under its raw x coordinate. Thus the same cells are visible while
    // the corresponding stretch is loaded and can be rebuilt without neighbours.
    function generateEndlessSkyline(seg, index, seedBase) {
      const cellWidth = 240;
      const pace = 1 - SKYLINE_PARALLAX;
      const minX = index === 0 ? -120 : seg.startX * pace;
      const maxX = seg.endX * pace;
      const firstCell = Math.max(0, Math.ceil((minX + 120) / cellWidth));
      const lastCell = Math.ceil((maxX + 120) / cellWidth) - 1;
      for (let cell = firstCell; cell <= lastCell; cell++) {
        const x = -120 + cell * cellWidth;
        if (x < minX || x >= maxX) continue;
        const rng = createSeededRandom(hashLevelSeed(`${seedBase}:skyline:${index}:cell:${cell}`));
        const width = 135 + Math.floor(rng() * 75);
        const height = 185 + Math.floor(rng() * 175);
        const windows = [];
        const cols = Math.floor((width - 28) / 30);
        const rows = Math.floor((height - 55) / 38);
        for (let row = 0; row < rows; row++) {
          for (let col = 0; col < cols; col++) {
            windows.push({
              rx: 18 + col * 30,
              ry: 24 + row * 38,
              lit: rng() > 0.32,
              warm: rng() > 0.25
            });
          }
        }
        const building = {
          x, w: width, h: height,
          colorIndex: ((cell % 6) + 6) % 6,
          windows,
          hasWreath: rng() > 0.45,
          hasGarland: rng() > 0.4
        };
        setEndlessMetadata(building, '__endlessCell', cell);
        buildings.push(building);
      }
    }

    // The ice effect paints solid ground, not the holes between ground segments.
    // Build that patch set locally for an endless stretch as well.
    function applyEndlessIceEffect(seg) {
      if (!hasEffect('ice')) return;
      const patches = [];
      let cursor = seg.startX;
      for (const trench of trenches) {
        if (trench.x + trench.w <= seg.startX || trench.x >= seg.endX) continue;
        const left = Math.max(seg.startX, trench.x);
        const right = Math.min(seg.endX, trench.x + trench.w);
        if (left > cursor) patches.push({ x: cursor, w: left - cursor });
        cursor = Math.max(cursor, right);
      }
      if (cursor < seg.endX) patches.push({ x: cursor, w: seg.endX - cursor });
      icePatches = patches;
    }

    function createEndlessSegmentBundle(seg, index, seedBase) {
      const slots = endlessWorldSlots();
      const saved = slots.map(slot => ({ slot, value: slot.get() }));
      const savedHomeX = HOME_X;
      const savedWorldWidth = worldWidth;
      try {
        for (const slot of slots) slot.set([]);
        // Segment generation uses HOME_X for pedestrian bounds and window
        // placement. Use the same value on first load and on every reload.
        HOME_X = seg.endX - 35;
        worldWidth = seg.endX + 315;
        generateSegmentContent(seg, index, createSeededRandom(hashLevelSeed(`${seedBase}:segment:${index}`)));
        addEffectContent(seg, createSeededRandom(hashLevelSeed(`${seedBase}:effects:${index}`)));
        fillSegmentCandyCanes(seg, index, seedBase);
        trenches.sort((a, b) => a.x - b.x);
        baubles.sort((a, b) => a.x - b.x);

        if (hasEffect('heavy') || hasEffect('boots')) {
          snowdrifts = snowdrifts.filter(drift =>
            trenches.every(t => drift.x > t.x + t.w + 60 || drift.x + drift.w < t.x - 60));
        }
        if (hasEffect('golden')) {
          for (const b of baubles) b.color = BAUBLE_COLORS.find(color => color.name === 'Gold');
        }
        trafficCrossings.forEach((tc, i) => {
          tc.rng = createSeededRandom(hashLevelSeed(`${seedBase}:cars:${index}:${i}`));
          if (hasEffect('rush')) tc.greenDuration *= 0.7;
        });
        applyEndlessIceEffect(seg);
        generateEndlessSkyline(seg, index, seedBase);
        assignWindowStories([seg], `${seedBase}:window-life:${index}`);
        buildLampPosts(seg.startX, seg.endX - 215);
        // Lamps use a global 340px rhythm; assign each one to exactly one
        // stretch instead of retaining the whole prefix in every bundle.
        lampPosts = lampPosts.filter(lamp => lamp.x >= seg.startX && lamp.x < seg.endX);

        const bundle = {};
        for (const slot of slots) bundle[slot.key] = slot.get();
        return bundle;
      } finally {
        for (const { slot, value } of saved) slot.set(value);
        HOME_X = savedHomeX;
        worldWidth = savedWorldWidth;
      }
    }

    function removeEndlessEntities(array, predicate) {
      for (let i = array.length - 1; i >= 0; i--) {
        if (predicate(array[i])) array.splice(i, 1);
      }
    }

    function removeEndlessSegmentContent(index) {
      const slots = endlessWorldSlots();
      for (const slot of slots) {
        removeEndlessEntities(slot.get(), entity => endlessSegmentOf(entity) === index);
      }
      // Cars and wardens can outlive their crossing for a few frames. Do not
      // leave them pointing at an unloaded crossing after the stretch is dropped.
      removeEndlessEntities(cars, car => car.tc && endlessSegmentOf(car.tc) === index);
      removeEndlessEntities(wardens, warden => endlessSegmentOf(warden) === index);
      if (player.ridePlat && endlessSegmentOf(player.ridePlat) === index) player.ridePlat = null;
      if (typeof streetEvents !== 'undefined' && streetEvents.snowfall
        && endlessSegmentOf(streetEvents.snowfall.building) === index) {
        streetEvents.snowfall = null;
      }
    }

    function mergeEndlessSegmentBundle(bundle) {
      const slots = endlessWorldSlots();
      for (const slot of slots) {
        const target = slot.get();
        for (const entity of bundle[slot.key] || []) target.push(entity);
      }
    }

    // Loading an old stretch appends its bundle, so restore the canonical
    // left-to-right order as well as the entities themselves. Origin coordinates
    // are stable even after trams, pedestrians, or magnetised baubles move.
    function sortEndlessLoadedContent() {
      const positionOf = entity => Number.isFinite(entity.__endlessOriginX)
        ? entity.__endlessOriginX
        : (Number.isFinite(entity.x) ? entity.x : entity.x0);
      const idOf = entity => entity.__endlessId || '';
      for (const slot of endlessWorldSlots()) {
        slot.get().sort((a, b) => {
          const pa = positionOf(a);
          const pb = positionOf(b);
          if (pa !== pb) return (Number.isFinite(pa) ? pa : 0) - (Number.isFinite(pb) ? pb : 0);
          const ia = idOf(a);
          const ib = idOf(b);
          return ia < ib ? -1 : ia > ib ? 1 : 0;
        });
      }
    }

    function loadEndlessSegment(index, seedBase = endlessSeedBase()) {
      if (!isEndlessRun()) return;
      const seg = biomeSegments[index];
      if (!seg || isEndlessSegmentLoaded(index)) return;
      // Normally pruning already removed this stretch. Clearing residual border
      // entities here also makes repeated loads idempotent.
      removeEndlessSegmentContent(index);
      const bundle = createEndlessSegmentBundle(seg, index, seedBase);
      tagEndlessBundle(bundle, index);
      applyEndlessCollectedState(index, bundle);
      mergeEndlessSegmentBundle(bundle);
      seg.index = index;
      seg.loaded = true;
      sortEndlessLoadedContent();
    }

    // 1 last street: append one deterministic stretch. The update loop asks for
    // enough stretches to keep three ahead; this function itself only grows.
    function extendEndlessWorld() {
      if (!isEndlessRun()) return;
      const index = biomeSegments.length;
      while (index >= endlessPlan.length) appendEndlessLap();
      const spec = endlessPlan[index];
      const biome = BIOME_BY_ID[spec.biomeId];
      const startX = index > 0 ? biomeSegments[index - 1].endX : 150;
      const endX = startX + spec.length;
      // These are virtual forward bounds and only move forward, even when old
      // stretches are unloaded or the player walks back.
      HOME_X = endX - 35;
      worldWidth = endX + 315;
      const seg = { biome, biomeId: biome.id, startX, endX, index, loaded: false };
      biomeSegments.push(seg);
      loadEndlessSegment(index, endlessSeedBase());
      trenches.sort((a, b) => a.x - b.x);
      baubles.sort((a, b) => a.x - b.x);
      rebuildGroundSegments();
    }

    // Keep current-1, current, and every forward stretch loaded. In particular,
    // generate until three stretches ahead exist instead of waiting for the end
    // of the current world. Only stretches more than one behind are unloaded.
    function updateEndlessWorld() {
      if (!isEndlessRun() || !biomeSegments.length) return;
      let changed = false;
      const playerCenter = player.x + player.w * 0.5;
      // A teleport (or a very large physics step) can put the carriers beyond
      // the last descriptor. Grow far enough to give them a real current stretch
      // before calculating the window, rather than leaving them beyond the world.
      while (playerCenter >= biomeSegments[biomeSegments.length - 1].endX) {
        extendEndlessWorld();
        changed = true;
      }
      const currentIndex = Math.max(0, Math.min(
        biomeSegments.length - 1,
        biomeIndexAt(playerCenter)
      ));
      const windowChanged = currentIndex !== endlessLastWindowIndex;
      const pruneBefore = Math.max(0, currentIndex - 1);
      // Moving back rewinds this cursor so a previously unloaded stretch will be
      // pruned again if the player subsequently walks forward past it.
      endlessPruneCursor = Math.min(endlessPruneCursor, pruneBefore);

      const targetIndex = currentIndex + 3;
      while (biomeSegments.length <= targetIndex) {
        extendEndlessWorld();
        changed = true;
      }
      // The current and previous stretches are checked every frame. The full
      // forward scan is only needed when the window moves (or grew), avoiding an
      // ever-longer route scan on every animation frame.
      if (windowChanged || changed) {
        for (let i = Math.max(0, currentIndex - 1); i < biomeSegments.length; i++) {
          if (!biomeSegments[i].loaded) {
            loadEndlessSegment(i, endlessSeedBase());
            changed = true;
          }
        }
      } else {
        for (let i = Math.max(0, currentIndex - 1); i <= currentIndex; i++) {
          if (!biomeSegments[i].loaded) {
            loadEndlessSegment(i, endlessSeedBase());
            changed = true;
          }
        }
      }

      for (let i = endlessPruneCursor; i < pruneBefore; i++) {
        if (!biomeSegments[i].loaded) continue;
        captureEndlessCollectedState(i);
        biomeSegments[i].loaded = false;
        removeEndlessSegmentContent(i);
        changed = true;
      }
      endlessPruneCursor = Math.max(endlessPruneCursor, pruneBefore);
      endlessLastWindowIndex = currentIndex;
      if (changed) {
        sortEndlessLoadedContent();
        trenches.sort((a, b) => a.x - b.x);
        baubles.sort((a, b) => a.x - b.x);
        rebuildGroundSegments();
      }
    }

    // Extra content for the run's effects. It has its own random stream and only
    // ever adds, so the route underneath stays the one its seed always gives.
    function addEffectContent(seg, rng) {
      const { start, end } = segmentZone(seg);
      const width = end - start;
      const spots = (count, jitter) => Array.from({ length: count }, (_, i) =>
        start + ((i + 0.5) / count) * width + (rng() - 0.5) * 2 * jitter);
      const inStretch = list => list.filter(item => item.x >= seg.startX && item.x < seg.endX);

      if (hasEffect('dogs')) {
        for (const dog of inStretch(dogs)) {
          const offset = (rng() < 0.5 ? -1 : 1) * (260 + rng() * 240);
          const x = Math.max(start, Math.min(end, dog.x + offset));
          dogs.push({ ...dog, x, homeX: x, dir: -dog.dir });
        }
      }

      if (hasEffect('crowds')) {
        const people = inStretch(pedestrians);
        people.forEach((ped, i) => {
          const shift = 130 + rng() * 200;
          const offset = ped.maxX + shift > end + 200 ? -shift : shift;
          pedestrians.push({
            ...ped,
            x: ped.x + offset,
            minX: ped.minX + offset,
            maxX: ped.maxX + offset,
            dir: -ped.dir,
            step: rng() * Math.PI * 2,
            coat: people[(i + 1) % people.length].coat
          });
        });
      }

      if (hasEffect('cocoafest')) {
        const count = inStretch(cocoaStands).length;
        for (let i = 0; i < count; i++) {
          // Halfway between the usual stands.
          cocoaStands.push({ x: start + ((i + 1) / count) * width + (rng() - 0.5) * 120, used: false });
        }
      }

      if (hasEffect('stars')) {
        for (const x of spots(inStretch(shieldPickups).length * 2, 40)) {
          shieldPickups.push({ x, yOffset: 50 + rng() * 24, r: 14, collected: false, bobPhase: rng() * Math.PI * 2 });
        }
      }

      if (hasEffect('icicles')) {
        for (const x of spots(6, 90)) {
          fallingHazards.push({
            x,
            spawnYOffset: 290 + rng() * 45,
            y: 0,
            vy: 0,
            period: 2.6 + rng() * 1.2,
            timer: rng() * 1.2,
            active: false,
            type: 'icicle'
          });
        }
      }

      if (hasEffect('roadworks')) {
        // Every extra pit has room to land and take off again, is never wider than
        // the usual ones, and keeps clear of crossings, where jumping is punished.
        const clearOf = (x, w, from, to, gap) => x > to + gap || x + w < from - gap;
        let added = 0;
        for (let attempt = 0; attempt < 80 && added < 4; attempt++) {
          const w = 125 + Math.floor(rng() * 46);
          const x = start + rng() * (width - w - 200);
          const fits = trenches.every(t => clearOf(x, w, t.x, t.x + t.w, 340))
            && trafficCrossings.every(tc => clearOf(x, w, tc.x, tc.x + tc.w, 180))
            && trams.every(tram => clearOf(x, w, tram.minX, tram.maxX + tram.w, 40))
            && barrierCarts.every(cart => clearOf(x, w, cart.minX, cart.maxX + 74, 40))
            && snowdrifts.every(drift => clearOf(x, w, drift.x, drift.x + drift.w, 60))
            && marketStalls.every(stall => clearOf(x, w, stall.x, stall.x + 150, 20))
            && cocoaStands.every(stand => clearOf(x, w, stand.x, stand.x + 64, 20))
            && helpers.every(helper => clearOf(x, w, helper.x, helper.x + 36, 20));
          if (!fits) continue;
          trenches.push({ x, w, depth: 88, label: 'ROADWORKS' });
          added += 1;
        }
      }
    }

    // Fills one biome stretch with its signature features and shared content.
    function generateSegmentContent(seg, index, rng) {
      const randomInt = (min, max) => min + Math.floor(rng() * (max - min + 1));
      const biome = seg.biome;
      const segStart = seg.startX;
      const { start: zoneStart, end: zoneEnd } = segmentZone(seg);
      const zoneW = Math.max(600, zoneEnd - zoneStart);

      const coatColors = ['#475569', '#334155', '#52525b', '#3f3f46', '#1e293b', '#4b5563'];
      const scarfColors = ['#f43f5e', '#eab308', '#38bdf8', '#a855f7', '#fb923c', '#10b981'];
      const trenchLabels = {
        market: ['FESTIVE PIPE', 'MARKET DRAIN', 'PINE PIPE'],
        oldtown: ['OLD TOWN DIG', 'COBBLE SEWER', 'CABLE RUN'],
        metro: ['METRO DIG', 'WATER MAIN', 'GAS PIPE', 'CABLE RUN'],
        frostbite: ['FROST DRAIN', 'SNOWY SEWER', 'ICE MAIN'],
        home: ['PINE PIPE', 'CABLE WORK', 'FROST DRAIN']
      };

      const addPedestrian = (x, opts = {}) => {
        const minX = Math.max(220, x - randomInt(60, 130));
        const maxX = Math.min(HOME_X - 340, x + randomInt(90, 200));
        pedestrians.push({
          x: Math.max(minX, Math.min(maxX, x)),
          minX,
          maxX,
          dir: rng() < 0.5 ? -1 : 1,
          speed: opts.speed || randomInt(58, 88),
          w: 26,
          h: 52,
          coat: coatColors[randomInt(0, coatColors.length - 1)],
          scarf: scarfColors[randomInt(0, scarfColors.length - 1)],
          step: rng() * Math.PI * 2,
          carrying: opts.carrying || null,
          presentColor: opts.carrying ? scarfColors[randomInt(0, scarfColors.length - 1)] : null
        });
      };

      const addDog = (x) => {
        dogs.push({
          x,
          homeX: x,
          range: randomInt(85, 155),
          dir: rng() < 0.5 ? -1 : 1,
          w: 36,
          h: 24,
          state: 'PATROL',
          biteCooldown: 0,
          barkTimer: 0
        });
      };

      const addMarketStall = (x, variant) => {
        marketStalls.push({ x, variant });
        // The striped awning doubles as a one-way platform you can hop onto.
        platforms.push({ x: x - 6, yOffset: 112, w: 162, h: 16, style: 'stall' });
      };

      const addTram = (minX) => {
        const tram = {
          x: minX,
          minX,
          maxX: minX + 460,
          dir: rng() < 0.5 ? -1 : 1,
          speed: randomInt(105, 130),
          dwell: rng() * 1.6,
          pause: 1.1 + rng() * 0.8,
          warned: false,
          w: 250,
          h: 96
        };
        trams.push(tram);
        // The snow-capped roof is a one-way platform that rides along with the tram.
        platforms.push({ x: tram.x, yOffset: 92, w: tram.w, h: 16, style: 'tram', followTram: tram });
      };

      const addTrench = (x) => {
        const labels = trenchLabels[biome.id];
        trenches.push({
          x,
          w: randomInt(125, 195),
          depth: randomInt(78, 100),
          label: labels[randomInt(0, labels.length - 1)]
        });
      };

      const addCrossing = (x) => {
        trafficCrossings.push({
          x,
          w: randomInt(215, 265),
          cycleDuration: 7.4 + rng() * 2.2,
          greenDuration: 3.5 + rng() * 0.8,
          timer: rng() * 8,
          carSpawnTimer: 0.45 + rng() * 1.1,
          jumpViolationCooldown: 0
        });
      };

      const addPlatform = (x, style, motionAxis) => {
        const platform = {
          x,
          yOffset: randomInt(72, 94),
          w: randomInt(112, 148),
          h: 16,
          style: style || (rng() < 0.5 ? 'crate' : 'scaffold')
        };
        if (motionAxis) {
          platform.baseX = platform.x;
          platform.baseYOffset = platform.yOffset;
          platform.motion = {
            axis: motionAxis,
            amplitude: motionAxis === 'x' ? randomInt(90, 150) : randomInt(38, 60),
            speed: (Math.PI * 2) / (3.4 + rng() * 2.6),
            phase: rng() * Math.PI * 2
          };
          platform.style = 'moving';
        }
        platforms.push(platform);
      };

      // --- Signature features, one per slot along the stretch ---
      const tables = {
        market: ['crossing', 'crate', 'trench', 'crowd', 'stall', 'dog'],
        oldtown: ['arch', 'tram', 'crossing', 'crate', 'trench', 'crowd'],
        metro: ['trench', 'moving', 'piston', 'cart', 'brick', 'scaffold'],
        frostbite: ['ice', 'drift', 'icicle', 'crossing', 'crate', 'trench'],
        home: ['helper', 'bunting', 'crate', 'crossing', 'crowd', 'light']
      };
      const table = tables[biome.id];
      const slotCount = Math.max(4, Math.round(zoneW / 700));
      let tramCount = 0;

      for (let s = 0; s < slotCount; s++) {
        const sx = zoneStart + ((s + 0.5) / slotCount) * zoneW + randomInt(-55, 55);
        const feature = table[randomInt(0, table.length - 1)];
        switch (feature) {
          case 'crossing': addCrossing(sx - 110); break;
          case 'trench': addTrench(sx - 70); break;
          case 'crate': addPlatform(sx - 65, 'crate'); break;
          case 'scaffold': addPlatform(sx - 65, 'scaffold'); break;
          case 'moving': addPlatform(sx - 70, 'moving', rng() < 0.7 ? 'y' : 'x'); break;
          case 'crowd':
            addPedestrian(sx - 60, { carrying: rng() < 0.5 ? 'present' : null, speed: randomInt(62, 95) });
            addPedestrian(sx + 40, { carrying: rng() < 0.45 ? 'present' : null, speed: randomInt(62, 95) });
            break;
          case 'dog': addDog(sx - 18); break;
          case 'stall': addMarketStall(sx - 85, randomInt(0, 2)); break;
          case 'arch': {
            const archW = 250;
            archways.push({ x: sx - archW * 0.5, w: archW, clearance: 120 });
            platforms.push({ x: sx - archW * 0.5, yOffset: 120, w: archW, h: 16, style: 'arch' });
            break;
          }
          case 'tram': {
            if (tramCount < 2) {
              tramCount += 1;
              addTram(sx - 230);
            } else {
              addPedestrian(sx, { carrying: 'present' });
            }
            break;
          }
          case 'piston':
            pistons.push({ x: sx, w: 64, period: 2.8 + rng() * 1.1, timer: rng() * 2.4, up: 296, down: 34 });
            break;
          case 'cart':
            barrierCarts.push({
              x: sx - 190,
              minX: sx - 190,
              maxX: sx + 190,
              dir: rng() < 0.5 ? -1 : 1,
              speed: randomInt(95, 125),
              dwell: rng() * 1.2,
              pause: 0.8 + rng() * 0.7
            });
            break;
          case 'brick':
          case 'icicle':
            fallingHazards.push({
              x: sx,
              spawnYOffset: randomInt(290, 335),
              y: 0,
              vy: 0,
              period: 2.6 + rng() * 1.2,
              timer: rng() * 1.2,
              active: false,
              type: feature
            });
            break;
          case 'ice': icePatches.push({ x: sx - 90, w: randomInt(160, 260) }); break;
          case 'drift': snowdrifts.push({ x: sx - 100, w: randomInt(180, 280) }); break;
          case 'helper': helpers.push({ x: sx - 18, yOffset: 0, used: false, phase: rng() * Math.PI * 2 }); break;
          case 'bunting':
          case 'light': bunting.push({ x0: sx - 130, x1: sx + 130 }); break;
        }
      }

      // --- Guarantee every stretch shows its biome's signature features ---
      const inStretch = (list, key = 'x') => list.filter(e => e[key] >= segStart - 10 && e[key] <= seg.endX + 10).length;
      let fill = 0;
      const fillX = () => zoneStart + zoneW * (0.28 + 0.22 * (fill++ % 3)) + randomInt(-40, 40);

      if (biome.id === 'market') {
        while (inStretch(marketStalls) < 3) addMarketStall(fillX(), randomInt(0, 2));
        while (inStretch(pedestrians.filter(p => p.carrying)) < 2) {
          addPedestrian(fillX(), { carrying: 'present', speed: randomInt(70, 95) });
        }
      } else if (biome.id === 'oldtown') {
        while (inStretch(archways) < 2) {
          const archW = 250;
          const ax = fillX() - archW * 0.5;
          archways.push({ x: ax, w: archW, clearance: 120 });
          platforms.push({ x: ax, yOffset: 120, w: archW, h: 16, style: 'arch' });
        }
        while (inStretch(trams) < 2) addTram(fillX() - 230);
      } else if (biome.id === 'metro') {
        while (inStretch(platforms.filter(p => p.motion)) < 2) addPlatform(fillX(), 'moving', rng() < 0.7 ? 'y' : 'x');
        while (inStretch(pistons) < 2) {
          pistons.push({ x: fillX(), w: 64, period: 2.8 + rng() * 1.1, timer: rng() * 2.4, up: 296, down: 34 });
        }
        while (inStretch(barrierCarts) < 2) {
          const cx = fillX();
          barrierCarts.push({
            x: cx - 190, minX: cx - 190, maxX: cx + 190,
            dir: rng() < 0.5 ? -1 : 1,
            speed: randomInt(95, 125),
            dwell: rng() * 1.2,
            pause: 0.8 + rng() * 0.7
          });
        }
      } else if (biome.id === 'frostbite') {
        while (inStretch(icePatches) < 3) icePatches.push({ x: fillX() - 90, w: randomInt(160, 260) });
        while (inStretch(snowdrifts) < 2) snowdrifts.push({ x: fillX() - 100, w: randomInt(180, 280) });
      } else if (biome.id === 'home') {
        while (inStretch(helpers) < 3) helpers.push({ x: fillX() - 18, yOffset: 0, used: false, phase: rng() * Math.PI * 2 });
        while (inStretch(bunting, 'x0') < 2) bunting.push({ x0: fillX() - 130, x1: fillX() + 130 });
      }

      // --- Crowd density & signature decor rhythms ---
      const pedCount = { market: 6, oldtown: 4, metro: 2, frostbite: 2, home: 4 }[biome.id];
      for (let i = 0; i < pedCount; i++) {
        const isShopper = biome.id === 'market' && rng() < 0.55;
        const isFestive = biome.id === 'home' && rng() < 0.3;
        addPedestrian(zoneStart + ((i + 0.5) / pedCount) * zoneW + randomInt(-80, 80), {
          carrying: isShopper || isFestive ? 'present' : null,
          speed: biome.id === 'market' ? randomInt(70, 95) : undefined
        });
      }

      const dogCount = biome.id === 'home' ? 1 : 2;
      for (let i = 0; i < dogCount; i++) {
        addDog(zoneStart + ((i + 0.7) / dogCount) * zoneW + randomInt(-60, 60));
      }

      if (biome.id === 'market') {
        for (let x = segStart + 560; x < zoneEnd - 100; x += 900) {
          addMarketStall(x + randomInt(-60, 60), randomInt(0, 2));
        }
      }
      if (biome.id === 'home') {
        for (let x = segStart + 420; x < zoneEnd - 100; x += 780) {
          bunting.push({ x0: x, x1: x + 260 });
        }
      }
      if (biome.id === 'frostbite') {
        for (let i = 0; i < 3; i++) {
          icePatches.push({
            x: zoneStart + ((i + 0.5) / 3) * zoneW + randomInt(-60, 60),
            w: randomInt(140, 240)
          });
        }
      }

      // --- Cocoa & pine-care stands and shield stars: scaled by difficulty ---
      // Easy/Normal/Hard place the baseline 4 stands and 6 stars per stretch.
      // Nightmare places half of each (2 and 3) so recovery is scarcer and
      // mistakes are harder to absorb, while still leaving occasional
      // recovery/protection; Helpless keeps none. The full baseline set is always generated first
      // (consuming the seeded RNG exactly as before) and Nightmare then keeps
      // a deterministic every-other subset of those same spots. That keeps
      // seeded/daily layouts reproducible for a given seed+difficulty, keeps
      // the kept spots identical to the baseline layout, and leaves the
      // bauble generation below (and its RNG stream) completely unchanged.
      const recoveryCounts = (typeof gameLogic !== 'undefined' && typeof gameLogic.getRecoveryCounts === 'function')
        ? gameLogic.getRecoveryCounts(typeof currentDifficulty !== 'undefined' ? currentDifficulty : null)
        : { cocoaStandsPerSegment: 4, shieldStarsPerSegment: 6 };
      // A custom challenge can ask for help that Midnight normally removes. It then
      // builds on the full set, because there is nothing left to multiply.
      const cocoaCount = hasEffect('cocoafest') ? recoveryCounts.cocoaStandsPerSegment || 4 : recoveryCounts.cocoaStandsPerSegment;
      const shieldCount = hasEffect('stars') ? recoveryCounts.shieldStarsPerSegment || 6 : recoveryCounts.shieldStarsPerSegment;
      const keepEveryOther = (items, keep) => {
        if (keep >= items.length) return items;
        if (keep <= 0) return [];
        const kept = [];
        for (let i = 0; i < keep; i++) kept.push(items[Math.floor((i * items.length) / keep)]);
        return kept;
      };

      const allCocoaStands = [];
      for (let i = 0; i < 4; i++) {
        allCocoaStands.push({ x: zoneStart + ((i + 0.5) / 4) * zoneW + randomInt(-70, 70), used: false });
      }
      const keptCocoaStands = hasEffect('cocoaless')
        ? [allCocoaStands[2]]
        : keepEveryOther(allCocoaStands, cocoaCount);
      for (const stand of keptCocoaStands) {
        cocoaStands.push(stand);
      }

      const allShieldPickups = [];
      for (let i = 0; i < 6; i++) {
        allShieldPickups.push({
          x: zoneStart + ((i + 0.5) / 6) * zoneW + randomInt(-80, 80),
          yOffset: randomInt(50, 74),
          r: 14,
          collected: false,
          bobPhase: i * 0.9 + rng() * 0.3
        });
      }
      for (const pickup of keepEveryOther(allShieldPickups, shieldCount)) {
        shieldPickups.push(pickup);
      }

      // --- Baubles: 15 per stretch. The very first sits by the starting gate ---
      if (index === 0) {
        baubles.push({ x: 465, yOffset: 44, r: 12, collected: false, color: BAUBLE_COLORS[0], bobPhase: 0 });
      }
      // The Home Stretch finale (hill baubles, hill helpers, the one-off
      // shield) only exists where the street actually ends. 1 last street
      // never arrives home, so its Home Stretches are the plain street.
      const homeFinale = biome.id === 'home' && !isEndlessRun();
      const hillBaubles = [
        { x: HOME_X - 1150, yOffset: 100 },
        { x: HOME_X - 650, yOffset: 155 },
        { x: HOME_X - 210, yOffset: 210 }
      ];
      const roadCount = 15 - (index === 0 ? 1 : 0) - (homeFinale ? 3 : 0);
      for (let i = 0; i < roadCount; i++) {
        baubles.push({
          x: zoneStart + ((i + 0.5) / roadCount) * zoneW + randomInt(-60, 60),
          yOffset: randomInt(46, 136),
          r: 12,
          collected: false,
          color: BAUBLE_COLORS[baubles.length % BAUBLE_COLORS.length],
          bobPhase: baubles.length * 0.65 + rng() * 0.4
        });
      }
      if (homeFinale) {
        for (const spot of hillBaubles) {
          baubles.push({
            x: spot.x,
            yOffset: spot.yOffset,
            r: 12,
            collected: false,
            color: BAUBLE_COLORS[baubles.length % BAUBLE_COLORS.length],
            bobPhase: baubles.length * 0.65
          });
        }
        // Neighbours cheer you on up the final hill as well.
        helpers.push({ x: HOME_X - 1290, yOffset: 55, used: false, phase: 0.8 });
        helpers.push({ x: HOME_X - 320, yOffset: 165, used: false, phase: 2.2 });
        helpers.push({ x: HOME_X + 150, yOffset: HILL_TOP_OFFSET, used: false, phase: 4 });
        // The finale hill shield is a one-off on every difficulty except
        // Helpless, so the last climb always has one shield to find.
        if (!isHelplessRun()) shieldPickups.push({ x: HOME_X + 90, yOffset: HILL_TOP_OFFSET + 44, r: 14, collected: false, bobPhase: 1.4 });
      }
    }

    // The Home Stretch finale: a stepped snowy hill bridging a deep gap, with the
    // cozy house waiting on the plateau. The terraces form a chain of easy hops.
    function buildFinalHill() {
      const hillStart = HOME_X - 1440;
      trenches.push({ x: hillStart, w: HOME_X + 340 - hillStart, depth: 130, label: 'HOME HILL', style: 'hill' });
      platforms.push({ x: hillStart + 40, yOffset: 55, w: 520, h: 16, style: 'hill' });
      platforms.push({ x: hillStart + 560, yOffset: 110, w: 460, h: 16, style: 'hill' });
      platforms.push({ x: hillStart + 1020, yOffset: 165, w: 420, h: 16, style: 'hill' });
      platforms.push({ x: HOME_X, yOffset: HILL_TOP_OFFSET, w: 340, h: 16, style: 'hill' });
    }

    // Metro Dig press: quick slam down, short hold, slow retract.
    function pistonHeadOffset(piston) {
      const t = piston.timer % piston.period;
      const slamAt = piston.period * 0.45;
      const hitAt = slamAt + 0.16;
      const holdUntil = hitAt + 0.42;
      if (t < slamAt) return piston.up;
      if (t < hitAt) return piston.up + (piston.down - piston.up) * ((t - slamAt) / 0.16);
      if (t < holdUntil) return piston.down;
      return piston.down + (piston.up - piston.down) * ((t - holdUntil) / (piston.period - holdUntil));
    }

    // ----------------------------------------------------------------------------
