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
    // 11. VICTORY TREE ILLUSTRATION — shared by the animated finale and results.
    // ----------------------------------------------------------------------------
    function getVictoryOrnamentPosition(index, fullness, totalCount) {
      const baseY = 258;
      const rows = Math.max(1, Math.ceil(totalCount / 4));
      const rowGap = Math.max(9, Math.min(36, (baseY - 128) / Math.max(1, rows - 1)));
      const row = Math.floor(index / 4);
      const col = (index % 4) - 1.5;
      const spread = Math.max(0.28, fullness / 100) * Math.max(10, 34 - row * (26 / rows));
      return {
        x: 115 + col * spread,
        y: baseY - 52 - row * rowGap,
        radius: rows > 8 ? 5 : 7.5
      };
    }

    function drawVictoryTreeLights(c, cx, fullnessRatio, lightTime = 0, lightsOn = false) {
      const count = 22;
      c.save();
      c.lineWidth = 1.4;
      c.strokeStyle = lightsOn ? 'rgba(255, 255, 255, 0.58)' : 'rgba(30, 64, 40, 0.62)';
      c.beginPath();
      for (let i = 0; i < count; i++) {
        const progress = i / (count - 1);
        const y = 78 + progress * 143;
        const extent = (10 + progress * 57) * Math.max(0.28, fullnessRatio);
        const side = i % 2 === 0 ? -1 : 1;
        const x = cx + side * extent;
        if (i === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();

      if (lightsOn) {
        const colors = ['#fb7185', '#fde047', '#60a5fa', '#4ade80', '#c084fc'];
        for (let i = 0; i < count; i++) {
          const progress = i / (count - 1);
          const y = 78 + progress * 143;
          const extent = (10 + progress * 57) * Math.max(0.28, fullnessRatio);
          const side = i % 2 === 0 ? -1 : 1;
          const x = cx + side * extent;
          const color = colors[i % colors.length];
          const shimmer = 0.74 + 0.26 * Math.sin(lightTime * 8 + i * 1.7);
          const glow = c.createRadialGradient(x, y, 0.5, x, y, 7.5);
          glow.addColorStop(0, color);
          glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
          c.globalAlpha = shimmer;
          c.fillStyle = glow;
          c.beginPath();
          c.arc(x, y, 7.5, 0, Math.PI * 2);
          c.fill();
          c.globalAlpha = 1;
          c.fillStyle = color;
          c.beginPath();
          c.arc(x, y, 2.7, 0, Math.PI * 2);
          c.fill();
        }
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

      // Tree stand and trunk remain visible even when the run has lost every needle.
      c.fillStyle = '#991b1b';
      c.beginPath();
      c.moveTo(cx - 28, baseY - 26);
      c.lineTo(cx + 28, baseY - 26);
      c.lineTo(cx + 22, baseY);
      c.lineTo(cx - 22, baseY);
      c.closePath();
      c.fill();
      c.fillStyle = '#78350f';
      c.fillRect(cx - 8, 56, 16, baseY - 82);

      // Foliage shrinks with the tree's actual remaining fullness.
      if (ratio > 0.02) {
        const layers = [
          { y: baseY - 34, halfW: 86 * ratio, height: 64, color: '#14532d' },
          { y: baseY - 76, halfW: 72 * ratio, height: 60, color: '#15803d' },
          { y: baseY - 116, halfW: 56 * ratio, height: 54, color: '#16a34a' },
          { y: baseY - 152, halfW: 40 * ratio, height: 48, color: '#22c55e' }
        ];
        for (const layer of layers) {
          if (layer.halfW < 4) continue;
          c.fillStyle = layer.color;
          c.beginPath();
          c.moveTo(cx, layer.y - layer.height);
          c.lineTo(cx - layer.halfW, layer.y);
          c.lineTo(cx + layer.halfW, layer.y);
          c.closePath();
          c.fill();
        }
      }

      // A full haul is laid out against the same positions throughout the animation,
      // so newly placed ornaments never jump as the next bauble arrives.
      for (let i = 0; i < ornamentCount; i++) {
        const ornament = getVictoryOrnamentPosition(i, safeFullness, baubles.length);
        drawBauble(c, ornament.x, ornament.y, ornament.radius, baubles[i]);
      }

      drawVictoryTreeLights(c, cx, ratio, options.lightTime || 0, Boolean(options.lightsOn));

      // The Golden Star still uses the existing perfect-run rule.
      if (hasGoldenStar) {
        const starY = 46;
        const glow = c.createRadialGradient(cx, starY, 2, cx, starY, 34);
        glow.addColorStop(0, 'rgba(253, 224, 71, 0.9)');
        glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
        c.fillStyle = glow;
        c.beginPath();
        c.arc(cx, starY, 34, 0, Math.PI * 2);
        c.fill();

        c.fillStyle = '#fde047';
        c.beginPath();
        for (let i = 0; i < 10; i++) {
          const radius = i % 2 === 0 ? 18 : 7.5;
          const angle = (i * Math.PI) / 5 - Math.PI / 2;
          const sx = cx + Math.cos(angle) * radius;
          const sy = starY + Math.sin(angle) * radius;
          if (i === 0) c.moveTo(sx, sy);
          else c.lineTo(sx, sy);
        }
        c.closePath();
        c.fill();
      }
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
