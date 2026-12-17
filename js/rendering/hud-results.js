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
    function renderVictoryTreeIllustration(fullness, collectedList, hasGoldenStar) {
      const sc = document.getElementById('treeShowcaseCanvas');
      if (!sc) return;
      const sctx = sc.getContext('2d');
      const w = sc.width;
      const h = sc.height;
      sctx.clearRect(0, 0, w, h);

      const cx = w * 0.5;
      const baseY = h - 32;

      // Tree Stand / Pot
      sctx.fillStyle = '#991b1b';
      sctx.beginPath();
      sctx.moveTo(cx - 28, baseY - 26);
      sctx.lineTo(cx + 28, baseY - 26);
      sctx.lineTo(cx + 22, baseY);
      sctx.lineTo(cx - 22, baseY);
      sctx.closePath();
      sctx.fill();

      // Central Wooden Trunk
      sctx.fillStyle = '#78350f';
      sctx.fillRect(cx - 8, 56, 16, baseY - 82);

      // Lush Green Branch Tiers scaled by remaining fullness
      const ratio = fullness / 100;
      if (ratio > 0.02) {
        const layers = [
          { y: baseY - 34, halfW: 86 * ratio, height: 64, color: '#14532d' },
          { y: baseY - 76, halfW: 72 * ratio, height: 60, color: '#15803d' },
          { y: baseY - 116, halfW: 56 * ratio, height: 54, color: '#16a34a' },
          { y: baseY - 152, halfW: 40 * ratio, height: 48, color: '#22c55e' }
        ];
        for (const l of layers) {
          if (l.halfW < 4) continue;
          sctx.fillStyle = l.color;
          sctx.beginPath();
          sctx.moveTo(cx, l.y - l.height);
          sctx.lineTo(cx - l.halfW, l.y);
          sctx.lineTo(cx + l.halfW, l.y);
          sctx.closePath();
          sctx.fill();
        }
      }

      // Hang all collected baubles on the upright tree (spacing adapts to the haul)
      const rows = Math.max(1, Math.ceil(collectedList.length / 4));
      const rowGap = Math.max(9, Math.min(36, (baseY - 128) / Math.max(1, rows - 1)));
      const baubleR = rows > 8 ? 5 : 7.5;
      collectedList.forEach((bColor, i) => {
        const row = Math.floor(i / 4);
        const col = (i % 4) - 1.5;
        const spread = Math.max(0.28, ratio) * Math.max(10, 34 - row * (26 / rows));
        const bx = cx + col * spread;
        const by = baseY - 52 - row * rowGap;
        drawBauble(sctx, bx, by, baubleR, bColor);
      });

      // Glowing Golden Star if 100% fullness AND every bauble collected
      if (hasGoldenStar) {
        const starY = 46;
        const glow = sctx.createRadialGradient(cx, starY, 2, cx, starY, 34);
        glow.addColorStop(0, 'rgba(253, 224, 71, 0.9)');
        glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
        sctx.fillStyle = glow;
        sctx.beginPath();
        sctx.arc(cx, starY, 34, 0, Math.PI * 2);
        sctx.fill();

        sctx.fillStyle = '#fde047';
        sctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? 18 : 7.5;
          const a = (i * Math.PI) / 5 - Math.PI / 2;
          const sx = cx + Math.cos(a) * r;
          const sy = starY + Math.sin(a) * r;
          if (i === 0) sctx.moveTo(sx, sy);
          else sctx.lineTo(sx, sy);
        }
        sctx.closePath();
        sctx.fill();
      }
    }

    // ----------------------------------------------------------------------------
