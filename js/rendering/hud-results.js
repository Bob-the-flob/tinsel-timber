// 10. HUD RENDERING (Rest Gauge, Tree Health, Baubles, Score & Mini Progress)
    // ----------------------------------------------------------------------------
    function drawHUD(c) {
      const isCompact = viewWidth < 660;
      const pad = isCompact ? 10 : 14;

      // Top-Left Panel: Tree Fullness & Baubles
      const leftW = isCompact ? Math.min(205, viewWidth * 0.48) : 245;
      const leftH = isCompact ? 88 : 100;

      c.fillStyle = 'rgba(15, 23, 42, 0.84)';
      c.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.roundRect(pad, pad, leftW, leftH, 12);
      c.fill();
      c.stroke();

      c.fillStyle = '#f8fafc';
      c.font = isCompact ? '800 11px sans-serif' : '800 12px sans-serif';
      c.textAlign = 'left';
      c.fillText(tr('hud.tree', { fullness: player.treeFullness }), pad + 10, pad + (isCompact ? 19 : 21));

      // Health bar track
      const barW = leftW - 20;
      c.fillStyle = '#1e293b';
      c.beginPath();
      c.roundRect(pad + 10, pad + (isCompact ? 24 : 28), barW, 10, 5);
      c.fill();

      const hpColor = player.treeFullness > 60 ? '#22c55e' : (player.treeFullness > 30 ? '#eab308' : '#ef4444');
      c.fillStyle = hpColor;
      c.beginPath();
      c.roundRect(pad + 10, pad + (isCompact ? 24 : 28), Math.max(0, barW * (player.treeFullness / 100)), 10, 5);
      c.fill();

      c.fillStyle = '#fde047';
      c.font = isCompact ? '800 11px sans-serif' : '800 12px sans-serif';
      // 1 last street has no total to show: the street — and the baubles
      // scattered along it — are endless, so only the count is drawn.
      c.fillText(
        isEndlessRun()
          ? `🔮 ${player.collectedBaubles.length}`
          : `🔮 ${player.collectedBaubles.length}/${baubles.length}`,
        pad + 10, pad + (isCompact ? 53 : 59)
      );

      c.fillStyle = '#93c5fd';
      c.textAlign = 'right';
      c.fillText(`⏱ ${Math.round(player.timeBonus)}`, pad + leftW - 10, pad + (isCompact ? 53 : 59));

      c.fillStyle = '#67e8f9';
      c.textAlign = 'left';
      c.fillText(`🛡 ${player.shieldCharges}  🍬 ${player.candyCaneCharges}`, pad + 10, pad + (isCompact ? 77 : 88));
      c.fillStyle = player.baubleCombo > 1 ? '#f0abfc' : '#94a3b8';
      c.textAlign = 'right';
      c.fillText(player.baubleCombo > 1 ? tr('hud.streak', { combo: player.baubleCombo }) : tr('hud.streakNone'), pad + leftW - 10, pad + (isCompact ? 77 : 88));

      // Top-Center / Mobile-Docked Panel: Mandatory 10-Second Rest Gauge
      const centerW = isCompact ? Math.min(185, viewWidth - leftW - pad * 3) : 240;
      const centerX = isCompact ? (pad + leftW + 8) : (viewWidth * 0.5 - centerW * 0.5);
      const centerY = isCompact ? (pad + 34) : pad;

      if (centerW >= 115) {
        c.fillStyle = 'rgba(15, 23, 42, 0.84)';
        c.beginPath();
        c.roundRect(centerX, centerY, centerW, isCompact ? 46 : 56, 12);
        c.fill();
        c.stroke();

        c.textAlign = 'center';
        c.font = isCompact ? '900 10.5px sans-serif' : '900 12px sans-serif';
        const restMidX = centerX + centerW * 0.5;
        if (player.isResting) {
          c.fillStyle = '#38bdf8';
          c.fillText(tr('hud.rest', { time: player.restTimer.toFixed(1) }), restMidX, centerY + (isCompact ? 18 : 21));
        } else if (runRestInterval() === Infinity) {
          c.fillStyle = '#4ade80';
          c.fillText(tr('hud.noRest'), restMidX, centerY + (isCompact ? 18 : 21));
        } else {
          const leftSec = Math.max(0, runRestInterval() - player.workTimer);
          c.fillStyle = leftSec <= 3.0 ? '#fde047' : '#e2e8f0';
          c.fillText(tr('hud.restIn', { time: leftSec.toFixed(1) }), restMidX, centerY + (isCompact ? 18 : 21));
        }

        c.fillStyle = '#1e293b';
        c.beginPath();
        c.roundRect(centerX + 10, centerY + (isCompact ? 25 : 29), centerW - 20, 10, 5);
        c.fill();

        const ratio = player.isResting
          ? (player.restTimer / REST_DURATION)
          : (1 - player.workTimer / runRestInterval());
        c.fillStyle = player.isResting ? '#38bdf8' : (ratio < 0.3 ? '#f59e0b' : '#4ade80');
        c.beginPath();
        c.roundRect(centerX + 10, centerY + (isCompact ? 25 : 29), Math.max(0, (centerW - 20) * ratio), 10, 5);
        c.fill();
      }

      // Bottom-Center Mini Progress Bar (positioned cleanly above touch controls on mobile)
      const touchOffset = (isTouchDevice || viewWidth <= 900) ? 92 : 34;
      const progW = Math.min(360, viewWidth - (isTouchDevice ? 185 : 40));
      if (progW >= 130) {
        const progX = viewWidth * 0.5 - progW * 0.5;
        const progY = viewHeight - touchOffset;

        c.fillStyle = 'rgba(15, 23, 42, 0.8)';
        c.beginPath();
        c.roundRect(progX, progY, progW, 20, 10);
        c.fill();

        const activeLevel = activeLevels[levelIndex];
        const biomeNow = biomeAt(player.x + player.w * 0.5);
        // 1 last street has no level to finish: the bar fills across the
        // current biome stretch and the label leads with the distance walked.
        const stretch = isEndlessRun() ? biomeSegments[biomeIndexAt(player.x + player.w * 0.5)] : activeLevel;
        const progress = Math.max(0, Math.min(1,
          (player.x - stretch.startX) / (stretch.endX - stretch.startX)
        ));
        const levelLabel = runMode === 'seeded'
          ? tr('hud.seed', {
            seed: activeSeed.length > 12 ? `${activeSeed.slice(0, 12)}…` : activeSeed,
            name: getBiomeName(biomeNow).toUpperCase(),
            pct: Math.round(progress * 100)
          })
          : isEndlessRun()
            ? tr('hud.endless', {
              name: getBiomeName(biomeNow).toUpperCase(),
              dist: formatScore(endlessDistanceMetres())
            })
            : tr('hud.level', {
              current: levelIndex + 1,
              total: activeLevels.length,
              name: getBiomeName(activeLevel).toUpperCase(),
              pct: Math.round(progress * 100)
            });
        c.fillStyle = (isEndlessRun() ? biomeNow : activeLevel).accent;
        c.beginPath();
        c.roundRect(progX + 4, progY + 4, Math.max(10, (progW - 8) * progress), 12, 6);
        c.fill();

        c.font = isCompact ? '800 8.5px sans-serif' : '800 10px sans-serif';
        c.fillStyle = '#f8fafc';
        c.textAlign = 'center';
        c.fillText(levelLabel, viewWidth * 0.5, progY + 13.5);
      }

      drawStreetEventBanner(c);
    }

    // Random street event banner: flashing warning countdown, then active timer
    function drawStreetEventBanner(c) {
      const isCompact = viewWidth < 660;
      const pad = isCompact ? 10 : 14;
      if (streetEvents.phase !== 'idle') {
        const isWarning = streetEvents.phase === 'warning';
        const def = isWarning ? (streetEvents.warningDef && streetEvents.warningDef.def) : streetEvents.active;
        if (def) {
          const bannerW = Math.min(370, viewWidth - pad * 2);
          const bannerX = viewWidth * 0.5 - bannerW * 0.5;
          const bannerY = isCompact ? pad + 88 : pad + 66;
          const flashOn = Math.floor(globalTime * 6) % 2 === 0;

          c.fillStyle = isWarning
            ? (flashOn ? 'rgba(127, 29, 29, 0.94)' : 'rgba(146, 64, 14, 0.94)')
            : 'rgba(15, 23, 42, 0.9)';
          c.strokeStyle = isWarning ? '#fde047' : 'rgba(255, 255, 255, 0.28)';
          c.lineWidth = 1.5;
          c.beginPath();
          c.roundRect(bannerX, bannerY, bannerW, isCompact ? 22 : 24, 10);
          c.fill();
          c.stroke();

          c.font = isCompact ? '900 11px sans-serif' : '900 12.5px sans-serif';
          c.textAlign = 'center';
          c.fillStyle = isWarning ? '#fde047' : '#f8fafc';
          const label = isWarning
            ? tr('hud.eventWarning', {
              emoji: def.emoji,
              name: getStreetEventName(def),
              time: Math.max(0, streetEvents.warningTimer).toFixed(1)
            })
            : tr('hud.eventActive', {
              emoji: def.emoji,
              name: getStreetEventName(def),
              time: Math.max(0, Math.ceil(streetEvents.activeTimer))
            });
          c.fillText(label, viewWidth * 0.5, bannerY + (isCompact ? 15 : 16.5));
        }
      }
    }

    // ----------------------------------------------------------------------------
    // 11. VICTORY TREE ILLUSTRATION — shared by the animated finale and results.
    // ----------------------------------------------------------------------------
    const victoryOrnamentLayoutCache = new Map();

    function selectVictoryOrnamentSlot(slots, index, count) {
      const slotIndex = slots.length <= count
        ? index % slots.length
        : Math.round((index + 0.5) * slots.length / count - 0.5);
      return slots[Math.max(0, Math.min(slots.length - 1, slotIndex))];
    }

    function getVictoryOrnamentPosition(index, fullness, totalCount) {
      // Build a stable, tree-shaped set of slots. The full haul is distributed
      // across the branches instead of spilling above the tip with a fixed
      // four-ornament grid. The same slots drive the finale's flying baubles.
      const skin = getTreeSkin().render;
      const widthScale = skin.size * (skin.tall ? 0.9 : 1);
      const heightScale = Math.min(1, skin.size * (skin.tall ? 1.16 : 1));
      const baseY = 258;
      const count = Math.max(1, Math.floor(Number(totalCount) || 1));
      const safeIndex = Math.max(0, Math.min(count - 1, Math.floor(Number(index) || 0)));
      const ratio = Math.max(0, Math.min(1, (Number(fullness) || 0) / 100));
      const radiusScale = Math.max(0.6, Math.min(1, widthScale));

      // A few collected baubles look best as a simple centred row.
      if (count <= 4) {
        const columns = count;
        const col = safeIndex - (columns - 1) / 2;
        const spread = 22 * widthScale * Math.max(0.35, ratio);
        return {
          x: 115 + col * spread,
          y: baseY - 58 * heightScale,
          radius: 7.2 * radiusScale
        };
      }

      const cacheKey = `${skin.id || 'custom'}:${widthScale}:${heightScale}:${ratio}:${count}`;
      const cachedSlots = victoryOrnamentLayoutCache.get(cacheKey);
      if (cachedSlots) return selectVictoryOrnamentSlot(cachedSlots, safeIndex, count);

      const rows = Math.max(1, Math.min(15, Math.ceil(Math.sqrt(count * 1.8))));
      const radius = Math.max(3.1, Math.min(6.8, 7.2 - rows * 0.25)) * radiusScale;
      const layoutRatio = Math.max(0.48, ratio);
      const slots = [];

      for (let row = 0; row < rows; row++) {
        const rawY = rows === 1 ? 214 : 214 - row * (124 / (rows - 1));
        const progress = Math.max(0, Math.min(1, (rawY - 58) / 166));
        const halfW = Math.max(radius * 1.3, 86 * progress * layoutRatio * widthScale);
        const columns = Math.max(1, Math.floor((2 * (halfW - radius)) / (2 * radius + 2)) + 1);
        const spread = columns === 1 ? 0 : (2 * (halfW - radius)) / (columns - 1);
        const y = baseY - (baseY - rawY) * heightScale;
        for (let col = 0; col < columns; col++) {
          slots.push({
            x: 115 + (col - (columns - 1) / 2) * spread,
            y,
            radius
          });
        }
      }

      // On a nearly bare tree there is not enough foliage for the usual slots.
      // Keep every collected decoration visible in a compact fallback grid.
      if (slots.length < count) {
        const columns = count >= 60 ? 6 : count >= 20 ? 5 : 4;
        const fallbackRows = Math.ceil(count / columns);
        const fallbackRadius = Math.max(2.2, radius * 0.65);
        slots.length = 0;
        for (let i = 0; i < count; i++) {
          const row = Math.floor(i / columns);
          const rowCount = Math.min(columns, count - row * columns);
          const col = i % columns;
          const rawY = fallbackRows === 1 ? 200 : 214 - row * (124 / Math.max(1, fallbackRows - 1));
          const progress = Math.max(0, Math.min(1, (rawY - 58) / 166));
          const halfW = Math.max(18, 86 * progress * Math.max(0.35, ratio) * widthScale);
          const spread = rowCount <= 1 ? 0 : (2 * (halfW - fallbackRadius)) / (rowCount - 1);
          slots.push({
            x: 115 + (col - (rowCount - 1) / 2) * spread,
            y: baseY - (baseY - rawY) * heightScale,
            radius: fallbackRadius
          });
        }
      }

      if (victoryOrnamentLayoutCache.size >= 32) victoryOrnamentLayoutCache.clear();
      victoryOrnamentLayoutCache.set(cacheKey, slots);
      return selectVictoryOrnamentSlot(slots, safeIndex, count);
    }

    function drawVictoryTreeLights(c, cx, fullnessRatio, lightTime = 0, lightsOn = false) {
      const ratio = Math.max(0.28, Math.min(1, Number(fullnessRatio) || 0));
      const strands = [
        { y: 102, width: 25, sag: 9 },
        { y: 134, width: 40, sag: 11 },
        { y: 166, width: 57, sag: 13 },
        { y: 198, width: 75, sag: 15 }
      ];
      const pointOnStrand = (strand, t) => ({
        x: cx + (2 * t - 1) * strand.width * ratio,
        y: strand.y + 2 * (1 - t) * t * strand.sag
      });

      c.save();
      c.lineWidth = 1.1;
      c.strokeStyle = lightsOn ? 'rgba(255, 248, 220, 0.58)' : 'rgba(30, 64, 40, 0.62)';
      for (const strand of strands) {
        const halfW = strand.width * ratio;
        c.beginPath();
        c.moveTo(cx - halfW, strand.y);
        c.quadraticCurveTo(cx, strand.y + strand.sag, cx + halfW, strand.y);
        c.stroke();
      }

      if (lightsOn) {
        const colors = ['#fb7185', '#fde047', '#60a5fa', '#4ade80', '#c084fc'];
        let bulbIndex = 0;
        for (const strand of strands) {
          for (let i = 0; i < 6; i++) {
            const point = pointOnStrand(strand, (i + 0.5) / 6);
            const color = colors[bulbIndex % colors.length];
            const shimmer = 0.74 + 0.26 * Math.sin(lightTime * 8 + bulbIndex * 1.7);
            const glow = c.createRadialGradient(point.x, point.y, 0.5, point.x, point.y, 7);
            glow.addColorStop(0, color);
            glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
            c.globalAlpha = shimmer;
            c.fillStyle = glow;
            c.beginPath();
            c.arc(point.x, point.y, 7, 0, Math.PI * 2);
            c.fill();
            c.globalAlpha = 1;
            c.fillStyle = color;
            c.beginPath();
            c.arc(point.x, point.y, 2.4, 0, Math.PI * 2);
            c.fill();
            c.fillStyle = '#fff7d6';
            c.beginPath();
            c.arc(point.x - 0.6, point.y - 0.7, 0.65, 0, Math.PI * 2);
            c.fill();
            bulbIndex++;
          }
        }
      }
      c.restore();
    }

    function drawVictoryOrnament(c, ornament, color, options, index) {
      const { x, y, radius } = ornament;
      c.save();
      // A fine hanging thread and a restrained warm halo make the collected
      // baubles read as decorations rather than flat dots on the foliage.
      c.strokeStyle = 'rgba(255, 244, 180, 0.28)';
      c.lineWidth = 0.65;
      c.beginPath();
      c.moveTo(x, y - radius * 2.4);
      c.lineTo(x, y - radius - 3);
      c.stroke();

      if (options.lightsOn) {
        const shimmer = 0.78 + 0.22 * Math.sin((options.lightTime || 0) * 5 + index * 1.7);
        const glow = c.createRadialGradient(x, y, radius * 0.2, x, y, radius * 2.5);
        glow.addColorStop(0, 'rgba(255, 244, 180, 0.24)');
        glow.addColorStop(1, 'rgba(255, 244, 180, 0)');
        c.globalAlpha = shimmer;
        c.fillStyle = glow;
        c.beginPath();
        c.arc(x, y, radius * 2.5, 0, Math.PI * 2);
        c.fill();
        c.globalAlpha = 1;
      }

      drawBauble(c, x, y, radius, color);
      if (getBaubleSetSkin().render === 'vintage' && radius >= 4) {
        c.fillStyle = 'rgba(255, 255, 255, 0.62)';
        c.beginPath();
        c.arc(x - radius * 0.34, y - radius * 0.36, Math.max(0.45, radius * 0.13), 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    function drawVictoryTree(c, bounds, fullness, collectedList, hasGoldenStar, options = {}) {
      const x = bounds.x || 0;
      const y = bounds.y || 0;
      const width = bounds.width || 230;
      const height = bounds.height || 290;
      const safeFullness = Math.max(0, Math.min(100, Number(fullness) || 0));
      const ratio = safeFullness / 100;
      const baubles = Array.isArray(collectedList) ? collectedList : [];
      const requestedCount = Number.isFinite(options.ornamentCount) ? Math.floor(options.ornamentCount) : baubles.length;
      const ornamentCount = Math.max(0, Math.min(baubles.length, requestedCount));

      c.save();
      c.translate(x, y);
      c.scale(width / 230, height / 290);
      const cx = 115;
      const baseY = 258;

      // The equipped wardrobe tree variety themes this illustration only —
      // fullness, ornaments, and scoring rules are completely unchanged.
      const skin = getTreeSkin().render;
      const skinW = skin.size * (skin.tall ? 0.9 : 1);
      const skinH = skin.size * (skin.tall ? 1.16 : 1);

      // A soft ground shadow and a continuous crown silhouette keep the tree
      // grounded and prevent the separate foliage tiers from looking disjointed.
      c.fillStyle = 'rgba(2, 6, 23, 0.24)';
      c.beginPath();
      c.ellipse(cx, baseY + 3, 42, 7, 0, 0, Math.PI * 2);
      c.fill();

      // Tree stand and trunk remain visible even when the run has lost every needle.
      c.fillStyle = '#991b1b';
      c.beginPath();
      c.moveTo(cx - 28, baseY - 26);
      c.lineTo(cx + 28, baseY - 26);
      c.lineTo(cx + 22, baseY);
      c.lineTo(cx - 22, baseY);
      c.closePath();
      c.fill();
      c.fillStyle = skin.trunk;
      c.fillRect(cx - 8, 56, 16, baseY - 82);

      // Foliage shrinks with the tree's actual remaining fullness.
      if (ratio > 0.02) {
        const crownHalfW = 86 * ratio * skinW;
        const crownGradient = typeof c.createLinearGradient === 'function'
          ? c.createLinearGradient(cx, 58, cx, baseY - 34)
          : null;
        if (crownGradient) {
          crownGradient.addColorStop(0, skin.foliage[3]);
          crownGradient.addColorStop(0.48, skin.foliage[1]);
          crownGradient.addColorStop(1, skin.foliage[0]);
        }
        c.fillStyle = crownGradient || skin.foliage[1];
        c.beginPath();
        c.moveTo(cx, 58);
        c.lineTo(cx - crownHalfW, baseY - 34);
        c.lineTo(cx + crownHalfW, baseY - 34);
        c.closePath();
        c.fill();

        const layers = [
          { y: baseY - 34, halfW: 86, height: 64 },
          { y: baseY - 76, halfW: 72, height: 60 },
          { y: baseY - 116, halfW: 56, height: 54 },
          { y: baseY - 152, halfW: 40, height: 48 }
        ];
        const wonkWidth = skin.wonk ? [1.12, 0.8, 1.16, 0.86] : [1, 1, 1, 1];
        const wonkShiftX = skin.wonk ? [0, 7, -5, 4] : [0, 0, 0, 0];
        // Fiber-optic bulbs and cardboard prints collect positions per layer.
        const layerDots = [];
        for (let i = 0; i < layers.length; i++) {
          const layer = layers[i];
          const halfW = layer.halfW * ratio * skinW * wonkWidth[i];
          if (halfW < 4) continue;
          const height = layer.height * skinH;
          const apexX = cx + wonkShiftX[i];
          const layerGradient = typeof c.createLinearGradient === 'function'
            ? c.createLinearGradient(apexX, layer.y - height, cx, layer.y)
            : null;
          if (layerGradient) {
            layerGradient.addColorStop(0, skin.foliage[Math.min(3, i + 1)]);
            layerGradient.addColorStop(0.55, skin.foliage[i]);
            layerGradient.addColorStop(1, skin.foliage[0]);
          }
          c.fillStyle = layerGradient || skin.foliage[i];
          c.beginPath();
          c.moveTo(apexX, layer.y - height);
          c.lineTo(cx - halfW, layer.y);
          c.lineTo(cx + halfW, layer.y);
          c.closePath();
          c.fill();
          c.strokeStyle = 'rgba(4, 40, 24, 0.22)';
          c.lineWidth = 0.8;
          c.stroke();

          // Snow-capped variety: a white cap around each layer's apex.
          if (skin.snow) {
            const capH = height * 0.4;
            const capW = halfW * (capH / height);
            c.fillStyle = 'rgba(248, 250, 252, 0.95)';
            c.beginPath();
            c.moveTo(apexX, layer.y - height);
            c.lineTo(apexX - capW, layer.y - height + capH);
            c.lineTo(apexX + capW, layer.y - height + capH);
            c.closePath();
            c.fill();
          }

          // Glacier variety: cold edge, then two facet glints across the tier.
          if (skin.ice) {
            c.save();
            c.strokeStyle = 'rgba(255, 255, 255, 0.55)';
            c.lineWidth = 1;
            c.stroke();
            c.globalAlpha = 0.8;
            c.strokeStyle = '#e0f2fe';
            c.lineWidth = 1.4;
            c.lineCap = 'round';
            c.beginPath();
            c.moveTo(cx - halfW * 0.35, layer.y - height * 0.35);
            c.lineTo(cx + halfW * 0.1, layer.y - height * 0.12);
            c.moveTo(cx + halfW * 0.15, layer.y - height * 0.45);
            c.lineTo(cx + halfW * 0.5, layer.y - height * 0.2);
            c.stroke();
            c.restore();
          }

          // Cardboard variety: kraft-brown edge around each cut layer.
          if (skin.cardboard) {
            c.save();
            c.strokeStyle = '#92400e';
            c.lineWidth = 1.4;
            c.stroke();
            c.restore();
            layerDots.push(
              { x: cx - halfW * 0.4, y: layer.y - height * 0.3, r: 3, tone: i % 2 ? '#fde047' : '#ef4444' },
              { x: cx + halfW * 0.45, y: layer.y - height * 0.55, r: 2.7, tone: i % 2 ? '#ef4444' : '#38bdf8' }
            );
          }

          // Fiber-optic variety: two glowing bulbs embedded in each layer.
          if (skin.lights) {
            layerDots.push(
              { x: cx - halfW * 0.35, y: layer.y - height * 0.55 },
              { x: cx + halfW * 0.4, y: layer.y - height * 0.25 }
            );
          }
        }

        // Golden luxury variety sparkles through the foliage.
        if (skin.gold) {
          const shimmerTime = options.lightTime || 0;
          c.save();
          for (let k = 0; k < 8; k++) {
            const sy = 96 + ((k * 47) % 120);
            const spread = Math.max(14, (baseY - 40 - sy) * 0.62) * skinW;
            const sx = cx + Math.sin(k * 1.9 + 0.5) * spread;
            const sparkleAlpha = 0.35 + 0.65 * Math.abs(Math.sin(shimmerTime * 4 + k * 1.7));
            const sparkleR = 1.8 + (k % 3) * 0.7;
            c.globalAlpha = sparkleAlpha;
            c.fillStyle = k % 2 === 0 ? '#fef9c3' : '#fde047';
            c.beginPath();
            c.moveTo(sx, sy - sparkleR * 2);
            c.lineTo(sx + sparkleR * 0.6, sy - sparkleR * 0.6);
            c.lineTo(sx + sparkleR * 2, sy);
            c.lineTo(sx + sparkleR * 0.6, sy + sparkleR * 0.6);
            c.lineTo(sx, sy + sparkleR * 2);
            c.lineTo(sx - sparkleR * 0.6, sy + sparkleR * 0.6);
            c.lineTo(sx - sparkleR * 2, sy);
            c.lineTo(sx - sparkleR * 0.6, sy - sparkleR * 0.6);
            c.closePath();
            c.fill();
          }
          c.restore();
        }

        // Fiber-optic bulbs breathe; cardboard prints stay flat ink.
        if (layerDots.length) {
          c.save();
          const bulbColors = ['#fb7185', '#fde047', '#60a5fa', '#4ade80', '#c084fc'];
          layerDots.forEach((dot, k) => {
            if (skin.lights) {
              const glow = 0.55 + 0.45 * Math.sin((options.lightTime || 0) * 6 + k * 1.9);
              c.globalAlpha = 0.3 * glow;
              c.fillStyle = bulbColors[k % bulbColors.length];
              c.beginPath();
              c.arc(dot.x, dot.y, 6.4, 0, Math.PI * 2);
              c.fill();
              c.globalAlpha = glow;
              c.fillStyle = bulbColors[k % bulbColors.length];
              c.beginPath();
              c.arc(dot.x, dot.y, 2.7, 0, Math.PI * 2);
              c.fill();
              c.globalAlpha = 1;
              c.fillStyle = '#fff7d6';
              c.beginPath();
              c.arc(dot.x - 0.9, dot.y - 1, 0.9, 0, Math.PI * 2);
              c.fill();
            } else {
              c.fillStyle = dot.tone;
              c.beginPath();
              c.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
              c.fill();
              c.strokeStyle = 'rgba(146, 64, 14, 0.8)';
              c.lineWidth = 1.1;
              c.stroke();
            }
          });
          c.restore();
        }

        // Aurora ribbons ripple across the crown on the results screen too.
        if (skin.aurora) {
          c.save();
          c.lineCap = 'round';
          for (const [bandY, tint, phase, alpha] of [
            [104, '#34d399', 0, 0.42],
            [158, '#a78bfa', 1.7, 0.36],
            [210, '#5eead4', 3.4, 0.3]
          ]) {
            // Each band stops at the crown's edge: the silhouette is a
            // triangle from the apex (115, 58) to the base at y = 224.
            const half = Math.max(16, 86 * ((bandY - 58) / 166) + 4);
            c.globalAlpha = alpha;
            c.strokeStyle = tint;
            c.lineWidth = 5;
            c.beginPath();
            for (let sx = cx - half; sx <= cx + half; sx += 9) {
              const sy = bandY + Math.sin((sx - cx) * 0.07 + (options.lightTime || 0) * 1.7 + phase) * 6;
              if (sx === cx - half) c.moveTo(sx, sy);
              else c.lineTo(sx, sy);
            }
            c.stroke();
          }
          c.restore();
        }

        // Cardboard cutout: the fold crease runs down the middle of the print.
        if (skin.cardboard) {
          c.save();
          c.strokeStyle = 'rgba(146, 64, 14, 0.65)';
          c.lineWidth = 1.6;
          c.setLineDash([7, 5]);
          c.beginPath();
          c.moveTo(cx, 58);
          c.lineTo(cx, baseY - 34);
          c.stroke();
          c.setLineDash([]);
          c.restore();
        }
      }

      // Garlands sit behind the ornaments; the bulbs still glow through the
      // gaps when the finale switches the lights on.
      drawVictoryTreeLights(c, cx, ratio, options.lightTime || 0, Boolean(options.lightsOn));

      // A full haul is laid out against the same positions throughout the animation,
      // so newly placed ornaments never jump as the next bauble arrives.
      for (let i = 0; i < ornamentCount; i++) {
        const ornament = getVictoryOrnamentPosition(i, safeFullness, baubles.length);
        drawVictoryOrnament(c, ornament, baubles[i], options, i);
      }

      // The reward gilds the equipped topper; only an empty slot gets a star.
      drawTreeTopper(c, cx, 49, 1.05, Boolean(hasGoldenStar));
      c.restore();
    }

    function renderVictoryTreeIllustration(fullness, collectedList, hasGoldenStar, options = {}) {
      const showcase = document.getElementById('treeShowcaseCanvas');
      if (!showcase) return;
      const showcaseContext = showcase.getContext('2d');
      showcaseContext.clearRect(0, 0, showcase.width, showcase.height);
      drawVictoryTree(showcaseContext, {
        x: 0,
        y: 0,
        width: showcase.width,
        height: showcase.height
      }, fullness, collectedList, hasGoldenStar, options);
    }

    // ----------------------------------------------------------------------------
