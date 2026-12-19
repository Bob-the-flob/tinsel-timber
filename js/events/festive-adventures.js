// 6D. FESTIVE ADVENTURES — rare power-ups, optional route forks, street life,
//     surface hazards and rest-location bonuses. Everything here is additive:
//     the original 75 baubles, events, biomes, controls and scoring stay intact.
    // ----------------------------------------------------------------------------
    const FESTIVE_POWER_UPS = Object.freeze([
      Object.freeze({ id: 'gloves', emoji: '🧤', name: 'GRIPPY GLOVES', duration: 15, color: '#f472b6', hint: 'No slipping · softer knockback' }),
      Object.freeze({ id: 'boots', emoji: '🥾', name: 'WINTER BOOTS', duration: 15, color: '#fb923c', hint: 'Higher jumps · better snow traction' }),
      Object.freeze({ id: 'magnet', emoji: '🧲', name: 'FESTIVE MAGNET', duration: 10, color: '#f87171', hint: 'Pulls nearby baubles closer' }),
      Object.freeze({ id: 'scarf', emoji: '🧣', name: 'WOOLLY SCARF', duration: 20, color: '#c084fc', hint: 'Blocks freezing wind' }),
      Object.freeze({ id: 'netting', emoji: '🎀', name: 'TREE NETTING', duration: 15, color: '#fde047', hint: 'Halves tree damage' }),
      Object.freeze({ id: 'gingerbread', emoji: '🍪', name: 'GINGERBREAD MAN', duration: 0, color: '#d97706', hint: 'Instant tree fullness' }),
      Object.freeze({ id: 'bell', emoji: '🔔', name: 'CHRISTMAS BELL', duration: 8, color: '#4ade80', hint: 'Distracts nearby dogs' }),
      Object.freeze({ id: 'golden', emoji: '⭐', name: 'GOLDEN BAUBLE', duration: 10, color: '#fde047', hint: 'Double bauble value' }),
      Object.freeze({ id: 'carrot', emoji: '🥕', name: 'REINDEER CARROT', duration: 0, color: '#fb923c', hint: 'Hold for the next reindeer' })
    ]);
    const FESTIVE_POWER_UP_BY_ID = Object.freeze(
      Object.fromEntries(FESTIVE_POWER_UPS.map(powerUp => [powerUp.id, powerUp]))
    );

    const festivePowerUpTimers = {
      gloves: 0, boots: 0, magnet: 0, scarf: 0, netting: 0,
      bell: 0, golden: 0, carrot: 0
    };
    let festivePowerUpPickups = [];
    let festiveRouteForks = [];
    let festiveRouteBonuses = [];
    let festiveSurfacePatches = [];
    let festiveStreetActors = [];
    let festiveRestSpots = [];

    const festiveAdventureState = {
      activeRouteId: null,
      currentRouteId: null,
      currentRouteChoice: null,
      restSpot: null,
      surfaceType: '',
      cobbleTimer: 0.3
    };

    function hasFestivePowerUp(id) {
      return (festivePowerUpTimers[id] || 0) > 0;
    }

    function resetFestiveAdventures() {
      Object.keys(festivePowerUpTimers).forEach(id => { festivePowerUpTimers[id] = 0; });
      festivePowerUpPickups = [];
      festiveRouteForks = [];
      festiveRouteBonuses = [];
      festiveSurfacePatches = [];
      festiveStreetActors = [];
      festiveRestSpots = [];
      festiveAdventureState.activeRouteId = null;
      festiveAdventureState.currentRouteId = null;
      festiveAdventureState.currentRouteChoice = null;
      festiveAdventureState.restSpot = null;
      festiveAdventureState.surfaceType = '';
      festiveAdventureState.cobbleTimer = 0.3;
    }

    function healTreeFromFestiveBonus(amount, label, x, y, fullTreePoints = 50) {
      const before = player.treeFullness;
      player.treeFullness = Math.min(100, player.treeFullness + amount);
      const healed = Math.round(player.treeFullness - before);
      if (healed > 0) {
        spawnFloatingText(x, y, `${label} +${healed}% TREE`, '#4ade80');
      } else {
        player.bonusPoints += fullTreePoints;
        spawnFloatingText(x, y, `${label} +${fullTreePoints} PTS`, '#fde047');
      }
      return healed;
    }

    function activateFestivePowerUp(id, durationOverride, announce = true) {
      const def = FESTIVE_POWER_UP_BY_ID[id];
      if (!def) return false;
      const x = player.x + player.w * 0.5;
      const y = player.y - 20;

      if (id === 'gingerbread') {
        healTreeFromFestiveBonus(10, '🍪 GINGERBREAD', x, y, 75);
        sfx.sfxCocoaHeal();
        spawnParticles(x, player.y + player.h * 0.5, 14, '#fbbf24', 150, false);
        return true;
      }

      if (id === 'carrot') {
        festivePowerUpTimers.carrot = 1;
        if (announce) spawnFloatingText(x, y, '🥕 CARROT READY FOR A REINDEER!', '#fb923c');
      } else {
        const duration = Number.isFinite(durationOverride) ? Math.max(0, durationOverride) : def.duration;
        festivePowerUpTimers[id] = Math.max(festivePowerUpTimers[id] || 0, duration);
        if (announce && duration > 0) {
          spawnFloatingText(x, y, `${def.emoji} ${def.name} · ${Math.ceil(duration)}s`, def.color);
        }
      }
      sfx.sfxPowerUp();
      spawnParticles(x, player.y + player.h * 0.5, 16, def.color, 170, false);
      return true;
    }

    function spawnFestivePowerUp(x, yOffset, id, bobPhase = 0, routeId = null) {
      if (!FESTIVE_POWER_UP_BY_ID[id]) return null;
      const pickup = {
        x, yOffset, id, routeId, r: 17, collected: false,
        bobPhase: Number.isFinite(bobPhase) ? bobPhase : festivePowerUpPickups.length * 0.73
      };
      festivePowerUpPickups.push(pickup);
      return pickup;
    }

    function updateFestivePowerUps(dt, gy) {
      for (const id of ['gloves', 'boots', 'magnet', 'scarf', 'netting', 'bell', 'golden']) {
        if (festivePowerUpTimers[id] > 0) {
          festivePowerUpTimers[id] = Math.max(0, festivePowerUpTimers[id] - dt);
        }
      }

      const pCenterX = player.x + player.w * 0.5;
      const pCenterY = player.y + player.h * 0.5;
      for (const pickup of festivePowerUpPickups) {
        if (pickup.collected) continue;
        const py = gy - pickup.yOffset + Math.sin(globalTime * 3.2 + pickup.bobPhase) * 5;
        if (rectsOverlap(player.x, player.y, player.w, player.h, pickup.x - pickup.r, py - pickup.r, pickup.r * 2, pickup.r * 2)) {
          pickup.collected = true;
          activateFestivePowerUp(pickup.id);
        }
      }

      // Route baubles are bonus-point pickups, deliberately separate from the
      // original 75 collectible ornaments and the Golden Star requirement.
      for (const bonus of festiveRouteBonuses) {
        if (bonus.collected) continue;
        if (bonus.revealed) {
          bonus.life = Math.max(0, bonus.life - dt);
          if (bonus.life <= 0) {
            bonus.collected = true;
            continue;
          }
        } else {
          continue;
        }
        const by = gy - bonus.yOffset + Math.sin(globalTime * 3.5 + bonus.bobPhase) * 4;
        if (rectsOverlap(player.x, player.y, player.w, player.h, bonus.x - bonus.r, by - bonus.r, bonus.r * 2, bonus.r * 2)) {
          bonus.collected = true;
          player.bonusPoints += bonus.value;
          sfx.sfxBauble();
          spawnParticles(bonus.x, by, 12, '#fde047', 150, false);
          spawnFloatingText(bonus.x, by - 15, `+${bonus.value} BONUS BAUBLE!`, '#fde047');
        }
      }

      if (hasFestivePowerUp('magnet')) {
        const pull = Math.min(1, dt * 7);
        const targetYOffset = gy - pCenterY;
        for (const bauble of baubles) {
          if (bauble.collected) continue;
          const dx = pCenterX - bauble.x;
          const by = gy - bauble.yOffset;
          if (Math.abs(dx) < 235 && Math.abs(pCenterY - by) < 220) {
            bauble.x += dx * pull;
            bauble.yOffset += (targetYOffset - bauble.yOffset) * pull;
          }
        }
        for (const golden of streetEvents.eventBaubles) {
          const dx = pCenterX - golden.x;
          const dy = pCenterY - golden.y;
          if (Math.abs(dx) < 210 && Math.abs(dy) < 190) {
            golden.x += dx * pull;
            golden.y += dy * pull;
            golden.landed = false;
          }
        }
      }

      // The carrot is held rather than wasted. It is consumed only when a
      // reindeer gets close, then gives the player a safe few seconds to pass.
      const reindeer = streetEvents.reindeer;
      if (hasFestivePowerUp('carrot') && reindeer && Math.abs(pCenterX - reindeer.x) < 480) {
        festivePowerUpTimers.carrot = 0;
        reindeer.distractedTimer = 3.5;
        sfx.sfxEventStart();
        spawnFloatingText(reindeer.x, gy - 100, '🥕 REINDEER DISTRACTED!', '#fb923c');
      }
    }

    function isDogDistractedByBell(dog, pCenter) {
      return hasFestivePowerUp('bell') && Math.abs(pCenter - (dog.x + dog.w * 0.5)) < 285;
    }

    // --- Seeded generation helpers ------------------------------------------------
    function festiveGroundClear(x, w, padding = 24) {
      if (x < 210 || x + w > HOME_X + 260) return false;
      if (trenches.some(tr => x < tr.x + tr.w + padding && x + w > tr.x - padding)) return false;
      if (trafficCrossings.some(tc => x < tc.x + tc.w + padding && x + w > tc.x - padding)) return false;
      return true;
    }

    function findFestiveGroundX(preferred, w, rng, zoneStart, zoneEnd, range = 0) {
      const minX = Math.max(210, zoneStart - range);
      const maxX = Math.min(zoneEnd - w - range, HOME_X + 220 - w - range);
      if (maxX < minX) return null;
      for (let attempt = 0; attempt < 18; attempt++) {
        const left = Math.max(minX, Math.min(maxX, preferred + (rng() - 0.5) * 300 - range));
        if (festiveGroundClear(left, w + range * 2)) return left + range;
      }
      for (let left = minX; left <= maxX; left += 72) {
        if (festiveGroundClear(left, w + range * 2)) return left + range;
      }
      return null;
    }

    function festiveRestSpotDef(type) {
      return {
        bench: { emoji: '🪑', name: 'PARK BENCH', hint: 'Rest here: +3% tree' },
        fireplace: { emoji: '🔥', name: 'OUTDOOR FIRE', hint: 'Rest here: 8s wind protection' },
        lamp: { emoji: '🏮', name: 'STREETLAMP', hint: 'Rest here: reveal bonus baubles' },
        tree: { emoji: '🎄', name: 'TREE DISPLAY', hint: 'Rest here: +5% tree' }
      }[type];
    }

    const FESTIVE_ACTOR_STATS = Object.freeze({
      suitcase: { w: 58, h: 52, speed: 48, damage: 8, label: 'SUITCASE SHUFFLE!', knockback: 120 },
      cyclist: { w: 64, h: 50, speed: 135, damage: 12, label: 'PRESENT CYCLIST!', knockback: 170 },
      tree: { w: 108, h: 56, speed: 52, damage: 8, label: 'TREE TRAFFIC JAM!', knockback: 110 },
      skier: { w: 70, h: 34, speed: 185, damage: 12, label: 'PAVEMENT SKIER!', knockback: 190 },
      snowball: { w: 28, h: 28, speed: 72, damage: 8, label: 'ROLLING SNOWBALL!', knockback: 145 },
      cat: { w: 36, h: 22, speed: 245, damage: 6, label: 'CAT CROSSING!', knockback: 90 }
    });

    function addFestiveStreetActor(type, x, range, dir, yOffset = 0, routeId = null) {
      const stats = FESTIVE_ACTOR_STATS[type];
      if (!stats) return null;
      const actor = {
        id: `actor-${festiveStreetActors.length}`,
        type, x, yOffset, routeId,
        minX: x - range,
        maxX: x + range,
        dir, speed: stats.speed,
        w: stats.w, h: stats.h,
        baseW: stats.w, baseH: stats.h,
        damage: stats.damage, label: stats.label, knockback: stats.knockback,
        step: festiveStreetActors.length * 0.9,
        age: 0, hitCooldown: 0,
        mode: type === 'cat' ? 'waiting' : 'patrol'
      };
      festiveStreetActors.push(actor);
      return actor;
    }

    function generateFestiveAdventureContent(seg, index, rng, zoneStart, zoneEnd, zoneW) {
      const randomInt = (min, max) => min + Math.floor(rng() * (max - min + 1));
      const restTypes = ['bench', 'fireplace', 'lamp', 'tree'];

      // Two rest destinations per stretch. Their bonuses trigger only when the
      // mandatory rest actually begins beside them, so where you stop matters.
      for (let slot = 0; slot < 2; slot++) {
        const type = restTypes[(index + slot * 2) % restTypes.length];
        const preferred = zoneStart + zoneW * (slot === 0 ? 0.22 : 0.77);
        const x = findFestiveGroundX(preferred, 68, rng, zoneStart, zoneEnd);
        if (x === null) continue;
        const spot = {
          id: `rest-${index}-${slot}`, type, x, w: 68,
          phase: rng() * Math.PI * 2, lastRestAt: -1
        };
        festiveRestSpots.push(spot);
        if (type === 'lamp') {
          for (let bonusIndex = 0; bonusIndex < 3; bonusIndex++) {
            festiveRouteBonuses.push({
              x: x + 4 + bonusIndex * 34,
              yOffset: 46 + (bonusIndex % 2) * 18,
              r: 10, value: 75, bobPhase: rng() * Math.PI * 2,
              revealed: false, life: 0, collected: false,
              spotId: spot.id, routeId: null
            });
          }
        }
      }

      // Local surface changes require different responses without replacing the
      // existing ice patches and snowdrifts.
      const surfaceTables = {
        market: ['slush', 'cobble', 'uphill'],
        oldtown: ['cobble', 'slush', 'downhill'],
        metro: ['slush', 'uphill', 'cobble'],
        frostbite: ['blackice', 'deepSnow', 'slush', 'downhill'],
        home: ['slush', 'uphill', 'cobble']
      };
      const surfaceTable = surfaceTables[seg.biomeId];
      for (let slot = 0; slot < 3; slot++) {
        const type = surfaceTable[(slot + index) % surfaceTable.length];
        const w = randomInt(125, 210);
        const preferred = zoneStart + zoneW * (0.12 + slot * 0.29);
        const x = findFestiveGroundX(preferred, w, rng, zoneStart, zoneEnd);
        if (x !== null) festiveSurfacePatches.push({ x, w, type, phase: rng() * Math.PI * 2 });
      }

      // One early pickup teaches the system; later street pickups are less
      // frequent. Every rooftop fork also hides one, rewarding the risky choice.
      if (index === 0 || rng() < 0.45) {
        const x = findFestiveGroundX(zoneStart + zoneW * 0.16, 34, rng, zoneStart, zoneEnd);
        if (x !== null) {
          const def = FESTIVE_POWER_UPS[randomInt(0, FESTIVE_POWER_UPS.length - 1)];
          spawnFestivePowerUp(x + 17, 56, def.id, rng() * Math.PI * 2);
        }
      }

      // A short optional elevated route. Jump near the fork to make its platforms
      // solid; staying low keeps the original street completely unchanged.
      const routeW = Math.min(960, Math.max(720, Math.round(zoneW * 0.2)));
      const routeMinX = zoneStart + 190;
      const routeMaxX = zoneEnd - routeW - 300;
      let routeX = null;
      if (routeMaxX >= routeMinX) {
        const preferred = Math.max(routeMinX, Math.min(routeMaxX, zoneStart + zoneW * (0.43 + rng() * 0.12)));
        for (let attempt = 0; attempt < 20 && routeX === null; attempt++) {
          const candidate = Math.max(routeMinX, Math.min(routeMaxX, preferred + (rng() - 0.5) * 420));
          if (festiveGroundClear(candidate - 170, 300) && festiveGroundClear(candidate + routeW - 20, 300)) {
            routeX = candidate;
          }
        }
        for (let candidate = routeMinX; routeX === null && candidate <= routeMaxX; candidate += 96) {
          if (festiveGroundClear(candidate - 170, 300) && festiveGroundClear(candidate + routeW - 20, 300)) routeX = candidate;
        }
      }

      if (routeX !== null) {
        const routeNames = {
          market: ['Market Rooftops', 'Market Street'],
          oldtown: ['Old Town Roofs', 'Cobblestone Street'],
          metro: ['Scaffolding Shortcut', 'Metro Street'],
          frostbite: ['Snowy Rooftops', 'Frostbite Boulevard'],
          home: ['Celebration Rooftops', 'Neighbourhood Street']
        }[seg.biomeId];
        const fork = {
          id: `fork-${index}`,
          biomeId: seg.biomeId,
          startX: routeX - 170,
          endX: routeX + routeW + 290,
          routeX, routeW,
          upperName: routeNames[0], lowerName: routeNames[1],
          choice: null, visited: false, upperVisited: false, completed: false, announced: false
        };
        festiveRouteForks.push(fork);
        const addRoutePlatform = (x, yOffset, w, part) => {
          const platform = { x, yOffset, w, h: 14, style: 'route', routeId: fork.id, routePart: part };
          platforms.push(platform);
          return platform;
        };
        addRoutePlatform(routeX - 170, 45, 130, 'entry');
        addRoutePlatform(routeX - 30, 90, 130, 'entry');
        const upperStart = routeX + 110;
        const upperEnd = routeX + routeW - 120;
        const upperCount = 4;
        const gap = 48;
        const upperW = (upperEnd - upperStart - gap * (upperCount - 1)) / upperCount;
        const upperPlatforms = [];
        for (let platformIndex = 0; platformIndex < upperCount; platformIndex++) {
          const platform = addRoutePlatform(
            upperStart + platformIndex * (upperW + gap),
            132, upperW, 'upper'
          );
          upperPlatforms.push(platform);
          festiveRouteBonuses.push({
            x: platform.x + platform.w * 0.5,
            yOffset: platform.yOffset + 39,
            r: 11, value: 200, bobPhase: rng() * Math.PI * 2,
            revealed: true, life: Infinity, collected: false,
            spotId: null, routeId: fork.id
          });
        }
        addRoutePlatform(routeX + routeW - 10, 90, 130, 'exit');
        addRoutePlatform(routeX + routeW + 130, 45, 130, 'exit');

        const routePowerUp = FESTIVE_POWER_UPS[(index * 2 + 3) % FESTIVE_POWER_UPS.length];
        const powerPlatform = upperPlatforms[2];
        spawnFestivePowerUp(
          powerPlatform.x + powerPlatform.w * 0.5,
          powerPlatform.yOffset + 40,
          routePowerUp.id,
          rng() * Math.PI * 2,
          fork.id
        );
        const riskPlatform = upperPlatforms[1];
        const risk = addFestiveStreetActor('snowball', riskPlatform.x + 18, 0, rng() < 0.5 ? -1 : 1, 132, fork.id);
        if (risk) {
          risk.minX = riskPlatform.x + 4;
          risk.maxX = riskPlatform.x + riskPlatform.w - risk.w - 4;
          risk.x = Math.max(risk.minX, Math.min(risk.maxX, risk.x));
          risk.speed = 68;
        }
      }

      // Familiar winter street life with new timing and silhouettes. The two
      // carriers passing another enormous tree are intentionally just as silly
      // as the original premise, not a new combat system.
      const actorTables = {
        market: ['suitcase', 'cyclist', 'tree'],
        oldtown: ['cat', 'cyclist', 'tree'],
        metro: ['snowball', 'suitcase', 'cyclist'],
        frostbite: ['skier', 'snowball', 'cat'],
        home: ['tree', 'skier', 'suitcase']
      };
      const actorTable = actorTables[seg.biomeId];
      for (let slot = 0; slot < 3; slot++) {
        const type = actorTable[(slot + index) % actorTable.length];
        const stats = FESTIVE_ACTOR_STATS[type];
        const range = type === 'cat' ? 150 : 95;
        const preferred = zoneStart + zoneW * (0.18 + slot * 0.31);
        const x = findFestiveGroundX(preferred, stats.w, rng, zoneStart, zoneEnd, range);
        if (x === null) continue;
        const dir = type === 'tree' ? -1 : (rng() < 0.5 ? -1 : 1);
        addFestiveStreetActor(type, x, range, dir);
      }
    }

    // --- Surface and rest-location rules ------------------------------------------
    function updateFestiveSurfaces(dt, gy) {
      player.onBlackIce = false;
      player.onSlush = false;
      player.inDeepSnow = false;
      player.slopeDir = 0;
      festiveAdventureState.surfaceType = '';
      festiveAdventureState.restSpot = null;
      const pCenter = player.x + player.w * 0.5;

      const onStreet = player.onGround && Math.abs(player.y + player.h - gy) < 22;
      if (onStreet) {
        // Rooftop planks have their own footing; street surfaces only affect
        // the carriers when their feet are actually on the pavement.
        for (const patch of festiveSurfacePatches) {
          if (pCenter <= patch.x + 3 || pCenter >= patch.x + patch.w - 3) continue;
          festiveAdventureState.surfaceType = patch.type;
          if (patch.type === 'blackice') player.onBlackIce = true;
          else if (patch.type === 'slush') player.onSlush = true;
          else if (patch.type === 'deepSnow') player.inDeepSnow = true;
          else if (patch.type === 'uphill') player.slopeDir = 1;
          else if (patch.type === 'downhill') player.slopeDir = -1;
          break;
        }

        if (festiveAdventureState.surfaceType === 'cobble' && Math.abs(player.vx) > 35) {
          festiveAdventureState.cobbleTimer -= dt;
          if (festiveAdventureState.cobbleTimer <= 0) {
            player.vy = -105;
            player.onGround = false;
            player.vx += Math.sin(globalTime * 13) * 25;
            festiveAdventureState.cobbleTimer = 0.72;
            spawnFloatingText(pCenter, player.y - 12, '↕ LOOSE COBBLES!', '#cbd5e1');
          }
        } else {
          festiveAdventureState.cobbleTimer = 0.3;
        }

        let nearest = null;
        let nearestDistance = Infinity;
        for (const spot of festiveRestSpots) {
          const distance = Math.abs(pCenter - (spot.x + spot.w * 0.5));
          if (distance < 92 && distance < nearestDistance && Math.abs(player.y + player.h - gy) < 22) {
            nearest = spot;
            nearestDistance = distance;
          }
        }
        festiveAdventureState.restSpot = nearest;
      }
    }

    function applyFestiveRestSpotBonus() {
      const spot = festiveAdventureState.restSpot;
      if (!spot || !player.isResting || spot.lastRestAt === player.elapsedTime) return false;
      spot.lastRestAt = player.elapsedTime;
      const x = spot.x + spot.w * 0.5;
      const y = getGroundY() - 105;
      const def = festiveRestSpotDef(spot.type);
      if (spot.type === 'bench') {
        healTreeFromFestiveBonus(3, '🪑 BENCH BREAK', x, y, 50);
      } else if (spot.type === 'tree') {
        healTreeFromFestiveBonus(5, '🎄 TREE DISPLAY CARE', x, y, 75);
      } else if (spot.type === 'fireplace') {
        festivePowerUpTimers.scarf = Math.max(festivePowerUpTimers.scarf, 8);
        spawnFloatingText(x, y, '🔥 COZY FIRE · WIND BLOCKED 8s', '#fb923c');
      } else if (spot.type === 'lamp') {
        let revealed = 0;
        for (const bonus of festiveRouteBonuses) {
          if (bonus.spotId === spot.id && !bonus.collected) {
            bonus.revealed = true;
            bonus.life = 12;
            revealed += 1;
          }
        }
        spawnFloatingText(x, y, `🏮 LAMPLIGHT REVEALS ${revealed} BONUS BAUBLES!`, '#fde047');
      }
      sfx.sfxCocoaHeal();
      spawnParticles(x, getGroundY() - 42, 12, def ? '#fde047' : '#ffffff', 120, false);
      return true;
    }

    // --- Route choice and new moving street life ----------------------------------
    function armFestiveRouteAtPlayer() {
      const pCenter = player.x + player.w * 0.5;
      const gy = getGroundY();
      if (player.y + player.h < gy - 82) return false;
      const fork = festiveRouteForks.find(candidate =>
        pCenter >= candidate.startX - 30 && pCenter <= candidate.endX
      );
      if (!fork) return false;
      const firstArm = festiveAdventureState.activeRouteId !== fork.id;
      festiveAdventureState.activeRouteId = fork.id;
      fork.choice = 'upper';
      fork.visited = true;
      if (firstArm) {
        // updateFestiveRoutes supplies the single contextual announcement after
        // movement, avoiding two overlapping labels on the opt-in frame.
        sfx.sfxEventStart();
      }
      return true;
    }

    function isFestiveRoutePlatformSolid(platform) {
      return platform.style === 'route' && festiveAdventureState.activeRouteId === platform.routeId;
    }

    function updateFestiveRoutes() {
      const pCenter = player.x + player.w * 0.5;
      const gy = getGroundY();
      const current = festiveRouteForks.find(fork => pCenter >= fork.startX && pCenter <= fork.endX) || null;
      festiveAdventureState.currentRouteId = current ? current.id : null;
      festiveAdventureState.currentRouteChoice = null;

      if (current) {
        current.visited = true;
        const onUpper = festiveAdventureState.activeRouteId === current.id &&
          (player.ridePlat && player.ridePlat.routeId === current.id || player.y + player.h < gy - 72);
        // Arming a fork is only a choice, not a completed rooftop run. Record
        // an actual landing on an upper plank so a quick jump followed by the
        // street cannot collect the completion reward for free.
        if (player.onGround && player.ridePlat && player.ridePlat.routeId === current.id &&
            player.ridePlat.routePart === 'upper') {
          current.upperVisited = true;
        }
        current.choice = onUpper ? 'upper' : (festiveAdventureState.activeRouteId === current.id ? 'upper' : 'lower');
        festiveAdventureState.currentRouteChoice = current.choice;
        if (!current.announced) {
          current.announced = true;
          spawnFloatingText(
            pCenter, player.y - 62,
            onUpper ? `🎁 ${current.upperName.toUpperCase()} · BONUSES AHEAD` : `↔ ${current.lowerName.toUpperCase()} · JUMP FOR ROOFTOPS`,
            '#fde047'
          );
        }
      }

      for (const fork of festiveRouteForks) {
        if (!fork.visited || fork.completed || pCenter <= fork.endX + 90) continue;
        if (player.ridePlat && player.ridePlat.routeId === fork.id) continue;
        fork.completed = true;
        if (fork.choice === 'upper' && fork.upperVisited) {
          player.bonusPoints += 100;
          spawnFloatingText(pCenter, player.y - 40, '🎄 ROOFTOP ROUTE COMPLETE! +100', '#4ade80');
          sfx.sfxBauble();
        } else if (fork.choice === 'upper') {
          spawnFloatingText(pCenter, player.y - 40, '↔ ROOFTOPS MISSED · MAIN STREET', '#93c5fd');
        } else {
          spawnFloatingText(pCenter, player.y - 40, '↔ MAIN STREET · STEADY!', '#93c5fd');
        }
        if (festiveAdventureState.activeRouteId === fork.id) festiveAdventureState.activeRouteId = null;
      }
    }

    function updateFestiveStreetActors(dt, gy) {
      const pCenter = player.x + player.w * 0.5;
      for (const actor of festiveStreetActors) {
        actor.step += dt * (actor.type === 'skier' ? 15 : 9);
        actor.age += dt;
        if (actor.hitCooldown > 0) actor.hitCooldown = Math.max(0, actor.hitCooldown - dt);

        if (actor.type === 'cat') {
          if (actor.mode === 'waiting' && Math.abs(pCenter - (actor.x + actor.w * 0.5)) < 290) {
            actor.mode = 'darting';
            actor.dir = pCenter >= actor.x + actor.w * 0.5 ? 1 : -1;
          }
          if (actor.mode === 'waiting') continue;
        }

        if (actor.type === 'snowball' && !actor.routeId) {
          const growth = Math.min(10, actor.age * 0.32);
          actor.h = actor.baseH + growth;
          actor.w = actor.baseW + growth;
        }
        actor.x += actor.dir * actor.speed * dt;
        if (actor.x <= actor.minX) {
          actor.x = actor.minX;
          actor.dir = 1;
          if (actor.type === 'cat') actor.mode = 'waiting';
        } else if (actor.x >= actor.maxX) {
          actor.x = actor.maxX;
          actor.dir = -1;
          if (actor.type === 'cat') actor.mode = 'waiting';
        }

        const floorY = gy - actor.yOffset;
        if (actor.hitCooldown <= 0 && rectsOverlap(
          player.x + 7, player.y + 5, player.w - 14, player.h - 7,
          actor.x + 3, floorY - actor.h + 3, actor.w - 6, actor.h - 3
        )) {
          actor.hitCooldown = 1.35;
          applyTreeDamage(actor.damage, actor.label, actor.dir * actor.knockback);
          if (actor.type === 'tree') {
            spawnFloatingText(actor.x + actor.w * 0.5, floorY - 86, '“Nice tree!” “You too!”', '#fde047');
          }
        }
      }
    }

    function festiveAdventureLayout() {
      return {
        powerUpPickups: festivePowerUpPickups,
        routeForks: festiveRouteForks,
        routeBonuses: festiveRouteBonuses.map(bonus => ({
          ...bonus, life: bonus.life === Infinity ? 'route' : bonus.life
        })),
        surfacePatches: festiveSurfacePatches,
        streetActors: festiveStreetActors,
        restSpots: festiveRestSpots,
        routePlatforms: platforms.filter(platform => platform.style === 'route').map(platform => ({
          x: platform.x, yOffset: platform.yOffset, w: platform.w,
          routeId: platform.routeId, routePart: platform.routePart
        }))
      };
    }

    // ----------------------------------------------------------------------------
