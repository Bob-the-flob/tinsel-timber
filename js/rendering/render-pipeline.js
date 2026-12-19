// 8. RENDERING PIPELINE
    // ----------------------------------------------------------------------------
    function render() {
      const gy = getGroundY();

      // 1. Evening Winter Sky Gradient — each biome has its own colorway and the
      //    strips cross-fade so neighbouring biomes blend together at the borders.
      const skyStripW = 40;
      for (let sx = 0; sx < viewWidth; sx += skyStripW) {
        const pal = skyPaletteAt(cameraX + sx + skyStripW * 0.5);
        const skyGrad = ctx.createLinearGradient(0, 0, 0, gy);
        skyGrad.addColorStop(0, pal.top);
        skyGrad.addColorStop(0.55, pal.middle);
        skyGrad.addColorStop(1, pal.horizon);
        ctx.fillStyle = skyGrad;
        ctx.fillRect(sx, 0, skyStripW + 1, viewHeight);
      }

      // Glowing Crescent Moon & Stars
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(viewWidth * 0.82, 85, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0d1834';
      ctx.beginPath();
      ctx.arc(viewWidth * 0.82 + 11, 78, 25, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();

      // Camera + Screen Shake
      let shakeX = 0;
      let shakeY = 0;
      if (shakeTime > 0) {
        shakeX = (Math.random() - 0.5) * shakeIntensity * 2;
        shakeY = (Math.random() - 0.5) * shakeIntensity * 2;
      }
      ctx.translate(-cameraX + shakeX, shakeY);

      // 2. Parallax City Skyline
      for (const b of buildings) {
        const bx = b.x + cameraX * 0.35;
        if (bx + b.w < cameraX - 100 || bx > cameraX + viewWidth + 100) continue;

        ctx.fillStyle = mixedWallColor(b.x + b.w * 0.5, b.colorIndex);
        ctx.fillRect(bx, groundYAt(b.x) - b.h, b.w, b.h);

        // Snow cap on roof
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.roundRect(bx - 4, groundYAt(b.x) - b.h - 6, b.w + 8, 12, 6);
        ctx.fill();

        // Festive string lights along the roofline during the Lights Switch-On event
        if (streetEvents.lightsOn) {
          const bulbColors = ['#ef4444', '#fde047', '#3b82f6', '#10b981', '#a855f7'];
          for (let lx = 10; lx < b.w - 6; lx += 26) {
            ctx.fillStyle = bulbColors[Math.floor((b.x + lx) / 26) % bulbColors.length];
            ctx.beginPath();
            ctx.arc(bx + lx, groundYAt(b.x) - b.h + 12, 3.4, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Lit Windows
        for (const win of b.windows) {
          ctx.fillStyle = win.lit ? (win.warm ? '#fde047' : '#bae6fd') : '#0f172a';
          ctx.fillRect(bx + win.rx, groundYAt(b.x) - b.h + win.ry, 16, 22);
        }

        if (b.hasWreath) {
          const wx = bx + b.w * 0.5;
          const wy = groundYAt(b.x) - 44;
          ctx.strokeStyle = '#15803d';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(wx, wy, 11, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(wx, wy - 11, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 3. Festive Christmas Tree Market (Start Zone)
      drawChristmasMarket(ctx, 40, groundYAt(40));

      // 4. Street Lamp Posts (they flare brightly during the Lights Switch-On event)
      for (const lp of lampPosts) {
        if (lp.x < cameraX - 80 || lp.x > cameraX + viewWidth + 80) continue;
        drawLampPost(ctx, lp.x, groundYAt(lp.x));
        if (streetEvents.lightsOn) {
          const flare = ctx.createRadialGradient(lp.x, groundYAt(lp.x) - 140, 4, lp.x, groundYAt(lp.x) - 140, 120);
          flare.addColorStop(0, 'rgba(254, 240, 138, 0.5)');
          flare.addColorStop(1, 'rgba(254, 240, 138, 0)');
          ctx.fillStyle = flare;
          ctx.beginPath();
          ctx.arc(lp.x, groundYAt(lp.x) - 140, 120, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 5. Cocoa & Pine Care Stands
      for (const stand of cocoaStands) {
        if (stand.x < cameraX - 140 || stand.x > cameraX + viewWidth + 140) continue;
        drawCocoaStand(ctx, stand, groundYAt(stand.x));
      }

      // 6. 2.5D Road Crossings (Asphalt Perspective Corridor + Traffic Lights + Oncoming Cars)
      for (const tc of trafficCrossings) {
        if (tc.x + tc.w < cameraX - 150 || tc.x > cameraX + viewWidth + 150) continue;
        drawRoadCrossing25D(ctx, tc, groundYAt(tc.x));
      }

      // Draw 2.5D Oncoming Cars sorted back-to-front
      const sortedCars = [...cars].sort((a, b) => a.depth - b.depth);
      for (const car of sortedCars) {
        drawOncomingCar25D(ctx, car, groundYAt(car.roadX));
      }

      // 7. Solid Snowy Sidewalk Ground & Construction Trenches. The pavement
      // follows the generated terrain profile instead of flattening at the screen baseline.
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(cameraX - 50, gy - 360, viewWidth + 100, viewHeight - gy + 410);

      for (const seg of groundSegments) {
        if (seg.x + seg.w < cameraX - 60 || seg.x > cameraX + viewWidth + 60) continue;
        const groundStripW = 36;
        for (let gsx = Math.max(seg.x, cameraX - 60); gsx < Math.min(seg.x + seg.w, cameraX + viewWidth + 60); gsx += groundStripW) {
          const gw = Math.min(groundStripW, seg.x + seg.w - gsx);
          const y0 = groundYAt(gsx);
          const y1 = groundYAt(gsx + gw);
          const ym = groundYAt(gsx + gw * 0.5);
          const tints = groundTintsAt(gsx + gw * 0.5);
          ctx.fillStyle = tints.pavement;
          ctx.beginPath(); ctx.moveTo(gsx, y0); ctx.lineTo(gsx + gw, y1); ctx.lineTo(gsx + gw, y1 + 26); ctx.lineTo(gsx, y0 + 26); ctx.closePath(); ctx.fill();
          if (tints.cobble > 0.22) {
            ctx.fillStyle = `rgba(15, 23, 42, ${0.16 + tints.cobble * 0.18})`;
            for (let cxp = gsx + 5; cxp < gsx + gw - 4; cxp += 18) {
              ctx.beginPath(); ctx.ellipse(cxp, ym + 10, 6.5, 3.2, 0, 0, Math.PI * 2); ctx.fill();
            }
          }
          ctx.fillStyle = tints.snow;
          ctx.beginPath(); ctx.moveTo(gsx, y0 - 3); ctx.lineTo(gsx + gw, y1 - 3); ctx.lineTo(gsx + gw, y1 + 7); ctx.lineTo(gsx, y0 + 7); ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
          ctx.beginPath(); ctx.moveTo(gsx, y0 + 7); ctx.lineTo(gsx + gw, y1 + 7); ctx.lineTo(gsx + gw, y1 + 11); ctx.lineTo(gsx, y0 + 11); ctx.closePath(); ctx.fill();
        }
      }

      // Slippery Ice Patches on Sidewalk
      for (const ice of icePatches) {
        if (ice.x + ice.w < cameraX - 50 || ice.x > cameraX + viewWidth + 50) continue;
        const iceY = groundYAt(ice.x);
        ctx.fillStyle = '#7dd3fc';
        ctx.fillRect(ice.x, iceY - 4, ice.w, 9);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(ice.x + 8, groundYAt(ice.x + 8) - 3, ice.w - 16, 3);
      }

      // Snowy street surfaces and grades: black ice, slush, drifts, cobbles and hills.
      for (const feature of sidewalkHazards) {
        if (feature.x + feature.w < cameraX - 50 || feature.x > cameraX + viewWidth + 50) continue;
        drawSidewalkHazard(ctx, feature, groundYAt(feature.x));
      }

      // Construction Trenches + Sawhorse Barriers
      for (const tr of trenches) {
        if (tr.x + tr.w < cameraX - 120 || tr.x > cameraX + viewWidth + 120) continue;
        const trenchGroundY = groundYAt(tr.x);
        if (tr.style === 'hill') {
          // The Home Stretch hill gap: a deep, snow-lined ravine
          ctx.fillStyle = '#0b1220';
          ctx.fillRect(tr.x, trenchGroundY, tr.w, tr.depth);
          ctx.fillStyle = '#1e3a5f';
          ctx.fillRect(tr.x + 4, trenchGroundY, 8, tr.depth);
          ctx.fillRect(tr.x + tr.w - 12, trenchGroundY, 8, tr.depth);
          ctx.fillStyle = '#e0f2fe';
          for (let iy = trenchGroundY + 18; iy < trenchGroundY + tr.depth - 8; iy += 26) {
            ctx.beginPath();
            ctx.moveTo(tr.x + 4, iy);
            ctx.lineTo(tr.x + 16, iy + 12);
            ctx.lineTo(tr.x + 4, iy + 20);
            ctx.closePath();
            ctx.fill();
          }
          drawConstructionBarrier(ctx, tr.x - 30, trenchGroundY);
          continue;
        }
        // Deep pit interior
        ctx.fillStyle = '#090d16';
        ctx.fillRect(tr.x, trenchGroundY, tr.w, tr.depth);
        // Exposed dirt & pipes
        ctx.fillStyle = '#451a03';
        ctx.fillRect(tr.x + 4, trenchGroundY + tr.depth - 24, tr.w - 8, 24);
        ctx.fillStyle = '#64748b';
        ctx.fillRect(tr.x + 12, trenchGroundY + tr.depth - 34, tr.w - 24, 10);

        // Caution sign inside trench
        ctx.fillStyle = '#facc15';
        ctx.font = '900 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`⚠ ${tr.label}`, tr.x + tr.w * 0.5, trenchGroundY + 44);

        // Sawhorse barriers at both sides of trench
        drawConstructionBarrier(ctx, tr.x - 30, trenchGroundY);
        drawConstructionBarrier(ctx, tr.x + tr.w + 6, trenchGroundY);
      }

      // 8. Elevated Platforms (Crates, Scaffolding, Archways, Moving Gear, Hill)
      for (const plat of platforms) {
        if (plat.x + plat.w < cameraX - 80 || plat.x > cameraX + viewWidth + 80) continue;
        const py = groundYAt(plat.x) - plat.yOffset;
        if (plat.style === 'crate') {
          ctx.fillStyle = '#92400e';
          ctx.fillRect(plat.x, py, plat.w, plat.yOffset);
          ctx.strokeStyle = '#d97706';
          ctx.lineWidth = 2;
          ctx.strokeRect(plat.x + 2, py + 2, plat.w - 4, plat.yOffset - 4);
        } else if (plat.style === 'arch') {
          ctx.fillStyle = '#6b7280';
          ctx.fillRect(plat.x, py, plat.w, 14);
          ctx.fillStyle = '#9ca3af';
          for (let ax = plat.x + 10; ax < plat.x + plat.w - 8; ax += 26) {
            ctx.fillRect(ax, py + 2, 16, 4);
          }
        } else if (plat.style === 'stall' || plat.style === 'tram') {
          // The market stall awning (drawMarketStall) or tram body (drawTram)
          // provides the visuals — only the snow trim is drawn here.
        } else if (plat.style === 'hill') {
          ctx.fillStyle = '#dbe4ee';
          ctx.fillRect(plat.x, py, plat.w, plat.yOffset);
          ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
          ctx.fillRect(plat.x, py + 26, plat.w, plat.yOffset - 26);
        } else if (plat.style === 'moving') {
          ctx.fillStyle = '#334155';
          ctx.fillRect(plat.x, py, plat.w, 14);
          ctx.fillStyle = '#facc15';
          for (let mx = plat.x + 6; mx < plat.x + plat.w - 10; mx += 24) {
            ctx.fillRect(mx, py + 3, 12, 5);
          }
          ctx.fillStyle = '#475569';
          ctx.fillRect(plat.x + 6, py + 14, 6, 26);
          ctx.fillRect(plat.x + plat.w - 12, py + 14, 6, 26);
        } else {
          ctx.fillStyle = '#475569';
          ctx.fillRect(plat.x + 8, py, 6, plat.yOffset);
          ctx.fillRect(plat.x + plat.w - 14, py, 6, plat.yOffset);
          ctx.fillStyle = '#b45309';
          ctx.fillRect(plat.x, py, plat.w, 12);
        }
        // Snow top
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(plat.x - 2, py - 3, plat.w + 4, 5);
      }

      // 8B. Market Mile stalls (festive booths brimming with presents)
      for (const stall of marketStalls) {
        if (stall.x < cameraX - 180 || stall.x > cameraX + viewWidth + 180) continue;
        drawMarketStall(ctx, stall, groundYAt(stall.x));
      }

      // 8C. Old Town narrow passages & passing trams
      for (const arch of archways) {
        if (arch.x + arch.w < cameraX - 120 || arch.x > cameraX + viewWidth + 120) continue;
        drawArchway(ctx, arch, groundYAt(arch.x));
      }
      for (const tram of trams) {
        if (tram.x + tram.w < cameraX - 160 || tram.x > cameraX + viewWidth + 160) continue;
        drawTram(ctx, tram, groundYAt(tram.x));
      }

      // 8D. Metro Dig machinery: timed presses & rolling barrier carts
      for (const piston of pistons) {
        if (piston.x < cameraX - 140 || piston.x > cameraX + viewWidth + 140) continue;
        drawPiston(ctx, piston, groundYAt(piston.x));
      }
      for (const cart of barrierCarts) {
        if (cart.x < cameraX - 120 || cart.x > cameraX + viewWidth + 120) continue;
        drawBarrierCart(ctx, cart, groundYAt(cart.x));
      }

      // 8E. Frostbite snowdrifts slow your steps
      for (const drift of snowdrifts) {
        if (drift.x + drift.w < cameraX - 100 || drift.x > cameraX + viewWidth + 100) continue;
        drawSnowdrift(ctx, drift, groundYAt(drift.x));
      }

      // 8F. Home Stretch celebrations: bunting garlands & cheering neighbours
      for (const garland of bunting) {
        if (garland.x1 < cameraX - 120 || garland.x0 > cameraX + viewWidth + 120) continue;
        drawBunting(ctx, garland, groundYAt((garland.x0 + garland.x1) * 0.5));
      }
      for (const helper of helpers) {
        if (helper.x < cameraX - 90 || helper.x > cameraX + viewWidth + 90) continue;
        drawNeighbour(ctx, helper, groundYAt(helper.x));
      }

      // 9. Cozy Destination House atop the final hill, glowing gates between levels
      drawDestinationHouse(ctx, HOME_X, groundYAt(HOME_X) - HILL_TOP_OFFSET);
      for (let i = 0; i < activeLevels.length - 1; i++) {
        const gateX = activeLevels[i].endX - player.w * 0.5;
        if (gateX < cameraX - 120 || gateX > cameraX + viewWidth + 120) continue;
        drawLevelGate(ctx, gateX, groundYAt(gateX), activeLevels[i], i);
      }

      // 10. Collectible Baubles
      for (const b of baubles) {
        if (b.collected) continue;
        if (b.x < cameraX - 50 || b.x > cameraX + viewWidth + 50) continue;
        const by = groundYAt(b.x) - b.yOffset + Math.sin(globalTime * 3.4 + b.bobPhase) * 5;
        drawBauble(ctx, b.x, by, b.r, b.color);
      }

      // Shield star pickups
      for (const pickup of shieldPickups) {
        if (pickup.collected) continue;
        if (pickup.x < cameraX - 50 || pickup.x > cameraX + viewWidth + 50) continue;
        const py = groundYAt(pickup.x) - pickup.yOffset + Math.sin(globalTime * 3 + pickup.bobPhase) * 5;
        drawShieldPickup(ctx, pickup.x, py, pickup.r);
      }

      // 11. Falling Hazards
      for (const haz of fallingHazards) {
        if (!haz.active) continue;
        if (haz.type === 'icicle') {
          ctx.fillStyle = '#bae6fd';
          ctx.beginPath();
          ctx.moveTo(haz.x - 7, haz.y - 16);
          ctx.lineTo(haz.x + 7, haz.y - 16);
          ctx.lineTo(haz.x, haz.y + 14);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = '#b45309';
          ctx.fillRect(haz.x - 10, haz.y - 8, 20, 14);
          ctx.strokeStyle = '#fde68a';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(haz.x - 10, haz.y - 8, 20, 14);
        }
      }

      // 12. Grumpy Pedestrians
      for (const ped of pedestrians) {
        if (ped.x < cameraX - 60 || ped.x > cameraX + viewWidth + 60) continue;
        drawPedestrian(ctx, ped, groundYAt(ped.x));
      }

      // 12B. Snow-town movers, including the increasingly large runaway snowball.
      for (const hazard of movingHazards) {
        if (hazard.x < cameraX - 180 || hazard.x > cameraX + viewWidth + 180) continue;
        drawMovingHazard(ctx, hazard, groundYAt(hazard.x));
      }
      for (const ball of thrownSnowballs) {
        ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#bae6fd'; ctx.beginPath(); ctx.arc(ball.x - 3, ball.y - 3, ball.r * 0.42, 0, Math.PI * 2); ctx.fill();
      }

      // 13. High-Viz Traffic Wardens
      for (const w of wardens) {
        drawTrafficWarden(ctx, w);
      }

      // 14. Dogs
      for (const dog of dogs) {
        if (dog.x < cameraX - 60 || dog.x > cameraX + viewWidth + 60) continue;
        drawDog(ctx, dog, groundYAt(dog.x));
      }

      // 14B. Random street event entities (sleigh, carollers, sledge, plough, …)
      drawStreetEvents(ctx, groundYAt(player.x + player.w * 0.5));

      // 15. Player Duo + Horizontal Christmas Tree
      drawPlayerAndTree(ctx, player);

      // 16. Particles & Floating Texts
      for (const p of particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * (p.alpha !== undefined ? p.alpha : 1);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.isNeedle) {
          ctx.fillRect(-p.size, -1.5, p.size * 2, 3);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      for (const ft of floatingTexts) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, ft.life * 1.4);
        ctx.font = '900 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#090d1a';
        ctx.fillText(ft.text, ft.x + 1.5, ft.y + 1.5);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }

      // 16A. Occasional comic speech bubbles from the resting carriers
      drawRestSpeechBubbles(ctx, player);

      ctx.restore();

      // 16B. Sudden Blizzard & Frostbite gusts: haze & wind streaks (screen space)
      const windVisual = streetEvents.wind + biomeWind.strength;
      if (windVisual !== 0) {
        ctx.fillStyle = 'rgba(224, 240, 255, 0.15)';
        ctx.fillRect(0, 0, viewWidth, viewHeight);
        const windDir = windVisual >= 0 ? 1 : -1;
        const span = viewWidth + 300;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 16; i++) {
          const travel = globalTime * windVisual * 0.45 + i * 173;
          const base = ((travel % span) + span) % span;
          const sx = windDir > 0 ? base - 150 : viewWidth + 150 - base;
          const sy = 40 + ((i * 97) % Math.max(80, viewHeight - 140));
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + windDir * 54, sy + 6);
          ctx.stroke();
        }
      }

      // 17. Foreground Snowfall
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      for (const sf of snowflakes) {
        ctx.beginPath();
        ctx.arc(sf.x, sf.y, sf.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 17B. Festive confetti drifts through the Home Stretch celebrations
      if (biomeAt(cameraX + viewWidth * 0.5).id === 'home') {
        const confettiColors = ['#f472b6', '#fde047', '#4ade80', '#60a5fa', '#fb923c'];
        for (let i = 0; i < 26; i++) {
          const span = viewWidth + 120;
          const fall = (globalTime * (26 + (i % 5) * 7) + i * 97) % (viewHeight + 80);
          const sway = Math.sin(globalTime * 1.6 + i) * 18;
          const confX = (((i * 149 + sway + globalTime * 12) % span) + span) % span - 60;
          ctx.save();
          ctx.translate(confX, fall - 40);
          ctx.rotate(globalTime * 2 + i);
          ctx.fillStyle = confettiColors[i % confettiColors.length];
          ctx.fillRect(-3, -5, 6, 10);
          ctx.restore();
        }
      }

      // 18. HUD Overlay
      if (gameState === 'PLAYING') {
        drawHUD(ctx);
      }
    }

    // ----------------------------------------------------------------------------
