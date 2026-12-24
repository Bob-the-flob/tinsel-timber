// 7. UPDATE SIMULATION
    // ----------------------------------------------------------------------------
    function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
      return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
    }

    const COMPANION_GAP = 30;

    function companionTargetX() {
      // Follow the rear of the carriers in either direction. Keep the art on
      // screen at the left edge; the follower has no collider or world entity.
      return Math.max(22, Math.min(worldWidth - 22,
        player.x + (player.facing < 0 ? player.w + COMPANION_GAP : -COMPANION_GAP)));
    }

    function resetCompanion() {
      companion.x = companionTargetX();
      companion.y = player.y + player.h;
      companion.dir = player.facing;
      companion.step = 0;
      companion.time = 0;
      companion.moving = false;
    }

    function updateCompanion(dt) {
      const targetX = companionTargetX();
      const targetY = player.y + player.h;
      const dir = player.facing < 0 ? -1 : 1;
      // Flip to the new rear side on a turn. Snap after a respawn or a large
      // teleport rather than dragging a pet through a trench or across a level.
      if (dir !== companion.dir || Math.abs(targetX - companion.x) > 190 || Math.abs(targetY - companion.y) > 200) {
        companion.x = targetX;
        companion.y = targetY;
        companion.dir = dir;
        companion.moving = false;
      } else {
        const beforeX = companion.x;
        companion.x += (targetX - companion.x) * (1 - Math.exp(-9 * dt));
        // A tiny delay makes the companion hop up after the carriers, including
        // onto platforms. It never uses or changes the player's collision logic.
        companion.y += (targetY - companion.y) * (1 - Math.exp(-13 * dt));
        const travelled = Math.abs(companion.x - beforeX);
        companion.moving = travelled > 0.15;
        companion.step += travelled * 0.065;
      }
      companion.time += dt;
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

      updateTutorial(dt);
      updateEffectNotice(dt);

      if (gameState !== 'PLAYING') {
        keys.jumpJustPressed = false;
        return;
      }

      // Load before collision as well as after movement. This covers a respawn
      // or a large backtrack into a stretch that was unloaded on an earlier frame.
      if (isEndlessRun()) updateEndlessWorld();

      const gy = getGroundY();

      // Timers & Screen Shake
      player.elapsedTime += dt;
      player.timeBonus = Math.max(0, player.timeBonus - dt * 28);
      player.candyCaneFlickTimer = Math.max(0, player.candyCaneFlickTimer - dt);
      if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
      if (player.baubleComboTimer > 0) {
        player.baubleComboTimer = Math.max(0, player.baubleComboTimer - dt);
        if (player.baubleComboTimer === 0) player.baubleCombo = 0;
      }
      if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
      updateNeedleEffects(dt);
      const streetDt = dt * streetPace(); // time as dogs, people and traffic live it

      // --------------------------------------------------------------------------
      // MANDATORY 10-SECOND REST MECHANIC (effects can change or remove it)
      // --------------------------------------------------------------------------
      const restInterval = runRestInterval();
      if (!player.isResting) {
        if (restAnim.active) endRestAnimation();
        player.workTimer += dt;
        const remaining = restInterval - player.workTimer;
        if (remaining <= 3.0 && remaining > 0) {
          const ceilSec = Math.ceil(remaining);
          if (ceilSec < player.lastWarningSec) {
            player.lastWarningSec = ceilSec;
            sfx.sfxTickWarning();
          }
        }
        if (player.workTimer >= restInterval) {
          player.workTimer = restInterval;
          player.isResting = true;
          player.restTimer = REST_DURATION;
          player.vx = 0;
          player.lastWarningSec = 4;
          sfx.sfxRestStart();
          startRestAnimation();
          if (!restAnim.hadBubble) {
            spawnFloatingText(player.x + player.w * 0.5, player.y - 22, tr('float.resting'), '#38bdf8');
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
          spawnFloatingText(player.x + player.w * 0.5, player.y - 22, tr('float.lifted'), '#4ade80');
        }
      }

      // --------------------------------------------------------------------------
      // PLAYER MOVEMENT & JUMPING (Locked during 1.5s rest; falls straight down if mid-air)
      // --------------------------------------------------------------------------
      if (player.onGround) {
        player.coyoteTimer = 0.12;
        player.springReady = true;
      } else {
        player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
      }

      const jumpPressed = keys.jumpJustPressed;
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
        if (hasEffect('swap')) moveDir = -moveDir;

        if (moveDir !== 0) {
          player.facing = moveDir;
          const accel = player.onIce ? 540 : 2400;
          const targetSpeed = runMoveSpeed() * (player.inSnowbank ? 0.45 : 1);
          player.vx += (moveDir * targetSpeed - player.vx) * Math.min(1, (accel / MOVE_SPEED) * dt);
          if (player.onGround) {
            player.walkCycle += dt * 11;
            if (player.inSnowbank && Math.random() < dt * 9) {
              spawnParticles(player.x + player.w * 0.5, gy, 1, '#f8fafc', 70, false);
            }
          }
        } else {
          // Ground friction eases off while a blizzard or gust is actively pushing.
          const friction = player.onIce ? 260 : (totalWind !== 0 ? 700 : 2100);
          if (Math.abs(player.vx) <= friction * dt) {
            player.vx = 0;
          } else {
            player.vx -= Math.sign(player.vx) * friction * dt;
          }
        }

        // Jump execution
        const groundJump = player.jumpBufferTimer > 0 && player.coyoteTimer > 0;
        const airJump = jumpPressed && !player.onGround && player.coyoteTimer <= 0;
        const springJump = airJump && hasEffect('spring') && player.springReady;
        const caneJump = airJump && !springJump && player.candyCaneCharges > 0;
        if (groundJump || springJump || caneJump) {
          if (springJump) {
            player.springReady = false;
            spawnParticles(player.x + player.w * 0.5, player.y + player.h, 9, '#a7f3d0', 140, false);
          }
          if (caneJump) {
            player.candyCaneCharges -= 1;
            player.candyCaneFlickTimer = 0.22;
            spawnParticles(player.x + player.w * 0.5, player.y + player.h, 9, '#ef4444', 140, false);
            spawnParticles(player.x + player.w * 0.5, player.y + player.h, 9, '#ffffff', 140, false);
          }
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
          tram.x += tram.dir * tram.speed * streetDt;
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
          // Run time, not page time, so a platform starts in the same place every run.
          const wave = Math.sin(player.elapsedTime * plat.motion.speed + plat.motion.phase);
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
      player.vy += runGravity() * dt;
      player.x += player.vx * dt;
      player.y += player.vy * dt;

      // Clamp left world boundary
      if (player.x < 30) {
        player.x = 30;
        player.vx = 0;
      }

      // A large step can cross more than one biome boundary. Refresh the window
      // before collision and pickups so a backward step never runs on a hole in
      // the loaded world; the end-of-frame call still handles the final camera.
      if (isEndlessRun()) updateEndlessWorld();

      // --------------------------------------------------------------------------
      // GROUND, ICE & ONE-WAY PLATFORM COLLISIONS
      // --------------------------------------------------------------------------
      // Capture the fall speed before any landing zeroes it: a hard touchdown
      // earns a startled breath-puff from the carriers and the pal (cosmetic).
      const impactVy = player.vy;
      let landingBreathDone = false;
      const onLanding = () => {
        sfx.sfxLand();
        if (!landingBreathDone) {
          landingBreathDone = true;
          spawnHardLandingBreathPuffs(impactVy);
        }
      };
      const wasOnGround = player.onGround;
      player.onGround = false;
      player.onIce = false;

      for (const seg of groundSegments) {
        const footLeft = player.x + 14;
        const footRight = player.x + player.w - 14;
        if (footRight > seg.x && footLeft < seg.x + seg.w) {
          if (prevBottom <= gy + 12 && player.y + player.h >= gy && player.vy >= 0) {
            player.y = gy - player.h;
            player.vy = 0;
            player.onGround = true;
            player.ridePlat = null;
            if (!wasOnGround) onLanding();

            for (const ice of icePatches) {
              if (footRight > ice.x && footLeft < ice.x + ice.w) {
                player.onIce = true;
                break;
              }
            }
          }
        }
      }

      // One-way elevated platforms (including dropped present stacks from the
      // Delivery Disaster street event)
      if (player.vy >= 0) {
        const footLeft = player.x + 16;
        const footRight = player.x + player.w - 16;
        for (const plat of platforms) {
          const py = gy - plat.yOffset;
          if (footRight > plat.x && footLeft < plat.x + plat.w) {
            if (prevBottom <= py + 10 && player.y + player.h >= py) {
              player.y = py - player.h;
              player.vy = 0;
              player.onGround = true;
              player.ridePlat = plat;
              if (!wasOnGround) onLanding();
            }
          }
        }
        for (const plat of streetEvents.eventPlatforms) {
          const py = gy - plat.yOffset;
          if (footRight > plat.x && footLeft < plat.x + plat.w) {
            if (prevBottom <= py + 10 && player.y + player.h >= py) {
              player.y = py - player.h;
              player.vy = 0;
              player.onGround = true;
              if (!wasOnGround) onLanding();
            }
          }
        }
      }

      // Construction Trench Fall Check
      for (const tr of trenches) {
        const pCenter = player.x + player.w * 0.5;
        if (pCenter > tr.x && pCenter < tr.x + tr.w && player.y + player.h > gy + 36) {
          applyTreeDamage(18, 'FELL IN TRENCH!', 0);
          player.x = tr.x - player.w - 18;
          player.y = gy - player.h;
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
          recordEndlessCollected(stand, 'cocoaStands');
          const healed = restoreTree(15, hasEffect('cocoafest') || hasEffect('cocoaless'));
          player.bonusPoints += 100;
          sfx.sfxCocoaHeal();
          spawnParticles(stand.x + 32, gy - 45, 16, '#4ade80', 150, false);
          spawnFloatingText(
            stand.x + 32,
            gy - 75,
            healed > 0 ? tr('float.cocoaHeal', { healed }) : tr('float.cocoaPoints'),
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
            tc.carSpawnTimer = (1.45 + tc.rng() * 0.7) * (hasEffect('rush') ? 0.55 : 1);
            const laneOffset = tc.rng() < 0.5 ? tc.w * 0.30 : tc.w * 0.70;
            const carColors = ['#ef4444', '#3b82f6', '#f59e0b', '#10b981', '#e2e8f0'];
            cars.push({
              tc,
              roadX: tc.x + laneOffset,
              depth: 0.0, // 0 = distant horizon, 1 = crosswalk foreground
              speed: 0.68 + tc.rng() * 0.16,
              color: carColors[Math.floor(tc.rng() * carColors.length)],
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
          car.depth = Math.min(0.71, car.depth + car.speed * 0.25 * streetDt);
        } else {
          car.depth += car.speed * streetDt;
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
            player.y + player.h > gy - 44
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

        w.x += dir * w.speed * streetDt;
        w.chaseDist += w.speed * streetDt;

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
        if (w.y + w.h >= gy) {
          w.y = gy - w.h;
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
          dog.x += dog.dir * 165 * streetDt;
        } else {
          dog.state = 'PATROL';
          dog.x += dog.dir * 75 * streetDt;
          if (dog.x > dog.homeX + dog.range) dog.dir = -1;
          if (dog.x < dog.homeX - dog.range) dog.dir = 1;
        }

        if (
          dog.biteCooldown <= 0 &&
          rectsOverlap(player.x + 6, player.y + 8, player.w - 12, player.h - 8, dog.x, gy - dog.h, dog.w, dog.h)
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
        ped.step += streetDt * 9;
        ped.x += ped.dir * ped.speed * streetDt;
        if (ped.x >= ped.maxX) {
          ped.x = ped.maxX;
          ped.dir = -1;
        } else if (ped.x <= ped.minX) {
          ped.x = ped.minX;
          ped.dir = 1;
        }

        if (rectsOverlap(player.x + 8, player.y + 6, player.w - 16, player.h - 6, ped.x + 3, gy - ped.h + 4, ped.w - 6, ped.h - 4)) {
          applyTreeDamage(12, 'BUMPED COMMUTER!', -ped.dir * 150);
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
            haz.y = gy - haz.spawnYOffset;
            haz.vy = 110;
          }
        } else {
          haz.vy += 980 * dt;
          haz.y += haz.vy * dt;

          if (rectsOverlap(player.x + 8, player.y + 4, player.w - 16, player.h - 6, haz.x - 10, haz.y - 14, 20, 26)) {
            haz.active = false;
            applyTreeDamage(15, 'FALLING DEBRIS!', -110);
          } else if (haz.y >= gy) {
            haz.active = false;
            spawnParticles(haz.x, gy - 4, 8, haz.type === 'icicle' ? '#bae6fd' : '#d97706', 110, false);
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
            tram.x + 12, gy - tram.h + 12, tram.w - 24, tram.h - 12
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
        const headY = gy - pistonHeadOffset(piston);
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
          cart.x += cart.dir * cart.speed * streetDt;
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
            cart.x, gy - 46, 74, 46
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
          recordEndlessCollected(helper, 'helpers');
          const healed = restoreTree(8);
          player.bonusPoints += 50;
          sfx.sfxCocoaHeal();
          spawnParticles(helper.x + 18, gy - 60 - helper.yOffset, 14, '#fde047', 150, false);
          spawnParticles(helper.x + 18, gy - 60 - helper.yOffset, 10, '#f472b6', 150, false);
          spawnFloatingText(
            helper.x + 18,
            gy - 96 - helper.yOffset,
            healed > 0 ? tr('float.cheerHeal', { healed }) : tr('float.cheerPoints'),
            '#4ade80'
          );
        }
      }

      // --------------------------------------------------------------------------
      // COLLECTIBLE BAUBLES
      // --------------------------------------------------------------------------
      for (const b of baubles) {
        if (b.collected) continue;
        const pull = magnetPull(b.x, gy - b.yOffset, dt);
        b.x += pull.x;
        b.yOffset -= pull.y;
        const by = gy - b.yOffset + Math.sin(globalTime * 3.4 + b.bobPhase) * 5;
        if (rectsOverlap(player.x, player.y, player.w, player.h, b.x - b.r, by - b.r, b.r * 2, b.r * 2)) {
          b.collected = true;
          recordEndlessCollected(b, 'baubles');
          player.collectedBaubles.push(b.color);
          const combo = gameLogic.registerBaubleCombo(
            player.baubleCombo, player.baubleComboTimer, hasEffect('shortstreak') ? 2.5 : undefined);
          player.baubleCombo = combo.combo;
          player.baubleComboTimer = combo.timer;
          player.baubleComboPoints += combo.points;
          sfx.sfxBauble();
          spawnParticles(b.x, by, 14, b.color.light, 150, false);
          const comboNotice = combo.points > 0 ? tr('float.baubleCombo', { combo: combo.combo, points: combo.points }) : '';
          // Christmas Lights Switch-On: every bauble is worth double for 10s.
          // The Golden baubles effect doubles them for the whole run.
          const worth = 150 * (streetEvents.lightsOn ? 2 : 1) * (hasEffect('golden') ? 2 : 1);
          player.bonusPoints += worth - 150; // the score itself counts 150 for each bauble
          const doubleNotice = streetEvents.lightsOn ? tr('float.baubleDouble') : '';
          spawnFloatingText(b.x, by - 14, `+${worth} ${getBaubleColorName(b.color)}${comboNotice}${doubleNotice}`, b.color.light);
        }
      }

      // --------------------------------------------------------------------------
      // Candy canes stack without a cap; each powers one extra airborne jump.
      for (const pickup of candyCanePickups) {
        if (pickup.collected) continue;
        const py = gy - pickup.yOffset + Math.sin(globalTime * 3 + pickup.bobPhase) * 5;
        if (rectsOverlap(player.x, player.y, player.w, player.h, pickup.x - pickup.r, py - pickup.r, pickup.r * 2, pickup.r * 2)) {
          pickup.collected = true;
          recordEndlessCollected(pickup, 'candyCanePickups');
          player.candyCaneCharges += 1;
          sfx.sfxShield();
          spawnParticles(pickup.x, py, 12, '#ef4444', 130, false);
          spawnParticles(pickup.x, py, 12, '#ffffff', 130, false);
          spawnFloatingText(pickup.x, py - 18, tr('float.candyCane', { count: player.candyCaneCharges }), '#ffffff');
        }
      }

      // SHIELD STAR PICKUPS (one hit blocked per star)
      // --------------------------------------------------------------------------
      for (const pickup of shieldPickups) {
        if (pickup.collected) continue;
        const py = gy - pickup.yOffset + Math.sin(globalTime * 3 + pickup.bobPhase) * 5;
        if (rectsOverlap(player.x, player.y, player.w, player.h, pickup.x - pickup.r, py - pickup.r, pickup.r * 2, pickup.r * 2)) {
          pickup.collected = true;
          recordEndlessCollected(pickup, 'shieldPickups');
          player.shieldCharges += 1;
          sfx.sfxShield();
          spawnParticles(pickup.x, py, 18, '#67e8f9', 170, false);
          spawnFloatingText(pickup.x, py - 18, tr('float.shield', { count: player.shieldCharges }), '#67e8f9');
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
      // FROSTBITE BOULEVARD (OR ANYWHERE, WITH THE EFFECT): SEEDED WIND GUSTS &
      // BIOME CHANGE ANNOUNCEMENTS
      // --------------------------------------------------------------------------
      const playerBiome = biomeAt(player.x + player.w * 0.5);
      if (playerBiome.id === 'frostbite' || hasEffect('wind')) {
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
            tr('float.biome', { name: getBiomeName(playerBiome).toUpperCase() }),
            playerBiome.accent
          );
        }
        lastBiomeId = playerBiome.id;
      }

      // --------------------------------------------------------------------------
      // CAMERA FOLLOW, STREET GROWTH & VICTORY CHECK
      // --------------------------------------------------------------------------
      updateCompanion(dt);
      const targetCamX = Math.max(0, Math.min(worldWidth - viewWidth, player.x - viewWidth * 0.34));
      cameraX += (targetCamX - cameraX) * Math.min(1, 8 * dt);

      if (isEndlessRun()) {
        // Remember the furthest point for the results card, then maintain the
        // sliding window: one behind, the current stretch, and three ahead.
        if (player.x > endlessMaxX) endlessMaxX = player.x;
        updateEndlessWorld();
      } else if (gameLogic.canEndRun(gameState) && player.x + player.w >= activeLevels[levelIndex].endX) {
        completeCurrentLevel();
      }
    }

    // ----------------------------------------------------------------------------
