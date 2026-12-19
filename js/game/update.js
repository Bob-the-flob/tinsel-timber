// 7. UPDATE SIMULATION
    // ----------------------------------------------------------------------------
    function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
      return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
    }

    function update(dt) {
      globalTime += dt;

      // Update ambient snowflakes even on overlays (blizzards & gusts blow them sideways)
      const totalWind = streetEvents.wind + biomeWind.strength;
      const eventWindPush = totalWind !== 0 ? totalWind * 0.4 : 0;
      for (const sf of snowflakes) {
        sf.y += sf.speedY * dt;
        sf.x += (sf.speedX + eventWindPush + Math.sin(globalTime * 1.4 + sf.phase) * 16) * dt;
        if (sf.y > viewHeight + 10) {
          sf.y = -10;
          sf.x = Math.random() * viewWidth;
        }
        if (sf.x < -20) sf.x += viewWidth + 40;
        if (sf.x > viewWidth + 20) sf.x -= viewWidth + 40;
      }

      if (gameState !== 'PLAYING') {
        keys.jumpJustPressed = false;
        return;
      }

      player.slushTimer = Math.max(0, player.slushTimer - dt);
      const playerCenterX = player.x + player.w * 0.5;
      const groundFeature = sidewalkHazards.find(h => playerCenterX >= h.x && playerCenterX <= h.x + h.w);
      player.inSnowbank = !!groundFeature && groundFeature.type === 'deepSnow';
      player.onSlush = !!groundFeature && groundFeature.type === 'slush' || player.slushTimer > 0;
      const onBlackIce = !!groundFeature && groundFeature.type === 'blackIce';
      const terrainSlope = terrainSlopeAt(playerCenterX);

      // Timers & Screen Shake
      player.elapsedTime += dt;
      player.timeBonus = Math.max(0, player.timeBonus - dt * 28);
      if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
      if (player.baubleComboTimer > 0) {
        player.baubleComboTimer = Math.max(0, player.baubleComboTimer - dt);
        if (player.baubleComboTimer === 0) player.baubleCombo = 0;
      }
      if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);

      // --------------------------------------------------------------------------
      // MANDATORY 10-SECOND REST MECHANIC
      // --------------------------------------------------------------------------
      if (!player.isResting) {
        if (restAnim.active) endRestAnimation();
        player.workTimer += dt;
        const remaining = REST_INTERVAL - player.workTimer;
        if (remaining <= 3.0 && remaining > 0) {
          const ceilSec = Math.ceil(remaining);
          if (ceilSec < player.lastWarningSec) {
            player.lastWarningSec = ceilSec;
            sfx.sfxTickWarning();
          }
        }
        if (player.workTimer >= REST_INTERVAL) {
          player.workTimer = REST_INTERVAL;
          player.isResting = true;
          player.restTimer = REST_DURATION;
          player.vx = 0;
          player.lastWarningSec = 4;
          sfx.sfxRestStart();
          startRestAnimation();
          if (!restAnim.hadBubble) {
            spawnFloatingText(player.x + player.w * 0.5, player.y - 22, '😮‍💨 RESTING (1.5s)!', '#38bdf8');
          }
        }
      } else {
        if (!restAnim.active) startRestAnimation();
        player.restTimer -= dt;
        player.vx = 0;
        if (player.restTimer <= 0) {
          player.isResting = false;
          player.restTimer = 0;
          player.workTimer = 0;
          endRestAnimation();
          sfx.sfxRestEnd();
          spawnFloatingText(player.x + player.w * 0.5, player.y - 22, '💪 LIFTED! LET\'S GO!', '#4ade80');
        }
      }

      // --------------------------------------------------------------------------
      // PLAYER MOVEMENT & JUMPING (Locked during 1.5s rest; falls straight down if mid-air)
      // --------------------------------------------------------------------------
      if (player.onGround) {
        player.coyoteTimer = 0.12;
      } else {
        player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
      }

      if (keys.jumpJustPressed) {
        player.jumpBufferTimer = 0.14;
        keys.jumpJustPressed = false;
      } else {
        player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
      }

      if (!player.isResting) {
        let moveDir = 0;
        if (keys.left) moveDir -= 1;
        if (keys.right) moveDir += 1;

        if (moveDir !== 0) {
          player.facing = moveDir;
          const accel = (player.onIce || onBlackIce) ? 360 : (player.onSlush ? 780 : 2400);
          const travelingUphill = player.onGround && moveDir * terrainSlope > 0.012;
          const travelingDownhill = player.onGround && moveDir * terrainSlope < -0.012;
          const gradeScale = travelingUphill ? 0.72 : (travelingDownhill ? 1.16 : 1);
          const targetSpeed = (player.inSnowbank ? MOVE_SPEED * 0.42 : MOVE_SPEED) * gradeScale;
          player.vx += (moveDir * targetSpeed - player.vx) * Math.min(1, (accel / MOVE_SPEED) * dt);
          if (player.onGround) {
            player.walkCycle += dt * 11;
            if (player.inSnowbank && Math.random() < dt * 9) {
              spawnParticles(player.x + player.w * 0.5, groundYAt(player.x + player.w * 0.5), 1, '#f8fafc', 70, false);
            }
          }
        } else {
          // Ground friction eases off while a blizzard or gust is actively pushing.
          const slopeFriction = player.onGround && Math.abs(terrainSlope) > 0.012 ? 360 : 2100;
          const friction = (player.onIce || onBlackIce) ? 155 : (player.onSlush ? 430 : (totalWind !== 0 ? 700 : slopeFriction));
          if (Math.abs(player.vx) <= friction * dt) {
            player.vx = 0;
          } else {
            player.vx -= Math.sign(player.vx) * friction * dt;
          }
        }
        // Gravity naturally builds momentum toward the lower end of a grade;
        // walking the other way therefore feels uphill without special cases.
        if (player.onGround) player.vx -= terrainSlope * 520 * dt;

        // Jump execution
        if (player.jumpBufferTimer > 0 && player.coyoteTimer > 0) {
          player.vy = JUMP_VELOCITY;
          player.onGround = false;
          player.coyoteTimer = 0;
          player.jumpBufferTimer = 0;
          sfx.sfxJump();

          // Check if jumping inside a Road Crossing -> summon High-Viz Traffic Warden!
          const pCenterX = player.x + player.w * 0.5;
          for (const tc of trafficCrossings) {
            if (pCenterX >= tc.x - 10 && pCenterX <= tc.x + tc.w + 10) {
              triggerTrafficWarden(tc);
            }
          }
        }
      } else {
        // Locked horizontally during rest; falls straight down if triggered mid-air
        player.vx = 0;
      }

      // --------------------------------------------------------------------------
      // TRAMS, MOVING CONSTRUCTION PLATFORMS (Metro Dig) & THEIR RIDERS
      // --------------------------------------------------------------------------
      for (const tram of trams) {
        if (tram.dwell > 0) {
          tram.dwell = Math.max(0, tram.dwell - dt);
        } else {
          tram.x += tram.dir * tram.speed * dt;
          if (tram.x <= tram.minX) {
            tram.x = tram.minX;
            tram.dir = 1;
            tram.dwell = tram.pause;
          } else if (tram.x >= tram.maxX) {
            tram.x = tram.maxX;
            tram.dir = -1;
            tram.dwell = tram.pause;
          }
        }
      }

      for (const plat of platforms) {
        if (plat.motion) {
          plat.prevX = plat.x;
          plat.prevYOffset = plat.yOffset;
          const wave = Math.sin(globalTime * plat.motion.speed + plat.motion.phase);
          if (plat.motion.axis === 'x') {
            plat.x = plat.baseX + wave * plat.motion.amplitude;
          } else {
            plat.yOffset = plat.baseYOffset + wave * plat.motion.amplitude;
          }
        } else if (plat.followTram) {
          plat.prevX = plat.x;
          plat.prevYOffset = plat.yOffset;
          plat.x = plat.followTram.x;
        }
      }
      if (player.onGround && player.ridePlat && (player.ridePlat.motion || player.ridePlat.followTram)) {
        const ride = player.ridePlat;
        player.x += ride.x - ride.prevX;
        player.y += ride.yOffset - ride.prevYOffset;
      }

      // Gravity & Integration
      const prevBottom = player.y + player.h;
      player.vy += GRAVITY * dt;
      player.x += player.vx * dt;
      player.y += player.vy * dt;

      // Clamp left world boundary
      if (player.x < 30) {
        player.x = 30;
        player.vx = 0;
      }

      // --------------------------------------------------------------------------
      // GROUND, ICE & ONE-WAY PLATFORM COLLISIONS
      // --------------------------------------------------------------------------
      const wasOnGround = player.onGround;
      const playerGroundY = groundYAt(player.x + player.w * 0.5);
      player.onGround = false;
      player.onIce = onBlackIce;

      for (const seg of groundSegments) {
        const footLeft = player.x + 14;
        const footRight = player.x + player.w - 14;
        if (footRight > seg.x && footLeft < seg.x + seg.w) {
          if (
            player.vy >= 0 &&
            ((wasOnGround && player.y + player.h >= playerGroundY - 24) ||
              (prevBottom <= playerGroundY + 12 && player.y + player.h >= playerGroundY))
          ) {
            player.y = playerGroundY - player.h;
            player.vy = 0;
            player.onGround = true;
            player.ridePlat = null;
            if (!wasOnGround) sfx.sfxLand();

            for (const ice of icePatches) {
              if (footRight > ice.x && footLeft < ice.x + ice.w) {
                player.onIce = true;
                break;
              }
            }
          }
        }
      }

      // Street-level hazards demand different reactions: jump snowbanks, steer
      // carefully over ice/slush, and recover from the occasional cobble bump.
      for (const feature of sidewalkHazards) {
        const overlaps = player.x + player.w - 12 > feature.x && player.x + 12 < feature.x + feature.w;
        if (!overlaps || !player.onGround) continue;
        if (feature.type === 'snowbank' && player.y + player.h > groundYAt(feature.x + feature.w * 0.5) - 25) {
          if (player.vx * player.facing > 0) {
            player.x = player.facing > 0 ? feature.x - player.w - 1 : feature.x + feature.w + 1;
            player.vx = -player.facing * 48;
            if (feature.cooldown <= 0) {
              spawnFloatingText(player.x + player.w * 0.5, player.y - 22, 'JUMP THE SNOWBANK!', '#bae6fd');
              feature.cooldown = 1.3;
            }
          }
        } else if (feature.type === 'slush') {
          player.slushTimer = Math.max(player.slushTimer, 0.55);
        } else if (feature.type === 'cobbles' && feature.cooldown <= 0 && Math.abs(player.vx) > 60) {
          player.vx += (feature.dir || 1) * 95;
          feature.cooldown = 1.1;
          spawnParticles(player.x + player.w * 0.5, groundYAt(player.x + player.w * 0.5) - 3, 4, '#cbd5e1', 55, false);
        }
        if (feature.cooldown > 0) feature.cooldown = Math.max(0, feature.cooldown - dt);
      }
      player.onSlush = player.slushTimer > 0 || (!!groundFeature && groundFeature.type === 'slush');

      // One-way elevated platforms (including dropped present stacks from the
      // Delivery Disaster street event)
      if (player.vy >= 0) {
        const footLeft = player.x + 16;
        const footRight = player.x + player.w - 16;
        for (const plat of platforms) {
          const py = groundYAt(plat.x) - plat.yOffset;
          if (footRight > plat.x && footLeft < plat.x + plat.w) {
            if (prevBottom <= py + 10 && player.y + player.h >= py) {
              player.y = py - player.h;
              player.vy = 0;
              player.onGround = true;
              player.ridePlat = plat;
              if (!wasOnGround) sfx.sfxLand();
            }
          }
        }
        for (const plat of streetEvents.eventPlatforms) {
          const py = groundYAt(plat.x) - plat.yOffset;
          if (footRight > plat.x && footLeft < plat.x + plat.w) {
            if (prevBottom <= py + 10 && player.y + player.h >= py) {
              player.y = py - player.h;
              player.vy = 0;
              player.onGround = true;
              if (!wasOnGround) sfx.sfxLand();
            }
          }
        }
      }

      // Construction Trench Fall Check
      for (const tr of trenches) {
        const pCenter = player.x + player.w * 0.5;
        if (pCenter > tr.x && pCenter < tr.x + tr.w && player.y + player.h > groundYAt(tr.x) + 36) {
          applyTreeDamage(18, 'FELL IN TRENCH!', 0);
          player.x = tr.x - player.w - 18;
          player.y = groundYAt(tr.x) - player.h;
          player.vy = 0;
          player.onGround = true;
        }
      }

      // --------------------------------------------------------------------------
      // COCOA & PINE CARE STANDS (+15% Fullness Heal)
      // --------------------------------------------------------------------------
      for (const stand of cocoaStands) {
        if (!stand.used && Math.abs((player.x + player.w * 0.5) - (stand.x + 32)) < 58) {
          stand.used = true;
          const before = player.treeFullness;
          player.treeFullness = Math.min(100, player.treeFullness + 15);
          const healed = player.treeFullness - before;
          player.bonusPoints += 100;
          sfx.sfxCocoaHeal();
          spawnParticles(stand.x + 32, groundYAt(stand.x) - 45, 16, '#4ade80', 150, false);
          spawnFloatingText(
            stand.x + 32,
            groundYAt(stand.x) - 75,
            healed > 0 ? `☕ COCOA BOOST! +${healed}% TREE` : '☕ WARM COCOA! +100 PTS',
            '#4ade80'
          );
        }
      }

      // --------------------------------------------------------------------------
      // 2.5D ROAD CROSSINGS & ONCOMING CARS (Background -> Foreground)
      // --------------------------------------------------------------------------
      for (const tc of trafficCrossings) {
        tc.timer = (tc.timer + dt) % tc.cycleDuration;
        if (tc.jumpViolationCooldown > 0) {
          tc.jumpViolationCooldown = Math.max(0, tc.jumpViolationCooldown - dt);
        }

        const isGreenForPedestrians = tc.timer < tc.greenDuration;
        if (!isGreenForPedestrians) {
          tc.carSpawnTimer -= dt;
          if (tc.carSpawnTimer <= 0) {
            tc.carSpawnTimer = 1.45 + Math.random() * 0.7;
            const laneOffset = Math.random() < 0.5 ? tc.w * 0.30 : tc.w * 0.70;
            const carColors = ['#ef4444', '#3b82f6', '#f59e0b', '#10b981', '#e2e8f0'];
            cars.push({
              tc,
              roadX: tc.x + laneOffset,
              depth: 0.0, // 0 = distant horizon, 1 = crosswalk foreground
              speed: 0.68 + Math.random() * 0.16,
              color: carColors[Math.floor(Math.random() * carColors.length)],
              honked: false
            });
          }
        }
      }

      for (let i = cars.length - 1; i >= 0; i--) {
        const car = cars[i];
        const isGreenForPedestrians = car.tc.timer < car.tc.greenDuration;

        // If light turns green for pedestrians while car is still before the crosswalk stop-line (depth < 0.72), car brakes!
        if (isGreenForPedestrians && car.depth < 0.72) {
          car.depth = Math.min(0.71, car.depth + car.speed * 0.25 * dt);
        } else {
          car.depth += car.speed * dt;
        }

        // Honk when approaching player near crossing
        if (!car.honked && car.depth > 0.55 && Math.abs((player.x + player.w * 0.5) - car.roadX) < 280) {
          car.honked = true;
          sfx.sfxCarHonk();
        }

        // Hitbox check when car crosses the foreground sidewalk depth (0.86 to 1.08)
        if (car.depth >= 0.86 && car.depth <= 1.08) {
          const carHalfW = 30;
          if (
            player.x + player.w > car.roadX - carHalfW &&
            player.x < car.roadX + carHalfW &&
            player.y + player.h > groundYAt(car.roadX) - 44
          ) {
            applyTreeDamage(28, 'HIT BY ONCOMING CAR!', -220);
          }
        }

        if (car.depth > 1.28) {
          cars.splice(i, 1);
        }
      }

      // --------------------------------------------------------------------------
      // HIGH-VIZ TRAFFIC WARDENS (Chase player when jumping at road crossings)
      // --------------------------------------------------------------------------
      for (let i = wardens.length - 1; i >= 0; i--) {
        const w = wardens[i];
        w.step += dt * 15;
        if (w.whistleTimer > 0) w.whistleTimer -= dt;

        const targetX = player.x + player.w * 0.5;
        const wardenCenterX = w.x + w.w * 0.5;
        const dir = targetX >= wardenCenterX ? 1 : -1;

        w.x += dir * w.speed * dt;
        w.chaseDist += w.speed * dt;

        // Warden hops over trenches while chasing
        const onSolidGround = groundSegments.some(
          seg => w.x + w.w * 0.5 >= seg.x && w.x + w.w * 0.5 <= seg.x + seg.w
        );
        if (!onSolidGround && w.onGround) {
          w.vy = -560;
          w.onGround = false;
        }

        w.vy += GRAVITY * dt;
        w.y += w.vy * dt;
        if (w.y + w.h >= groundYAt(w.x)) {
          w.y = groundYAt(w.x) - w.h;
          w.vy = 0;
          w.onGround = true;
        }

        if (rectsOverlap(player.x + 8, player.y + 6, player.w - 16, player.h - 6, w.x, w.y, w.w, w.h)) {
          applyTreeDamage(16, 'TRAFFIC WARDEN FINE!', dir * 190);
          w.active = false;
        }

        if (!w.active || w.chaseDist > w.maxChaseDist || Math.abs(targetX - wardenCenterX) > 760) {
          wardens.splice(i, 1);
        }
      }

      // --------------------------------------------------------------------------
      // DOGS (Patrol & Charge—even during mandatory rest!)
      // --------------------------------------------------------------------------
      for (const dog of dogs) {
        if (dog.biteCooldown > 0) dog.biteCooldown = Math.max(0, dog.biteCooldown - dt);
        if (dog.barkTimer > 0) dog.barkTimer = Math.max(0, dog.barkTimer - dt);

        const pCenter = player.x + player.w * 0.5;
        const dCenter = dog.x + dog.w * 0.5;
        const dist = Math.abs(pCenter - dCenter);

        if (dist < 220 && dog.biteCooldown <= 0) {
          if (dog.state !== 'CHASE') {
            dog.state = 'CHASE';
            dog.barkTimer = 0.8;
            sfx.sfxDogBark();
          }
          dog.dir = pCenter >= dCenter ? 1 : -1;
          dog.x += dog.dir * 165 * dt;
        } else {
          dog.state = 'PATROL';
          dog.x += dog.dir * 75 * dt;
          if (dog.x > dog.homeX + dog.range) dog.dir = -1;
          if (dog.x < dog.homeX - dog.range) dog.dir = 1;
        }

        if (
          dog.biteCooldown <= 0 &&
          rectsOverlap(player.x + 6, player.y + 8, player.w - 12, player.h - 8, dog.x, groundYAt(dog.x) - dog.h, dog.w, dog.h)
        ) {
          dog.biteCooldown = 1.6;
          dog.barkTimer = 0.9;
          sfx.sfxDogBark();
          applyTreeDamage(14, 'DOG TUGGED BRANCHES!', -dog.dir * 130);
        }
      }

      // --------------------------------------------------------------------------
      // GRUMPY PEDESTRIANS
      // --------------------------------------------------------------------------
      for (const ped of pedestrians) {
        ped.step += dt * 9;
        ped.x += ped.dir * ped.speed * dt;
        if (ped.x >= ped.maxX) {
          ped.x = ped.maxX;
          ped.dir = -1;
        } else if (ped.x <= ped.minX) {
          ped.x = ped.minX;
          ped.dir = 1;
        }

        if (rectsOverlap(player.x + 8, player.y + 6, player.w - 16, player.h - 6, ped.x + 3, groundYAt(ped.x) - ped.h + 4, ped.w - 6, ped.h - 4)) {
          applyTreeDamage(12, 'BUMPED COMMUTER!', -ped.dir * 150);
        }
      }

      // --------------------------------------------------------------------------
      // SNOWY-TOWN MOVERS: every obstacle has a readable cue and can be jumped.
      // --------------------------------------------------------------------------
      for (const hazard of movingHazards) {
        hazard.cooldown = Math.max(0, hazard.cooldown - dt);
        hazard.bumpTimer = Math.max(0, hazard.bumpTimer - dt);
        hazard.x += hazard.dir * hazard.speed * dt;
        if (hazard.x <= hazard.minX || hazard.x >= hazard.maxX) {
          hazard.x = Math.max(hazard.minX, Math.min(hazard.maxX, hazard.x));
          hazard.dir *= -1;
        }
        if (hazard.type === 'snowball') {
          hazard.size = Math.min(2.15, hazard.size + dt * 0.055);
          hazard.speed = Math.min(250, hazard.speed + dt * 0.8);
        }
        if (hazard.type === 'snowballKid') {
          hazard.throwTimer -= dt;
          if (hazard.throwTimer <= 0 && Math.abs(hazard.x - playerCenterX) < 460) {
            hazard.throwTimer = 2.1 + ((Math.floor(globalTime * 3) % 5) * 0.17);
            thrownSnowballs.push({ x: hazard.x + (hazard.dir > 0 ? 20 : 0), y: groundYAt(hazard.x) - 40, vx: (playerCenterX < hazard.x ? -1 : 1) * (150 + hazard.speed * 0.25), vy: -205, r: 9 });
          }
        }
        const isTree = hazard.type === 'treeCarrier';
        const hx = hazard.x + (hazard.dir < 0 && isTree ? 14 : 0);
        const hw = isTree ? hazard.w : (hazard.type === 'snowball' ? 38 * hazard.size : hazard.w);
        const hh = hazard.type === 'snowball' ? 38 * hazard.size : hazard.h;
        const hy = groundYAt(hazard.x) - hh;
        if (rectsOverlap(player.x + 10, player.y + 7, player.w - 20, player.h - 8, hx + 3, hy + 3, hw - 6, hh - 4) && hazard.cooldown <= 0) {
          hazard.cooldown = 1.05;
          if (hazard.type === 'treeCarrier') {
            applyTreeDamage(15, 'TREE TRAFFIC JAM!', hazard.dir * 220);
            spawnFloatingText(playerCenterX, player.y - 44, 'TWO TREES, ONE SIDEWALK!', '#fde68a');
          } else if (hazard.type === 'snowball') {
            applyTreeDamage(12, 'RUNAWAY SNOWBALL!', -hazard.dir * 175);
          } else if (hazard.type === 'cat') {
            applyTreeDamage(9, 'CAT UNDERFOOT!', -hazard.dir * 140);
          } else {
            const labels = { skier: 'SKIER CUTS THROUGH!', cyclist: 'PRESENT DELIVERY BIKE!', suitcase: 'SUITCASE TRAFFIC!', boxWorker: 'BOXES EVERYWHERE!' };
            applyTreeDamage(13, labels[hazard.type] || 'BUSY SIDEWALK!', -hazard.dir * 190);
          }
        }
      }
      for (let i = thrownSnowballs.length - 1; i >= 0; i--) {
        const ball = thrownSnowballs[i];
        ball.vy += 470 * dt;
        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;
        if (rectsOverlap(player.x + 10, player.y + 8, player.w - 20, player.h - 10, ball.x - ball.r, ball.y - ball.r, ball.r * 2, ball.r * 2)) {
          applyTreeDamage(8, 'SNOWBALL TO THE TREE!', Math.sign(ball.vx) * 100);
          thrownSnowballs.splice(i, 1);
        } else if (ball.y > groundYAt(ball.x) + 10 || ball.x < cameraX - 120 || ball.x > cameraX + viewWidth + 200) {
          thrownSnowballs.splice(i, 1);
        }
      }

      // --------------------------------------------------------------------------
      // FALLING CONSTRUCTION HAZARDS
      // --------------------------------------------------------------------------
      for (const haz of fallingHazards) {
        haz.timer += dt;
        if (!haz.active) {
          if (haz.timer >= haz.period) {
            haz.active = true;
            haz.timer = 0;
            haz.y = groundYAt(haz.x) - haz.spawnYOffset;
            haz.vy = 110;
          }
        } else {
          haz.vy += 980 * dt;
          haz.y += haz.vy * dt;

          if (rectsOverlap(player.x + 8, player.y + 4, player.w - 16, player.h - 6, haz.x - 10, haz.y - 14, 20, 26)) {
            haz.active = false;
            applyTreeDamage(15, 'FALLING DEBRIS!', -110);
          } else if (haz.y >= groundYAt(haz.x)) {
            haz.active = false;
            spawnParticles(haz.x, groundYAt(haz.x) - 4, 8, haz.type === 'icicle' ? '#bae6fd' : '#d97706', 110, false);
          }
        }
      }

      // --------------------------------------------------------------------------
      // OLD TOWN CROSSINGS: PASSING TRAMS (they glide along the street rails)
      // --------------------------------------------------------------------------
      for (const tram of trams) {
        const tramCenter = tram.x + tram.w * 0.5;
        const playerCenter = player.x + player.w * 0.5;
        if (!tram.warned && Math.abs(playerCenter - tramCenter) < 300) {
          tram.warned = true;
          sfx.sfxCarHonk();
        } else if (Math.abs(playerCenter - tramCenter) > 520) {
          tram.warned = false;
        }

        if (
          rectsOverlap(
            player.x + 8, player.y + 6, player.w - 16, player.h - 8,
            tram.x + 12, groundYAt(tram.x) - tram.h + 12, tram.w - 24, tram.h - 12
          )
        ) {
          applyTreeDamage(20, 'CLIPPED BY TRAM!', (playerCenter < tramCenter ? -1 : 1) * 240);
        }
      }

      // --------------------------------------------------------------------------
      // METRO DIG: TIMED MACHINERY (pistons) & ROLLING TEMPORARY BARRIERS
      // --------------------------------------------------------------------------
      for (const piston of pistons) {
        piston.timer += dt;
        const headY = groundYAt(piston.x) - pistonHeadOffset(piston);
        if (
          rectsOverlap(
            player.x + 8, player.y + 4, player.w - 16, player.h - 6,
            piston.x - piston.w * 0.5, headY - 26, piston.w, 42
          )
        ) {
          applyTreeDamage(16, 'TIMED PRESS SLAMMED YOU!', -120);
        }
      }

      for (const cart of barrierCarts) {
        if (cart.dwell > 0) {
          cart.dwell = Math.max(0, cart.dwell - dt);
        } else {
          cart.x += cart.dir * cart.speed * dt;
          if (cart.x <= cart.minX) {
            cart.x = cart.minX;
            cart.dir = 1;
            cart.dwell = cart.pause;
          } else if (cart.x >= cart.maxX) {
            cart.x = cart.maxX;
            cart.dir = -1;
            cart.dwell = cart.pause;
          }
        }
        if (
          rectsOverlap(
            player.x + 8, player.y + 6, player.w - 16, player.h - 8,
            cart.x, groundYAt(cart.x) - 46, 74, 46
          )
        ) {
          applyTreeDamage(14, 'HIT BY BARRIER CART!', -cart.dir * 210);
        }
      }

      // --------------------------------------------------------------------------
      // HOME STRETCH: NEIGHBOURS CHEER YOU ON (one free heal & confetti each)
      // --------------------------------------------------------------------------
      for (const helper of helpers) {
        if (helper.used) continue;
        if (Math.abs((player.x + player.w * 0.5) - (helper.x + 18)) < 64) {
          helper.used = true;
          const before = player.treeFullness;
          player.treeFullness = Math.min(100, player.treeFullness + 8);
          const healed = player.treeFullness - before;
          player.bonusPoints += 50;
          sfx.sfxCocoaHeal();
          spawnParticles(helper.x + 18, groundYAt(helper.x) - 60 - helper.yOffset, 14, '#fde047', 150, false);
          spawnParticles(helper.x + 18, groundYAt(helper.x) - 60 - helper.yOffset, 10, '#f472b6', 150, false);
          spawnFloatingText(
            helper.x + 18,
            groundYAt(helper.x) - 96 - helper.yOffset,
            healed > 0 ? `🎉 NEIGHBOURS CHEER! +${healed}% TREE` : '🎉 NEIGHBOURS CHEER! +50 PTS',
            '#4ade80'
          );
        }
      }

      // --------------------------------------------------------------------------
      // COLLECTIBLE BAUBLES
      // --------------------------------------------------------------------------
      for (const b of baubles) {
        if (b.collected) continue;
        const by = groundYAt(b.x) - b.yOffset + Math.sin(globalTime * 3.4 + b.bobPhase) * 5;
        if (rectsOverlap(player.x, player.y, player.w, player.h, b.x - b.r, by - b.r, b.r * 2, b.r * 2)) {
          b.collected = true;
          player.collectedBaubles.push(b.color);
          const combo = gameLogic.registerBaubleCombo(player.baubleCombo, player.baubleComboTimer);
          player.baubleCombo = combo.combo;
          player.baubleComboTimer = combo.timer;
          player.baubleComboPoints += combo.points;
          sfx.sfxBauble();
          spawnParticles(b.x, by, 14, b.color.light, 150, false);
          const comboNotice = combo.points > 0 ? ` • STREAK x${combo.combo} +${combo.points}` : '';
          // Christmas Lights Switch-On: every bauble is worth double for 10s.
          const lightsBonus = streetEvents.lightsOn ? 150 : 0;
          if (lightsBonus > 0) player.bonusPoints += lightsBonus;
          const doubleNotice = lightsBonus > 0 ? ' • ✨DOUBLE' : '';
          spawnFloatingText(b.x, by - 14, `+${150 + lightsBonus} ${b.color.name}${comboNotice}${doubleNotice}`, b.color.light);
        }
      }

      // --------------------------------------------------------------------------
      // SHIELD STAR PICKUPS (one hit blocked per star)
      // --------------------------------------------------------------------------
      for (const pickup of shieldPickups) {
        if (pickup.collected) continue;
        const py = groundYAt(pickup.x) - pickup.yOffset + Math.sin(globalTime * 3 + pickup.bobPhase) * 5;
        if (rectsOverlap(player.x, player.y, player.w, player.h, pickup.x - pickup.r, py - pickup.r, pickup.r * 2, pickup.r * 2)) {
          pickup.collected = true;
          player.shieldCharges += 1;
          sfx.sfxShield();
          spawnParticles(pickup.x, py, 18, '#67e8f9', 170, false);
          spawnFloatingText(pickup.x, py - 18, `+1 SHIELD (${player.shieldCharges})`, '#67e8f9');
        }
      }

      // --------------------------------------------------------------------------
      // PARTICLES & FLOATING TEXTS
      // --------------------------------------------------------------------------
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        p.vy += (p.gravity !== undefined ? p.gravity : 420) * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vRot * dt;
        if (p.grow) p.size += p.grow * dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const ft = floatingTexts[i];
        ft.life -= dt;
        ft.y -= 34 * dt;
        if (ft.life <= 0) floatingTexts.splice(i, 1);
      }

      // Resting animation timers, reactive dog-shooing & lingering speech bubbles
      updateRestAnimations(dt);

      // -------------------------------------------------------------------------- 
      // RANDOM STREET EVENTS (scheduler, wind, snowbanks & event entities)
      // --------------------------------------------------------------------------
      updateStreetEvents(dt);

      // --------------------------------------------------------------------------
      // FROSTBITE BOULEVARD: SEEDED WIND GUSTS & BIOME CHANGE ANNOUNCEMENTS
      // --------------------------------------------------------------------------
      const playerBiome = biomeAt(player.x + player.w * 0.5);
      if (playerBiome.id === 'frostbite') {
        if (biomeWind.strength !== 0) {
          biomeWind.gustTimer -= dt;
          if (biomeWind.gustTimer <= 0) {
            biomeWind.strength = 0;
            biomeWind.timer = 7 + biomeWind.rng() * 6;
          }
        } else {
          biomeWind.timer -= dt;
          if (biomeWind.timer <= 0) {
            const gustDir = biomeWind.rng() < 0.5 ? -1 : 1;
            biomeWind.strength = gustDir * (430 + biomeWind.rng() * 130);
            biomeWind.gustTimer = 2.6 + biomeWind.rng() * 1.2;
            sfx.sfxWindGust();
          }
        }
      } else if (biomeWind.strength !== 0) {
        biomeWind.strength = 0;
        biomeWind.timer = 6;
      }

      if (playerBiome.id !== lastBiomeId) {
        if (lastBiomeId) {
          spawnFloatingText(
            player.x + player.w * 0.5,
            player.y - 44,
            `📍 ${playerBiome.name.toUpperCase()}`,
            playerBiome.accent
          );
        }
        lastBiomeId = playerBiome.id;
      }

      // -------------------------------------------------------------------------- 
      // CAMERA FOLLOW & VICTORY CHECK
      // --------------------------------------------------------------------------
      const targetCamX = Math.max(0, Math.min(worldWidth - viewWidth, player.x - viewWidth * 0.34));
      cameraX += (targetCamX - cameraX) * Math.min(1, 8 * dt);

      if (gameLogic.canEndRun(gameState) && player.x + player.w >= activeLevels[levelIndex].endX) {
        completeCurrentLevel();
      }
    }

    // ----------------------------------------------------------------------------
