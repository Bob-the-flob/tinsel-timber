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
      c.fillText(`🎄 TREE: ${player.treeFullness}%`, pad + 10, pad + (isCompact ? 19 : 21));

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
      c.fillText(`🔮 ${player.collectedBaubles.length}/${baubles.length}`, pad + 10, pad + (isCompact ? 53 : 59));

      c.fillStyle = '#93c5fd';
      c.textAlign = 'right';
      c.fillText(`⏱ ${Math.round(player.timeBonus)}`, pad + leftW - 10, pad + (isCompact ? 53 : 59));

      c.fillStyle = '#67e8f9';
      c.textAlign = 'left';
      c.fillText(`🛡 ${player.shieldCharges}`, pad + 10, pad + (isCompact ? 77 : 88));
      c.fillStyle = player.baubleCombo > 1 ? '#f0abfc' : '#94a3b8';
      c.textAlign = 'right';
      c.fillText(player.baubleCombo > 1 ? `✨ STREAK x${player.baubleCombo}` : '✨ STREAK —', pad + leftW - 10, pad + (isCompact ? 77 : 88));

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
          c.fillText(`😮‍💨 REST: ${player.restTimer.toFixed(1)}s`, restMidX, centerY + (isCompact ? 18 : 21));
        } else {
          const leftSec = Math.max(0, REST_INTERVAL - player.workTimer);
          c.fillStyle = leftSec <= 3.0 ? '#fde047' : '#e2e8f0';
          c.fillText(`💪 REST IN: ${leftSec.toFixed(1)}s`, restMidX, centerY + (isCompact ? 18 : 21));
        }

        c.fillStyle = '#1e293b';
        c.beginPath();
        c.roundRect(centerX + 10, centerY + (isCompact ? 25 : 29), centerW - 20, 10, 5);
        c.fill();

        const ratio = player.isResting
          ? (player.restTimer / REST_DURATION)
          : (1 - player.workTimer / REST_INTERVAL);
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
        const progress = Math.max(0, Math.min(1,
          (player.x - activeLevel.startX) / (activeLevel.endX - activeLevel.startX)
        ));
        const biomeNow = biomeAt(player.x + player.w * 0.5);
        const levelLabel = runMode === 'seeded'
          ? `SEED ${activeSeed.length > 12 ? `${activeSeed.slice(0, 12)}…` : activeSeed} · ${biomeNow.name.toUpperCase()}`
          : activeLevel.name.toUpperCase();
        c.fillStyle = activeLevel.accent;
        c.beginPath();
        c.roundRect(progX + 4, progY + 4, Math.max(10, (progW - 8) * progress), 12, 6);
        c.fill();

        c.font = isCompact ? '800 8.5px sans-serif' : '800 10px sans-serif';
        c.fillStyle = '#f8fafc';
        c.textAlign = 'center';
        const progressPrefix = runMode === 'seeded' ? '' : `LEVEL ${levelIndex + 1}/${activeLevels.length} · `;
        c.fillText(
          `${progressPrefix}${levelLabel} · ${Math.round(progress * 100)}%`,
          viewWidth * 0.5,
          progY + 13.5
        );
      }

      // Random street event banner: flashing warning countdown, then active timer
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
            ? `⚠ ${def.emoji} ${def.name} — ${Math.max(0, streetEvents.warningTimer).toFixed(1)}s`
            : `${def.emoji} ${def.name} · ${Math.max(0, Math.ceil(streetEvents.activeTimer))}s`;
          c.fillText(label, viewWidth * 0.5, bannerY + (isCompact ? 15 : 16.5));
        }
      }
    }

    // ----------------------------------------------------------------------------
    // 11. VICTORY SCREEN TREE ILLUSTRATION RENDERER
    // ----------------------------------------------------------------------------
    function getTreeCelebrationQuality(fullness, collectedCount, totalBaubleCount) {
      const fullnessRatio = Math.max(0, Math.min(1, fullness / 100));
      const baubleRatio = totalBaubleCount > 0
        ? Math.max(0, Math.min(1, collectedCount / totalBaubleCount))
        : (collectedCount > 0 ? 1 : 0);
      return Math.max(0, Math.min(1, fullnessRatio * 0.72 + baubleRatio * 0.28));
    }

    function isOrnamentOverload(fullness, collectedCount, totalBaubleCount) {
      return fullness <= 20 && collectedCount >= Math.max(12, totalBaubleCount * 0.6);
    }

    /**
     * Shared upright-tree artwork for the living-room finale and the original
     * results-card illustration. All drawing coordinates are relative to the
     * pot, so the same tree can be rendered at any position or scale.
     */
    function drawVictoryTreeArt(c, w, h, fullness, collectedList, hasGoldenStar, options = {}) {
      const list = Array.isArray(collectedList) ? collectedList : [];
      const cx = Number.isFinite(options.cx) ? options.cx : w * 0.5;
      const baseY = Number.isFinite(options.baseY) ? options.baseY : h - 32;
      const scale = Number.isFinite(options.scale) && options.scale > 0 ? options.scale : 1;
      const ratio = Math.max(0, Math.min(1, fullness / 100));
      const totalBaubleCount = Number.isFinite(options.totalBaubleCount) ? options.totalBaubleCount : list.length;
      const quality = Number.isFinite(options.quality)
        ? Math.max(0, Math.min(1, options.quality))
        : getTreeCelebrationQuality(fullness, list.length, totalBaubleCount);
      const ornamentOverload = options.ornamentOverload === undefined
        ? isOrnamentOverload(fullness, list.length, totalBaubleCount)
        : Boolean(options.ornamentOverload);
      const placementProgress = options.placementProgress === undefined
        ? 1
        : Math.max(0, Math.min(1, options.placementProgress));
      const lightsOn = Boolean(options.lightsOn);
      const lightPower = lightsOn
        ? Math.max(0, Math.min(1, options.lightPower === undefined ? 1 : options.lightPower))
        : 0;
      const time = Number.isFinite(options.time) ? options.time : 0;
      const alpha = options.alpha === undefined ? 1 : Math.max(0, Math.min(1, options.alpha));
      const layerBases = [
        { y: -34, halfW: 86, height: 64, color: '#14532d' },
        { y: -76, halfW: 72, height: 60, color: '#15803d' },
        { y: -116, halfW: 56, height: 54, color: '#16a34a' },
        { y: -152, halfW: 40, height: 48, color: '#22c55e' }
      ];
      const layers = layerBases.map(layer => ({ ...layer, halfW: layer.halfW * ratio }));
      const canopyWidthAt = (y, spreadRatio) => {
        let width = 0;
        for (const layer of layerBases) {
          if (y > layer.y || y < layer.y - layer.height) continue;
          const along = (y - (layer.y - layer.height)) / layer.height;
          width = Math.max(width, layer.halfW * spreadRatio * along);
        }
        return Math.max(4, width);
      };

      c.save();
      c.translate(cx, baseY);
      c.scale(scale, scale);
      const parentAlpha = typeof c.globalAlpha === 'number' ? c.globalAlpha : 1;
      const baseAlpha = parentAlpha * alpha;
      c.globalAlpha = baseAlpha;

      // A warm halo makes better runs visibly more spectacular once lit.
      if (lightPower > 0) {
        c.save();
        c.globalAlpha = baseAlpha * lightPower * (0.3 + quality * 0.7);
        const halo = c.createRadialGradient(0, -112, 8, 0, -112, 150);
        halo.addColorStop(0, `rgba(253, 224, 71, ${0.2 + quality * 0.22})`);
        halo.addColorStop(0.55, 'rgba(250, 204, 21, 0.08)');
        halo.addColorStop(1, 'rgba(250, 204, 21, 0)');
        c.fillStyle = halo;
        c.beginPath();
        c.arc(0, -112, 150, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Tree stand / pot.
      c.fillStyle = '#991b1b';
      c.beginPath();
      c.moveTo(-28, -26);
      c.lineTo(28, -26);
      c.lineTo(22, 0);
      c.lineTo(-22, 0);
      c.closePath();
      c.fill();
      c.fillStyle = '#f87171';
      c.fillRect(-27, -25, 54, 4);

      // Central wooden trunk remains visible even for a nearly bare tree.
      c.fillStyle = '#78350f';
      c.fillRect(-8, -202, 16, 176);
      c.fillStyle = '#92400e';
      c.fillRect(-5, -200, 4, 172);

      // A few bare twigs keep a low-fullness tree readable rather than invisible.
      if (ratio < 0.22) {
        c.strokeStyle = '#78350f';
        c.lineWidth = 4;
        c.lineCap = 'round';
        for (let i = 0; i < 6; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const ty = -48 - i * 24;
          const reach = 15 + (i % 3) * 7;
          c.beginPath();
          c.moveTo(0, ty + 9);
          c.lineTo(side * reach, ty - 5);
          c.stroke();
        }
      }

      // The original lush branch tiers, scaled by actual remaining fullness.
      if (ratio > 0.02) {
        for (const layer of layers) {
          if (layer.halfW < 4) continue;
          c.fillStyle = layer.color;
          c.beginPath();
          c.moveTo(0, layer.y - layer.height);
          c.lineTo(-layer.halfW, layer.y);
          c.lineTo(layer.halfW, layer.y);
          c.closePath();
          c.fill();
          c.strokeStyle = 'rgba(187, 247, 208, 0.2)';
          c.lineWidth = 1.2;
          c.stroke();
        }
      }

      // Festive bulbs follow the branch silhouette and increase in number and
      // brightness with quality. No criss-crossing wire obscures the ornaments.
      if (lightPower > 0) {
        const bulbColors = ['#ef4444', '#fde047', '#60a5fa', '#4ade80', '#e879f9'];
        const lightCount = Math.round(6 + quality * 30);
        const points = [];
        const spreadRatio = ornamentOverload ? Math.max(0.72, ratio) : ratio;
        for (let i = 0; i < lightCount; i++) {
          const tier = i % layerBases.length;
          const layer = layerBases[tier];
          const ly = layer.y - layer.height * (0.16 + ((i * 53) % 97) / 97 * 0.68);
          const tierWidth = canopyWidthAt(ly, spreadRatio);
          const along = ((i * 37) % 101) / 100;
          let lx = (along * 2 - 1) * tierWidth * 0.82;
          if (Math.abs(lx) < 3) lx = (i % 2 === 0 ? -1 : 1) * (3 + (i % 3) * 1.5);
          points.push({ x: lx, y: ly, color: bulbColors[i % bulbColors.length] });
        }

        c.save();
        points.forEach((point, i) => {
          const twinkle = 0.72 + Math.sin(time * 5 + i * 1.7) * 0.28;
          c.globalAlpha = baseAlpha * lightPower * twinkle * 0.14;
          c.fillStyle = point.color;
          c.beginPath();
          c.arc(point.x, point.y, 5 + quality * 3, 0, Math.PI * 2);
          c.fill();
          c.globalAlpha = baseAlpha * lightPower * twinkle;
          c.beginPath();
          c.arc(point.x, point.y, 2 + quality * 1.1, 0, Math.PI * 2);
          c.fill();
        });
        c.restore();
      }

      // Hang the actual collected baubles. A low-discrepancy layout scatters them
      // through the branches instead of forming rigid columns; overload mode uses
      // the missing canopy's full width for the intentionally ridiculous ending.
      const densityRows = Math.max(1, Math.ceil(list.length / 4));
      const baubleR = densityRows > 8 ? 5 : 7.5;
      const spreadRatio = ornamentOverload ? Math.max(0.9, ratio) : Math.max(0.28, ratio);
      list.forEach((bColor, i) => {
        const localPlacement = Math.max(0, Math.min(1, placementProgress * list.length - i));
        if (localPlacement <= 0) return;
        const eased = 1 - Math.pow(1 - localPlacement, 3);
        const depth = list.length === 1 ? 0.35 : i / Math.max(1, list.length - 1);
        const targetY = -50 - depth * 134 + Math.sin(i * 2.37) * 2.2;
        const canopyWidth = canopyWidthAt(targetY, spreadRatio);
        const horizontal = list.length === 1 ? 0 : ((i * 0.61803398875) % 1) * 2 - 1;
        const targetX = horizontal * canopyWidth * 0.82;
        const bx = targetX + (1 - eased) * (i % 2 === 0 ? -34 : 34);
        const by = targetY - (1 - eased) * 76;

        c.save();
        c.globalAlpha = baseAlpha * eased;
        c.strokeStyle = 'rgba(254, 240, 138, 0.62)';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(bx, by - baubleR - 8);
        c.lineTo(bx, by - baubleR - 2);
        c.stroke();
        drawBauble(c, bx, by, baubleR * (0.65 + eased * 0.35), bColor, true);
        c.restore();
      });

      // Glowing Golden Star if 100% fullness AND every bauble collected.
      if (hasGoldenStar) {
        const starY = -212;
        c.save();
        const glow = c.createRadialGradient(0, starY, 2, 0, starY, 34 + quality * 12);
        glow.addColorStop(0, 'rgba(253, 224, 71, 0.9)');
        glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
        c.fillStyle = glow;
        c.beginPath();
        c.arc(0, starY, 34 + quality * 12, 0, Math.PI * 2);
        c.fill();

        c.fillStyle = '#fde047';
        c.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? 18 : 7.5;
          const a = (i * Math.PI) / 5 - Math.PI / 2;
          const sx = Math.cos(a) * r;
          const sy = starY + Math.sin(a) * r;
          if (i === 0) c.moveTo(sx, sy);
          else c.lineTo(sx, sy);
        }
        c.closePath();
        c.fill();
        c.restore();
      }

      c.restore();
    }

    function renderVictoryTreeIllustration(fullness, collectedList, hasGoldenStar, totalBaubleCount = collectedList.length) {
      const sc = document.getElementById('treeShowcaseCanvas');
      if (!sc) return;
      const sctx = sc.getContext('2d');
      const w = sc.width;
      const h = sc.height;
      sctx.clearRect(0, 0, w, h);
      drawVictoryTreeArt(sctx, w, h, fullness, collectedList, hasGoldenStar, {
        totalBaubleCount,
        quality: getTreeCelebrationQuality(fullness, collectedList.length, totalBaubleCount),
        ornamentOverload: isOrnamentOverload(fullness, collectedList.length, totalBaubleCount),
        lightsOn: true,
        lightPower: 1,
        placementProgress: 1,
        time: 0.65
      });
    }

    // ----------------------------------------------------------------------------
