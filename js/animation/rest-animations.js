// 6C. LITTLE RESTING ANIMATIONS & OCCASIONAL SPEECH BUBBLES
    // ----------------------------------------------------------------------------
    // Purely visual personality played during the existing 1.5s mandatory rest.
    // Never alters rest duration, movement, physics, hitboxes, or hazard damage.
    // Carrier colours come from the equipped wardrobe outfit (getCarrierStyle).
    const REST_ANIMATIONS = Object.freeze([
      Object.freeze({ id: 'rubHands',          category: 'basic' }),
      Object.freeze({ id: 'drinkThermos',      category: 'basic' }),
      Object.freeze({ id: 'adjustGloves',      category: 'basic' }),
      Object.freeze({ id: 'shakeSnow',         category: 'basic' }),
      Object.freeze({ id: 'straightenTree',    category: 'basic' }),
      Object.freeze({ id: 'complainHeavy',     category: 'basic' }),
      Object.freeze({ id: 'annoyedLook',       category: 'basic' }),
      Object.freeze({ id: 'scareDogs',         category: 'basic', contextual: true }),
      Object.freeze({ id: 'blowHandsStamp',    category: 'warmup' }),
      Object.freeze({ id: 'pullScarf',         category: 'warmup' }),
      Object.freeze({ id: 'quickStretch',      category: 'warmup' }),
      Object.freeze({ id: 'pickNeedle',        category: 'maintenance' }),
      Object.freeze({ id: 'branchSmack',       category: 'maintenance' }),
      Object.freeze({ id: 'peekBranches',      category: 'maintenance' }),
      Object.freeze({ id: 'rockPaperScissors', category: 'interaction' }),
      Object.freeze({ id: 'shareThermos',      category: 'interaction' }),
      Object.freeze({ id: 'passMitten',        category: 'interaction' }),
      Object.freeze({ id: 'shooBird',          category: 'environment' }),
      Object.freeze({ id: 'checkWatchPhone',   category: 'environment' }),
      Object.freeze({ id: 'slipIce',           category: 'environment' })
    ]);

    const REST_GENERAL_QUIPS = Object.freeze([
      "You said it wasn't that heavy.",
      'Are we nearly there?',
      "Next year we're buying a plastic one.",
      "I can't feel my fingers.",
      'Did you remember the tree stand?'
    ]);

    const REST_SHOO_DOG_LINES = Object.freeze([
      'Hey! Shoo!',
      'Shoo! Back off!',
      'Not the tree! Shoo!'
    ]);

    // Contextual quips react to the moment: a sparse tree, the biome reached,
    // or a warden closing in. The 50 lines themselves live in i18n.js
    // (I18N_REST_CONTEXT_QUIPS, English + French); this module only decides
    // the category and picks an index with the seeded rest RNG.
    const REST_LOW_FULLNESS_MAX = 35;
    const REST_WARDEN_NEARBY_DIST = 280;
    // Falling faster than this when the carriers land again earns them a
    // startled breath-puff (purely cosmetic, like the rest gags).
    const HARD_LANDING_VY = 750;

    const restAnim = {
      rng: Math.random,
      active: false,
      forced: false,
      id: null,
      elapsed: 0,
      duration: REST_DURATION,
      actor: 0,
      dir: 1,
      dogSide: 1,
      needleSpot: 'sleeve',
      device: 'watch',
      birdKind: 'pigeon',
      shareAccepted: true,
      rpsWinner: 0,
      rpsPair: ['rock', 'scissors'],
      fired: {},
      hadBubble: false,
      recent: [],
      lastQuip: '',
      contextCategory: null,
      wardenSide: 0,
      lastContextKey: ''
    };
    let restBubbles = [];

    function clamp01(v) {
      return v <= 0 ? 0 : (v >= 1 ? 1 : v);
    }

    function lerp(a, b, u) {
      return a + (b - a) * u;
    }

    function band(t, a, b) {
      return clamp01((t - a) / (b - a));
    }

    function smoothBand(t, a, b) {
      const u = band(t, a, b);
      return u * u * (3 - 2 * u);
    }

    function pulse(t, a, peak, b) {
      if (t <= a || t >= b) return 0;
      return t < peak ? smoothBand(t, a, peak) : 1 - smoothBand(t, peak, b);
    }

    function resetRestAnimations() {
      // Seeded and endless runs share their rest quirks with their seed.
      const seedSource = (runMode === 'seeded' || isEndlessRun()) && activeSeed
        ? `rest:${activeSeed}`
        : `rest:run:${Math.floor(Math.random() * 0x100000000)}`;
      restAnim.rng = createSeededRandom(hashLevelSeed(seedSource));
      restAnim.active = false;
      restAnim.forced = false;
      restAnim.id = null;
      restAnim.elapsed = 0;
      restAnim.duration = REST_DURATION;
      restAnim.fired = {};
      restAnim.hadBubble = false;
      restAnim.recent = [];
      restAnim.lastQuip = '';
      restAnim.contextCategory = null;
      restAnim.wardenSide = 0;
      restAnim.lastContextKey = '';
      restBubbles = [];
    }

    function findApproachingDogSide(maxDist) {
      const pCenter = player.x + player.w * 0.5;
      let closestDist = maxDist;
      let side = 0;
      const checkList = list => {
        for (const dog of list) {
          const dCenter = dog.x + (dog.w || 34) * 0.5;
          const dist = Math.abs(pCenter - dCenter);
          if (dist < closestDist && (dog.state === 'CHASE' || dog.biteCooldown <= 0.4)) {
            closestDist = dist;
            side = dCenter < pCenter ? -1 : 1;
          }
        }
      };
      checkList(dogs);
      if (streetEvents.dogWalker && streetEvents.dogWalker.dogs) {
        checkList(streetEvents.dogWalker.dogs);
      }
      return side;
    }

    function findNearbyWardenSide(maxDist) {
      const pCenter = player.x + player.w * 0.5;
      let closestDist = maxDist;
      let side = 0;
      for (const w of wardens) {
        if (w.active === false) continue;
        const wCenter = w.x + (w.w || 30) * 0.5;
        const dist = Math.abs(pCenter - wCenter);
        if (dist < closestDist) {
          closestDist = dist;
          side = wCenter < pCenter ? -1 : 1;
        }
      }
      return side;
    }

    // Which contextual pool (if any) fits this rest, most urgent first: a
    // warden bearing down, then a badly stripped tree, then the biome itself.
    function restContextCategory() {
      if (findNearbyWardenSide(REST_WARDEN_NEARBY_DIST) !== 0) return 'warden';
      if (player.treeFullness <= REST_LOW_FULLNESS_MAX) return 'lowFullness';
      return biomeAt(player.x + player.w * 0.5).id;
    }

    function pickContextualQuip(rng, category) {
      const pool = getRestContextQuips(category);
      if (!pool || pool.length === 0) return null;
      // The pool index (not the translated wording) is the repeat-avoidance
      // key, so the same line is not repeated even across a language switch.
      let options = pool
        .map((text, index) => ({ text, key: `${category}:${index}` }))
        .filter(entry => entry.key !== restAnim.lastContextKey);
      if (options.length === 0) {
        options = pool.map((text, index) => ({ text, key: `${category}:${index}` }));
      }
      const picked = options[Math.floor(rng() * options.length) % options.length];
      restAnim.lastContextKey = picked.key;
      return picked.text;
    }

    function pickRestAnimation(rng) {
      if (findApproachingDogSide(300) !== 0) return 'scareDogs';
      const inFrostbite = biomeAt(player.x + player.w * 0.5).id === 'frostbite';
      const pool = [];
      let totalWeight = 0;
      for (const def of REST_ANIMATIONS) {
        if (def.contextual) continue;
        if (restAnim.recent.includes(def.id)) continue;
        let weight = 1;
        if (def.id === 'slipIce') {
          weight = player.onIce ? 6 : (inFrostbite ? 2.2 : 1);
        }
        pool.push({ id: def.id, weight });
        totalWeight += weight;
      }
      if (pool.length === 0) return REST_ANIMATIONS[0].id;
      let roll = rng() * totalWeight;
      for (const entry of pool) {
        roll -= entry.weight;
        if (roll <= 0) return entry.id;
      }
      return pool[pool.length - 1].id;
    }

    function pickGeneralQuip(rng, preferred = null) {
      if (preferred && preferred !== restAnim.lastQuip && rng() < 0.48) {
        restAnim.lastQuip = preferred;
        return preferred;
      }
      const choices = REST_GENERAL_QUIPS.filter(q => q !== restAnim.lastQuip);
      const list = choices.length > 0 ? choices : REST_GENERAL_QUIPS;
      const picked = list[Math.floor(rng() * list.length) % list.length];
      restAnim.lastQuip = picked;
      return picked;
    }

    function queueRestBubble(carrier, text, delay = 0.2, duration = 2.25) {
      restBubbles.push({
        carrier,
        // Legacy quips stay English in the data and the dictionary translates
        // them; contextual quips arrive already localised from i18n.js (the
        // English originals are not dictionary keys, so they pass through).
        text: translateEnglish(text),
        delay,
        age: 0,
        duration,
        accent: getCarrierStyle(carrier).jacket
      });
      restAnim.hadBubble = true;
    }

    function startRestAnimation(forcedId = null, opts = null) {
      const rng = restAnim.rng || Math.random;
      const validForced = forcedId && REST_ANIMATIONS.some(a => a.id === forcedId) ? forcedId : null;
      const id = validForced || pickRestAnimation(rng);

      restAnim.active = true;
      restAnim.forced = Boolean(validForced && !(opts && opts.fromInterrupt));
      restAnim.id = id;
      restAnim.elapsed = 0;
      restAnim.duration = Math.max(0.25, player.restTimer > 0 ? player.restTimer : REST_DURATION);
      restAnim.actor = id === 'shooBird' ? 1 : (id === 'peekBranches' ? 0 : (rng() < 0.5 ? 0 : 1));
      restAnim.dir = rng() < 0.5 ? -1 : 1;
      restAnim.dogSide = (opts && opts.dogSide) || findApproachingDogSide(340) || 1;
      restAnim.needleSpot = ['sleeve', 'hat', 'mouth'][Math.floor(rng() * 3) % 3];
      restAnim.device = rng() < 0.5 ? 'watch' : 'phone';
      restAnim.birdKind = rng() < 0.5 ? 'pigeon' : 'crow';
      restAnim.shareAccepted = rng() < 0.5;
      restAnim.rpsWinner = rng() < 0.5 ? 0 : 1;
      const pairs = [['rock', 'scissors'], ['paper', 'rock'], ['scissors', 'paper']];
      restAnim.rpsPair = pairs[Math.floor(rng() * pairs.length) % pairs.length];
      restAnim.fired = {};
      restAnim.hadBubble = false;

      if (!validForced && id !== 'scareDogs') {
        restAnim.recent.push(id);
        if (restAnim.recent.length > 3) restAnim.recent.shift();
      }

      // Drop any stale bubbles from an older rest before queuing fresh lines.
      restBubbles = [];

      const actor = restAnim.actor;
      const other = 1 - actor;

      // Snapshot the situation for this rest. A warden closing in (or, usually,
      // a badly stripped tree) is too pointed to leave to chance, so it
      // pre-empts the animation's usual line while the motion still plays —
      // except scareDogs, where the dog is the more immediate problem.
      // Biome quips wait for the occasional-bubble path below so signature
      // lines and the general quips keep their share of rests.
      restAnim.contextCategory = restContextCategory();
      restAnim.wardenSide = findNearbyWardenSide(REST_WARDEN_NEARBY_DIST);
      let contextHandled = false;
      if (restAnim.contextCategory === 'warden' && id !== 'scareDogs') {
        const text = pickContextualQuip(rng, 'warden');
        if (text) {
          queueRestBubble(restAnim.wardenSide < 0 ? 0 : 1, text, 0.14, 2.3);
          contextHandled = true;
        }
      } else if (restAnim.contextCategory === 'lowFullness' && rng() < 0.65) {
        const text = pickContextualQuip(rng, 'lowFullness');
        if (text) {
          queueRestBubble(actor, text, 0.16, 2.3);
          contextHandled = true;
        }
      }

      if (!contextHandled) switch (id) {
        case 'quickStretch':
          queueRestBubble(actor, 'I just heard something pop.', 0.36, 1.95);
          queueRestBubble(other, "You're taking the couch tonight.", 1.12, 2.2);
          break;
        case 'branchSmack':
          queueRestBubble(actor, 'Hey! Watch the foliage.', 0.36, 2.2);
          break;
        case 'peekBranches':
          queueRestBubble(1, 'Is the top bent, or is it just me?', 0.30, 2.3);
          break;
        case 'rockPaperScissors':
          queueRestBubble(1 - restAnim.rpsWinner, 'Best two out of three?', 0.86, 2.15);
          break;
        case 'shooBird':
          queueRestBubble(1, "It's *not* yours yet!", 0.44, 2.2);
          break;
        case 'checkWatchPhone':
          queueRestBubble(actor, "We've been walking for ten minutes. Feels like an hour.", 0.24, 2.75);
          break;
        case 'slipIce':
          queueRestBubble(actor, 'Whoa, whoa—got it!', 0.22, 1.85);
          queueRestBubble(other, 'My heart just stopped.', 1.02, 2.15);
          break;
        case 'complainHeavy':
          queueRestBubble(actor, pickGeneralQuip(rng, "You said it wasn't that heavy."), 0.18, 2.35);
          break;
        case 'scareDogs': {
          const speaker = restAnim.dogSide < 0 ? 0 : 1;
          const line = REST_SHOO_DOG_LINES[Math.floor(rng() * REST_SHOO_DOG_LINES.length) % REST_SHOO_DOG_LINES.length];
          queueRestBubble(speaker, line, 0.06, 1.45);
          break;
        }
        default: {
          if (rng() < 0.45) {
            const coldIds = id === 'rubHands' || id === 'adjustGloves' || id === 'blowHandsStamp' || id === 'pullScarf';
            const speaker = rng() < 0.5 ? actor : other;
            // Half the time the occasional bubble reacts to where the carriers
            // are (or how the tree looks); the rest of the time it stays with
            // the evergreen general quips, including the cold-hands favourite.
            const contextual = (restAnim.contextCategory && restAnim.contextCategory !== 'warden' && rng() < 0.5)
              ? pickContextualQuip(rng, restAnim.contextCategory)
              : null;
            queueRestBubble(speaker, contextual || pickGeneralQuip(rng, coldIds ? "I can't feel my fingers." : null), 0.26, 2.35);
          }
          break;
        }
      }
    }

    function endRestAnimation() {
      restAnim.active = false;
      restAnim.forced = false;
      restAnim.id = null;
      restAnim.fired = {};
    }

    function spawnRestPuff(x, y, vx, vy, size = 2.6, color = '#e0f2fe', life = 0.58) {
      particles.push({
        x, y, vx, vy,
        life,
        maxLife: life,
        color,
        size,
        grow: 4.5,
        gravity: -16,
        alpha: 0.72,
        isNeedle: false,
        rot: 0,
        vRot: 0
      });
    }

    function carrierCenterX(p, index) {
      return p.x + (index === 0 ? 11 : p.w - 21);
    }

    // One tiny white breath-puff drifting forward from a mouth. Reuses the
    // snow-puff particle shape (soft, growing, gently rising), so it reads as
    // cold air rather than a snow burst.
    function spawnBreathPuff(x, y, dir, size = 2.4) {
      spawnRestPuff(x, y, dir * 16, -18, size, '#f8fafc', 0.55);
    }

    // Both carriers breathe out together, and so does the pal trotting behind
    // them — a little exhale cloud that sells the cold during the 1.5s rest.
    function spawnPartyBreathPuffs() {
      const footY = player.y + player.h;
      spawnBreathPuff(carrierCenterX(player, 0) + 8, footY - 38, 1, 2.5);
      spawnBreathPuff(carrierCenterX(player, 1) - 8, footY - 38, -1, 2.5);
      if (typeof companion !== 'undefined' && companion) {
        const dir = companion.dir < 0 ? -1 : 1;
        spawnBreathPuff(companion.x + dir * 13, companion.y - 20, dir, 1.8);
      }
    }

    // Hard landings get the same startled exhale. Returns whether puffs were
    // spawned so callers (and tests) can tell a thump from a gentle touchdown.
    function spawnHardLandingBreathPuffs(impactVy) {
      if (!(impactVy >= HARD_LANDING_VY)) return false;
      spawnPartyBreathPuffs();
      return true;
    }

    function updateRestAnimations(dt) {
      for (let i = restBubbles.length - 1; i >= 0; i--) {
        const b = restBubbles[i];
        b.age += dt;
        if (b.age >= b.delay + b.duration) restBubbles.splice(i, 1);
      }

      if (!restAnim.active || !player.isResting) return;

      restAnim.elapsed += dt;
      const t = clamp01(restAnim.elapsed / restAnim.duration);

      // Reactively switch to waving off an approaching dog that charges in mid-rest.
      const nearDog = findApproachingDogSide(235);
      if (restAnim.id === 'scareDogs') {
        if (nearDog !== 0) restAnim.dogSide = nearDog;
      } else if (!restAnim.forced && nearDog !== 0) {
        startRestAnimation('scareDogs', { dogSide: nearDog, fromInterrupt: true });
        return;
      }

      const once = (key, threshold, fn) => {
        if (t >= threshold && !restAnim.fired[key]) {
          restAnim.fired[key] = true;
          fn();
        }
      };

      const footY = player.y + player.h;
      const aIdx = restAnim.actor;
      const oIdx = 1 - aIdx;
      const ax = carrierCenterX(player, aIdx);
      const ox = carrierCenterX(player, oIdx);
      const aFace = aIdx === 0 ? 1 : -1;
      const oFace = -aFace;

      // Steady breathing underneath every gag: roughly three shared exhales
      // across the 1.5s pause from both carriers and the pal.
      once('breath1', 0.16, () => spawnPartyBreathPuffs());
      once('breath2', 0.50, () => spawnPartyBreathPuffs());
      once('breath3', 0.84, () => spawnPartyBreathPuffs());

      switch (restAnim.id) {
        case 'drinkThermos':
          once('s1', 0.24, () => spawnRestPuff(ax + aFace * 7, footY - 37, aFace * 8, -22, 2.2, '#f8fafc', 0.55));
          once('s2', 0.48, () => spawnRestPuff(ax + aFace * 7, footY - 38, aFace * 10, -24, 2.4, '#f8fafc', 0.55));
          once('s3', 0.78, () => spawnRestPuff(ax + aFace * 8, footY - 35, aFace * 18, -14, 2.8, '#e0f2fe', 0.6));
          break;
        case 'shakeSnow':
          once('a1', 0.16, () => { sfx.sfxRestPuff(); spawnParticles(ax, footY - 30, 8, '#f8fafc', 95, false); });
          once('a2', 0.34, () => spawnParticles(ax, footY - 30, 6, '#e2e8f0', 85, false));
          once('o1', 0.38, () => spawnParticles(ox, footY - 30, 8, '#f8fafc', 95, false));
          once('o2', 0.56, () => spawnParticles(ox, footY - 30, 6, '#e2e8f0', 85, false));
          break;
        case 'straightenTree':
          once('n1', 0.25, () => { sfx.sfxRestPuff(); spawnParticles(player.x + player.w * 0.5, footY - 18, 3, '#22c55e', 75, true); });
          once('n2', 0.56, () => spawnParticles(player.x + player.w * 0.5, footY - 18, 3, '#16a34a', 75, true));
          break;
        case 'complainHeavy':
          once('thud', 0.08, () => spawnParticles(player.x + player.w * 0.5, footY - 4, 5, '#f1f5f9', 65, false));
          break;
        case 'scareDogs':
          once('st1', 0.24, () => { sfx.sfxRestPuff(); spawnParticles(ax, footY - 2, 4, '#f1f5f9', 65, false); });
          once('st2', 0.62, () => spawnParticles(ox, footY - 2, 4, '#f1f5f9', 65, false));
          break;
        case 'blowHandsStamp':
          once('b1', 0.20, () => {
            sfx.sfxRestPuff();
            spawnRestPuff(ax + aFace * 9, footY - 34, aFace * 24, -12, 2.8, '#e0f2fe', 0.62);
            spawnRestPuff(ox + oFace * 9, footY - 34, oFace * 22, -10, 2.6, '#e0f2fe', 0.62);
          });
          once('b2', 0.62, () => {
            spawnRestPuff(ax + aFace * 9, footY - 34, aFace * 26, -12, 3.0, '#e0f2fe', 0.62);
            spawnRestPuff(ox + oFace * 9, footY - 34, oFace * 24, -10, 2.8, '#e0f2fe', 0.62);
          });
          once('f1', 0.30, () => spawnParticles(ax, footY - 2, 2, '#f8fafc', 45, false));
          once('f2', 0.72, () => spawnParticles(ox, footY - 2, 2, '#f8fafc', 45, false));
          break;
        case 'pullScarf':
          once('sh', 0.20, () => sfx.sfxRestPuff());
          break;
        case 'quickStretch':
          once('pop', 0.42, () => {
            sfx.sfxRestPop();
            spawnParticles(ax - aFace * 8, footY - 22, 5, '#fde047', 90, false);
          });
          break;
        case 'pickNeedle':
          once('flick', 0.66, () => {
            sfx.sfxRestPop();
            particles.push({
              x: ax + aFace * 11,
              y: footY - 32,
              vx: aFace * 135,
              vy: -130,
              life: 0.65,
              maxLife: 0.65,
              color: '#22c55e',
              size: 5,
              isNeedle: true,
              rot: 0.2,
              vRot: aFace * 14
            });
          });
          break;
        case 'branchSmack':
          once('slap', 0.28, () => {
            sfx.sfxRestBranchSlap();
            spawnParticles(ax + aFace * 4, footY - 34, 6, '#16a34a', 110, true);
          });
          break;
        case 'rockPaperScissors':
          once('shoot', 0.58, () => {
            sfx.sfxRestRpsShoot();
            spawnParticles(player.x + player.w * 0.5, footY - 30, 5, '#fde047', 85, false);
          });
          break;
        case 'shareThermos':
          once('st1', 0.18, () => spawnRestPuff(ax + aFace * 7, footY - 36, aFace * 10, -20, 2.1, '#f8fafc', 0.52));
          once('st2', 0.48, () => spawnRestPuff(ax + aFace * 13, footY - 30, aFace * 8, -20, 2.0, '#f8fafc', 0.50));
          once('st3', 0.86, () => {
            const tx = restAnim.shareAccepted ? ox + oFace * 7 : ax + aFace * 7;
            const tf = restAnim.shareAccepted ? oFace : aFace;
            spawnRestPuff(tx, footY - 36, tf * 10, -20, 2.1, '#f8fafc', 0.52);
          });
          break;
        case 'passMitten': {
          const midX = lerp(ax, ox, 0.62);
          once('drop', 0.24, () => spawnParticles(midX, footY - 2, 3, '#f8fafc', 50, false));
          once('kick', 0.60, () => { sfx.sfxRestPuff(); spawnParticles(midX, footY - 2, 5, '#e2e8f0', 80, false); });
          break;
        }
        case 'shooBird': {
          const tipX = player.x + player.w - 8;
          const feather = restAnim.birdKind === 'crow' ? '#334155' : '#cbd5e1';
          once('caw', 0.38, () => sfx.sfxRestBird());
          once('shoo', 0.58, () => { sfx.sfxRestPuff(); spawnParticles(tipX, footY - 28, 3, feather, 85, false); });
          break;
        }
        case 'checkWatchPhone':
          if (restAnim.device === 'watch') {
            once('w1', 0.36, () => sfx.sfxRestWatch());
            once('w2', 0.62, () => sfx.sfxRestWatch());
          }
          break;
        case 'slipIce':
          once('sk1', 0.18, () => { sfx.sfxRestSlip(); spawnParticles(ax, footY - 2, 6, '#bae6fd', 110, false); });
          once('sk2', 0.38, () => spawnParticles(ax, footY - 2, 5, '#f0f9ff', 100, false));
          once('sigh', 0.76, () => {
            spawnRestPuff(ax + aFace * 7, footY - 33, aFace * 18, -14, 3.0, '#e0f2fe', 0.68);
            spawnRestPuff(ox + oFace * 7, footY - 33, oFace * 15, -12, 2.5, '#e0f2fe', 0.62);
          });
          break;
      }
    }

    function makeBasePose(index) {
      const style = getCarrierStyle(index);
      return {
        facing: index === 0 ? 1 : -1,
        scarfColor: style.scarf,
        gloveColor: style.glove,
        offsetX: 0,
        offsetY: 0,
        crouch: 6,
        lean: 0,
        shiverX: 0,
        headTilt: 0,
        headOffsetY: 0,
        lookX: 0,
        lookY: 0,
        expression: 'normal',
        scarfHigh: 0,
        hatLift: 0,
        slump: 0,
        leftFootX: 0,
        leftFootY: 0,
        rightFootX: 0,
        rightFootY: 0,
        useWalkLegs: false,
        frontHand: { x: 8, y: 10 },
        backHand: { x: 4, y: 11 },
        hideFrontGlove: false,
        prop: null,
        watchGlint: 0,
        snowOnShoulders: 0,
        sweatDrop: false,
        angerMark: false,
        impactFlash: 0,
        popFlash: 0,
        shooLines: 0,
        rubLines: 0
      };
    }

    function evaluateRestFrame(p) {
      const t = clamp01(restAnim.elapsed / restAnim.duration);
      const poses = [makeBasePose(0), makeBasePose(1)];
      const tree = {
        bob: 11,
        shiftX: 0,
        shiftY: 0,
        angle: 0,
        showNetting: 0,
        tipDroop: 0
      };
      const shared = {
        tossedThermos: null,
        mitten: null,
        bird: null,
        branchWhip: null,
        silentDots: 0,
        iceSkid: null
      };

      const aIdx = restAnim.actor;
      const oIdx = 1 - aIdx;
      const a = poses[aIdx];
      const o = poses[oIdx];
      const aFace = aIdx === 0 ? 1 : -1;
      const oFace = -aFace;
      const footY = p.y + p.h;
      const ax = carrierCenterX(p, aIdx);
      const ox = carrierCenterX(p, oIdx);

      // Gentle breathing idle on both carriers before applying the specific gag.
      const breath = Math.sin(t * Math.PI * 4) * 0.6;
      a.crouch = 5 + breath;
      o.crouch = 6 - breath * 0.7;

      switch (restAnim.id) {
        case 'rubHands': {
          for (const [idx, cp] of poses.entries()) {
            const w = Math.sin(t * 32 + idx * 1.4);
            const rub = pulse(t, 0.06, 0.18, 0.96);
            cp.crouch = 3;
            cp.lean = (idx === 0 ? 1 : -1) * 0.11 * rub;
            cp.shiverX = Math.sin(t * 48 + idx) * 0.6;
            cp.expression = 'sigh';
            cp.lookY = 0.4;
            cp.frontHand = { x: 10 + w * 0.9, y: -1 + w * 2.2 };
            cp.backHand = { x: 8 - w * 0.9, y: -1 - w * 2.2 };
            cp.rubLines = rub;
          }
          break;
        }
        case 'drinkThermos': {
          const raise = pulse(t, 0.05, 0.22, 0.88);
          const sip = pulse(t, 0.22, 0.36, 0.74);
          a.crouch = 2;
          a.lean = -aFace * 0.12 * sip;
          a.headTilt = -aFace * 0.32 * sip;
          a.expression = sip > 0.3 ? 'sip' : (t > 0.76 ? 'happy' : 'normal');
          a.frontHand = { x: lerp(8, 8, raise), y: lerp(8, -7, sip) };
          a.backHand = { x: -3, y: 9 };
          a.prop = sip > 0.25 ? 'thermosDrink' : (raise > 0.1 ? 'thermos' : null);
          o.crouch = 7;
          o.expression = 'sigh';
          o.slump = 0.3;
          break;
        }
        case 'adjustGloves': {
          const tug = Math.sin(t * 28) * pulse(t, 0.10, 0.24, 0.62);
          const flex = Math.sin(t * 24) * pulse(t, 0.62, 0.76, 0.94);
          a.crouch = 3;
          a.lean = aFace * 0.09;
          a.headTilt = aFace * 0.18;
          a.lookY = 0.65;
          a.backHand = { x: 10, y: 0 - flex * 1.5 };
          a.frontHand = { x: 7 + tug * 2.8, y: 1 + Math.abs(flex) * 1.5 };
          o.crouch = 6;
          o.lookX = 0.7;
          o.frontHand = { x: 2, y: 5 };
          o.backHand = { x: 5, y: 5 };
          break;
        }
        case 'shakeSnow': {
          const applyShake = (cp, face, start, end) => {
            const u = band(t, start, end);
            const active = pulse(t, start, (start + end) * 0.5, end);
            const shimmy = Math.sin(t * 58) * active;
            cp.crouch = 3 - active * 2;
            cp.snowOnShoulders = clamp01(1 - u * 1.35);
            cp.shiverX = shimmy * 2.4;
            cp.lean = shimmy * 0.18;
            cp.headTilt = -shimmy * 0.14;
            cp.expression = active > 0.25 ? 'grimace' : 'normal';
            cp.frontHand = { x: lerp(8, 12, active), y: lerp(8, 1 - Math.abs(shimmy) * 3, active) };
            cp.backHand = { x: lerp(4, -7, active), y: lerp(9, 1 - Math.abs(shimmy) * 3, active) };
          };
          applyShake(a, aFace, 0.08, 0.60);
          applyShake(o, oFace, 0.28, 0.84);
          break;
        }
        case 'straightenTree': {
          const settle = smoothBand(t, 0.14, 0.76);
          const nudge = Math.sin(t * 20) * pulse(t, 0.12, 0.44, 0.78) * 0.05;
          const nod = pulse(t, 0.80, 0.89, 0.98);
          tree.bob = 9.5;
          tree.angle = (1 - settle) * 0.12 * restAnim.dir + nudge;
          tree.shiftX = Math.sin(t * 20) * pulse(t, 0.14, 0.42, 0.76) * 2.2;
          for (const [idx, cp] of poses.entries()) {
            const face = idx === 0 ? 1 : -1;
            const push = Math.sin(t * 20 + idx * Math.PI) * pulse(t, 0.14, 0.42, 0.76);
            cp.crouch = lerp(7, 3, smoothBand(t, 0.72, 0.88));
            cp.lean = face * (0.14 * (1 - settle) + push * 0.08);
            cp.headTilt = face * 0.22 * nod;
            cp.expression = t > 0.78 ? 'happy' : 'normal';
            if (t < 0.76) {
              cp.frontHand = { x: 11 + push * 2.5, y: 7 };
              cp.backHand = { x: 8 + push * 2, y: 9 };
            } else {
              cp.frontHand = { x: -2, y: 8 };
              cp.backHand = { x: -5, y: 8 };
            }
          }
          break;
        }
        case 'complainHeavy': {
          const thud = Math.sin(t * 36) * Math.max(0, 1 - t * 4.5);
          tree.bob = 11.5 - Math.abs(thud) * 2;
          const wipe = pulse(t, 0.08, 0.20, 0.36);
          const throwUp = pulse(t, 0.34, 0.56, 0.94);
          a.crouch = lerp(7, 2, throwUp);
          a.lean = -aFace * 0.14 * throwUp;
          a.slump = 0.45 * (1 - throwUp);
          a.expression = throwUp > 0.3 ? 'shout' : 'grimace';
          a.sweatDrop = true;
          if (wipe > 0.2 && t < 0.35) {
            a.frontHand = { x: 7 + Math.sin(t * 40) * 2, y: -12 };
            a.backHand = { x: 5, y: 10 };
          } else {
            a.frontHand = { x: lerp(8, 14, throwUp), y: lerp(9, -6, throwUp) };
            a.backHand = { x: lerp(4, -9, throwUp), y: lerp(10, -2, throwUp) };
          }
          o.crouch = 9;
          o.slump = 0.75;
          o.lean = oFace * 0.16;
          o.expression = 'sigh';
          o.sweatDrop = true;
          o.frontHand = { x: 8, y: 11 };
          o.backHand = { x: 4, y: 11 };
          break;
        }
        case 'annoyedLook': {
          const lock = pulse(t, 0.12, 0.28, 0.88);
          for (const [idx, cp] of poses.entries()) {
            const face = idx === 0 ? 1 : -1;
            cp.crouch = lerp(6, 2, lock);
            cp.lean = -face * 0.07 * lock;
            cp.headTilt = -face * 0.10 * lock;
            cp.lookX = lock;
            cp.expression = lock > 0.2 ? 'annoyed' : 'normal';
            cp.frontHand = { x: lerp(8, 3, lock), y: lerp(9, 4, lock) };
            cp.backHand = { x: lerp(4, 6, lock), y: lerp(10, 5, lock) };
            if (idx === aIdx && t > 0.54 && t < 0.82) cp.angerMark = true;
          }
          shared.silentDots = pulse(t, 0.30, 0.52, 0.80);
          break;
        }
        case 'scareDogs': {
          const side = restAnim.dogSide >= 0 ? 1 : -1;
          const wave = Math.sin(t * 34);
          const stampA = pulse(t, 0.16, 0.24, 0.34);
          const stampO = pulse(t, 0.54, 0.62, 0.72);
          tree.bob = 11.5;
          for (const [idx, cp] of poses.entries()) {
            const st = idx === aIdx ? stampA : stampO;
            cp.facing = side;
            cp.crouch = st > 0.2 ? 3 : 0;
            cp.lean = side * (0.16 + Math.abs(wave) * 0.05);
            cp.expression = 'shout';
            cp.frontHand = { x: 11 + wave * 3, y: -15 - Math.abs(wave) * 3 };
            cp.backHand = { x: -9 - wave * 3, y: -13 - Math.abs(wave) * 2 };
            if (side > 0) cp.rightFootY = -5 * st;
            else cp.leftFootY = -5 * st;
            cp.shooLines = (idx === (side < 0 ? 0 : 1)) ? (0.65 + 0.35 * Math.abs(wave)) : 0.35;
          }
          break;
        }
        case 'blowHandsStamp': {
          for (const [idx, cp] of poses.entries()) {
            const face = idx === 0 ? 1 : -1;
            const hop = Math.sin(t * 26 + idx * Math.PI);
            const blow = pulse(t, 0.14, 0.22, 0.38) + pulse(t, 0.56, 0.64, 0.80);
            cp.crouch = 2;
            cp.lean = face * (0.16 + blow * 0.06);
            cp.headTilt = face * 0.14;
            cp.expression = blow > 0.3 ? 'blow' : 'sigh';
            cp.frontHand = { x: 9, y: -6 };
            cp.backHand = { x: 7, y: -6 };
            cp.leftFootY = hop > 0 ? -hop * 5 : 0;
            cp.rightFootY = hop < 0 ? hop * 5 : 0;
          }
          break;
        }
        case 'pullScarf': {
          const pull = smoothBand(t, 0.14, 0.56);
          const shiver = Math.max(0, 1 - t * 1.45);
          a.crouch = 3;
          a.slump = 0.45 * pull;
          a.shiverX = Math.sin(t * 54) * 1.6 * shiver;
          a.scarfHigh = pull;
          a.headOffsetY = 2.4 * pull;
          a.expression = shiver > 0.4 ? 'grimace' : 'normal';
          const handsUp = pulse(t, 0.08, 0.36, 0.78);
          a.frontHand = { x: lerp(7, 5, handsUp), y: lerp(8, -5, handsUp) };
          a.backHand = { x: lerp(4, 1, handsUp), y: lerp(9, -4, handsUp) };

          // Partner shivers and tugs hat brim snug.
          const tugHat = pulse(t, 0.22, 0.48, 0.82);
          o.crouch = 4;
          o.slump = 0.35 * tugHat;
          o.shiverX = Math.sin(t * 50 + 2) * 1.4 * shiver;
          o.scarfHigh = 0.55 * pull;
          o.hatLift = Math.sin(t * 24) * 1.1 * tugHat + 0.8 * tugHat;
          o.frontHand = { x: lerp(7, 6, tugHat), y: lerp(9, -13, tugHat) };
          o.backHand = { x: lerp(4, -5, tugHat), y: lerp(9, -12, tugHat) };
          break;
        }
        case 'quickStretch': {
          const arch = pulse(t, 0.14, 0.44, 0.78);
          const rub = Math.sin(t * 32) * arch;
          a.crouch = lerp(6, 0, arch);
          a.lean = -aFace * 0.26 * arch;
          a.headTilt = -aFace * 0.22 * arch;
          a.expression = (t > 0.38 && t < 0.68) ? 'grimace' : (t >= 0.68 ? 'relieved' : 'normal');
          a.sweatDrop = t > 0.40 && t < 0.74;
          a.backHand = { x: 7, y: 10 }; // Keeps one hand near tree/hip
          a.frontHand = { x: lerp(7, -8, arch), y: lerp(9, 8 + rub * 1.8, arch) };
          a.popFlash = pulse(t, 0.39, 0.44, 0.56);

          o.crouch = 6;
          o.lookX = smoothBand(t, 0.34, 0.50);
          o.expression = t > 0.60 ? 'annoyed' : 'normal';
          break;
        }
        case 'pickNeedle': {
          const reach = pulse(t, 0.14, 0.38, 0.66);
          const flick = pulse(t, 0.62, 0.70, 0.84);
          a.crouch = 3;
          a.expression = t < 0.66 ? 'annoyed' : 'relieved';
          let target = { x: 9, y: 1 };
          if (restAnim.needleSpot === 'hat') {
            target = { x: 4, y: -17 };
            a.lookY = -0.8 * reach;
            a.headTilt = -aFace * 0.15 * reach;
          } else if (restAnim.needleSpot === 'mouth') {
            target = { x: 8, y: -6 };
            a.expression = t < 0.58 ? 'grimace' : 'relieved';
          } else {
            a.backHand = { x: lerp(4, 11, reach), y: lerp(9, 1, reach) };
            a.lookY = 0.65 * reach;
            a.headTilt = aFace * 0.18 * reach;
          }
          a.frontHand = flick > 0.1
            ? { x: lerp(target.x, 16, flick), y: lerp(target.y, -9, flick) }
            : { x: lerp(8, target.x, reach), y: lerp(9, target.y, reach) };
          if (t >= 0.44 && t < 0.66) a.prop = 'needle';
          break;
        }
        case 'branchSmack': {
          const shift = pulse(t, 0.06, 0.24, 0.42);
          const whip = pulse(t, 0.20, 0.29, 0.58);
          const pushBack = pulse(t, 0.54, 0.70, 0.88);
          tree.bob = 9;
          tree.angle = (aIdx === 0 ? 1 : -1) * (shift * 0.11 - pushBack * 0.05);
          const whipAmt = Math.max(0, whip - pushBack * 0.75);
          if (whipAmt > 0.04) {
            shared.branchWhip = {
              amount: whipAmt,
              side: aIdx === 0 ? -1 : 1,
              originX: p.x + p.w * 0.5,
              originY: p.y + 24 + tree.bob,
              leafy: p.treeFullness > 12
            };
          }

          const recoil = pulse(t, 0.26, 0.34, 0.50);
          a.crouch = 3;
          a.lean = -aFace * 0.24 * recoil + aFace * 0.10 * pushBack;
          a.headTilt = -aFace * 0.20 * recoil;
          a.impactFlash = pulse(t, 0.26, 0.30, 0.42);
          if (t >= 0.26 && t < 0.46) {
            a.expression = 'shock';
            a.frontHand = { x: 4, y: -11 };
          } else if (t >= 0.46 && t < 0.94) {
            a.expression = 'glare';
            a.angerMark = t < 0.86;
            a.lookX = 1;
            a.frontHand = { x: lerp(8, 15, pushBack), y: lerp(6, -1, pushBack) };
          }

          o.crouch = lerp(5, 7, smoothBand(t, 0.34, 0.52));
          o.offsetY = -3 * shift;
          o.slump = smoothBand(t, 0.34, 0.52) * 0.5;
          o.sweatDrop = t > 0.38 && t < 0.90;
          o.expression = t > 0.36 ? 'grimace' : 'normal';
          break;
        }
        case 'peekBranches': {
          // Rear carrier (0) crouches to check trunk/netting; front carrier (1) eyes the tree tip.
          const inspect = pulse(t, 0.08, 0.24, 0.90);
          tree.bob = 9.5;
          tree.showNetting = inspect;
          tree.tipDroop = 5.5 * inspect;

          const rear = poses[0];
          rear.crouch = lerp(6, 10, inspect);
          rear.lean = 0.28 * inspect;
          rear.headOffsetY = 2 * inspect;
          rear.lookY = 0.65 * inspect;
          rear.frontHand = { x: lerp(8, 14, inspect), y: lerp(9, 4, inspect) };
          rear.backHand = { x: 8, y: 10 };

          const front = poses[1];
          front.facing = t >= 0.12 && t < 0.90 ? 1 : -1;
          front.crouch = lerp(6, 2, inspect);
          front.lean = -0.14 * inspect;
          front.headTilt = Math.sin(t * 14) * 0.24 * inspect;
          front.lookY = 0.15 * inspect;
          front.lookX = 0.75 * inspect;
          front.expression = 'annoyed';
          front.frontHand = { x: 6, y: -4 };
          front.backHand = { x: -3, y: 9 };
          break;
        }
        case 'rockPaperScissors': {
          const stepIn = pulse(t, 0.02, 0.14, 0.96);
          const pumpPhase = t >= 0.08 && t < 0.58;
          const pump = pumpPhase ? Math.abs(Math.sin(((t - 0.08) / 0.50) * Math.PI * 3)) : 0;
          const revealed = t >= 0.58;
          const after = smoothBand(t, 0.64, 0.80);
          for (const [idx, cp] of poses.entries()) {
            const face = idx === 0 ? 1 : -1;
            const isWin = idx === restAnim.rpsWinner;
            const move = isWin ? restAnim.rpsPair[0] : restAnim.rpsPair[1];
            cp.offsetX = face * 5 * stepIn;
            cp.crouch = 2;
            cp.lean = face * 0.08 * stepIn;
            cp.backHand = { x: -3, y: 9 };
            if (!revealed) {
              cp.frontHand = { x: 11, y: 2 - pump * 7 };
              cp.expression = 'normal';
            } else {
              cp.prop = move === 'rock' ? 'rpsRock' : (move === 'paper' ? 'rpsPaper' : 'rpsScissors');
              if (isWin) {
                const cheer = pulse(t, 0.66, 0.78, 0.95);
                cp.frontHand = { x: lerp(13, 10, cheer), y: lerp(1, -13, cheer) };
                cp.expression = 'happy';
              } else {
                cp.frontHand = { x: lerp(13, 7, after), y: lerp(1, 10, after) };
                cp.slump = after;
                cp.crouch = lerp(2, 8, after);
                cp.headTilt = face * 0.24 * after;
                cp.expression = 'sigh';
              }
            }
          }
          break;
        }
        case 'shareThermos': {
          const sipA = pulse(t, 0.04, 0.16, 0.36);
          const offer = smoothBand(t, 0.36, 0.52) * (1 - smoothBand(t, 0.66, 0.80));
          a.crouch = 2;
          if (t < 0.36) {
            a.headTilt = -aFace * 0.26 * sipA;
            a.frontHand = { x: 8, y: lerp(6, -7, sipA) };
            a.prop = 'thermosDrink';
            a.expression = 'sip';
          } else if (t < 0.62 || !restAnim.shareAccepted) {
            const extraSip = !restAnim.shareAccepted ? pulse(t, 0.76, 0.86, 0.98) : 0;
            a.lean = aFace * 0.14 * (1 - extraSip);
            a.frontHand = extraSip > 0.2
              ? { x: 8, y: lerp(1, -7, extraSip) }
              : { x: lerp(10, 15, offer), y: 0 };
            a.prop = extraSip > 0.3 ? 'thermosDrink' : 'thermos';
            a.expression = extraSip > 0.3 ? 'sip' : 'normal';
          } else {
            a.frontHand = { x: 10, y: 6 };
            a.expression = 'happy';
          }

          o.crouch = 3;
          if (restAnim.shareAccepted) {
            const reach = smoothBand(t, 0.44, 0.62);
            const sipO = pulse(t, 0.82, 0.90, 1.0);
            o.lean = oFace * 0.12 * reach * (1 - sipO);
            o.headTilt = -oFace * 0.24 * sipO;
            o.expression = sipO > 0.25 ? 'sip' : (reach > 0.4 ? 'happy' : 'normal');
            o.frontHand = sipO > 0.2
              ? { x: 8, y: lerp(0, -7, sipO) }
              : { x: lerp(7, 15, reach), y: lerp(9, 0, reach) };
            if (t >= 0.78) o.prop = sipO > 0.25 ? 'thermosDrink' : 'thermos';
            if (t >= 0.62 && t < 0.78) {
              const u = band(t, 0.62, 0.78);
              shared.tossedThermos = {
                x: lerp(ax + aFace * 15, ox + oFace * 15, u),
                y: footY - 30 - Math.sin(u * Math.PI) * 14,
                rot: u * Math.PI * 2 * aFace
              };
            }
          } else {
            const shake = pulse(t, 0.42, 0.60, 0.84);
            o.shiverX = Math.sin(t * 44) * 1.9 * shake;
            o.lookX = Math.sin(t * 30) * shake;
            o.frontHand = { x: lerp(7, 11, shake), y: lerp(9, -4 + Math.sin(t * 28) * 1.8 * shake, shake) };
            o.expression = 'normal';
          }
          break;
        }
        case 'passMitten': {
          // Awkwardly brace tree while kicking the dropped mitten back across the snow.
          tree.bob = 8;
          const midX = lerp(ax, ox, 0.62);
          const homeX = ax + aFace * 9;
          const kick = pulse(t, 0.50, 0.61, 0.74);
          const scoop = pulse(t, 0.84, 0.91, 0.99);
          tree.angle = (oIdx === 0 ? 1 : -1) * 0.08 * kick + Math.sin(t * 22) * 0.025 * kick;

          a.hideFrontGlove = t >= 0.04 && t < 0.93;
          a.crouch = lerp(4, 9, scoop);
          a.lean = aFace * (0.08 + 0.18 * scoop);
          a.lookY = t < 0.92 ? 0.75 : 0;
          a.expression = t < 0.34 ? 'shock' : (t > 0.86 ? 'relieved' : 'normal');
          a.backHand = { x: 8, y: 9 };
          a.frontHand = scoop > 0.2 ? { x: 9, y: lerp(2, 16, scoop) } : { x: 10, y: 1 };

          o.crouch = 3;
          o.lean = -oFace * 0.16 * kick;
          o.sweatDrop = kick > 0.2;
          o.expression = kick > 0.25 ? 'grimace' : 'normal';
          o.backHand = { x: 8, y: 8 };
          o.frontHand = { x: -6 * kick + 4, y: 6 - 5 * kick };
          if (oFace < 0) {
            o.leftFootX = -10 * kick;
            o.leftFootY = -3 * kick;
          } else {
            o.rightFootX = 10 * kick;
            o.rightFootY = -3 * kick;
          }

          if (t >= 0.04 && t < 0.93) {
            let mx = midX;
            let my = footY - 3;
            let rot = 0.2;
            if (t < 0.24) {
              const u = band(t, 0.04, 0.24);
              mx = lerp(ax + aFace * 9, midX, u);
              my = lerp(footY - 26, footY - 3, u * u) - Math.sin(u * Math.PI) * 4;
              rot = u * 2.4 * aFace;
            } else if (t >= 0.60 && t < 0.88) {
              const u = band(t, 0.60, 0.88);
              mx = lerp(midX, homeX, u);
              my = footY - 3 - Math.sin(u * Math.PI) * 10;
              rot = -u * Math.PI * 2 * aFace;
            } else if (t >= 0.88) {
              const u = band(t, 0.88, 0.93);
              mx = homeX;
              my = lerp(footY - 3, footY - 14, u);
              rot = 0;
            }
            shared.mitten = { x: mx, y: my, rot, color: getCarrierStyle(aIdx).glove };
          }
          break;
        }
        case 'shooBird': {
          const front = poses[1];
          const rear = poses[0];
          const shoo = pulse(t, 0.42, 0.62, 0.88);
          const wave = Math.sin(t * 36);
          const tipX = p.x + p.w - 8;
          const tipY = p.y + 24 + tree.bob;
          const perched = pulse(t, 0.34, 0.46, 0.60);
          tree.tipDroop = 4.5 * perched;

          front.facing = t >= 0.30 && t < 0.94 ? 1 : -1;
          front.crouch = lerp(5, 1, shoo);
          front.lean = 0.14 * shoo;
          front.expression = shoo > 0.25 ? 'shout' : 'normal';
          front.frontHand = shoo > 0.1
            ? { x: 11 + wave * 3, y: -15 - Math.abs(wave) * 3 }
            : { x: 8, y: 9 };
          front.backHand = shoo > 0.1
            ? { x: -7 - wave * 2, y: -12 }
            : { x: 4, y: 10 };
          front.shooLines = shoo;

          rear.crouch = 5;
          rear.lookX = 0.9;
          rear.lookY = -0.3;

          let bx = tipX;
          let by = tipY - 8;
          let dir = -1;
          let alpha = 1;
          if (t < 0.38) {
            const u = smoothBand(t, 0, 0.38);
            bx = lerp(tipX + 70, tipX + 6, u);
            by = lerp(tipY - 58, tipY - 11, u) + Math.sin(u * Math.PI * 2) * 4;
            dir = -1;
            alpha = clamp01(u * 3);
          } else if (t < 0.58) {
            const u = band(t, 0.38, 0.58);
            bx = tipX + 6 + Math.sin(u * Math.PI * 3) * 1.5;
            by = tipY - 11 + tree.tipDroop - Math.abs(Math.sin(u * Math.PI * 4)) * 2;
            dir = -1;
          } else {
            const u = band(t, 0.58, 1.0);
            bx = lerp(tipX + 6, tipX + 96, u);
            by = lerp(tipY - 11, tipY - 76, u * u * 0.7 + u * 0.3);
            dir = 1;
            alpha = clamp01((1 - u) * 3.2);
          }
          shared.bird = {
            x: bx,
            y: by,
            dir,
            alpha,
            kind: restAnim.birdKind,
            flap: (t >= 0.38 && t < 0.56) ? Math.sin(t * 22) * 0.35 : Math.sin(t * 48)
          };
          break;
        }
        case 'checkWatchPhone': {
          const check = pulse(t, 0.08, 0.24, 0.90);
          tree.bob = 8.5;
          tree.angle = (aIdx === 0 ? 1 : -1) * 0.07 * check; // Braced awkwardly against hip
          a.crouch = 2;
          a.backHand = { x: 8, y: 9 };
          a.expression = 'annoyed';
          if (restAnim.device === 'watch') {
            a.lean = -aFace * 0.08 * check;
            a.headTilt = aFace * 0.24 * check;
            a.lookY = 0.7 * check;
            a.watchGlint = pulse(t, 0.33, 0.37, 0.45) + pulse(t, 0.59, 0.63, 0.71);
            a.frontHand = { x: 9, y: -1 - a.watchGlint * 1.4 };
            a.prop = check > 0.15 ? 'watch' : null;
          } else {
            a.lean = aFace * 0.15 * check;
            a.headTilt = aFace * 0.14 * check;
            a.lookY = 0.25 * check;
            a.frontHand = { x: 11, y: -4 };
            a.prop = check > 0.15 ? 'phone' : null;
          }
          o.crouch = 6;
          o.slump = 0.35;
          o.expression = 'sigh';
          break;
        }
        case 'slipIce': {
          const slip = pulse(t, 0.14, 0.34, 0.58);
          const wobble = Math.sin(t * 36) * slip;
          const recover = pulse(t, 0.54, 0.62, 0.70);
          const relief = smoothBand(t, 0.70, 0.84);

          tree.bob = 10 - Math.abs(wobble) * 3;
          tree.angle = wobble * 0.15;
          tree.shiftX = wobble * 3.5;

          if (t < 0.70) {
            const spin = t * 28;
            a.crouch = 2 - recover * 2;
            a.offsetX = wobble * 5;
            a.offsetY = -recover * 4;
            a.lean = -aFace * (0.28 * slip + wobble * 0.14);
            a.headTilt = -aFace * 0.18 * slip;
            a.leftFootX = wobble * 9 + 4 * slip * aFace;
            a.rightFootX = -wobble * 8 - 3 * slip * aFace;
            a.expression = slip > 0.15 ? 'shock' : 'normal';
            a.sweatDrop = slip > 0.15;
            a.frontHand = slip > 0.1
              ? { x: Math.cos(spin) * 12, y: Math.sin(spin) * 12 - 3 }
              : { x: 8, y: 9 };
            a.backHand = slip > 0.1
              ? { x: -Math.cos(spin) * 11, y: -Math.sin(spin) * 11 - 3 }
              : { x: 4, y: 10 };
          } else {
            a.crouch = lerp(2, 5, relief);
            a.slump = 0.4 * relief;
            a.expression = 'relieved';
            a.frontHand = { x: 4, y: 3 }; // Hand over racing heart
            a.backHand = { x: 6, y: 10 };
          }
          if (slip > 0.08) {
            shared.iceSkid = { x: ax, y: footY - 1, alpha: slip * 0.75 };
          }

          o.crouch = lerp(5, 9, slip);
          o.lean = -oFace * 0.10 * slip;
          o.expression = slip > 0.2 ? 'shock' : (t > 0.72 ? 'sigh' : 'normal');
          o.sweatDrop = t > 0.28;
          break;
        }
      }

      return { carriers: poses, tree, shared };
    }

    // ----------------------------------------------------------------------------
