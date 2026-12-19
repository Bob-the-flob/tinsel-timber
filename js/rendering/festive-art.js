// 9B. FESTIVE ADVENTURE ART — additive street life, routes, pickups and HUD.
    // ----------------------------------------------------------------------------
    function drawFestiveSurfaces(c, gy) {
      for (const patch of festiveSurfacePatches) {
        if (patch.x + patch.w < cameraX - 80 || patch.x > cameraX + viewWidth + 80) continue;
        c.save();
        if (patch.type === 'blackice') {
          c.fillStyle = 'rgba(15, 23, 42, 0.82)';
          c.beginPath();
          c.roundRect(patch.x, gy - 5, patch.w, 11, 5);
          c.fill();
          c.strokeStyle = '#bae6fd';
          c.lineWidth = 1.5;
          for (let x = patch.x + 18; x < patch.x + patch.w - 12; x += 42) {
            c.beginPath();
            c.moveTo(x, gy - 2);
            c.lineTo(x + 19, gy - 2);
            c.stroke();
          }
        } else if (patch.type === 'slush') {
          c.fillStyle = 'rgba(100, 116, 139, 0.82)';
          c.beginPath();
          c.ellipse(patch.x + patch.w * 0.5, gy - 1, patch.w * 0.5, 8, 0, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = '#bae6fd';
          for (let x = patch.x + 18; x < patch.x + patch.w - 10; x += 34) {
            c.beginPath();
            c.arc(x, gy - 3, 3, 0, Math.PI * 2);
            c.fill();
          }
        } else if (patch.type === 'deepSnow') {
          c.fillStyle = '#f8fafc';
          c.beginPath();
          c.moveTo(patch.x, gy);
          for (let x = patch.x; x <= patch.x + patch.w; x += 24) {
            c.quadraticCurveTo(x + 12, gy - 20 - (x % 3) * 2, x + 24, gy);
          }
          c.closePath();
          c.fill();
          c.strokeStyle = '#cbd5e1';
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(patch.x + 12, gy - 5);
          c.quadraticCurveTo(patch.x + patch.w * 0.5, gy - 17, patch.x + patch.w - 12, gy - 5);
          c.stroke();
        } else if (patch.type === 'cobble') {
          c.fillStyle = '#64748b';
          for (let x = patch.x + 8; x < patch.x + patch.w - 8; x += 24) {
            c.save();
            c.translate(x, gy - 3);
            c.rotate(Math.sin(x * 0.7) * 0.18);
            c.beginPath();
            c.roundRect(-9, -5, 18, 9, 3);
            c.fill();
            c.restore();
          }
        } else {
          const uphill = patch.type === 'uphill';
          c.fillStyle = uphill ? 'rgba(251, 191, 36, 0.2)' : 'rgba(96, 165, 250, 0.2)';
          c.fillRect(patch.x, gy - 5, patch.w, 10);
          c.fillStyle = uphill ? '#fde047' : '#93c5fd';
          c.font = '900 15px sans-serif';
          c.textAlign = 'center';
          for (let x = patch.x + 24; x < patch.x + patch.w - 10; x += 48) {
            c.fillText(uphill ? '▲' : '▼', x, gy - 10);
          }
          c.fillStyle = 'rgba(15, 23, 42, 0.88)';
          c.beginPath();
          c.roundRect(patch.x + patch.w * 0.5 - 43, gy - 42, 86, 18, 7);
          c.fill();
          c.font = '900 9px sans-serif';
          c.fillText(uphill ? '▲ UPHILL' : '▼ DOWNHILL', patch.x + patch.w * 0.5, gy - 29);
        }
        c.restore();
      }
    }

    function drawFestiveRoutePlatform(c, platform, gy) {
      const py = gy - platform.yOffset;
      const active = isFestiveRoutePlatformSolid(platform);
      c.save();
      c.globalAlpha = active ? 1 : 0.78;
      c.strokeStyle = 'rgba(203, 213, 225, 0.42)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(platform.x + 10, py + 12);
      c.lineTo(platform.x + 20, py + 34);
      c.moveTo(platform.x + platform.w - 10, py + 12);
      c.lineTo(platform.x + platform.w - 20, py + 34);
      c.stroke();
      c.fillStyle = active ? '#9a5b34' : '#65466a';
      c.beginPath();
      c.roundRect(platform.x, py, platform.w, 13, 3);
      c.fill();
      c.fillStyle = '#fde047';
      const bulbColors = ['#fde047', '#f87171', '#4ade80', '#60a5fa'];
      for (let x = platform.x + 12, i = 0; x < platform.x + platform.w - 6; x += 24, i++) {
        c.fillStyle = bulbColors[i % bulbColors.length];
        c.beginPath();
        c.arc(x, py + 15 + Math.sin(globalTime * 4 + i) * 1.5, 2.6, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    function drawFestiveRestSpot(c, spot, gy) {
      const x = spot.x + spot.w * 0.5;
      if (spot.type === 'bench') {
        c.fillStyle = '#92400e';
        c.fillRect(spot.x + 5, gy - 30, spot.w - 10, 9);
        c.fillRect(spot.x + 8, gy - 48, spot.w - 16, 8);
        c.fillStyle = '#475569';
        c.fillRect(spot.x + 12, gy - 22, 6, 22);
        c.fillRect(spot.x + spot.w - 18, gy - 22, 6, 22);
        c.fillStyle = '#f8fafc';
        c.fillRect(spot.x + 3, gy - 33, spot.w - 6, 4);
      } else if (spot.type === 'fireplace') {
        c.fillStyle = '#475569';
        c.beginPath();
        c.roundRect(spot.x + 8, gy - 42, spot.w - 16, 40, 6);
        c.fill();
        c.fillStyle = '#1e293b';
        c.beginPath();
        c.roundRect(spot.x + 18, gy - 29, spot.w - 36, 27, 5);
        c.fill();
        c.fillStyle = '#92400e';
        c.fillRect(spot.x + 20, gy - 10, spot.w - 40, 6);
        const flicker = Math.sin(globalTime * 11 + spot.phase) * 4;
        c.fillStyle = '#f97316';
        c.beginPath();
        c.moveTo(x - 13, gy - 10);
        c.quadraticCurveTo(x - 16, gy - 30, x, gy - 45 - flicker);
        c.quadraticCurveTo(x + 17, gy - 27, x + 13, gy - 10);
        c.closePath();
        c.fill();
        c.fillStyle = '#fde047';
        c.beginPath();
        c.moveTo(x - 6, gy - 10);
        c.quadraticCurveTo(x, gy - 30 + flicker * 0.4, x + 7, gy - 10);
        c.closePath();
        c.fill();
      } else if (spot.type === 'lamp') {
        drawLampPost(c, x, gy);
        const glow = c.createRadialGradient(x, gy - 140, 3, x, gy - 140, 62);
        glow.addColorStop(0, 'rgba(254, 240, 138, 0.42)');
        glow.addColorStop(1, 'rgba(254, 240, 138, 0)');
        c.fillStyle = glow;
        c.beginPath();
        c.arc(x, gy - 140, 62, 0, Math.PI * 2);
        c.fill();
      } else {
        c.fillStyle = '#92400e';
        c.fillRect(x - 5, gy - 38, 10, 38);
        c.fillStyle = '#15803d';
        for (let layer = 0; layer < 3; layer++) {
          const halfW = 30 - layer * 7;
          const baseY = gy - 20 - layer * 18;
          c.beginPath();
          c.moveTo(x, baseY - 34);
          c.lineTo(x - halfW, baseY);
          c.lineTo(x + halfW, baseY);
          c.closePath();
          c.fill();
        }
        c.fillStyle = '#fde047';
        c.beginPath();
        c.arc(x, gy - 82, 4, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#ef4444';
        c.fillRect(x - 24, gy - 8, 48, 8);
      }

      const near = festiveAdventureState.restSpot && festiveAdventureState.restSpot.id === spot.id;
      if (near) {
        const def = festiveRestSpotDef(spot.type);
        c.fillStyle = 'rgba(15, 23, 42, 0.92)';
        c.beginPath();
        c.roundRect(x - 102, gy - 116, 204, 24, 9);
        c.fill();
        c.fillStyle = '#fde047';
        c.font = '800 10px sans-serif';
        c.textAlign = 'center';
        c.fillText(`${def.emoji} ${def.hint}`, x, gy - 100);
      }
    }

    function drawFestiveRouteSign(c, fork, gy) {
      const x = fork.startX + 22;
      const selected = festiveAdventureState.activeRouteId === fork.id;
      c.strokeStyle = '#94a3b8';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(x, gy);
      c.lineTo(x, gy - 112);
      c.stroke();
      c.fillStyle = selected ? 'rgba(20, 83, 45, 0.96)' : 'rgba(15, 23, 42, 0.94)';
      c.strokeStyle = selected ? '#4ade80' : '#fde047';
      c.lineWidth = 2;
      c.beginPath();
      c.roundRect(x - 72, gy - 142, 156, 48, 8);
      c.fill();
      c.stroke();
      c.textAlign = 'center';
      c.font = '900 9.5px sans-serif';
      c.fillStyle = '#fde047';
      c.fillText(`↑ JUMP: ${fork.upperName}`, x + 6, gy - 126);
      c.fillStyle = '#bae6fd';
      c.fillText(`→ LOW: ${fork.lowerName}`, x + 6, gy - 108);
    }

    function drawFestiveStreetActor(c, actor, gy) {
      const floorY = gy - actor.yOffset;
      const x = actor.x;
      const step = Math.sin(actor.step) * 4;
      c.save();
      if (actor.type === 'suitcase') {
        drawCarrierCharacter(c, x + 17, floorY, '#475569', '#f43f5e', actor.step, false);
        const caseX = actor.dir > 0 ? x - 4 : x + 45;
        c.strokeStyle = '#cbd5e1';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(x + 20, floorY - 28);
        c.lineTo(caseX + 8, floorY - 18);
        c.stroke();
        c.fillStyle = '#7c3aed';
        c.beginPath();
        c.roundRect(caseX, floorY - 22, 18, 20, 3);
        c.fill();
        c.fillStyle = '#0f172a';
        c.beginPath();
        c.arc(caseX + 4, floorY - 1, 3, 0, Math.PI * 2);
        c.arc(caseX + 14, floorY - 1, 3, 0, Math.PI * 2);
        c.fill();
      } else if (actor.type === 'cyclist') {
        c.strokeStyle = '#cbd5e1';
        c.lineWidth = 3;
        for (const wheelX of [x + 12, x + 52]) {
          c.beginPath();
          c.arc(wheelX, floorY - 12, 11, 0, Math.PI * 2);
          c.stroke();
        }
        c.strokeStyle = '#ef4444';
        c.beginPath();
        c.moveTo(x + 12, floorY - 12);
        c.lineTo(x + 29, floorY - 32);
        c.lineTo(x + 52, floorY - 12);
        c.lineTo(x + 25, floorY - 12);
        c.lineTo(x + 12, floorY - 12);
        c.stroke();
        c.fillStyle = '#2563eb';
        c.beginPath();
        c.roundRect(x + 24, floorY - 52, 20, 23, 6);
        c.fill();
        c.fillStyle = '#fed7aa';
        c.beginPath();
        c.arc(x + 35, floorY - 58, 7, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#f59e0b';
        c.fillRect(x + 43, floorY - 43, 17, 15);
        c.fillStyle = '#fde047';
        c.fillRect(x + 50, floorY - 43, 3, 15);
      } else if (actor.type === 'skier') {
        c.strokeStyle = '#38bdf8';
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(x - 8, floorY - 2);
        c.lineTo(x + actor.w + 8, floorY - 2);
        c.moveTo(x - 4, floorY - 7);
        c.lineTo(x + actor.w + 4, floorY - 7);
        c.stroke();
        c.fillStyle = '#a855f7';
        c.beginPath();
        c.roundRect(x + 24, floorY - 38, 25, 22, 7);
        c.fill();
        c.fillStyle = '#fed7aa';
        c.beginPath();
        c.arc(x + 41, floorY - 43, 7, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = '#e2e8f0';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(x + 26, floorY - 30);
        c.lineTo(x + 4, floorY - 2);
        c.moveTo(x + 44, floorY - 30);
        c.lineTo(x + 66, floorY - 2);
        c.stroke();
        c.strokeStyle = 'rgba(248, 250, 252, 0.65)';
        for (let i = 0; i < 3; i++) {
          c.beginPath();
          c.moveTo(x - 15 - i * 13, floorY - 18 - i * 7);
          c.lineTo(x - 34 - i * 13, floorY - 18 - i * 7);
          c.stroke();
        }
      } else if (actor.type === 'snowball') {
        const radius = actor.h * 0.5;
        const gradient = c.createRadialGradient(x + radius * 0.65, floorY - radius * 1.4, 2, x + radius, floorY - radius, radius);
        gradient.addColorStop(0, '#ffffff');
        gradient.addColorStop(1, '#bae6fd');
        c.fillStyle = gradient;
        c.beginPath();
        c.arc(x + radius, floorY - radius, radius, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = '#94a3b8';
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(x + radius, floorY - radius, radius * 0.55, actor.step, actor.step + Math.PI * 1.3);
        c.stroke();
      } else if (actor.type === 'cat') {
        c.fillStyle = '#475569';
        c.beginPath();
        c.ellipse(x + 18, floorY - 11, 15, 8, 0, 0, Math.PI * 2);
        c.fill();
        c.beginPath();
        c.arc(x + (actor.dir > 0 ? 31 : 5), floorY - 17, 7, 0, Math.PI * 2);
        c.fill();
        c.beginPath();
        c.moveTo(x + 26, floorY - 22);
        c.lineTo(x + 28, floorY - 30);
        c.lineTo(x + 33, floorY - 23);
        c.moveTo(x + 34, floorY - 23);
        c.lineTo(x + 39, floorY - 29);
        c.lineTo(x + 39, floorY - 20);
        c.fill();
        c.strokeStyle = '#475569';
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(x + 5, floorY - 12);
        c.quadraticCurveTo(x - 8, floorY - 25 - step, x + 2, floorY - 30);
        c.stroke();
        c.fillStyle = '#fde047';
        c.fillRect(x + (actor.dir > 0 ? 33 : 3), floorY - 18, 2, 2);
      } else if (actor.type === 'tree') {
        drawCarrierCharacter(c, x + 5, floorY, '#be123c', '#f8fafc', actor.step, false);
        drawCarrierCharacter(c, x + actor.w - 27, floorY, '#15803d', '#fde047', actor.step + Math.PI, false);
        c.fillStyle = '#92400e';
        c.fillRect(x + 18, floorY - 42, actor.w - 36, 7);
        c.fillStyle = '#15803d';
        for (let tier = 0; tier < 4; tier++) {
          const tx = x + 24 + tier * 17;
          c.beginPath();
          c.moveTo(tx, floorY - 61 + (tier % 2) * 3);
          c.lineTo(tx + 24, floorY - 39);
          c.lineTo(tx, floorY - 32);
          c.closePath();
          c.fill();
        }
        c.fillStyle = '#ef4444';
        c.beginPath();
        c.arc(x + actor.w * 0.5, floorY - 43, 4, 0, Math.PI * 2);
        c.fill();
        if (Math.abs(player.x - actor.x) < 190) {
          c.fillStyle = 'rgba(15, 23, 42, 0.9)';
          c.beginPath();
          c.roundRect(x + 9, floorY - 91, actor.w - 18, 20, 8);
          c.fill();
          c.fillStyle = '#fde047';
          c.font = '800 9px sans-serif';
          c.textAlign = 'center';
          c.fillText('“Nice tree!”', x + actor.w * 0.5, floorY - 77);
        }
      }
      c.restore();
    }

    function drawFestivePowerUpAura(c, p) {
      const active = FESTIVE_POWER_UPS.find(powerUp => powerUp.id !== 'carrot' && powerUp.id !== 'gingerbread' && hasFestivePowerUp(powerUp.id));
      if (hasFestivePowerUp('netting')) {
        c.save();
        c.globalAlpha = 0.34;
        c.strokeStyle = '#fde047';
        c.lineWidth = 1.4;
        for (let x = p.x - 4; x < p.x + p.w + 8; x += 15) {
          c.beginPath();
          c.moveTo(x, p.y - 14);
          c.lineTo(x + 18, p.y + p.h + 8);
          c.moveTo(x + 18, p.y - 14);
          c.lineTo(x, p.y + p.h + 8);
          c.stroke();
        }
        c.restore();
      }
      if (!active) return;
      c.save();
      c.globalAlpha = 0.42 + Math.sin(globalTime * 5) * 0.12;
      c.strokeStyle = active.color;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(p.x + p.w * 0.5, p.y + p.h * 0.5, 68, globalTime * 1.8, globalTime * 1.8 + Math.PI * 1.35);
      c.stroke();
      c.restore();
    }

    function drawFestiveAdventures(c, gy) {
      for (const spot of festiveRestSpots) {
        if (spot.x < cameraX - 150 || spot.x > cameraX + viewWidth + 150) continue;
        drawFestiveRestSpot(c, spot, gy);
      }
      for (const fork of festiveRouteForks) {
        if (fork.startX < cameraX - 180 || fork.startX > cameraX + viewWidth + 180) continue;
        drawFestiveRouteSign(c, fork, gy);
      }
      for (const bonus of festiveRouteBonuses) {
        if (bonus.collected || !bonus.revealed) continue;
        if (bonus.x < cameraX - 50 || bonus.x > cameraX + viewWidth + 50) continue;
        if (Number.isFinite(bonus.life) && bonus.life < 3 && Math.floor(bonus.life * 8) % 2 === 0) continue;
        const by = gy - bonus.yOffset + Math.sin(globalTime * 3.5 + bonus.bobPhase) * 4;
        drawBauble(c, bonus.x, by, bonus.r, BAUBLE_COLORS[1]);
        c.fillStyle = '#fef9c3';
        c.font = '900 10px sans-serif';
        c.textAlign = 'center';
        c.fillText('✦', bonus.x + 13, by - 10);
      }
      for (const pickup of festivePowerUpPickups) {
        if (pickup.collected) continue;
        if (pickup.x < cameraX - 70 || pickup.x > cameraX + viewWidth + 70) continue;
        const def = FESTIVE_POWER_UP_BY_ID[pickup.id];
        const py = gy - pickup.yOffset + Math.sin(globalTime * 3.2 + pickup.bobPhase) * 5;
        const glow = c.createRadialGradient(pickup.x, py, 2, pickup.x, py, 31);
        glow.addColorStop(0, def.color);
        glow.addColorStop(1, 'rgba(15, 23, 42, 0)');
        c.save();
        c.globalAlpha = 0.42;
        c.fillStyle = glow;
        c.beginPath();
        c.arc(pickup.x, py, 31, 0, Math.PI * 2);
        c.fill();
        c.globalAlpha = 1;
        c.fillStyle = 'rgba(15, 23, 42, 0.9)';
        c.strokeStyle = def.color;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(pickup.x, py, 19, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.font = '900 19px sans-serif';
        c.textAlign = 'center';
        c.fillText(def.emoji, pickup.x, py + 7);
        if (Math.abs(player.x + player.w * 0.5 - pickup.x) < 125) {
          const labelX = Math.max(cameraX + 115, Math.min(cameraX + viewWidth - 115, pickup.x));
          c.fillStyle = 'rgba(15, 23, 42, 0.94)';
          c.beginPath();
          c.roundRect(labelX - 115, py - 68, 230, 36, 8);
          c.fill();
          c.fillStyle = def.color;
          c.font = '900 9.5px sans-serif';
          c.fillText(def.name, labelX, py - 52);
          c.fillStyle = '#e2e8f0';
          c.font = '700 8.5px sans-serif';
          c.fillText(def.hint, labelX, py - 38);
        }
        c.restore();
      }
      for (const actor of festiveStreetActors) {
        if (actor.x + actor.w < cameraX - 100 || actor.x > cameraX + viewWidth + 100) continue;
        drawFestiveStreetActor(c, actor, gy);
      }

      if (hasFestivePowerUp('bell')) {
        c.fillStyle = '#fde047';
        c.font = '900 14px sans-serif';
        c.textAlign = 'center';
        for (const dog of dogs) {
          if (isDogDistractedByBell(dog, player.x + player.w * 0.5)) {
            c.fillText('♪', dog.x + dog.w * 0.5, gy - dog.h - 15);
          }
        }
        if (streetEvents.dogWalker) {
          for (const dog of streetEvents.dogWalker.dogs) {
            if (isDogDistractedByBell(dog, player.x + player.w * 0.5)) {
              c.fillText('♪', dog.x + dog.w * 0.5, gy - dog.h - 15);
            }
          }
        }
      }
      if (streetEvents.reindeer && streetEvents.reindeer.distractedTimer > 0) {
        c.font = '900 22px sans-serif';
        c.textAlign = 'center';
        c.fillText('🥕', streetEvents.reindeer.x, gy - 92);
      }
    }

    function drawFestiveAdventureHUD(c) {
      const pad = viewWidth < 660 ? 10 : 14;
      const active = FESTIVE_POWER_UPS.filter(powerUp => hasFestivePowerUp(powerUp.id));
      if (active.length > 0) {
        // Short landscape screens show one compact row; tall screens can show
        // every active boost without covering the route prompt or touch controls.
        const shortHud = viewHeight < 600;
        const visibleActive = shortHud ? active.slice(0, 3) : active;
        const panelW = Math.min(246, Math.max(168, viewWidth * 0.25));
        const rows = Math.ceil(visibleActive.length / 3);
        const panelH = 25 + rows * 19;
        const x = viewWidth - pad - panelW;
        let y = pad + (viewWidth < 900 && !shortHud ? 132 : 44);

        // Match the original event banner's geometry and move below it only
        // when the two panels would actually intersect.
        if (streetEvents.phase !== 'idle') {
          const compactEvent = viewWidth < 660;
          const eventW = Math.min(370, viewWidth - pad * 2);
          const eventX = viewWidth * 0.5 - eventW * 0.5;
          const eventY = pad + (compactEvent ? 88 : 66);
          const eventH = compactEvent ? 22 : 24;
          const overlapsX = x < eventX + eventW && x + panelW > eventX;
          const overlapsY = y < eventY + eventH && y + panelH > eventY;
          if (overlapsX && overlapsY) y = eventY + eventH + 8;
        }

        c.fillStyle = 'rgba(15, 23, 42, 0.86)';
        c.strokeStyle = 'rgba(255, 255, 255, 0.18)';
        c.lineWidth = 1.2;
        c.beginPath();
        c.roundRect(x, y, panelW, panelH, 11);
        c.fill();
        c.stroke();
        c.fillStyle = '#f8fafc';
        c.font = '900 9px sans-serif';
        c.textAlign = 'left';
        const moreLabel = shortHud && active.length > 3 ? ` · +${active.length - 3} MORE` : '';
        c.fillText(`FESTIVE BOOSTS${moreLabel}`, x + 9, y + 14);
        const cellW = (panelW - 14) / 3;
        visibleActive.forEach((powerUp, index) => {
          const col = index % 3;
          const row = Math.floor(index / 3);
          const tx = x + 8 + col * cellW;
          const ty = y + 31 + row * 19;
          c.fillStyle = powerUp.color;
          c.font = '800 10px sans-serif';
          const time = powerUp.id === 'carrot' ? 'READY' : `${Math.ceil(festivePowerUpTimers[powerUp.id])}s`;
          c.fillText(`${powerUp.emoji} ${time}`, tx, ty);
        });
      }

      const pCenter = player.x + player.w * 0.5;
      const fork = festiveRouteForks.find(candidate => festiveAdventureState.currentRouteId === candidate.id) ||
        festiveRouteForks.find(candidate => pCenter >= candidate.startX - 260 && pCenter <= candidate.endX);
      let message = '';
      let color = '#fde047';
      if (fork) {
        if (festiveAdventureState.activeRouteId === fork.id) {
          message = `🎄 ${fork.upperName} · bonus baubles & a power-up ahead!`;
          color = '#4ade80';
        } else if (pCenter < fork.startX + 170) {
          message = `↕ JUMP: ${fork.upperName}  ·  → STAY LOW: ${fork.lowerName}`;
        } else {
          message = `↔ ${fork.lowerName} · jump near the fork for the rooftop route`;
          color = '#93c5fd';
        }
      } else if (festiveAdventureState.restSpot && !player.isResting) {
        const def = festiveRestSpotDef(festiveAdventureState.restSpot.type);
        message = `${def.emoji} ${def.hint}`;
      }
      if (!message) return;

      const touchLayout = isTouchDevice || viewWidth <= 900;
      const touchOffset = touchLayout ? 92 : 34;
      const panelW = Math.min(540, viewWidth - pad * 2);
      const x = viewWidth * 0.5 - panelW * 0.5;
      // Keep the prompt above the original progress strip and the touch controls.
      // The extra touch offset leaves room for the progress strip as well.
      const y = viewHeight - touchOffset - 42 - (touchLayout ? 58 : 0);
      c.fillStyle = 'rgba(15, 23, 42, 0.9)';
      c.strokeStyle = color;
      c.lineWidth = 1.2;
      c.beginPath();
      c.roundRect(x, y, panelW, 28, 10);
      c.fill();
      c.stroke();
      c.fillStyle = color;
      c.font = `800 ${viewWidth < 660 ? 9.5 : 11}px sans-serif`;
      c.textAlign = 'center';
      c.fillText(message, viewWidth * 0.5, y + 18);
    }

    // ----------------------------------------------------------------------------
