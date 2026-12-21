// 9. ENTITY & ENVIRONMENT ART FUNCTIONS
    // ----------------------------------------------------------------------------
    function drawChristmasMarket(c, x, gy) {
      // Wooden booth
      c.fillStyle = '#78350f';
      c.fillRect(x, gy - 110, 175, 110);
      // Striped festive awning
      const stripes = 7;
      const sw = 190 / stripes;
      for (let i = 0; i < stripes; i++) {
        c.fillStyle = i % 2 === 0 ? '#dc2626' : '#f8fafc';
        c.fillRect(x - 8 + i * sw, gy - 128, sw, 22);
      }
      // Sign
      c.fillStyle = '#064e3b';
      c.fillRect(x + 18, gy - 96, 138, 26);
      c.fillStyle = '#fde047';
      c.font = '900 12px sans-serif';
      c.textAlign = 'center';
      c.fillText(tr('world.marketSign'), x + 87, gy - 79);

      // Display trees for sale
      for (let i = 0; i < 3; i++) {
        const tx = x + 32 + i * 52;
        c.fillStyle = '#15803d';
        c.beginPath();
        c.moveTo(tx, gy - 62);
        c.lineTo(tx - 18, gy - 14);
        c.lineTo(tx + 18, gy - 14);
        c.closePath();
        c.fill();
      }
    }

    function drawLampPost(c, x, gy) {
      c.fillStyle = '#1e293b';
      c.fillRect(x - 3, gy - 135, 6, 135);
      // Warm glow halo
      const glow = c.createRadialGradient(x, gy - 140, 2, x, gy - 140, 52);
      glow.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
      glow.addColorStop(1, 'rgba(254, 240, 138, 0)');
      c.fillStyle = glow;
      c.beginPath();
      c.arc(x, gy - 140, 52, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = '#fef08a';
      c.beginPath();
      c.arc(x, gy - 140, 7, 0, Math.PI * 2);
      c.fill();
    }

    // --- Warm lit windows that notice you passing ---------------------------
    // A few apartment windows in the parallax skyline hold tiny, quiet stories:
    // someone wrapping presents, a cat on the sill, curtains parting to watch
    // you go by, a kid spotting the tree and waving. These are pure background
    // life — the pose is a pure function of the story's seeded phase, the
    // global clock and the carriers' distance from the window, so there is no
    // per-window state to update, no hitbox, no collectible and no popup. The
    // window notices you by distance alone: as it approaches on screen its
    // resident looks up / opens the curtains / starts waving, peaks as you
    // pass beneath, then settles back to ordinary life behind you.
    const WINDOW_STORY_NOTICE_FAR = 430;
    const WINDOW_STORY_NOTICE_NEAR = 180;
    const WINDOW_STORY_EXCITED_FAR = 280;
    const WINDOW_STORY_EXCITED_NEAR = 90;

    // Smoothed 0..1 envelope that rises as |distance| falls from far to near.
    function windowStoryFalloff(distance, far, near) {
      if (!Number.isFinite(distance)) return 0;
      const u = clamp01((far - Math.abs(distance)) / Math.max(1, far - near));
      return u * u * (3 - 2 * u);
    }

    function windowStoryLerpPoint(a, b, u) {
      return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) };
    }

    function evaluateWindowStory(story, distance, time) {
      const t = Number.isFinite(time) ? time : globalTime;
      const d = Number.isFinite(distance) ? distance : 9999;
      const phase = story && Number.isFinite(story.phase) ? story.phase : 0;
      const notice = windowStoryFalloff(d, WINDOW_STORY_NOTICE_FAR, WINDOW_STORY_NOTICE_NEAR);
      const excited = windowStoryFalloff(d, WINDOW_STORY_EXCITED_FAR, WINDOW_STORY_EXCITED_NEAR);
      // Heads turn toward the carriers while they are near, and go back to
      // facing the room once they have passed out of noticing range.
      const signedLook = Math.max(-1, Math.min(1, d / 300)) * notice;
      const look = signedLook === 0 ? 0 : signedLook;
      const pose = {
        kind: story ? story.kind : null,
        phase,
        notice,
        excited,
        look,
        // wrapping
        cycle: 0, loop: 0, sheetIn: 1, flapL: 0, flapR: 0, tape: 0,
        giftSlide: 0, giftIndex: 0, finished: 0, lookUp: excited,
        lean: 0, bob: 0,
        leftHand: { x: 0.26, y: 0.74 }, rightHand: { x: 0.8, y: 0.74 },
        // cat
        alert: notice, groom: 0, blink: 0, earPrick: notice, earTwitch: 0,
        tailAngle: 0, breath: Math.sin(t * 1.6 + phase), pawLift: 0,
        // curtains
        open: 0.1, sway: 0, rise: 0, headTilt: 0,
        // kid
        wave: 0, waveAngle: 0, bounce: 0, scarfSway: 0, headDown: 1 - notice
      };
      if (!story) return pose;

      switch (story.kind) {
        case 'wrapping': {
          // One present per loop: pull the sheet in, smooth it, fold both
          // flaps, fetch the tape, press it on, slide the finished gift away.
          const period = story.period > 0 ? story.period : 7.2;
          const total = (t + phase) / period;
          const u = total - Math.floor(total);
          pose.cycle = u;
          pose.loop = Math.floor(total);
          pose.giftIndex = ((pose.loop % 5) + 5) % 5;
          // Sheet is pulled in over the loop boundary (previous cycle's end).
          const sheetU = (u + 0.08) % 1;
          pose.sheetIn = smoothBand(sheetU, 0, 0.08);
          pose.flapL = pulse(u, 0.28, 0.38, 0.5);
          pose.flapR = pulse(u, 0.46, 0.56, 0.68);
          pose.tape = smoothBand(u, 0.64, 0.78);
          pose.giftSlide = smoothBand(u, 0.8, 0.94);
          const prevStack = ((pose.loop % 2) + 2) % 2;
          pose.finished = Math.min(2, prevStack + (pose.giftSlide > 0.45 ? 1 : 0));

          let lh = { x: 0.26, y: 0.74 };
          let rh = { x: 0.8, y: 0.74 };
          // Smooth the sheet: both hands glide in toward the box and back out.
          const smooth = pulse(u, 0.08, 0.2, 0.34);
          lh = windowStoryLerpPoint(lh, { x: 0.36, y: 0.72 }, smooth);
          rh = windowStoryLerpPoint(rh, { x: 0.68, y: 0.72 }, smooth);
          // Fold the left flap up and over, then the right.
          lh = windowStoryLerpPoint(lh, { x: 0.4, y: 0.64 }, pulse(u, 0.3, 0.4, 0.52));
          rh = windowStoryLerpPoint(rh, { x: 0.64, y: 0.64 }, pulse(u, 0.48, 0.58, 0.7));
          // Reach right for the tape dispenser, then bring a strip to the top.
          rh = windowStoryLerpPoint(rh, { x: 0.88, y: 0.62 }, smoothBand(u, 0.58, 0.68));
          rh = windowStoryLerpPoint(rh, { x: 0.6, y: 0.62 }, smoothBand(u, 0.68, 0.78));
          lh = windowStoryLerpPoint(lh, { x: 0.46, y: 0.66 }, smoothBand(u, 0.66, 0.76));
          // Pat the tape down, then release the gift and pull the next sheet.
          const press = pulse(u, 0.74, 0.84, 0.94);
          lh.y += Math.sin(t * 11 + phase) * 0.006 * press;
          rh.y += Math.sin(t * 11 + phase + 0.6) * 0.006 * press;
          const settle = smoothBand(u, 0.86, 0.97);
          lh = windowStoryLerpPoint(lh, { x: 0.2, y: 0.72 }, settle);
          rh = windowStoryLerpPoint(rh, { x: 0.86, y: 0.72 }, settle);
          // Close beneath the window: hands rest on the sill, head up, watching.
          lh = windowStoryLerpPoint(lh, { x: 0.3, y: 0.78 }, excited * 0.85);
          rh = windowStoryLerpPoint(rh, { x: 0.74, y: 0.78 }, excited * 0.85);
          pose.leftHand = lh;
          pose.rightHand = rh;
          pose.lean = clamp01(0.12 + pose.flapL * 0.1 + pose.flapR * 0.08
            + pose.tape * 0.12 + press * 0.05 - excited * 0.2);
          pose.bob = Math.sin(t * 1.7 + phase) * 0.008 + Math.sin(t * 11 + phase) * 0.004 * press;
          pose.lookUp = Math.max(excited, pulse(u, 0.86, 0.93, 1) * 0.5);
          break;
        }
        case 'cat': {
          pose.alert = clamp01(notice * 0.9 + excited * 0.2);
          pose.earPrick = pose.alert;
          // Away from the street the cat grooms a paw; noticed, it sits up
          // and tracks you past instead.
          const groomPeriod = story.period > 0 ? story.period * 1.35 : 7.3;
          const groomU = (((t + phase) % groomPeriod) + groomPeriod) % groomPeriod / groomPeriod;
          pose.groom = (1 - notice) * pulse(groomU, 0.58, 0.68, 0.84);
          const blinkPeriod = story.period > 0 ? story.period * 0.62 : 4.7;
          const blinkU = (((t + phase * 1.7) % blinkPeriod) + blinkPeriod) % blinkPeriod / blinkPeriod;
          pose.blink = pulse(blinkU, 0.84, 0.91, 1);
          const twitchU = (((t + phase * 2.3) % 6.4) + 6.4) % 6.4 / 6.4;
          pose.earTwitch = pulse(twitchU, 0.3, 0.36, 0.48);
          pose.tailAngle = Math.sin(t * 2.1 + phase) * 0.22
            + pose.alert * Math.sin(t * 8.5 + phase) * 0.28;
          pose.pawLift = (1 - pose.alert) * (1 - pose.groom)
            * (0.5 + 0.5 * Math.sin(t * 2.6 + phase));
          break;
        }
        case 'curtains': {
          // Mostly drawn, breathing a little in the draught; then someone
          // comes to see who is passing with a tree, and the gap widens.
          pose.sway = Math.sin(t * 0.9 + phase) * 0.6 + Math.sin(t * 2.3 + phase * 1.7) * 0.4;
          pose.open = clamp01(0.1 + notice * 0.82 + pose.sway * 0.035 * (1 - notice));
          pose.rise = smoothBand(pose.open, 0.22, 0.8);
          pose.headTilt = look * 0.16;
          break;
        }
        case 'kid': {
          // Head down at play until the tree comes into view: pop up as it
          // nears, wave harder as it passes beneath, bounce at the closest.
          pose.rise = notice * notice * (3 - 2 * notice);
          pose.wave = clamp01(excited * 1.1 + notice * 0.25);
          pose.waveAngle = Math.sin(t * 9 + phase) * 0.55;
          pose.bounce = excited * Math.abs(Math.sin(t * 5.2 + phase));
          pose.scarfSway = Math.sin(t * 3.1 + phase) * (0.4 + excited * 0.8);
          pose.headDown = 1 - notice;
          break;
        }
        default:
          break;
      }
      return pose;
    }

    function drawWindowFrost(c, w, h, story) {
      const amount = clamp01(story && Number.isFinite(story.frost) ? story.frost : 0);
      if (amount <= 0.03) return;
      const v = (story && story.variant) || 0;
      c.save();
      c.fillStyle = `rgba(240, 249, 255, ${(0.25 + amount * 0.3).toFixed(3)})`;
      // Each blob gets its own path: consecutive ellipse() calls on one path
      // would be joined by straight lines and fill a wedge across the glass.
      const blobs = [
        [0, 0, w * (0.15 + amount * 0.17), h * (0.09 + amount * 0.12), 0.4],
        [w, h * (0.05 + (v % 3) * 0.03), w * (0.11 + amount * 0.14), h * (0.07 + amount * 0.1), -0.4],
        [w * (0.1 + (v % 2) * 0.05), h, w * (0.1 + amount * 0.12), h * (0.06 + amount * 0.09), 0]
      ];
      for (const [bx, by, rx, ry, rot] of blobs) {
        c.beginPath();
        c.ellipse(bx, by, rx, ry, rot, 0, Math.PI * 2);
        c.fill();
      }
      // Frost speckles creep further in as `amount` grows — fixed spots, so
      // the pattern is still on every frame (no per-frame randomness).
      c.fillStyle = `rgba(255, 255, 255, ${(0.35 + amount * 0.4).toFixed(3)})`;
      for (let i = 0; i < 6; i++) {
        const fx = ((v * 37 + i * 53) % 100) / 100;
        const fy = ((v * 19 + i * 29) % 100) / 100;
        if (fx + fy > 0.25 + amount * 0.75) continue;
        c.beginPath();
        c.arc(fx * w, fy * h, 0.8 + (i % 3) * 0.35, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    function traceCurtainPanel(c, w, h, panelTop, swayPx) {
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(panelTop, 0);
      // Inner edge bows out to the tieback pinch, then flares to the sill.
      c.quadraticCurveTo(panelTop * 0.95, h * 0.34, panelTop * 0.6, h * 0.55);
      c.quadraticCurveTo(panelTop * 0.52 + swayPx, h * 0.78, panelTop * 0.92 + swayPx * 1.4, h);
      c.lineTo(0, h);
      c.closePath();
    }

    function drawCurtainPanel(c, w, h, pose, fabric, fabricLight, mirror) {
      const panelTop = w * lerp(0.5, 0.17, pose.open);
      const swayPx = pose.sway * w * 0.03;
      c.save();
      if (mirror) {
        c.translate(w, 0);
        c.scale(-1, 1);
      }
      traceCurtainPanel(c, w, h, panelTop, swayPx);
      c.fillStyle = fabric;
      c.fill();
      // Woven folds, clipped to the panel so they never spill into the room.
      c.save();
      traceCurtainPanel(c, w, h, panelTop, swayPx);
      c.clip();
      c.strokeStyle = 'rgba(12, 6, 20, 0.35)';
      c.lineWidth = 1.1;
      for (const frac of [0.3, 0.55, 0.8]) {
        c.beginPath();
        c.moveTo(panelTop * frac, 0);
        c.quadraticCurveTo(panelTop * frac * 0.8 + swayPx * 0.5, h * 0.55, panelTop * frac * 1.15 + swayPx, h);
        c.stroke();
      }
      c.restore();
      // Lit inner edge where the room light catches the fabric.
      c.strokeStyle = fabricLight;
      c.globalAlpha = 0.55;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(panelTop, 0);
      c.quadraticCurveTo(panelTop * 0.95, h * 0.34, panelTop * 0.6, h * 0.55);
      c.quadraticCurveTo(panelTop * 0.52 + swayPx, h * 0.78, panelTop * 0.92 + swayPx * 1.4, h);
      c.stroke();
      c.globalAlpha = 1;
      // Gold tieback at the pinch.
      c.fillStyle = '#fbbf24';
      c.beginPath();
      c.arc(panelTop * 0.62, h * 0.55, 1.1, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    function drawWrappingWindow(c, w, h, pose, story) {
      const v = (story && story.variant) || 0;
      // Deep tones so the wrapper reads as a backlit silhouette and the
      // bright gift on the table always stands out against them.
      const sweaters = ['#5f1a1a', '#0f3d3a', '#5a2410', '#26215e', '#5c1230'];
      const gifts = ['#dc2626', '#2563eb', '#059669', '#9333ea', '#d97706'];
      const sweater = sweaters[v % sweaters.length];
      const giftColor = gifts[pose.giftIndex % gifts.length];
      const skin = '#d99a68';
      const tableY = h * 0.76;

      // A picture frame and the tape dispenser dress the little room, and a
      // shadowed floor band grounds the table instead of bright wallpaper.
      c.fillStyle = 'rgba(101, 48, 8, 0.4)';
      c.fillRect(0, h * 0.86, w, h * 0.14);
      c.strokeStyle = 'rgba(90, 45, 10, 0.4)';
      c.lineWidth = 1;
      c.strokeRect(w * 0.68, h * 0.13, w * 0.23, h * 0.19);
      c.fillStyle = '#78350f';
      c.fillRect(w * 0.86, h * 0.62, w * 0.11, h * 0.14);
      c.fillStyle = '#e2e8f0';
      c.beginPath();
      c.arc(w * 0.915, h * 0.6, w * 0.045, 0, Math.PI * 2);
      c.fill();

      // The wrapper, leaning over the table in time with the job in hand.
      const headX = w * (0.34 + pose.lean * 0.12);
      const headY = h * (0.34 + pose.bob) - pose.lookUp * h * 0.05;
      const headR = w * 0.115;
      c.fillStyle = sweater;
      c.beginPath();
      c.roundRect(headX - w * 0.16, headY + headR * 0.6, w * 0.32, h * 0.36, 3);
      c.fill();
      c.fillStyle = skin;
      c.beginPath();
      c.arc(headX, headY, headR, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#33200f';
      c.beginPath();
      c.arc(headX, headY - headR * 0.25, headR, Math.PI, 0);
      c.fill();
      if (v % 2 === 0) {
        c.beginPath();
        c.arc(headX - headR * 0.85, headY - headR * 0.95, headR * 0.38, 0, Math.PI * 2);
        c.fill();
      }

      // Table, then the sheet of paper being folded around the gift.
      c.fillStyle = '#5b3413';
      c.fillRect(w * 0.08, tableY, w * 0.84, h * 0.07);
      c.fillRect(w * 0.14, tableY + h * 0.07, w * 0.06, h * 0.16);
      c.fillRect(w * 0.8, tableY + h * 0.07, w * 0.06, h * 0.16);
      const sheetL = lerp(w * 0.46, w * 0.16, pose.sheetIn);
      c.fillStyle = '#fff3d6';
      c.fillRect(sheetL, h * 0.725, w * 0.88 - sheetL, h * 0.05);

      // Finished presents stack up at the left end of the table.
      for (let i = 0; i < pose.finished; i++) {
        const fx = w * 0.1;
        const fy = tableY - h * (0.05 + i * 0.1);
        c.fillStyle = gifts[(pose.giftIndex + 1 + i) % gifts.length];
        c.fillRect(fx, fy, w * 0.17, h * 0.1);
        c.fillStyle = '#fde047';
        c.fillRect(fx + w * 0.07, fy, w * 0.03, h * 0.1);
      }

      // The gift being wrapped, flaps rising as the hands fold them over.
      const gx = w * (0.52 + pose.giftSlide * 0.15);
      const gw = w * 0.38;
      const gh = h * 0.22;
      const giftL = gx - gw * 0.5;
      const giftT = tableY - gh;
      // Paper flaps (cream, so they read against the coloured box) lean up
      // the sides of the gift as the hands fold them over.
      c.fillStyle = '#fff3d6';
      c.save();
      c.globalAlpha = 0.95;
      c.beginPath();
      c.moveTo(giftL, tableY);
      c.lineTo(giftL - pose.flapL * gw * 0.3, tableY - pose.flapL * gh * 0.95);
      c.lineTo(giftL + gw * 0.2, tableY - pose.flapL * gh * 0.55);
      c.closePath();
      c.fill();
      c.beginPath();
      c.moveTo(giftL + gw, tableY);
      c.lineTo(giftL + gw + pose.flapR * gw * 0.3, tableY - pose.flapR * gh * 0.95);
      c.lineTo(giftL + gw * 0.8, tableY - pose.flapR * gh * 0.55);
      c.closePath();
      c.fill();
      c.restore();
      c.fillStyle = giftColor;
      c.fillRect(giftL, giftT, gw, gh);
      if (pose.tape > 0.02) {
        c.fillStyle = '#fde047';
        c.fillRect(gx - gw * 0.11 * pose.tape, giftT, gw * 0.22 * pose.tape, gh);
        c.fillRect(giftL, tableY - gh * 0.61, gw, gh * 0.22 * pose.tape);
        if (pose.tape > 0.6) {
          c.save();
          c.globalAlpha = (pose.tape - 0.6) / 0.4;
          c.beginPath();
          c.ellipse(gx - gw * 0.12, giftT - 1, gw * 0.13, gh * 0.2, -0.5, 0, Math.PI * 2);
          c.fill();
          c.beginPath();
          c.ellipse(gx + gw * 0.12, giftT - 1, gw * 0.13, gh * 0.2, 0.5, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }
      }

      // Arms follow the wrapping hands; the head lifts with them at the end.
      const shoulderL = { x: headX - w * 0.1, y: h * 0.48 };
      const shoulderR = { x: headX + w * 0.1, y: h * 0.48 };
      c.strokeStyle = sweater;
      c.lineWidth = Math.max(1.4, w * 0.1);
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(shoulderL.x, shoulderL.y);
      c.lineTo(pose.leftHand.x * w, pose.leftHand.y * h);
      c.moveTo(shoulderR.x, shoulderR.y);
      c.lineTo(pose.rightHand.x * w, pose.rightHand.y * h);
      c.stroke();
      // A darker pass separates the sleeves from the same-coloured torso.
      c.strokeStyle = 'rgba(30, 10, 0, 0.22)';
      c.beginPath();
      c.moveTo(shoulderL.x, shoulderL.y);
      c.lineTo(pose.leftHand.x * w, pose.leftHand.y * h);
      c.moveTo(shoulderR.x, shoulderR.y);
      c.lineTo(pose.rightHand.x * w, pose.rightHand.y * h);
      c.stroke();
      c.fillStyle = skin;
      for (const hand of [pose.leftHand, pose.rightHand]) {
        c.beginPath();
        c.arc(hand.x * w, hand.y * h, w * 0.07, 0, Math.PI * 2);
        c.fill();
      }
    }

    function drawCatWindow(c, w, h, pose, story) {
      const v = (story && story.variant) || 0;
      const coats = ['#2b1a10', '#8a3b12', '#374151', '#4a2c17', '#231f20'];
      const cushions = ['#7f1d1d', '#134e4a', '#581c87'];
      const coat = coats[v % coats.length];
      const cx = w * 0.5;
      const bodyY = h * 0.8;

      c.fillStyle = cushions[v % cushions.length];
      c.beginPath();
      c.roundRect(w * 0.04, h * 0.85, w * 0.92, h * 0.15, 3);
      c.fill();

      // Tail wrapped around the front paws, tip flicking at the side.
      c.strokeStyle = coat;
      c.lineWidth = Math.max(1.4, w * 0.09);
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(cx + w * 0.3, h * 0.84);
      c.quadraticCurveTo(cx, h * 0.9, cx - w * 0.28, h * 0.85);
      c.stroke();
      c.save();
      c.translate(cx - w * 0.28, h * 0.85);
      c.rotate(pose.tailAngle);
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(-w * 0.1, -h * 0.03, -w * 0.13, -h * 0.09);
      c.stroke();
      c.restore();

      // Loaf body breathing slowly, chest rising as the cat sits up.
      const bodyRx = w * 0.36;
      const bodyRy = h * (0.15 + pose.alert * 0.03) * (1 + pose.breath * 0.04);
      c.fillStyle = coat;
      c.beginPath();
      c.ellipse(cx, bodyY, bodyRx, bodyRy, 0, 0, Math.PI * 2);
      c.fill();
      if (v % coats.length === 1) {
        c.strokeStyle = 'rgba(40, 16, 4, 0.55)';
        c.lineWidth = 1;
        for (const off of [-0.14, 0, 0.14]) {
          c.beginPath();
          c.arc(cx + w * off, bodyY - bodyRy * 0.3, w * 0.07, Math.PI * 1.15, Math.PI * 1.85);
          c.stroke();
        }
      }

      // Front legs: one kneads contentedly, or lifts to the face to groom.
      const pawY = h * 0.9 - pose.pawLift * h * 0.045;
      c.fillStyle = coat;
      c.beginPath();
      c.roundRect(cx - w * 0.13, h * 0.78, w * 0.09, h * 0.13, 2);
      c.fill();
      c.beginPath();
      c.roundRect(cx + w * 0.05, h * 0.78 - pose.pawLift * h * 0.03, w * 0.09, h * 0.13 - pose.pawLift * h * 0.03, 2);
      c.fill();
      c.beginPath();
      c.ellipse(cx + w * 0.095, pawY, w * 0.055, h * 0.025, 0, 0, Math.PI * 2);
      c.fill();
      // Pale paw tips so the kneading/blocking paws show against the coat.
      c.fillStyle = 'rgba(255, 255, 255, 0.12)';
      c.beginPath();
      c.ellipse(cx - w * 0.085, h * 0.9, w * 0.05, h * 0.022, 0, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.ellipse(cx + w * 0.095, pawY, w * 0.05, h * 0.022, 0, 0, Math.PI * 2);
      c.fill();
      if (pose.groom > 0.05) {
        const headSide = v % 2 === 0 ? 1 : -1;
        c.strokeStyle = coat;
        c.lineWidth = Math.max(1.3, w * 0.08);
        c.beginPath();
        c.moveTo(cx + headSide * w * 0.1, h * 0.8);
        c.quadraticCurveTo(
          cx + headSide * w * 0.2, h * (0.72 - pose.groom * 0.06),
          cx + headSide * w * (0.1 + pose.look * 0.05), h * (0.62 + pose.groom * 0.04));
        c.stroke();
      }

      // Head: turns to track the carriers, dips to the grooming paw, blinks.
      const headR = w * 0.17;
      const groomSide = v % 2 === 0 ? 1 : -1;
      c.save();
      c.translate(
        cx + pose.look * w * 0.09 + pose.groom * groomSide * w * 0.04,
        h * 0.55 - pose.alert * h * 0.04 + pose.groom * h * 0.06);
      c.rotate(pose.look * 0.12 + pose.groom * groomSide * 0.18);
      const twitchSide = v % 2 === 0 ? -1 : 1;
      for (const side of [-1, 1]) {
        c.save();
        c.translate(side * headR * 0.55, -headR * 0.7);
        c.rotate(-side * (0.12 + pose.earPrick * 0.1)
          + (side === twitchSide ? pose.earTwitch * 0.45 : 0));
        c.fillStyle = coat;
        c.beginPath();
        c.moveTo(-headR * 0.42, 0);
        c.lineTo(side * headR * 0.1 - pose.earPrick * headR * 0.12, -headR * (0.75 + pose.earPrick * 0.2));
        c.lineTo(headR * 0.42, 0);
        c.closePath();
        c.fill();
        c.fillStyle = '#f59e0b';
        c.globalAlpha = 0.55 * pose.earPrick;
        c.beginPath();
        c.moveTo(-headR * 0.16, -headR * 0.08);
        c.lineTo(side * headR * 0.02, -headR * 0.45);
        c.lineTo(headR * 0.18, -headR * 0.08);
        c.closePath();
        c.fill();
        c.globalAlpha = 1;
        c.restore();
      }
      c.fillStyle = coat;
      c.beginPath();
      c.arc(0, 0, headR, 0, Math.PI * 2);
      c.fill();
      // Eyes catch the lamplight, closing to slits for a slow blink.
      c.strokeStyle = '#fef08a';
      c.fillStyle = '#fef08a';
      c.lineWidth = 0.9;
      for (const side of [-1, 1]) {
        const ex = side * headR * 0.38 + pose.look * 0.8;
        const ey = -headR * 0.05;
        if (pose.blink > 0.45) {
          c.beginPath();
          c.moveTo(ex - 0.8, ey);
          c.lineTo(ex + 0.8, ey);
          c.stroke();
        } else {
          c.beginPath();
          c.arc(ex, ey, 0.7, 0, Math.PI * 2);
          c.fill();
        }
      }
      c.fillStyle = '#f9a8d4';
      c.beginPath();
      c.moveTo(pose.look * 0.8 - 0.7, headR * 0.32);
      c.lineTo(pose.look * 0.8 + 0.7, headR * 0.32);
      c.lineTo(pose.look * 0.8, headR * 0.5);
      c.closePath();
      c.fill();
      c.strokeStyle = 'rgba(255, 255, 255, 0.3)';
      c.lineWidth = 0.6;
      for (const side of [-1, 1]) {
        for (const dy of [-0.4, 0.3]) {
          c.beginPath();
          c.moveTo(side * headR * 0.7, headR * 0.25 + dy);
          c.lineTo(side * headR * 1.15 + pose.look, headR * 0.12 + dy * 1.4);
          c.stroke();
        }
      }
      c.restore();
    }

    function drawCurtainsWindow(c, w, h, pose, story) {
      const v = (story && story.variant) || 0;
      const fabrics = ['#7f1d1d', '#14532d', '#581c87', '#7c2d12', '#831843'];
      const lights = ['#ef4444', '#22c55e', '#a855f7', '#ea580c', '#ec4899'];
      const fabric = fabrics[v % fabrics.length];
      const fabricLight = lights[v % lights.length];

      // Dim room behind, brighter at the gap where someone is coming to look.
      c.fillStyle = 'rgba(120, 53, 15, 0.3)';
      c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(255, 240, 200, 0.35)';
      c.beginPath();
      c.ellipse(w * 0.5, h * 0.45, w * 0.3, h * 0.34, 0, 0, Math.PI * 2);
      c.fill();

      // The watcher rises into the gap as the curtains part, head tilting
      // to follow the carriers underneath.
      const px = w * 0.5 + pose.look * w * 0.08;
      const headY = lerp(h * 0.82, h * 0.46, pose.rise);
      const headR = w * 0.14;
      c.save();
      c.translate(px, headY);
      c.rotate(pose.headTilt);
      c.fillStyle = '#2a1506';
      // Shoulders overlap the head's base (with a neck between), so the
      // watcher reads as a person rather than a floating head.
      c.beginPath();
      c.ellipse(0, h * 0.3, w * 0.25, h * 0.22, 0, 0, Math.PI * 2);
      c.fill();
      c.fillRect(-headR * 0.4, headR * 0.3, headR * 0.8, h * 0.16);
      c.beginPath();
      c.arc(0, 0, headR, 0, Math.PI * 2);
      c.fill();
      // Lamplit face inside the silhouette, hair over the top of it.
      c.fillStyle = '#c99a68';
      c.beginPath();
      c.ellipse(0, headR * 0.18, headR * 0.76, headR * 0.82, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#2a1506';
      if (v % 2 === 0) {
        c.beginPath();
        c.arc(0, -headR * 0.28, headR * 1.02, Math.PI, 0);
        c.fill();
        c.beginPath();
        c.arc(headR * 0.85, -headR * 0.95, headR * 0.36, 0, Math.PI * 2);
        c.fill();
      } else {
        c.beginPath();
        c.arc(0, -headR * 0.3, headR * 1.02, Math.PI, 0);
        c.fill();
        c.fillRect(-headR * 1.05, -headR * 0.35, headR * 0.35, headR * 1.1);
        c.fillRect(headR * 0.7, -headR * 0.35, headR * 0.35, headR * 1.1);
      }
      if (pose.rise > 0.5) {
        c.fillStyle = '#2a1506';
        const ex = pose.look * headR * 0.25;
        c.beginPath();
        c.arc(-headR * 0.3 + ex, headR * 0.22, Math.max(0.5, headR * 0.09), 0, Math.PI * 2);
        c.arc(headR * 0.3 + ex, headR * 0.22, Math.max(0.5, headR * 0.09), 0, Math.PI * 2);
        c.fill();
      }
      c.restore();

      drawCurtainPanel(c, w, h, pose, fabric, fabricLight, false);
      drawCurtainPanel(c, w, h, pose, fabric, fabricLight, true);

      // Curtain rod with finials.
      c.strokeStyle = '#451a03';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(-1, h * 0.045);
      c.lineTo(w + 1, h * 0.045);
      c.stroke();
      c.fillStyle = '#fbbf24';
      for (const rx of [0, w]) {
        c.beginPath();
        c.arc(rx, h * 0.045, 1.3, 0, Math.PI * 2);
        c.fill();
      }
    }

    function drawKidWindow(c, w, h, pose, story) {
      const v = (story && story.variant) || 0;
      const jumpers = ['#b91c1c', '#1d4ed8', '#15803d', '#9333ea', '#c2410c'];
      const scarves = ['#fde047', '#f8fafc', '#93c5fd', '#fda4af', '#86efac'];
      const jumper = jumpers[v % jumpers.length];
      const scarf = scarves[v % scarves.length];
      const skin = '#eec39b';

      // A paper star hangs in the corner of the room, swinging gently.
      c.save();
      c.translate(w * 0.17, 0);
      c.rotate(pose.scarfSway * 0.1);
      c.strokeStyle = 'rgba(90, 45, 10, 0.6)';
      c.lineWidth = 0.7;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0, h * 0.12);
      c.stroke();
      c.translate(0, h * 0.17);
      c.rotate(pose.scarfSway * 0.14);
      c.fillStyle = '#fbbf24';
      c.beginPath();
      traceBaubleStar(c, w * 0.1, 5, 0.45);
      c.fill();
      c.restore();

      // The kid pops up from below the sill: low and head-down at play, then
      // up on the sill waving both arms' worth of enthusiasm at passing.
      c.save();
      c.translate(w * 0.52, h * 1.02 - pose.bounce * h * 0.07 + (1 - pose.rise) * h * 0.2);
      // Torso.
      c.fillStyle = jumper;
      c.beginPath();
      c.roundRect(-w * 0.2, -h * 0.34, w * 0.4, h * 0.36, 3);
      c.fill();
      c.fillStyle = scarf;
      c.beginPath();
      c.roundRect(-w * 0.16, -h * 0.42, w * 0.32, h * 0.07, 2);
      c.fill();
      // Scarf tail fluttering over the jumper at the neck.
      c.save();
      c.translate(-w * 0.15, -h * 0.4);
      c.rotate(0.15 + pose.scarfSway * 0.22);
      c.fillStyle = scarf;
      c.beginPath();
      c.roundRect(-w * 0.045, 0, w * 0.09, h * 0.2, 1.5);
      c.fill();
      c.restore();
      // One hand grips the sill; the other does the waving.
      c.strokeStyle = jumper;
      c.lineWidth = Math.max(1.4, w * 0.11);
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-w * 0.18, -h * 0.3);
      c.lineTo(-w * 0.28, -h * 0.03);
      c.stroke();
      const waveHand = windowStoryLerpPoint(
        { x: w * 0.28, y: -h * 0.02 },
        { x: w * 0.36, y: -h * 0.58 },
        pose.wave);
      waveHand.x += Math.sin(pose.waveAngle * 1.8) * w * 0.07 * pose.wave;
      waveHand.y += Math.cos(pose.waveAngle * 1.8) * h * 0.03 * pose.wave;
      c.beginPath();
      c.moveTo(w * 0.18, -h * 0.3);
      c.lineTo(waveHand.x, waveHand.y);
      c.stroke();
      c.fillStyle = skin;
      c.beginPath();
      c.arc(-w * 0.28, -h * 0.03, w * 0.075, 0, Math.PI * 2);
      c.arc(waveHand.x, waveHand.y, w * 0.075, 0, Math.PI * 2);
      c.fill();
      // Head with a bobble hat (or a hair tuft), eyes following the tree.
      c.save();
      c.translate(pose.look * w * 0.06, -h * 0.46 + pose.headDown * h * 0.05);
      c.rotate(pose.look * 0.1);
      const headR = w * 0.15;
      c.fillStyle = skin;
      c.beginPath();
      c.arc(0, 0, headR, 0, Math.PI * 2);
      c.fill();
      if (v % 2 === 0) {
        c.fillStyle = jumper;
        c.beginPath();
        c.arc(0, -headR * 0.25, headR * 1.05, Math.PI, 0);
        c.fill();
        c.fillStyle = scarf;
        c.fillRect(-headR * 1.05, -headR * 0.42, headR * 2.1, headR * 0.3);
        c.beginPath();
        c.arc(Math.sin(pose.scarfSway * 1.4) * 0.7, -headR * 1.35, headR * 0.32, 0, Math.PI * 2);
        c.fill();
      } else {
        c.fillStyle = '#33200f';
        c.beginPath();
        c.arc(0, -headR * 0.3, headR * 1.02, Math.PI, 0);
        c.fill();
        c.beginPath();
        c.moveTo(-headR * 0.2, -headR * 1.1);
        c.lineTo(headR * 0.25, -headR * 1.45);
        c.lineTo(headR * 0.45, -headR * 0.95);
        c.closePath();
        c.fill();
      }
      c.fillStyle = '#2a1506';
      const eyeX = pose.look * 0.8;
      const eyeY = headR * 0.05 + pose.headDown * 0.8;
      c.beginPath();
      c.arc(-headR * 0.36 + eyeX, eyeY, 0.65, 0, Math.PI * 2);
      c.arc(headR * 0.36 + eyeX, eyeY, 0.65, 0, Math.PI * 2);
      c.fill();
      if (pose.excited > 0.4) {
        c.beginPath();
        c.ellipse(eyeX, headR * 0.42, 1, 0.8, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
      c.restore();
    }

    // Draw one story window at (x, y) sized w×h. `distance` is how far the
    // carriers are from the window centre in the same drawn coordinates
    // (negative while they are still approaching from the left).
    function drawWarmWindow(c, x, y, w, h, story, distance) {
      const pose = evaluateWindowStory(story, distance, globalTime);
      c.save();
      const glow = c.createLinearGradient(x, y, x, y + h);
      glow.addColorStop(0, '#ffedb0');
      glow.addColorStop(0.55, '#fde047');
      glow.addColorStop(1, '#fbbf24');
      c.fillStyle = glow;
      c.fillRect(x, y, w, h);
      // The room lamplight breathes very slightly, each home on its own beat.
      c.fillStyle = `rgba(255, 244, 214, ${(0.05 + 0.03 * Math.sin(globalTime * 7 + pose.phase)).toFixed(3)})`;
      c.fillRect(x, y, w, h);

      c.save();
      c.beginPath();
      c.rect(x + 0.5, y + 0.5, w - 1, h - 1);
      c.clip();
      c.translate(x, y);
      switch (story && story.kind) {
        case 'cat': drawCatWindow(c, w, h, pose, story); break;
        case 'curtains': drawCurtainsWindow(c, w, h, pose, story); break;
        case 'kid': drawKidWindow(c, w, h, pose, story); break;
        case 'wrapping':
        default: drawWrappingWindow(c, w, h, pose, story); break;
      }
      drawWindowFrost(c, w, h, story);
      c.restore();

      // Frame and a snow-dusted sill set the story windows apart from the
      // plain lit rectangles around them.
      c.strokeStyle = '#451a03';
      c.lineWidth = 1.5;
      c.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);
      c.fillStyle = '#451a03';
      c.fillRect(x - 2, y + h - 0.5, w + 4, 3);
      if (story && story.frost > 0.3) {
        c.fillStyle = 'rgba(240, 249, 255, 0.75)';
        c.fillRect(x - 2, y + h - 0.5, w + 4, 1.2);
      }
      c.restore();
    }

    function drawCocoaStand(c, stand, gy) {
      const x = stand.x;
      c.fillStyle = '#7c2d12';
      c.fillRect(x, gy - 44, 64, 44);
      c.fillStyle = '#9a3412';
      c.fillRect(x + 6, gy - 84, 5, 40);
      c.fillRect(x + 53, gy - 84, 5, 40);
      // Awning
      c.fillStyle = stand.used ? '#64748b' : '#16a34a';
      c.fillRect(x - 4, gy - 96, 72, 16);
      c.fillStyle = '#fef08a';
      c.font = '900 9.5px sans-serif';
      c.textAlign = 'center';
      c.fillText(stand.used ? tr('world.cocoaServed') : tr('world.cocoaAvailable'), x + 32, gy - 84);
    }

    function drawConstructionBarrier(c, x, gy) {
      c.fillStyle = '#475569';
      c.fillRect(x + 3, gy - 26, 3, 26);
      c.fillRect(x + 20, gy - 26, 3, 26);
      c.fillStyle = '#f97316';
      c.fillRect(x, gy - 24, 26, 9);
      c.fillStyle = '#f8fafc';
      c.fillRect(x + 6, gy - 24, 5, 9);
      c.fillRect(x + 16, gy - 24, 5, 9);
      // Flashing beacon
      const blink = Math.sin(globalTime * 8) > 0;
      c.fillStyle = blink ? '#facc15' : '#b45309';
      c.beginPath();
      c.arc(x + 13, gy - 28, 3.5, 0, Math.PI * 2);
      c.fill();
    }

    function drawMarketStall(c, stall, gy) {
      const x = stall.x;
      const awningA = stall.variant === 1 ? '#15803d' : '#dc2626';
      const awningB = stall.variant === 2 ? '#1d4ed8' : '#f8fafc';
      // Wooden booth
      c.fillStyle = '#78350f';
      c.fillRect(x, gy - 86, 150, 86);
      c.fillStyle = '#92400e';
      c.fillRect(x - 6, gy - 92, 162, 12);
      // Striped festive awning
      const stripes = 6;
      const sw = 162 / stripes;
      for (let i = 0; i < stripes; i++) {
        c.fillStyle = i % 2 === 0 ? awningA : awningB;
        c.fillRect(x - 6 + i * sw, gy - 112, sw, 20);
      }
      // Counter piled with presents
      const presentColors = ['#ef4444', '#3b82f6', '#f59e0b', '#10b981'];
      for (let i = 0; i < 4; i++) {
        c.fillStyle = presentColors[(stall.variant + i) % presentColors.length];
        c.fillRect(x + 12 + i * 33, gy - 42, 22, 18);
        c.fillStyle = '#fde047';
        c.fillRect(x + 21 + i * 33, gy - 42, 4, 18);
      }
      // Warm lantern
      c.fillStyle = '#fde047';
      c.beginPath();
      c.arc(x + 75, gy - 100, 5, 0, Math.PI * 2);
      c.fill();
    }

    function drawArchway(c, arch, gy) {
      const x = arch.x;
      const w = arch.w;
      const top = gy - arch.clearance;
      // Stone side walls with warm windows — the narrow passage between them
      c.fillStyle = '#4b5563';
      c.fillRect(x - 26, gy - 190, 26, 190);
      c.fillRect(x + w, gy - 190, 26, 190);
      c.fillStyle = '#fde047';
      c.fillRect(x - 18, gy - 168, 9, 13);
      c.fillRect(x + w + 9, gy - 168, 9, 13);
      // Arched stone bridge overhead
      c.fillStyle = '#6b7280';
      c.beginPath();
      c.moveTo(x - 26, top - 4);
      c.quadraticCurveTo(x + w * 0.5, top - 52, x + w + 26, top - 4);
      c.lineTo(x + w + 26, top + 12);
      c.quadraticCurveTo(x + w * 0.5, top - 30, x - 26, top + 12);
      c.closePath();
      c.fill();
      // Snow on the arch
      c.strokeStyle = '#f8fafc';
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(x - 20, top - 8);
      c.quadraticCurveTo(x + w * 0.5, top - 54, x + w + 20, top - 8);
      c.stroke();
      // Hanging wreath in the passage
      c.strokeStyle = '#15803d';
      c.lineWidth = 4;
      c.beginPath();
      c.arc(x + w * 0.5, top + 30, 10, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = '#ef4444';
      c.beginPath();
      c.arc(x + w * 0.5, top + 20, 3, 0, Math.PI * 2);
      c.fill();
    }

    function drawTram(c, tram, gy) {
      const x = tram.x;
      const y = gy - tram.h;
      // Rails under the tram
      c.fillStyle = '#334155';
      c.fillRect(x - 20, gy - 4, tram.w + 40, 6);
      // Tram body
      c.fillStyle = '#b91c1c';
      c.beginPath();
      c.roundRect(x, y + 10, tram.w, tram.h - 10, 12);
      c.fill();
      c.fillStyle = '#991b1b';
      c.fillRect(x, y + 52, tram.w, 14);
      // Windows
      c.fillStyle = '#bae6fd';
      for (let wx = x + 16; wx < x + tram.w - 30; wx += 42) {
        c.beginPath();
        c.roundRect(wx, y + 22, 30, 22, 4);
        c.fill();
      }
      // Front headlight & pantograph
      c.fillStyle = '#fef08a';
      c.beginPath();
      c.arc(x + (tram.dir > 0 ? tram.w - 12 : 12), y + 62, 6, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#94a3b8';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x + tram.w * 0.5, y + 10);
      c.lineTo(x + tram.w * 0.5 - 14, y - 8);
      c.lineTo(x + tram.w * 0.5 + 14, y - 8);
      c.stroke();
      // Snow cap
      c.fillStyle = '#f8fafc';
      c.beginPath();
      c.roundRect(x - 4, y + 4, tram.w + 8, 10, 5);
      c.fill();
    }

    function drawPiston(c, piston, gy) {
      const headY = gy - pistonHeadOffset(piston);
      // Crane gantry above the street
      c.fillStyle = '#475569';
      c.fillRect(piston.x - 4, gy - 320, 8, 320 - (gy - headY) + 8);
      c.fillStyle = '#facc15';
      c.fillRect(piston.x - 46, gy - 322, 92, 10);
      // Press head
      c.fillStyle = '#b45309';
      c.fillRect(piston.x - piston.w * 0.5, headY - 18, piston.w, 30);
      c.fillStyle = '#f59e0b';
      c.fillRect(piston.x - piston.w * 0.5 + 6, headY - 12, piston.w - 12, 8);
      // Warning stripes
      c.fillStyle = '#1f2937';
      for (let i = 0; i < 3; i++) {
        c.fillRect(piston.x - piston.w * 0.5 + 8 + i * 20, headY + 2, 10, 8);
      }
      // Flashing beacon
      const blink = Math.sin(globalTime * 9) > 0;
      c.fillStyle = blink ? '#ef4444' : '#7f1d1d';
      c.beginPath();
      c.arc(piston.x, gy - 328, 5, 0, Math.PI * 2);
      c.fill();
    }

    function drawBarrierCart(c, cart, gy) {
      const x = cart.x;
      // Wheels
      c.fillStyle = '#1f2937';
      c.beginPath();
      c.arc(x + 16, gy - 8, 8, 0, Math.PI * 2);
      c.arc(x + 58, gy - 8, 8, 0, Math.PI * 2);
      c.fill();
      // Rolling barrier body
      c.fillStyle = '#f97316';
      c.fillRect(x, gy - 42, 74, 26);
      c.fillStyle = '#f8fafc';
      for (let i = 0; i < 3; i++) {
        c.fillRect(x + 8 + i * 22, gy - 42, 10, 26);
      }
      // Flashing beacon
      const blink = Math.sin(globalTime * 8 + cart.minX) > 0;
      c.fillStyle = blink ? '#facc15' : '#b45309';
      c.beginPath();
      c.arc(x + 37, gy - 48, 5, 0, Math.PI * 2);
      c.fill();
    }

    function drawSnowdrift(c, drift, gy) {
      const x = drift.x;
      c.fillStyle = '#e2e8f0';
      c.beginPath();
      c.moveTo(x, gy + 6);
      c.quadraticCurveTo(x + drift.w * 0.25, gy - 34, x + drift.w * 0.55, gy - 12);
      c.quadraticCurveTo(x + drift.w * 0.8, gy - 30, x + drift.w, gy + 6);
      c.closePath();
      c.fill();
      c.fillStyle = '#f8fafc';
      c.beginPath();
      c.moveTo(x + 8, gy + 4);
      c.quadraticCurveTo(x + drift.w * 0.3, gy - 24, x + drift.w * 0.55, gy - 8);
      c.quadraticCurveTo(x + drift.w * 0.78, gy - 20, x + drift.w - 8, gy + 4);
      c.closePath();
      c.fill();
    }

    function drawNeighbour(c, helper, gy) {
      const x = helper.x;
      const py = gy - helper.yOffset;
      const wave = Math.sin(globalTime * 5 + helper.phase) * 6;
      // Legs & warm coat
      c.fillStyle = '#0f172a';
      c.fillRect(x + 5, py - 20, 6, 20);
      c.fillRect(x + 15, py - 20, 6, 20);
      c.fillStyle = helper.used ? '#9d6b3f' : '#7c3aed';
      c.beginPath();
      c.roundRect(x + 2, py - 42, 22, 26, 5);
      c.fill();
      // Waving arm
      c.strokeStyle = helper.used ? '#9d6b3f' : '#7c3aed';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(x + 22, py - 38);
      c.lineTo(x + 32, py - 48 - wave);
      c.stroke();
      // Head & bobble hat
      c.fillStyle = '#fed7aa';
      c.beginPath();
      c.arc(x + 13, py - 50, 7, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#dc2626';
      c.beginPath();
      c.arc(x + 13, py - 56, 7, Math.PI, 0);
      c.fill();
      c.fillStyle = '#f8fafc';
      c.beginPath();
      c.arc(x + 13, py - 63, 3.5, 0, Math.PI * 2);
      c.fill();
      // Cheer heart after helping
      if (helper.used) {
        c.fillStyle = '#f472b6';
        c.font = '900 13px sans-serif';
        c.textAlign = 'center';
        c.fillText('♥', x + 34, py - 58 - wave);
      }
    }

    function drawBunting(c, garland, gy) {
      const { x0, x1 } = garland;
      // Poles
      c.fillStyle = '#334155';
      c.fillRect(x0 - 3, gy - 150, 6, 150);
      c.fillRect(x1 - 3, gy - 150, 6, 150);
      // Sagging garland line
      c.strokeStyle = '#15803d';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(x0, gy - 146);
      c.quadraticCurveTo((x0 + x1) * 0.5, gy - 96, x1, gy - 146);
      c.stroke();
      // Festive triangle flags
      const flagColors = ['#ef4444', '#fde047', '#3b82f6', '#22c55e', '#f472b6'];
      const count = Math.max(3, Math.floor((x1 - x0) / 34));
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        const fx = x0 + (x1 - x0) * t;
        const fy = gy - 146 + (1 - (2 * t - 1) * (2 * t - 1)) * 42;
        c.fillStyle = flagColors[i % flagColors.length];
        c.beginPath();
        c.moveTo(fx - 7, fy);
        c.lineTo(fx + 7, fy);
        c.lineTo(fx, fy + 15);
        c.closePath();
        c.fill();
      }
    }

    function drawRoadCrossing25D(c, tc, gy) {
      const horizonY = gy - 115;
      const topCenter = tc.x + tc.w * 0.5;
      const topHalfW = tc.w * 0.24;

      // Perspective asphalt road receding into background
      c.fillStyle = '#1e293b';
      c.beginPath();
      c.moveTo(topCenter - topHalfW, horizonY);
      c.lineTo(topCenter + topHalfW, horizonY);
      c.lineTo(tc.x + tc.w, gy);
      c.lineTo(tc.x, gy);
      c.closePath();
      c.fill();

      // Dashed center road divider
      c.strokeStyle = 'rgba(250, 204, 21, 0.7)';
      c.lineWidth = 3;
      c.setLineDash([10, 10]);
      c.beginPath();
      c.moveTo(topCenter, horizonY);
      c.lineTo(topCenter, gy);
      c.stroke();
      c.setLineDash([]);

      // White Zebra Crosswalk Stripes along foreground sidewalk
      c.fillStyle = '#f8fafc';
      const stripeCount = 6;
      const stripeW = tc.w / (stripeCount * 2);
      for (let i = 0; i < stripeCount; i++) {
        c.fillRect(tc.x + stripeW * 0.5 + i * stripeW * 2, gy - 14, stripeW, 11);
      }

      // Traffic Light Pole & Signal Box
      const poleX = tc.x - 14;
      c.fillStyle = '#334155';
      c.fillRect(poleX - 3, gy - 108, 6, 108);
      c.fillStyle = '#0f172a';
      c.beginPath();
      c.roundRect(poleX - 11, gy - 114, 22, 46, 6);
      c.fill();

      const isGreen = tc.timer < tc.greenDuration;
      // Red lamp
      c.fillStyle = !isGreen ? '#ef4444' : '#450a0a';
      c.beginPath();
      c.arc(poleX, gy - 100, 6.5, 0, Math.PI * 2);
      c.fill();
      // Green lamp
      c.fillStyle = isGreen ? '#22c55e' : '#052e16';
      c.beginPath();
      c.arc(poleX, gy - 81, 6.5, 0, Math.PI * 2);
      c.fill();

      // Status Pill Above Crossing
      c.fillStyle = 'rgba(15, 23, 42, 0.86)';
      c.beginPath();
      c.roundRect(tc.x + tc.w * 0.5 - 66, gy - 144, 132, 22, 8);
      c.fill();
      c.fillStyle = isGreen ? '#4ade80' : '#f87171';
      c.font = '900 10.5px sans-serif';
      c.textAlign = 'center';
      c.fillText(isGreen ? tr('world.walk') : tr('world.stop'), tc.x + tc.w * 0.5, gy - 129);
    }

    function drawOncomingCar25D(c, car, gy) {
      const horizonY = gy - 115;
      const t = Math.max(0, Math.min(1.25, car.depth));
      const scale = 0.24 + t * 0.92;
      const topCenter = car.tc.x + car.tc.w * 0.5;
      const drawX = topCenter + (car.roadX - topCenter) * (0.28 + t * 0.72);
      const drawY = horizonY + (gy - horizonY) * t;

      c.save();
      c.translate(drawX, drawY);
      c.scale(scale, scale);

      // Shadow
      c.fillStyle = 'rgba(0, 0, 0, 0.45)';
      c.beginPath();
      c.ellipse(0, 2, 34, 8, 0, 0, Math.PI * 2);
      c.fill();

      // Tires
      c.fillStyle = '#090d1a';
      c.fillRect(-30, -10, 10, 12);
      c.fillRect(20, -10, 10, 12);

      // Car Lower Body (Face-on front view)
      c.fillStyle = car.color;
      c.beginPath();
      c.roundRect(-30, -28, 60, 20, 6);
      c.fill();

      // Roof & Windshield
      c.fillStyle = car.color;
      c.beginPath();
      c.roundRect(-22, -43, 44, 18, 6);
      c.fill();

      c.fillStyle = '#bae6fd';
      c.beginPath();
      c.roundRect(-18, -40, 36, 12, 3);
      c.fill();

      // Front Grille & Glowing Headlights
      c.fillStyle = '#1e293b';
      c.fillRect(-10, -20, 20, 7);

      c.fillStyle = '#fef08a';
      c.beginPath();
      c.arc(-21, -18, 4.5, 0, Math.PI * 2);
      c.arc(21, -18, 4.5, 0, Math.PI * 2);
      c.fill();

      c.restore();
    }

    function drawLevelGate(c, x, gy, level, index) {
      c.save();
      c.fillStyle = '#334155';
      c.fillRect(x - 43, gy - 108, 9, 108);
      c.fillRect(x + 34, gy - 108, 9, 108);
      c.fillStyle = level.accent;
      c.fillRect(x - 47, gy - 116, 94, 10);

      for (let i = 0; i < 5; i++) {
        c.fillStyle = i % 2 === 0 ? '#fef08a' : '#f8fafc';
        c.beginPath();
        c.arc(x - 36 + i * 18, gy - 111, 3.5, 0, Math.PI * 2);
        c.fill();
      }

      c.fillStyle = 'rgba(15, 23, 42, 0.94)';
      c.beginPath();
      c.roundRect(x - 76, gy - 160, 152, 36, 8);
      c.fill();
      c.strokeStyle = level.accent;
      c.lineWidth = 2;
      c.stroke();
      c.textAlign = 'center';
      c.font = '900 8px sans-serif';
      c.fillStyle = '#cbd5e1';
      c.fillText(tr('world.levelGate', { current: index + 1, total: activeLevels.length }), x, gy - 146);
      c.font = '900 9px sans-serif';
      c.fillStyle = level.accent;
      c.fillText(getBiomeName(level).toUpperCase(), x, gy - 132);
      c.restore();
    }

    function drawDestinationHouse(c, x, gy) {
      // Cozy brick house
      c.fillStyle = '#991b1b';
      c.fillRect(x, gy - 165, 220, 165);

      // Snow-covered pitched roof
      c.fillStyle = '#1e293b';
      c.beginPath();
      c.moveTo(x - 16, gy - 165);
      c.lineTo(x + 110, gy - 245);
      c.lineTo(x + 236, gy - 165);
      c.closePath();
      c.fill();

      c.strokeStyle = '#f8fafc';
      c.lineWidth = 8;
      c.beginPath();
      c.moveTo(x - 16, gy - 165);
      c.lineTo(x + 110, gy - 245);
      c.lineTo(x + 236, gy - 165);
      c.stroke();

      // Chimney with puffing smoke
      c.fillStyle = '#7f1d1d';
      c.fillRect(x + 165, gy - 230, 24, 42);
      c.fillStyle = 'rgba(248, 250, 252, 0.55)';
      const puff = (globalTime * 22) % 35;
      c.beginPath();
      c.arc(x + 177, gy - 238 - puff, 8 + puff * 0.2, 0, Math.PI * 2);
      c.fill();

      // Front Door & Warm Glowing Windows
      c.fillStyle = '#451a03';
      c.fillRect(x + 36, gy - 82, 42, 82);
      c.fillStyle = '#fde047';
      c.beginPath();
      c.arc(x + 70, gy - 40, 3.5, 0, Math.PI * 2);
      c.fill();

      // Living room window where tree goes!
      c.fillStyle = '#fef08a';
      c.fillRect(x + 106, gy - 102, 84, 62);
      c.strokeStyle = '#451a03';
      c.lineWidth = 4;
      c.strokeRect(x + 106, gy - 102, 84, 62);

      // Welcome Home Banner
      c.fillStyle = '#064e3b';
      c.fillRect(x + 24, gy - 148, 172, 26);
      c.fillStyle = '#fde047';
      c.font = '900 13px sans-serif';
      c.textAlign = 'center';
      c.fillText(tr('world.homeBanner'), x + 110, gy - 131);
    }

    function traceBaublePolygon(c, points) {
      // Keep every subpath in the same winding direction so overlapping snowflake
      // arms fill as one solid silhouette instead of cancelling each other out.
      const area = points.reduce((sum, [x, y], index) => {
        const [nextX, nextY] = points[(index + 1) % points.length];
        return sum + x * nextY - nextX * y;
      }, 0);
      const ordered = area < 0 ? points.slice().reverse() : points;
      ordered.forEach(([x, y], index) => {
        if (index === 0) c.moveTo(x, y); else c.lineTo(x, y);
      });
      c.closePath();
    }

    function traceBaubleStar(c, r, points, innerRatio) {
      for (let i = 0; i < points * 2; i++) {
        const radius = i % 2 === 0 ? r : r * innerRatio;
        const angle = -Math.PI / 2 + i * Math.PI / points;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.closePath();
    }

    // A snowflake is a filled, branched silhouette rather than a few strokes.
    // Each continuous arm includes its side branches, and the centre joins them.
    function traceBaubleSnowflake(c, r) {
      c.arc(0, 0, r * 0.24, 0, Math.PI * 2);
      c.closePath();
      const outline = [
        [0.05, -0.16], [0.42, -0.16], [0.57, -0.26], [0.57, -0.12],
        [0.65, -0.12], [0.76, -0.19], [0.76, -0.08], [1, -0.07],
        [1, 0.07], [0.76, 0.08], [0.76, 0.19], [0.65, 0.12],
        [0.57, 0.12], [0.57, 0.26], [0.42, 0.16], [0.05, 0.16]
      ];
      for (let i = 0; i < 6; i++) {
        const angle = -Math.PI / 2 + i * Math.PI / 3;
        const dx = Math.cos(angle);
        const dy = Math.sin(angle);
        const px = -dy;
        const py = dx;
        traceBaublePolygon(c, outline.map(([along, across]) => [
          dx * along * r + px * across * r,
          dy * along * r + py * across * r
        ]));
      }
    }

    // Trace the actual ornament silhouette in local coordinates.
    function traceBaubleShape(c, style, r) {
      c.beginPath();
      switch (style) {
        case 'gingerbread':
          // Head, arms, body and legs form one continuous cookie silhouette.
          c.moveTo(0, -r);
          c.bezierCurveTo(r * 0.35, -r, r * 0.42, -r * 0.55, r * 0.25, -r * 0.45);
          c.lineTo(r * 0.55, -r * 0.55);
          c.quadraticCurveTo(r * 0.9, -r * 0.65, r * 0.95, -r * 0.35);
          c.quadraticCurveTo(r * 0.98, -r * 0.1, r * 0.55, -r * 0.05);
          c.lineTo(r * 0.42, r * 0.25);
          c.lineTo(r * 0.75, r * 0.75);
          c.quadraticCurveTo(r * 0.85, r, r * 0.5, r);
          c.quadraticCurveTo(r * 0.25, r, r * 0.1, r * 0.55);
          c.lineTo(0, r * 0.45);
          c.lineTo(-r * 0.1, r * 0.55);
          c.quadraticCurveTo(-r * 0.25, r, -r * 0.5, r);
          c.quadraticCurveTo(-r * 0.85, r, -r * 0.75, r * 0.75);
          c.lineTo(-r * 0.42, r * 0.25);
          c.lineTo(-r * 0.55, -r * 0.05);
          c.quadraticCurveTo(-r * 0.98, -r * 0.1, -r * 0.95, -r * 0.35);
          c.quadraticCurveTo(-r * 0.9, -r * 0.65, -r * 0.55, -r * 0.55);
          c.lineTo(-r * 0.25, -r * 0.45);
          c.bezierCurveTo(-r * 0.42, -r * 0.55, -r * 0.35, -r, 0, -r);
          c.closePath();
          break;
        case 'wood':
          traceBaubleStar(c, r, 5, 0.46);
          break;
        case 'bells':
          c.moveTo(0, -r);
          c.bezierCurveTo(-r * 0.16, -r, -r * 0.22, -r * 0.78, -r * 0.25, -r * 0.58);
          c.lineTo(-r * 0.34, r * 0.18);
          c.quadraticCurveTo(-r * 0.36, r * 0.42, -r * 0.72, r * 0.52);
          c.lineTo(-r * 0.86, r * 0.68);
          c.quadraticCurveTo(-r * 0.9, r * 0.82, -r * 0.68, r * 0.82);
          c.lineTo(r * 0.68, r * 0.82);
          c.quadraticCurveTo(r * 0.9, r * 0.82, r * 0.86, r * 0.68);
          c.lineTo(r * 0.72, r * 0.52);
          c.quadraticCurveTo(r * 0.36, r * 0.42, r * 0.34, r * 0.18);
          c.lineTo(r * 0.25, -r * 0.58);
          c.bezierCurveTo(r * 0.22, -r * 0.78, r * 0.16, -r, 0, -r);
          c.closePath();
          break;
        case 'paper':
          // A folded paper heart, with a pointed bottom and two rounded lobes.
          c.moveTo(0, r * 0.85);
          c.bezierCurveTo(-r * 0.18, r * 0.58, -r * 0.92, r * 0.18, -r * 0.92, -r * 0.32);
          c.bezierCurveTo(-r * 0.92, -r * 0.82, -r * 0.38, -r, 0, -r * 0.58);
          c.bezierCurveTo(r * 0.38, -r, r * 0.92, -r * 0.82, r * 0.92, -r * 0.32);
          c.bezierCurveTo(r * 0.92, r * 0.18, r * 0.18, r * 0.58, 0, r * 0.85);
          c.closePath();
          break;
        case 'candy':
          // One continuous outline joins the peppermint disk and wrapper ends.
          c.moveTo(-r, -r * 0.65);
          c.lineTo(-r * 0.55, -r * 0.38);
          c.quadraticCurveTo(-r * 0.3, -r * 0.85, 0, -r * 0.78);
          c.quadraticCurveTo(r * 0.3, -r * 0.85, r * 0.55, -r * 0.38);
          c.lineTo(r, -r * 0.65);
          c.lineTo(r * 0.82, 0);
          c.lineTo(r, r * 0.65);
          c.lineTo(r * 0.55, r * 0.38);
          c.quadraticCurveTo(r * 0.3, r * 0.85, 0, r * 0.78);
          c.quadraticCurveTo(-r * 0.3, r * 0.85, -r * 0.55, r * 0.38);
          c.lineTo(-r, r * 0.65);
          c.lineTo(-r * 0.82, 0);
          c.closePath();
          break;
        case 'snowflakes':
          traceBaubleSnowflake(c, r);
          break;
        case 'stars':
          // A four-point sparkle is distinct from the wooden five-point star.
          c.moveTo(0, -r);
          c.quadraticCurveTo(r * 0.12, -r * 0.12, r, 0);
          c.quadraticCurveTo(r * 0.12, r * 0.12, 0, r);
          c.quadraticCurveTo(-r * 0.12, r * 0.12, -r, 0);
          c.quadraticCurveTo(-r * 0.12, -r * 0.12, 0, -r);
          c.closePath();
          break;
        default:
          // Vintage keeps the original round bauble silhouette.
          c.arc(0, 0, r, 0, Math.PI * 2);
          c.closePath();
          break;
      }
    }

    function drawBauble(c, x, y, r, colorObj, style) {
      const shape = style || getBaubleSetSkin().render;
      c.save();
      c.translate(x, y);

      // Gold cap and a short hanger keep every silhouette attached to its cap.
      c.fillStyle = '#fde047';
      c.fillRect(-3, -r - 3, 6, 4);
      if (shape !== 'vintage') {
        c.strokeStyle = '#fde047';
        c.lineWidth = Math.max(1, r * 0.1);
        c.beginPath();
        c.moveTo(0, -r - 1);
        c.lineTo(0, -r * 0.55);
        c.stroke();
      }

      // The collected colour still paints each shape; only its geometry changes.
      const grad = c.createRadialGradient(-r * 0.35, -r * 0.35, 1, 0, 0, r);
      grad.addColorStop(0, colorObj.light);
      grad.addColorStop(0.55, colorObj.main);
      grad.addColorStop(1, colorObj.dark);
      c.fillStyle = grad;
      traceBaubleShape(c, shape, r);
      c.fill();
      if (shape !== 'vintage' && shape !== 'snowflakes') {
        c.strokeStyle = shape === 'paper' ? '#f8fafc' : shape === 'candy' ? '#7f1d1d' : '#854d0e';
        c.lineWidth = Math.max(0.65, r * 0.07);
        c.stroke();
      }

      // Small finishing details supplement, rather than replace, the silhouette.
      if (shape === 'gingerbread') {
        c.fillStyle = '#fff7ed';
        for (const [ix, iy, ir] of [[-0.13, -0.68, 0.07], [0.13, -0.68, 0.07], [0, -0.22, 0.065], [0, 0.02, 0.065], [0, 0.26, 0.065]]) {
          c.beginPath();
          c.arc(ix * r, iy * r, ir * r, 0, Math.PI * 2);
          c.fill();
        }
      } else if (shape === 'bells') {
        c.fillStyle = '#fde047';
        c.beginPath();
        c.arc(0, r * 0.82, r * 0.16, 0, Math.PI * 2);
        c.fill();
      } else if (shape === 'paper') {
        c.strokeStyle = 'rgba(133, 77, 14, 0.28)';
        c.lineWidth = Math.max(0.6, r * 0.06);
        c.beginPath();
        c.moveTo(0, -r * 0.5);
        c.lineTo(0, r * 0.65);
        c.stroke();
      } else if (shape === 'candy') {
        c.strokeStyle = '#f8fafc';
        c.lineWidth = Math.max(1, r * 0.16);
        c.beginPath();
        c.arc(0, 0, r * 0.38, -0.8, 2.2);
        c.stroke();
        c.strokeStyle = '#dc2626';
        c.lineWidth = Math.max(0.7, r * 0.1);
        c.beginPath();
        c.arc(0, 0, r * 0.18, -0.8, 2.2);
        c.stroke();
      } else if (shape === 'snowflakes') {
        c.fillStyle = '#f8fafc';
        c.beginPath();
        c.arc(0, 0, r * 0.16, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    function drawTreeTopper(c, x, y, scale = 1, goldenStar = false) {
      const topper = getTreeTopperSkin();
      const equippedStyle = topper && topper.render ? topper.render : 'none';
      const golden = Boolean(goldenStar);
      // A perfect run gilds the equipped decoration. The star is only a
      // fallback for the explicitly empty topper slot.
      const style = equippedStyle === 'none' && golden ? 'golden-star' : equippedStyle;
      if (style === 'none') return;

      c.save();
      c.translate(x, y);
      c.scale(scale, scale);
      c.lineJoin = 'round';

      const goldGradient = golden && typeof c.createLinearGradient === 'function'
        ? c.createLinearGradient(-8, -12, 8, 10)
        : null;
      if (goldGradient) {
        goldGradient.addColorStop(0, '#fff3b0');
        goldGradient.addColorStop(0.42, '#f6c453');
        goldGradient.addColorStop(1, '#b45309');
      }
      const mainPaint = normal => golden ? (goldGradient || '#f6c453') : normal;
      const color = (normal, gold) => golden ? gold : normal;

      if (golden && typeof c.createRadialGradient === 'function') {
        const halo = c.createRadialGradient(0, -1, 1, 0, -1, 17);
        halo.addColorStop(0, 'rgba(253, 224, 71, 0.34)');
        halo.addColorStop(1, 'rgba(253, 224, 71, 0)');
        c.fillStyle = halo;
        c.beginPath();
        c.arc(0, -1, 17, 0, Math.PI * 2);
        c.fill();
      }

      const traceStar = (radius, innerRatio = 0.36) => {
        c.beginPath();
        traceBaubleStar(c, radius, 5, innerRatio);
      };

      if (style === 'golden-star' || style === 'paper-star') {
        c.fillStyle = mainPaint('#fde047');
        traceStar(style === 'golden-star' ? 9 : 8, style === 'golden-star' ? 0.34 : 0.44);
        c.fill();
        c.strokeStyle = color('#854d0e', '#9a5b13');
        c.lineWidth = style === 'golden-star' ? 0.9 : 0.7;
        c.stroke();
      } else if (style === 'cone') {
        c.fillStyle = mainPaint('#f97316');
        c.beginPath();
        c.moveTo(0, -12);
        c.lineTo(7, 5);
        c.lineTo(-7, 5);
        c.closePath();
        c.fill();
        c.strokeStyle = color('#c2410c', '#9a5b13');
        c.lineWidth = 0.8;
        c.stroke();
        c.fillStyle = color('#f8fafc', '#fff3b0');
        c.fillRect(-5, -1, 10, 2);
      } else if (style === 'santa-hat') {
        c.fillStyle = mainPaint('#dc2626');
        c.beginPath();
        c.moveTo(-7, 4);
        c.quadraticCurveTo(-4, -12, 7, -10);
        c.lineTo(5, 4);
        c.closePath();
        c.fill();
        c.strokeStyle = color('#991b1b', '#9a5b13');
        c.lineWidth = 0.8;
        c.stroke();
        c.fillStyle = color('#f8fafc', '#fff3b0');
        c.fillRect(-8, 3, 16, 3);
        c.beginPath();
        c.arc(7, -10, 2.5, 0, Math.PI * 2);
        c.fill();
      } else if (style === 'bow') {
        c.fillStyle = mainPaint('#ef4444');
        c.beginPath();
        c.ellipse(-6, 0, 7, 4, -0.4, 0, Math.PI * 2);
        c.ellipse(6, 0, 7, 4, 0.4, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = color('#b91c1c', '#9a5b13');
        c.lineWidth = 0.8;
        c.stroke();
        c.fillStyle = color('#fde047', '#fff3b0');
        c.beginPath();
        c.arc(0, 0, 2.5, 0, Math.PI * 2);
        c.fill();
      } else if (style === 'angel') {
        c.fillStyle = mainPaint('#fef3c7');
        c.beginPath();
        c.arc(0, -4, 4, 0, Math.PI * 2);
        c.fill();
        c.fillRect(-2, 0, 4, 7);
        c.strokeStyle = color('#fde047', '#fff3b0');
        c.lineWidth = 1.2;
        c.beginPath();
        c.ellipse(0, -5, 7, 2.5, 0, 0, Math.PI * 2);
        c.stroke();
      } else if (style === 'candy-cane') {
        c.strokeStyle = mainPaint('#f8fafc');
        c.lineWidth = 5;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(-2, 6);
        c.lineTo(-2, -7);
        c.quadraticCurveTo(-2, -12, 3, -11);
        c.stroke();
        c.strokeStyle = color('#dc2626', '#b45309');
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(-2, 5);
        c.lineTo(-2, -7);
        c.quadraticCurveTo(-2, -12, 3, -11);
        c.stroke();
      } else if (style === 'snowflake') {
        c.strokeStyle = mainPaint('#e0f2fe');
        c.lineWidth = 1.7;
        c.lineCap = 'round';
        for (let i = 0; i < 6; i++) {
          const angle = i * Math.PI / 3;
          const dx = Math.cos(angle);
          const dy = Math.sin(angle);
          const px = -dy;
          const py = dx;
          const bx = dx * 5;
          const by = dy * 5;
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(dx * 9, dy * 9);
          c.moveTo(bx, by);
          c.lineTo(bx + dx * 2 + px * 2, by + dy * 2 + py * 2);
          c.moveTo(bx, by);
          c.lineTo(bx + dx * 2 - px * 2, by + dy * 2 - py * 2);
          c.stroke();
        }
      } else if (style === 'lantern') {
        c.fillStyle = mainPaint('#fbbf24');
        c.strokeStyle = color('#92400e', '#9a5b13');
        c.lineWidth = 1.5;
        c.beginPath();
        c.roundRect(-5, -7, 10, 13, 2);
        c.fill();
        c.stroke();
        c.strokeStyle = color('#fef3c7', '#fff3b0');
        c.beginPath();
        c.arc(0, -7, 4, Math.PI, 0);
        c.stroke();
      } else {
        // Unknown or legacy topper ids retain the original star silhouette.
        c.fillStyle = mainPaint('#fde047');
        traceStar(8, 0.44);
        c.fill();
        c.strokeStyle = color('#854d0e', '#9a5b13');
        c.lineWidth = 0.7;
        c.stroke();
      }
      c.restore();
    }

    // Local torso coordinates: the cut follows the same ellipse as the body.
    const companionJumperCuts = {
      dog:      [-0.82, 0.93, -0.65, 0.82],
      longDog:  [-0.90, 0.95, -0.70, 0.79],
      cat:      [-0.68, 0.87, -0.58, 0.69],
      rabbit:   [-0.60, 0.80, -0.71, 0.76],
      fox:      [-0.74, 0.93, -0.60, 0.73],
      reindeer: [-0.76, 0.87, -0.55, 0.63],
      penguin:  [-1.05, 1.05, -0.14, 0.86]
    };

    function drawCompanionJumper(c, cut, x, y, rx, ry) {
      const [back, front, neck, hem] = companionJumperCuts[cut];
      c.save();
      c.translate(x, y);
      c.scale(rx, ry);
      c.beginPath();
      c.ellipse(0, 0, 1, 1, 0, 0, Math.PI * 2);
      c.clip();
      c.beginPath();
      c.moveTo(back, neck);
      c.quadraticCurveTo(0, cut === 'penguin' ? neck + 0.32 : -1.25, front, neck);
      c.quadraticCurveTo(front - 0.16, 0.15, front - 0.32, hem);
      c.quadraticCurveTo(0, hem + 0.28, back + 0.14, hem);
      c.quadraticCurveTo(back - 0.12, 0, back, neck);
      c.closePath();
      c.fillStyle = '#b91c1c';
      c.fill();
      c.clip();
      c.strokeStyle = '#7f1d1d';
      c.lineWidth = 0.25;
      c.stroke();
      c.strokeStyle = '#f8fafc';
      c.lineWidth = 0.09;
      c.beginPath();
      c.moveTo(back, hem - 0.23);
      c.quadraticCurveTo(0, hem + 0.03, front, hem - 0.23);
      c.stroke();
      // Draw the snowflake in unscaled units so long-bodied pets don't stretch it.
      c.scale(1 / rx, 1 / ry);
      c.translate((back + front - 0.32) * rx / 2, cut === 'penguin' ? 6 : 0);
      c.lineWidth = 0.9;
      c.beginPath();
      for (let i = 0; i < 3; i++) {
        const dx = Math.cos(i * Math.PI / 3) * 2.8;
        const dy = Math.sin(i * Math.PI / 3) * 2.8;
        c.moveTo(-dx, -dy);
        c.lineTo(dx, dy);
      }
      c.stroke();
      c.restore();
    }

    function drawCompanionAccessory(c, accessory) {
      if (accessory === 'none' || accessory === 'jumper') return;
      c.save();
      if (accessory === 'scarf') {
        c.fillStyle = '#dc2626'; c.beginPath(); c.roundRect(5, -24, 15, 4, 2); c.fill();
        c.fillRect(16, -21, 4, 10);
      } else if (accessory === 'earmuffs') {
        c.strokeStyle = '#dc2626'; c.lineWidth = 3; c.beginPath(); c.arc(12, -28, 8, Math.PI, 0); c.stroke();
        c.fillStyle = '#f8fafc'; c.beginPath(); c.arc(4, -28, 4, 0, Math.PI * 2); c.arc(20, -28, 4, 0, Math.PI * 2); c.fill();
      } else if (accessory === 'antlers') {
        c.strokeStyle = '#92400e'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(6, -31); c.lineTo(3, -39); c.lineTo(0, -42); c.moveTo(3, -39); c.lineTo(7, -42); c.moveTo(17, -31); c.lineTo(20, -39); c.lineTo(23, -42); c.moveTo(20, -39); c.lineTo(16, -42); c.stroke();
      } else if (accessory === 'cape') {
        c.fillStyle = '#7c3aed'; c.beginPath(); c.moveTo(-12, -21); c.lineTo(9, -21); c.lineTo(2, -7); c.lineTo(-9, -11); c.closePath(); c.fill();
        c.fillStyle = '#fde047'; c.beginPath(); c.arc(9, -20, 2, 0, Math.PI * 2); c.fill();
      } else if (accessory === 'collar') {
        c.strokeStyle = '#fde047'; c.lineWidth = 2.6; c.beginPath(); c.ellipse(14, -16, 8, 3, 0, 0, Math.PI * 2); c.stroke();
        c.fillStyle = '#fef08a'; c.beginPath(); c.arc(20, -13, 2, 0, Math.PI * 2); c.fill();
      } else {
        c.fillStyle = '#ef4444'; c.beginPath(); c.ellipse(10, -29, 4, 2.6, -0.5, 0, Math.PI * 2); c.ellipse(16, -29, 4, 2.6, 0.5, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#fde047'; c.beginPath(); c.arc(13, -29, 1.8, 0, Math.PI * 2); c.fill();
      }
      c.restore();
    }

    function drawCandyCane(c, x, y, scale = 1) {
      c.save();
      c.translate(x, y);
      c.scale(scale, scale);
      c.lineCap = 'round';
      c.lineWidth = 7;
      c.strokeStyle = '#ffffff';
      c.beginPath();
      c.moveTo(5, 14);
      c.lineTo(5, -7);
      c.arc(-1, -7, 6, 0, Math.PI, true);
      c.stroke();
      c.strokeStyle = '#ef4444';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(2, 8); c.lineTo(8, 4);
      c.moveTo(2, 0); c.lineTo(8, -4);
      c.moveTo(-1, -13); c.lineTo(3, -10);
      c.stroke();
      c.restore();
    }

    function drawShieldPickup(c, x, y, r) {
      c.save();
      c.globalAlpha = 0.25;
      c.fillStyle = '#67e8f9';
      c.beginPath();
      c.arc(x, y, r + 6, 0, Math.PI * 2);
      c.fill();
      c.globalAlpha = 1;
      c.fillStyle = '#0891b2';
      c.strokeStyle = '#cffafe';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(x, y - r);
      c.lineTo(x + r * 0.78, y - r * 0.58);
      c.lineTo(x + r * 0.62, y + r * 0.32);
      c.quadraticCurveTo(x, y + r * 1.15, x - r * 0.62, y + r * 0.32);
      c.lineTo(x - r * 0.78, y - r * 0.58);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = '#ecfeff';
      c.font = '900 12px sans-serif';
      c.textAlign = 'center';
      c.fillText('✦', x, y + 4);
      c.restore();
    }

    function drawTrafficWarden(c, w) {
      const swing = Math.sin(w.step) * 5;
      // Dark trousers
      c.fillStyle = '#0f172a';
      c.fillRect(w.x + 6, w.y + 32, 7, 22 + swing * 0.3);
      c.fillRect(w.x + 17, w.y + 32, 7, 22 - swing * 0.3);

      // High-Viz Neon Lime Jacket with Reflective Silver Stripes
      c.fillStyle = '#a3e635';
      c.beginPath();
      c.roundRect(w.x + 3, w.y + 13, 24, 22, 4);
      c.fill();
      c.fillStyle = '#f8fafc';
      c.fillRect(w.x + 3, w.y + 20, 24, 3.5);
      c.fillRect(w.x + 3, w.y + 28, 24, 3.5);

      // Head & Peaked Enforcement Cap
      c.fillStyle = '#fed7aa';
      c.beginPath();
      c.arc(w.x + 15, w.y + 8, 7, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#1e293b';
      c.fillRect(w.x + 7, w.y, 16, 5);
      c.fillRect(w.x + 7, w.y + 4, 21, 2.5);

      // Shout bubble above warden
      c.fillStyle = 'rgba(15, 23, 42, 0.88)';
      c.beginPath();
      c.roundRect(w.x - 24, w.y - 24, 78, 17, 7);
      c.fill();
      c.fillStyle = '#d9f99d';
      c.font = '900 9.5px sans-serif';
      c.textAlign = 'center';
      c.fillText(tr('world.noJumping'), w.x + 15, w.y - 12);
    }

    function drawPedestrian(c, ped, gy) {
      const py = gy - ped.h;
      const swing = Math.sin(ped.step) * 4;
      c.fillStyle = '#0f172a';
      c.fillRect(ped.x + 5, py + 32, 6, 20 + swing * 0.3);
      c.fillRect(ped.x + 15, py + 32, 6, 20 - swing * 0.3);

      c.fillStyle = ped.coat;
      c.beginPath();
      c.roundRect(ped.x + 2, py + 13, 22, 22, 4);
      c.fill();

      c.fillStyle = ped.scarf;
      c.fillRect(ped.x + 4, py + 12, 18, 5);

      c.fillStyle = '#fed7aa';
      c.beginPath();
      c.arc(ped.x + 13, py + 7, 6.5, 0, Math.PI * 2);
      c.fill();

      // Shoppers & festive helpers carry wrapped presents
      if (ped.carrying === 'present') {
        c.fillStyle = ped.presentColor || '#ef4444';
        c.beginPath();
        c.roundRect(ped.x + 6, py + 19, 15, 13, 2);
        c.fill();
        c.fillStyle = '#fde047';
        c.fillRect(ped.x + 12, py + 19, 3, 13);
        c.fillRect(ped.x + 6, py + 24, 15, 3);
      }
    }

    function drawDog(c, dog, gy) {
      const dy = gy - dog.h;
      const leg = Math.sin(globalTime * 16) * 3;
      c.fillStyle = '#92400e';
      c.fillRect(dog.x + 4, dy + 14, 5, 10 + leg);
      c.fillRect(dog.x + 25, dy + 14, 5, 10 - leg);

      c.fillStyle = '#b45309';
      c.beginPath();
      c.roundRect(dog.x + 2, dy + 5, 30, 13, 5);
      c.fill();

      const headX = dog.dir > 0 ? dog.x + 28 : dog.x + 4;
      c.beginPath();
      c.arc(headX, dy + 6, 7, 0, Math.PI * 2);
      c.fill();

      // Red festive collar
      c.fillStyle = '#ef4444';
      c.fillRect(dog.dir > 0 ? dog.x + 22 : dog.x + 8, dy + 6, 5, 9);

      if (dog.barkTimer > 0 || dog.state === 'CHASE') {
        c.fillStyle = '#fef08a';
        c.font = '900 11px sans-serif';
        c.textAlign = 'center';
        c.fillText(tr('world.woof'), dog.x + dog.w * 0.5, dy - 10);
      }
    }

    // The wardrobe preview and the in-run follower use the same tiny canvas
    // creature. Unlike the hostile street dogs above, this only paints a pose:
    // no collider, AI, bark, damage, pickup or world-spawn state is involved.
    function drawCompanion(c, pose, skin) {
      const kind = skin.species;
      const accessory = getCompanionAccessorySkin().render;
      const stride = pose.moving ? Math.sin(pose.step) * 3 : 0;
      const bob = pose.moving
        ? (kind === 'rabbit' ? Math.abs(Math.sin(pose.step * 0.5)) * 4 : Math.abs(Math.sin(pose.step)) * 1.5)
        : 0;
      const outline = '#172033';
      const oval = (x, y, rx, ry, color, edge = false) => {
        c.fillStyle = color;
        c.beginPath();
        c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
        c.fill();
        if (edge) {
          c.strokeStyle = outline;
          c.lineWidth = 1.2;
          c.stroke();
        }
      };

      // Shadow anchors the feet to the sidewalk even while the body bobs.
      c.save();
      c.translate(pose.x, pose.y);
      c.scale(skin.size, skin.size);
      oval(0, 0, 23, 2.5, 'rgba(15, 23, 42, 0.23)');
      c.restore();

      c.save();
      c.translate(pose.x, pose.y - bob);
      c.scale((pose.dir < 0 ? -1 : 1) * skin.size, skin.size);

      if (kind === 'penguin') {
        // Waddling feet, flippers, rounded dark body, white bib and orange beak.
        oval(-8 + stride * 0.3, -1, 7, 2.5, skin.accent);
        oval(8 - stride * 0.3, -1, 7, 2.5, skin.accent);
        c.fillStyle = skin.body;
        c.beginPath();
        c.moveTo(-10, -23);
        c.quadraticCurveTo(-21, -13, -17 - stride * 0.3, -7);
        c.quadraticCurveTo(-11, -9, -8, -16);
        c.moveTo(10, -23);
        c.quadraticCurveTo(20, -13, 17 + stride * 0.3, -7);
        c.quadraticCurveTo(11, -9, 8, -16);
        c.fill();
        oval(0, -17, 12.5, 16, skin.body, true);
        oval(2, -13, 8, 11, skin.belly);
        if (accessory === 'jumper') drawCompanionJumper(c, kind, 0, -17, 12.5, 16);
        oval(5, -26, 2, 2.5, '#f8fafc');
        oval(5.6, -26, 1, 1.3, outline);
        c.fillStyle = skin.accent;
        c.beginPath();
        c.moveTo(9, -23);
        c.lineTo(17, -21);
        c.lineTo(9, -19);
        c.closePath();
        c.fill();
        drawCompanionAccessory(c, accessory);
        c.restore();
        return;
      }

      // Tails and back legs sit behind the body; their shape makes each pet
      // legible even at a small size on a portrait phone.
      if (kind === 'rabbit') {
        oval(-20, -15, 5, 5, skin.tail, true);
      } else if (kind === 'fox') {
        c.save();
        c.translate(-14, -17);
        c.rotate(Math.sin(pose.time * 6) * 0.13);
        oval(-10, -2, 14, 7, skin.tail, true);
        oval(-20, -3, 5, 5, skin.accent);
        c.restore();
      } else if (kind === 'reindeer') {
        oval(-19, -22, 5, 3.5, skin.tail);
      } else {
        c.save();
        c.translate(skin.long ? -22 : -16, -18);
        c.rotate(Math.sin(pose.time * (kind === 'cat' ? 5 : 9)) * 0.2);
        c.strokeStyle = skin.tail;
        c.lineWidth = kind === 'cat' ? 4 : 6;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(0, 3);
        c.quadraticCurveTo(-13, -1, -14, kind === 'cat' ? -16 : -8);
        c.stroke();
        c.restore();
      }

      const legColor = kind === 'reindeer' ? '#3b2617' : skin.body;
      for (const [x, swing] of [[skin.long ? -18 : -12, 1], [8, -1]]) {
        c.fillStyle = legColor;
        c.beginPath();
        c.roundRect(x + stride * swing * 0.45, -11, 5, 11, 2);
        c.fill();
        oval(x + 2.5 + stride * swing * 0.6, -1, 4, 2, skin.whitePaws ? skin.belly : legColor);
      }
      const torsoX = skin.long ? -6 : -3;
      const torsoRx = kind === 'dog' ? (skin.long ? 22 : 18) : 16;
      oval(torsoX, -15, torsoRx, 9, skin.body, true);
      oval(skin.long ? -3 : 0, -11, skin.long ? 14 : 11, 4.5, skin.belly);
      if (accessory === 'jumper') drawCompanionJumper(c, skin.long ? 'longDog' : kind, torsoX, -15, torsoRx, 9);

      if (kind === 'rabbit') {
        // Long pink-lined ears and a soft nose above the hopping body.
        for (const [x, tilt] of [[9, -0.13], [17, 0.16]]) {
          c.save();
          c.translate(x, -27);
          c.rotate(tilt);
          c.fillStyle = skin.body;
          c.beginPath();
          c.roundRect(-2.5, -12, 5, 17, 2.5);
          c.fill();
          c.fillStyle = skin.ear;
          c.fillRect(-1, -10, 2, 10);
          c.restore();
        }
      } else if (kind === 'reindeer') {
        c.strokeStyle = '#fcd9a4';
        c.lineWidth = 2.6;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(10, -25); c.lineTo(6, -38); c.lineTo(3, -41);
        c.moveTo(6, -38); c.lineTo(10, -42);
        c.moveTo(19, -25); c.lineTo(22, -38); c.lineTo(25, -40);
        c.moveTo(22, -38); c.lineTo(18, -42);
        c.stroke();
      } else if (kind === 'cat' || kind === 'fox') {
        c.fillStyle = skin.ear;
        c.beginPath();
        c.moveTo(7, -24); c.lineTo(8, -36); c.lineTo(16, -29);
        c.moveTo(16, -28); c.lineTo(22, -36); c.lineTo(23, -22);
        c.fill();
      }

      oval(14, -21, kind === 'rabbit' ? 8 : 9, 9, skin.body, true);
      if (kind === 'dog') {
        // The starter pal has a clear white blaze, chest and paws against the
        // black coat, making it distinct from the brown hostile dogs.
        c.fillStyle = skin.belly;
        c.beginPath();
        c.roundRect(15, -29, 4, 13, 2);
        c.fill();
        c.fillStyle = skin.ear;
        c.beginPath();
        c.moveTo(8, -28);
        c.quadraticCurveTo(1, -25, 5, -16);
        c.quadraticCurveTo(11, -17, 11, -27);
        c.fill();
        oval(20, -17, 5.5, 3.5, skin.belly);
        oval(24, -18, 2, 1.5, outline);
        c.fillStyle = skin.accent;
        c.fillRect(8, -20, 3.5, 8); // festive collar
        oval(11, -13, 2, 2, '#fde047');
      } else if (kind === 'cat') {
        oval(21, -17, 4, 3, skin.belly);
        oval(23, -18, 1.3, 1.3, '#f472b6');
        c.strokeStyle = '#f8fafc';
        c.lineWidth = 0.9;
        c.beginPath();
        c.moveTo(22, -16); c.lineTo(29, -17);
        c.moveTo(22, -15); c.lineTo(28, -13);
        c.stroke();
        c.fillStyle = skin.accent;
        c.fillRect(9, -14, 5, 2);
      } else if (kind === 'fox') {
        c.fillStyle = skin.belly;
        c.beginPath();
        c.moveTo(15, -21); c.lineTo(27, -15); c.lineTo(15, -13);
        c.fill();
        oval(25, -16, 1.7, 1.4, outline);
      } else if (kind === 'reindeer') {
        oval(21, -17, 7, 4, skin.belly);
        oval(27, -18, 2.5, 2.5, skin.accent);
      } else {
        oval(21, -17, 4, 3, skin.belly);
        oval(23, -18, 1.3, 1.3, '#f472b6');
      }
      oval(17, -24, 1.7, 1.9, '#f8fafc');
      oval(17.6, -24, 0.8, 1.2, outline);
      drawCompanionAccessory(c, accessory);
      c.restore();
    }

    function makeWalkPose(p, index) {
      const style = getCarrierStyle(index);
      const inwardWorld = index === 0 ? 1 : -1;
      const facing = p.facing === -1 ? -1 : 1;
      const reachX = inwardWorld * facing * 7;
      return {
        facing,
        scarfColor: style.scarf,
        gloveColor: style.glove,
        crouch: 0,
        useWalkLegs: true,
        frontHand: { x: reachX, y: 8 },
        backHand: { x: reachX * 0.65, y: 9 },
        expression: 'normal'
      };
    }

    /**
     * Draws the Two Winter Carriers + Horizontal Christmas Tree + Collected Baubles
     */
    function drawPlayerAndTree(c, p) {
      if (p.candyCaneFlickTimer > 0) {
        c.save();
        c.globalAlpha = Math.min(1, p.candyCaneFlickTimer / 0.1);
        drawCandyCane(c, p.x + p.w * 0.5, p.y + p.h + 10, 1.1);
        c.restore();
      }
      // Flashing invulnerability effect
      if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 16) % 2 === 0) {
        return;
      }

      if (p.shieldCharges > 0) {
        c.save();
        c.globalAlpha = 0.4 + Math.sin(globalTime * 5) * 0.12;
        c.strokeStyle = '#67e8f9';
        c.lineWidth = 3;
        c.beginPath();
        c.arc(p.x + p.w * 0.5, p.y + p.h * 0.5, p.w * 0.72, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      const restFrame = (p.isResting && restAnim.active) ? evaluateRestFrame(p) : null;
      const treeMod = restFrame ? restFrame.tree : null;
      const bob = treeMod ? treeMod.bob : (p.isResting ? 6 : (p.onGround ? Math.abs(Math.sin(p.walkCycle)) * 3 : -2));
      const treeCx = p.x + p.w * 0.5;
      const treeY = p.y + 24 + bob;
      const shiftX = treeMod ? treeMod.shiftX : 0;
      const shiftY = treeMod ? treeMod.shiftY : 0;
      const angle = treeMod ? treeMod.angle : 0;
      const tipDroop = treeMod ? treeMod.tipDroop : 0;

      // 1. Horizontal Christmas Tree (Trunk on left, tip on right)
      c.save();
      c.translate(treeCx + shiftX, treeY + shiftY);
      if (angle !== 0) c.rotate(angle);

      const trunkStart = (p.x + 12) - treeCx;
      const trunkEnd = (p.x + p.w - 10) - treeCx;

      // Wooden trunk (colour follows the equipped tree variety)
      const treeSkin = getTreeSkin().render;
      c.fillStyle = treeSkin.trunk;
      c.fillRect(trunkStart, -4, trunkEnd - trunkStart, 8);

      // Green foliage tiers scaled by treeFullness (0% -> bare stick, 100% -> lush full tree).
      // Equipped tree varieties recolour and reshape the tiers only — the carried
      // tree is pure decoration, so collision boxes and gameplay stay identical.
      const fullnessRatio = p.treeFullness / 100;
      if (fullnessRatio > 0.02) {
        const wonkJitter = treeSkin.wonk ? [0.14, -0.2, 0.16, -0.1] : [0, 0, 0, 0];
        const wonkShift = treeSkin.wonk ? [0, -3, 2.5, -2] : [0, 0, 0, 0];
        const halfScale = treeSkin.size * (treeSkin.tall ? 0.88 : 1);
        const lenScale = treeSkin.size * (treeSkin.tall ? 1.22 : 1);
        const tiers = [
          { offset: 18, halfH: 20, len: 26 },
          { offset: 36, halfH: 17, len: 26 },
          { offset: 54, halfH: 14, len: 24 },
          { offset: 70, halfH: 10, len: 20, isTip: true }
        ];
        for (let i = 0; i < tiers.length; i++) {
          const t = tiers[i];
          const halfH = t.halfH * fullnessRatio * halfScale * (1 + wonkJitter[i]);
          if (halfH < 2.2) continue;
          const len = t.len * lenScale;
          const lx = (p.x + t.offset) - treeCx;
          const shift = wonkShift[i];
          const tipY = shift + (t.isTip ? tipDroop : 0);
          c.fillStyle = treeSkin.foliage[i];
          c.beginPath();
          c.moveTo(lx, shift - halfH);
          c.lineTo(lx + len, tipY);
          c.lineTo(lx, shift + halfH);
          c.closePath();
          c.fill();

          // Snow-dusted variety: white caps along each tier's upper edge.
          if (treeSkin.snow) {
            c.save();
            c.globalAlpha = 0.92;
            c.strokeStyle = '#f8fafc';
            c.lineWidth = Math.max(1.6, halfH * 0.4);
            c.lineCap = 'round';
            c.beginPath();
            c.moveTo(lx + 1.5, shift - halfH + 1);
            c.lineTo(lx + len - 1.5, tipY - 0.5);
            c.stroke();
            c.restore();
          }
        }

        // Golden luxury variety twinkles along the carried tree.
        if (treeSkin.gold) {
          c.save();
          for (let k = 0; k < 6; k++) {
            const twX = 21 + k * 11;
            const twY = (k % 2 === 0 ? -1 : 1) * (4 + (k % 3) * 4) * treeSkin.size;
            const twAlpha = 0.4 + 0.6 * Math.abs(Math.sin(globalTime * 4 + k * 1.3));
            const twR = 1.6 + (k % 2) * 0.8;
            c.globalAlpha = twAlpha;
            c.fillStyle = k % 2 === 0 ? '#fef9c3' : '#fde047';
            c.beginPath();
            c.moveTo(twX, twY - twR * 2);
            c.lineTo(twX + twR * 0.6, twY - twR * 0.6);
            c.lineTo(twX + twR * 2, twY);
            c.lineTo(twX + twR * 0.6, twY + twR * 0.6);
            c.lineTo(twX, twY + twR * 2);
            c.lineTo(twX - twR * 0.6, twY + twR * 0.6);
            c.lineTo(twX - twR * 2, twY);
            c.lineTo(twX - twR * 0.6, twY - twR * 0.6);
            c.closePath();
            c.fill();
          }
          c.restore();
        }
      }

      // Independent topper slot, visible on the carried tree in every pose.
      // Once the run is perfect, the same gilding rules as the finale apply here.
      const perfectCarriedTree = p.treeFullness >= 100 && baubles.length > 0
        && p.collectedBaubles.length === baubles.length;
      drawTreeTopper(c, (p.x + 92) - treeCx, -3, 0.72, perfectCarriedTree);

      // Faint twine netting lines when peeking/inspecting the tree
      if (treeMod && treeMod.showNetting > 0.05 && fullnessRatio > 0.15) {
        c.save();
        c.globalAlpha = 0.34 * treeMod.showNetting;
        c.strokeStyle = '#fef9c3';
        c.lineWidth = 1;
        for (let nx = -26; nx <= 28; nx += 10) {
          c.beginPath();
          c.moveTo(nx, -11 * fullnessRatio);
          c.lineTo(nx + 7, 11 * fullnessRatio);
          c.moveTo(nx + 7, -11 * fullnessRatio);
          c.lineTo(nx, 11 * fullnessRatio);
          c.stroke();
        }
        c.restore();
      }

      // Draw Collected Baubles hanging along the carried tree
      p.collectedBaubles.forEach((bColor, idx) => {
        const bx = (p.x + 25 + (idx % 7) * 8.5) - treeCx;
        const by = (idx % 2 === 0 ? -6 : 6) * Math.max(0.35, fullnessRatio);
        drawBauble(c, bx, by, 4.2, bColor);
      });

      c.restore();

      // 2. Two Winter Characters Carrying the Tree (Rear & Front)
      const pose0 = restFrame ? restFrame.carriers[0] : (p.isResting ? makeBasePose(0) : makeWalkPose(p, 0));
      const pose1 = restFrame ? restFrame.carriers[1] : (p.isResting ? makeBasePose(1) : makeWalkPose(p, 1));
      const equippedOutfit = Cosmetics.getOutfit(cosmeticsStore.getEquipped().outfit);
      const rearStyle = getCarrierStyle(0);
      const frontStyle = getCarrierStyle(1);
      drawCarrierCharacter(c, p.x + 10, p.y + p.h, rearStyle.jacket, rearStyle.trim, p.walkCycle, p.isResting, pose0, equippedOutfit);
      drawCarrierCharacter(c, p.x + p.w - 22, p.y + p.h, frontStyle.jacket, frontStyle.trim, p.walkCycle + Math.PI, p.isResting, pose1, equippedOutfit);

      // 2B. Shared resting props (tossed thermos, dropped mitten, pigeon/crow, skid streak)
      if (restFrame) {
        drawRestSharedProps(c, p, restFrame.shared);
      }

      // 3. Overhead Rest Warning / Countdown Bubble
      if (p.isResting) {
        c.fillStyle = 'rgba(15, 23, 42, 0.9)';
        c.beginPath();
        c.roundRect(p.x + p.w * 0.5 - 46, p.y - 28, 92, 20, 8);
        c.fill();
        c.fillStyle = '#38bdf8';
        c.font = '900 11px sans-serif';
        c.textAlign = 'center';
        c.fillText(tr('world.resting', { time: p.restTimer.toFixed(1) }), p.x + p.w * 0.5, p.y - 14);
      } else if (REST_INTERVAL - p.workTimer <= 3.0) {
        c.fillStyle = 'rgba(127, 29, 29, 0.9)';
        c.beginPath();
        c.roundRect(p.x + p.w * 0.5 - 50, p.y - 28, 100, 20, 8);
        c.fill();
        c.fillStyle = '#fde047';
        c.font = '900 10.5px sans-serif';
        c.textAlign = 'center';
        c.fillText(tr('world.restIn', { time: (REST_INTERVAL - p.workTimer).toFixed(1) }), p.x + p.w * 0.5, p.y - 14);
      }
    }

    function drawThermosProp(c, x, y, rot = 0) {
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      // Metallic flask body
      c.fillStyle = '#cbd5e1';
      c.beginPath();
      c.roundRect(-2.6, -5.5, 5.2, 9.5, 1.4);
      c.fill();
      c.fillStyle = '#f8fafc';
      c.fillRect(-1.4, -4.5, 1.2, 7.5);
      // Red insulated cup-cap
      c.fillStyle = '#dc2626';
      c.beginPath();
      c.roundRect(-2.8, -7.8, 5.6, 2.8, 1);
      c.fill();
      c.restore();
    }

    function drawCarrierProp(c, hx, hy, facing, prop, watchGlint = 0) {
      if (prop === 'thermos' || prop === 'thermosDrink') {
        const tilt = prop === 'thermosDrink' ? -facing * 1.05 : facing * 0.12;
        drawThermosProp(c, hx + facing * 1.5, hy - 1, tilt);
        return;
      }
      if (prop === 'phone') {
        c.save();
        c.translate(hx + facing * 1.5, hy - 2);
        c.rotate(-facing * 0.25);
        // Soft screen glow toward face
        c.fillStyle = 'rgba(125, 211, 252, 0.28)';
        c.beginPath();
        c.moveTo(-facing * 1, -3);
        c.lineTo(-facing * 10, -7);
        c.lineTo(-facing * 10, 4);
        c.lineTo(-facing * 1, 2);
        c.closePath();
        c.fill();
        // Phone body & lit display
        c.fillStyle = '#0f172a';
        c.beginPath();
        c.roundRect(-2.2, -4, 4.4, 7.5, 1);
        c.fill();
        c.fillStyle = '#7dd3fc';
        c.fillRect(-1.5, -3.1, 3, 5.3);
        c.restore();
        return;
      }
      if (prop === 'watch') {
        c.save();
        c.fillStyle = '#0f172a';
        c.fillRect(hx - 2.6, hy - 2, 5.2, 4);
        c.fillStyle = '#f8fafc';
        c.beginPath();
        c.arc(hx, hy, 1.8, 0, Math.PI * 2);
        c.fill();
        if (watchGlint > 0.08) {
          c.strokeStyle = `rgba(56, 189, 248, ${Math.min(1, watchGlint)})`;
          c.lineWidth = 1.4;
          const r = 3 + watchGlint * 3.5;
          c.beginPath();
          c.moveTo(hx - r, hy); c.lineTo(hx + r, hy);
          c.moveTo(hx, hy - r); c.lineTo(hx, hy + r);
          c.stroke();
        }
        c.restore();
        return;
      }
      if (prop === 'needle') {
        c.save();
        c.strokeStyle = '#22c55e';
        c.lineWidth = 1.8;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(hx, hy);
        c.lineTo(hx + facing * 7.5, hy - 2.5);
        c.stroke();
        c.restore();
        return;
      }
      if (prop === 'rpsRock' || prop === 'rpsPaper' || prop === 'rpsScissors') {
        const bx = hx + facing * 1;
        const by = hy - 11;
        c.save();
        c.fillStyle = 'rgba(255, 255, 255, 0.96)';
        c.strokeStyle = '#0f172a';
        c.lineWidth = 1.3;
        c.beginPath();
        c.arc(bx, by, 6.2, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        if (prop === 'rpsRock') {
          c.fillStyle = '#475569';
          c.beginPath();
          c.arc(bx, by + 0.3, 3.1, 0, Math.PI * 2);
          c.fill();
        } else if (prop === 'rpsPaper') {
          c.fillStyle = '#e2e8f0';
          c.strokeStyle = '#334155';
          c.lineWidth = 0.9;
          c.fillRect(bx - 2.8, by - 3.4, 5.6, 6.8);
          c.strokeRect(bx - 2.8, by - 3.4, 5.6, 6.8);
          c.beginPath();
          c.moveTo(bx - 1.6, by - 1); c.lineTo(bx + 1.6, by - 1);
          c.moveTo(bx - 1.6, by + 1.2); c.lineTo(bx + 1.6, by + 1.2);
          c.stroke();
        } else {
          c.strokeStyle = '#475569';
          c.lineWidth = 1.3;
          c.beginPath();
          c.moveTo(bx - 2.5, by + 2.2); c.lineTo(bx + 3, by - 2.8);
          c.moveTo(bx - 2.5, by - 2.2); c.lineTo(bx + 3, by + 2.8);
          c.stroke();
          c.fillStyle = '#ef4444';
          c.beginPath();
          c.arc(bx - 2.6, by - 2.2, 1.3, 0, Math.PI * 2);
          c.arc(bx - 2.6, by + 2.2, 1.3, 0, Math.PI * 2);
          c.fill();
        }
        c.restore();
      }
    }

    function drawCarrierFace(c, facing, expr, lookX = 0, lookY = 0) {
      const ecx = facing * 1.6 + lookX * facing * 0.8;
      const lx = ecx - 1.7;
      const rx = ecx + 1.7;
      const ey = -0.7 + lookY * 0.9;
      const my = 2.6;

      c.fillStyle = '#0f172a';
      c.strokeStyle = '#0f172a';
      c.lineWidth = 1.15;
      c.lineCap = 'round';

      if (expr === 'happy' || expr === 'relieved') {
        c.beginPath();
        c.arc(lx, ey + 0.5, 1.2, Math.PI, 0);
        c.moveTo(rx - 1.2, ey + 0.5);
        c.arc(rx, ey + 0.5, 1.2, Math.PI, 0);
        c.stroke();
        c.beginPath();
        c.arc(ecx, my - 0.5, 1.7, 0.15 * Math.PI, 0.85 * Math.PI);
        c.stroke();
      } else if (expr === 'grimace') {
        c.beginPath();
        c.moveTo(lx - 1.1, ey - 0.8); c.lineTo(lx + 0.8, ey); c.lineTo(lx - 1.1, ey + 0.8);
        c.moveTo(rx + 1.1, ey - 0.8); c.lineTo(rx - 0.8, ey); c.lineTo(rx + 1.1, ey + 0.8);
        c.moveTo(ecx - 1.8, my); c.lineTo(ecx + 1.8, my);
        c.stroke();
      } else if (expr === 'sip' || expr === 'blow') {
        c.beginPath();
        c.moveTo(lx - 1.1, ey); c.lineTo(lx + 1.0, ey);
        c.moveTo(rx - 1.0, ey); c.lineTo(rx + 1.1, ey);
        c.stroke();
        c.beginPath();
        c.arc(ecx + facing * 0.4, my, 1.0, 0, Math.PI * 2);
        c.stroke();
      } else if (expr === 'annoyed' || expr === 'glare') {
        c.beginPath();
        c.arc(lx, ey + 0.4, 0.8, 0, Math.PI * 2);
        c.arc(rx, ey + 0.4, 0.8, 0, Math.PI * 2);
        c.fill();
        const slant = expr === 'glare' ? 1.0 : 0.25;
        c.beginPath();
        c.moveTo(lx - 1.3, ey - 0.7 - slant * 0.5); c.lineTo(lx + 1.2, ey - 0.7 + slant * 0.8);
        c.moveTo(rx - 1.2, ey - 0.7 + slant * 0.8); c.lineTo(rx + 1.3, ey - 0.7 - slant * 0.5);
        if (expr === 'glare') {
          c.moveTo(ecx - 1.6, my + 0.8); c.quadraticCurveTo(ecx, my - 0.8, ecx + 1.6, my + 0.8);
        } else {
          c.moveTo(ecx - 1.5, my); c.lineTo(ecx + 1.5, my);
        }
        c.stroke();
      } else if (expr === 'shock' || expr === 'shout') {
        const er = expr === 'shock' ? 1.2 : 0.95;
        c.beginPath();
        c.arc(lx, ey, er, 0, Math.PI * 2);
        c.arc(rx, ey, er, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#991b1b';
        c.beginPath();
        c.ellipse(ecx, my + 0.2, expr === 'shout' ? 1.8 : 1.3, expr === 'shout' ? 1.5 : 1.6, 0, 0, Math.PI * 2);
        c.fill();
      } else if (expr === 'sigh') {
        c.beginPath();
        c.moveTo(lx - 1.1, ey + 0.1); c.lineTo(lx + 1.0, ey + 0.1);
        c.moveTo(rx - 1.0, ey + 0.1); c.lineTo(rx + 1.1, ey + 0.1);
        c.moveTo(ecx - 1.1, my + 0.3); c.lineTo(ecx + 1.1, my + 0.3);
        c.stroke();
      } else {
        c.beginPath();
        c.arc(lx, ey, 0.9, 0, Math.PI * 2);
        c.arc(rx, ey, 0.9, 0, Math.PI * 2);
        c.fill();
      }
    }

    function drawCarrierCharacter(c, x, footY, jacketColor, hatTrim, cycle, isResting, pose = null, outfit = null) {
      const crouch = (pose && Number.isFinite(pose.crouch)) ? pose.crouch : (isResting ? 8 : 0);
      const legSwing = isResting ? 0 : Math.sin(cycle) * 4;

      // Preserve original lightweight silhouette for NPCs (dog walker, carollers, driver).
      if (!pose) {
        const bodyTop = footY - 46 + crouch;
        c.fillStyle = '#1e293b';
        c.fillRect(x - 5, footY - 18 + crouch, 5, 18 - crouch + legSwing * 0.3);
        c.fillRect(x + 2, footY - 18 + crouch, 5, 18 - crouch - legSwing * 0.3);

        c.fillStyle = jacketColor;
        c.beginPath();
        c.roundRect(x - 8, bodyTop + 11, 18, 20 - crouch * 0.4, 4);
        c.fill();

        c.fillStyle = '#fed7aa';
        c.beginPath();
        c.arc(x + 1, bodyTop + 6, 6, 0, Math.PI * 2);
        c.fill();

        c.fillStyle = jacketColor;
        c.beginPath();
        c.arc(x + 1, bodyTop + 4, 6.5, Math.PI, 0);
        c.fill();
        c.fillStyle = hatTrim;
        c.fillRect(x - 6, bodyTop + 2, 14, 3);
        c.beginPath();
        c.arc(x + 1, bodyTop - 3, 2.5, 0, Math.PI * 2);
        c.fill();
        return;
      }

      c.save();
      const px = x + (pose.offsetX || 0) + (pose.shiverX || 0);
      const py = footY + (pose.offsetY || 0);
      const cx = px + 1;
      const hipY = py - 14 + crouch;
      const facing = pose.facing === -1 ? -1 : 1;
      const slump = pose.slump || 0;
      const lean = pose.lean || 0;
      const gloveColor = pose.gloveColor || '#fde047';
      const scarfColor = pose.scarfColor || hatTrim;

      // 1. Legs (anchored at hips so stamping, kicking & slipping bend naturally)
      const walkSwing = pose.useWalkLegs ? legSwing * 0.3 : 0;
      const lfX = pose.leftFootX || 0;
      const lfY = (pose.leftFootY || 0) + walkSwing;
      const rfX = pose.rightFootX || 0;
      const rfY = (pose.rightFootY || 0) - walkSwing;
      c.strokeStyle = (outfit && outfit.legs) || '#1e293b';
      c.lineWidth = 5;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(px - 2.5, hipY - 2);
      c.lineTo(px - 2.5 + lfX, py - 2 + lfY);
      c.moveTo(px + 4.5, hipY - 2);
      c.lineTo(px + 4.5 + rfX, py - 2 + rfY);
      c.stroke();

      // 2. Torso, arms, head & props (pivoted around hips)
      c.save();
      c.translate(cx, hipY);
      if (lean !== 0) c.rotate(lean);

      const shoulderY = -17 + slump * 2.5;
      const backHand = pose.backHand || { x: 4, y: 10 };
      const frontHand = pose.frontHand || { x: 8, y: 9 };
      const drawArm = (sx, hand, isBare) => {
        const hx = hand.x * facing;
        const hy = shoulderY + hand.y;
        c.strokeStyle = jacketColor;
        c.lineWidth = 4.2;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(sx, shoulderY);
        c.lineTo(hx, hy);
        c.stroke();
        c.fillStyle = isBare ? '#fed7aa' : gloveColor;
        c.beginPath();
        c.arc(hx, hy, 2.3, 0, Math.PI * 2);
        c.fill();
        return { hx, hy };
      };

      // Back arm (behind parka)
      drawArm(-facing * 5, backHand, false);

      // Winter Parka (elegant coats hang a little longer — visuals only)
      const parkaTop = -21 + slump * 2;
      const parkaH = Math.max(12, 20 - crouch * 0.4 - slump * 1.5) + (outfit && outfit.coat ? 5 : 0);
      c.fillStyle = jacketColor;
      c.beginPath();
      c.roundRect(-9, parkaTop, 18, parkaH, 4);
      c.fill();

      // Snow dusting on shoulders before shaking off
      if (pose.snowOnShoulders > 0.05) {
        c.save();
        c.globalAlpha = pose.snowOnShoulders;
        c.fillStyle = '#f8fafc';
        c.beginPath();
        c.roundRect(-8.5, parkaTop - 1.5, 6.5, 3, 1.5);
        c.roundRect(2, parkaTop - 1.5, 6.5, 3, 1.5);
        c.fill();
        c.restore();
      }

      // Lower-back pop starburst during quickStretch
      if (pose.popFlash > 0.08) {
        const pfx = -facing * 10;
        const pfy = -8;
        c.save();
        c.globalAlpha = pose.popFlash;
        c.strokeStyle = '#fde047';
        c.lineWidth = 1.6;
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2 + 0.3;
          c.beginPath();
          c.moveTo(pfx + Math.cos(a) * 2, pfy + Math.sin(a) * 2);
          c.lineTo(pfx + Math.cos(a) * (5 + pose.popFlash * 2), pfy + Math.sin(a) * (5 + pose.popFlash * 2));
          c.stroke();
        }
        c.restore();
      }

      // Cosmetic outfit details on the parka — purely decorative.
      if (outfit) {
        switch (outfit.id) {
          case 'santa-costume': {
            // White fur hem, black belt, gold buckle
            c.fillStyle = '#f8fafc';
            c.beginPath();
            c.roundRect(-9, parkaTop + parkaH - 4.5, 18, 4.5, 2);
            c.fill();
            c.fillStyle = '#111827';
            c.fillRect(-9, parkaTop + parkaH * 0.5, 18, 3.4);
            c.fillStyle = '#fde047';
            c.fillRect(-2.2, parkaTop + parkaH * 0.5 - 0.7, 4.4, 4.8);
            break;
          }
          case 'hiviz-outfit': {
            // Reflective safety bands
            c.fillStyle = 'rgba(241, 245, 249, 0.92)';
            c.fillRect(-9, parkaTop + 3.5, 18, 2.6);
            c.fillRect(-9, parkaTop + parkaH - 6.5, 18, 2.6);
            break;
          }
          case 'christmas-jumper': {
            // Fair-isle band of little white diamonds
            c.fillStyle = 'rgba(248, 250, 252, 0.95)';
            const bandY = parkaTop + parkaH * 0.45;
            for (let d = -6; d <= 6; d += 4) {
              c.beginPath();
              c.moveTo(d, bandY - 2.4);
              c.lineTo(d + 1.8, bandY);
              c.lineTo(d, bandY + 2.4);
              c.lineTo(d - 1.8, bandY);
              c.closePath();
              c.fill();
            }
            break;
          }
          case 'elegant-coat': {
            // Tailored front buttons
            c.fillStyle = '#0f172a';
            for (let b = 0; b < 3; b++) {
              c.beginPath();
              c.arc(0, parkaTop + 4.5 + b * 5.5, 1.1, 0, Math.PI * 2);
              c.fill();
            }
            break;
          }
          case 'reindeer-onesie': {
            // Light muzzle patch on the chest
            c.fillStyle = '#e7c9a9';
            c.beginPath();
            c.ellipse(facing * 2.5, parkaTop + parkaH - 6, 4.2, 3.2, 0, 0, Math.PI * 2);
            c.fill();
            break;
          }
          default:
            break;
        }
      }

      // Head & Winter Pom-Pom Hat
      const headY = -26 + slump * 2.5 + (pose.headOffsetY || 0);
      const hatLift = pose.hatLift || 0;
      c.save();
      c.translate(0, headY);
      if (pose.headTilt) c.rotate(pose.headTilt);

      c.fillStyle = '#fed7aa';
      c.beginPath();
      c.arc(0, 0, 6, 0, Math.PI * 2);
      c.fill();

      drawCarrierFace(c, facing, pose.expression || 'normal', pose.lookX || 0, pose.lookY || 0);

      c.fillStyle = jacketColor;
      c.beginPath();
      c.arc(0, -2 + hatLift, 6.5, Math.PI, 0);
      c.fill();
      c.fillStyle = hatTrim;
      c.fillRect(-7, -4 + hatLift, 14, 3);
      c.beginPath();
      c.arc(0, -9 + hatLift, 2.5, 0, Math.PI * 2);
      c.fill();

      if (pose.snowOnShoulders > 0.05) {
        c.save();
        c.globalAlpha = pose.snowOnShoulders;
        c.fillStyle = '#f8fafc';
        c.beginPath();
        c.ellipse(facing * 1.5, -7.2 + hatLift, 3.6, 1.4, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Costume headwear: elf cap and reindeer antlers (visual only).
      if (outfit && outfit.id === 'elf-costume') {
        c.fillStyle = jacketColor;
        c.beginPath();
        c.moveTo(-5.5, -7 + hatLift);
        c.lineTo(5.5, -7 + hatLift);
        c.lineTo(1.5, -16 + hatLift);
        c.closePath();
        c.fill();
        c.fillStyle = hatTrim;
        c.beginPath();
        c.arc(1.5, -16.5 + hatLift, 1.8, 0, Math.PI * 2);
        c.fill();
      } else if (outfit && outfit.id === 'reindeer-onesie') {
        c.strokeStyle = '#92400e';
        c.lineWidth = 1.6;
        c.lineCap = 'round';
        for (const side of [-1, 1]) {
          c.beginPath();
          c.moveTo(side * 3.6, -9 + hatLift);
          c.lineTo(side * 5.4, -14.5 + hatLift);
          c.moveTo(side * 4.6, -12 + hatLift);
          c.lineTo(side * 7, -13 + hatLift);
          c.stroke();
        }
      }

      // Cartoon slap starburst on cheek during branchSmack
      if (pose.impactFlash > 0.08) {
        const ix = facing * 5.2;
        const iy = 0.5;
        const ir = 2.8 * pose.impactFlash + 1.2;
        c.save();
        c.globalAlpha = pose.impactFlash;
        c.strokeStyle = '#ef4444';
        c.lineWidth = 1.4;
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2 + 0.2;
          c.beginPath();
          c.moveTo(ix + Math.cos(a) * (ir * 0.7), iy + Math.sin(a) * (ir * 0.7));
          c.lineTo(ix + Math.cos(a) * (ir + 3), iy + Math.sin(a) * (ir + 3));
          c.stroke();
        }
        c.fillStyle = '#fef08a';
        c.beginPath();
        c.arc(ix, iy, ir, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      c.restore(); // end head

      // Cozy scarf wrap (rises snugly over nose/mouth when pullScarf runs)
      const scarfHigh = clamp01(pose.scarfHigh || 0);
      const scarfTop = lerp(headY + 4.0, headY + 0.5, scarfHigh);
      const scarfBottom = parkaTop + 2.8;
      const scarfH = Math.max(3, scarfBottom - scarfTop);
      c.fillStyle = scarfColor;
      c.beginPath();
      c.roundRect(-6.8, scarfTop, 13.6, scarfH, 1.5);
      c.fill();
      // Little dangling scarf tail
      c.beginPath();
      c.roundRect(-facing * 5.5 - 1.4, scarfBottom - 1, 2.8, 5.5, 1);
      c.fill();

      // Ridiculous oversized scarf: an extra-long tail streaming behind.
      if (outfit && outfit.id === 'oversized-scarf') {
        const wave = Math.sin(globalTime * 6 + (facing > 0 ? 0 : Math.PI)) * 2.2;
        const tailX = -facing * 6.5;
        c.beginPath();
        c.moveTo(tailX, scarfBottom - 1.5);
        c.quadraticCurveTo(tailX - facing * 9, scarfBottom + 2 + wave, tailX - facing * 18, scarfBottom + 0.5 + wave * 1.4);
        c.lineTo(tailX - facing * 18, scarfBottom + 6 + wave * 1.4);
        c.quadraticCurveTo(tailX - facing * 9, scarfBottom + 8 + wave, tailX, scarfBottom + 4.5);
        c.closePath();
        c.fill();
      }

      // Front arm (in front of parka) + held prop
      const fh = drawArm(facing * 4, frontHand, Boolean(pose.hideFrontGlove));
      if (pose.prop) {
        drawCarrierProp(c, fh.hx, fh.hy, facing, pose.prop, pose.watchGlint || 0);
      }

      // Subtle motion arcs for hand-rubbing and shooing
      if (pose.rubLines > 0.15) {
        c.save();
        c.globalAlpha = 0.55 * pose.rubLines;
        c.strokeStyle = '#fef08a';
        c.lineWidth = 1.1;
        c.beginPath();
        c.moveTo(fh.hx + facing * 3, fh.hy - 4); c.lineTo(fh.hx + facing * 5, fh.hy - 2);
        c.moveTo(fh.hx + facing * 3, fh.hy + 4); c.lineTo(fh.hx + facing * 5, fh.hy + 2);
        c.stroke();
        c.restore();
      }
      if (pose.shooLines > 0.15) {
        c.save();
        c.globalAlpha = 0.75 * pose.shooLines;
        c.strokeStyle = '#f8fafc';
        c.lineWidth = 1.4;
        for (let i = 0; i < 2; i++) {
          const sx = fh.hx + facing * (4 + i * 3.5);
          c.beginPath();
          c.arc(sx, fh.hy, 4.5 + i * 2, facing > 0 ? -0.7 : Math.PI - 0.7, facing > 0 ? 0.7 : Math.PI + 0.7);
          c.stroke();
        }
        c.restore();
      }

      // Comic sweat drop & irritation mark near forehead
      if (pose.sweatDrop) {
        const dropBob = (globalTime * 14) % 3.5;
        const dx = -facing * 7.5;
        const dy = headY - 4 + dropBob;
        c.fillStyle = '#7dd3fc';
        c.beginPath();
        c.moveTo(dx, dy - 2.4);
        c.quadraticCurveTo(dx + 2.2, dy + 0.8, dx, dy + 2.2);
        c.quadraticCurveTo(dx - 2.2, dy + 0.8, dx, dy - 2.4);
        c.fill();
      }
      if (pose.angerMark) {
        const ax = facing * 6.5;
        const ay = headY - 8;
        c.strokeStyle = '#ef4444';
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(ax - 2, ay - 2); c.lineTo(ax - 0.4, ay - 0.4);
        c.moveTo(ax + 2, ay - 2); c.lineTo(ax + 0.4, ay - 0.4);
        c.moveTo(ax - 2, ay + 2); c.lineTo(ax - 0.4, ay + 0.4);
        c.moveTo(ax + 2, ay + 2); c.lineTo(ax + 0.4, ay + 0.4);
        c.stroke();
      }

      c.restore(); // end torso
      c.restore();
    }

    function drawRestSharedProps(c, p, shared) {
      if (shared.iceSkid) {
        c.save();
        c.globalAlpha = shared.iceSkid.alpha;
        c.strokeStyle = '#bae6fd';
        c.lineWidth = 2.2;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(shared.iceSkid.x - 11, shared.iceSkid.y);
        c.lineTo(shared.iceSkid.x + 11, shared.iceSkid.y);
        c.stroke();
        c.restore();
      }

      if (shared.tossedThermos) {
        const tt = shared.tossedThermos;
        drawThermosProp(c, tt.x, tt.y, tt.rot);
      }

      if (shared.mitten) {
        const m = shared.mitten;
        c.save();
        c.translate(m.x, m.y);
        c.rotate(m.rot);
        c.fillStyle = m.color;
        c.strokeStyle = '#0f172a';
        c.lineWidth = 0.9;
        c.beginPath();
        c.roundRect(-3.4, -2.4, 6.2, 4.8, 2);
        c.fill();
        c.stroke();
        // Tiny mitten thumb bump
        c.beginPath();
        c.arc(1.2, -2.3, 1.5, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      if (shared.silentDots > 0.08) {
        const midX = p.x + p.w * 0.5 - 5;
        const midY = p.y + 8;
        c.save();
        c.globalAlpha = shared.silentDots;
        c.fillStyle = '#f8fafc';
        for (let i = 0; i < 3; i++) {
          const bounce = Math.sin(globalTime * 7 - i * 0.9) * 1.2;
          c.beginPath();
          c.arc(midX + (i - 1) * 5.5, midY + bounce, 1.8, 0, Math.PI * 2);
          c.fill();
        }
        c.restore();
      }

      if (shared.branchWhip) {
        const bw = shared.branchWhip;
        const side = bw.side;
        const w = bw.amount;
        const baseX = bw.originX + (side < 0 ? -24 : 18);
        const baseY = bw.originY - 3;
        const endX = bw.originX + (side < 0 ? lerp(-28, -42, w) : lerp(22, 33, w));
        const endY = bw.originY + lerp(-4, -22, w);
        c.save();
        c.strokeStyle = bw.leafy ? '#16a34a' : '#78350f';
        c.lineWidth = 3;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(baseX, baseY);
        c.quadraticCurveTo((baseX + endX) * 0.5, bw.originY - 19 * w, endX, endY);
        c.stroke();
        if (bw.leafy) {
          c.strokeStyle = '#22c55e';
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(endX, endY); c.lineTo(endX + side * 4, endY - 3);
          c.moveTo(endX, endY); c.lineTo(endX + side * 3, endY + 3.5);
          c.stroke();
        }
        c.restore();
      }

      if (shared.bird && shared.bird.alpha > 0.02) {
        const b = shared.bird;
        const isCrow = b.kind === 'crow';
        c.save();
        c.globalAlpha = b.alpha;
        c.translate(b.x, b.y);
        c.scale(b.dir, 1);
        // Body (subtle rim outline keeps the crow readable against dark night skies)
        c.fillStyle = isCrow ? '#334155' : '#64748b';
        c.beginPath();
        c.ellipse(0, 0, 6, 3.8, -0.1, 0, Math.PI * 2);
        c.fill();
        if (isCrow) {
          c.strokeStyle = '#94a3b8';
          c.lineWidth = 0.8;
          c.stroke();
        }
        // Tail feathers
        c.beginPath();
        c.moveTo(-5, 0);
        c.lineTo(-10, -2.5);
        c.lineTo(-9, 2);
        c.closePath();
        c.fill();
        // Flapping wing
        c.fillStyle = isCrow ? '#475569' : '#cbd5e1';
        c.beginPath();
        c.moveTo(-1, -1);
        c.lineTo(-5, -2 - b.flap * 8.5);
        c.lineTo(3, -1.5);
        c.closePath();
        c.fill();
        // Head & pigeon iridescent neck collar
        if (!isCrow) {
          c.fillStyle = '#14b8a6';
          c.fillRect(3.2, -3.5, 2.2, 3);
        }
        c.fillStyle = isCrow ? '#1e293b' : '#475569';
        c.beginPath();
        c.arc(5.5, -2.8, 3, 0, Math.PI * 2);
        c.fill();
        // Beak & eye
        c.fillStyle = isCrow ? '#f59e0b' : '#fb923c';
        c.beginPath();
        c.moveTo(8, -3.5);
        c.lineTo(12, -2.2);
        c.lineTo(8, -1.2);
        c.closePath();
        c.fill();
        c.fillStyle = '#f8fafc';
        c.beginPath();
        c.arc(6.3, -3.4, 0.85, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    }

    function safeMeasureText(c, str) {
      if (c && typeof c.measureText === 'function') {
        const m = c.measureText(str);
        if (m && Number.isFinite(m.width)) return m.width;
      }
      return str.length * 6.0;
    }

    function parseStyledSegments(text) {
      const segments = [];
      const regex = /\*([^*]+)\*/g;
      let last = 0;
      let match;
      while ((match = regex.exec(text)) !== null) {
        if (match.index > last) segments.push({ text: text.slice(last, match.index), italic: false });
        segments.push({ text: match[1], italic: true });
        last = regex.lastIndex;
      }
      if (last < text.length) segments.push({ text: text.slice(last), italic: false });
      return segments;
    }

    function wrapStyledText(c, text, maxWidth, fontBase, fontItalic) {
      const segments = parseStyledSegments(text);
      const tokens = [];
      for (const seg of segments) {
        const parts = seg.text.match(/\S+|\s+/g) || [];
        for (const part of parts) tokens.push({ text: part, italic: seg.italic, space: /^\s+$/.test(part) });
      }
      const finalizeLine = rawRuns => {
        while (rawRuns.length > 0 && rawRuns[rawRuns.length - 1].space) rawRuns.pop();
        const merged = [];
        let totalW = 0;
        for (const r of rawRuns) {
          const prev = merged[merged.length - 1];
          if (prev && prev.italic === r.italic) {
            prev.text += r.text;
          } else {
            merged.push({ text: r.text, italic: r.italic, w: 0 });
          }
        }
        for (const r of merged) {
          c.font = r.italic ? fontItalic : fontBase;
          r.w = safeMeasureText(c, r.text);
          totalW += r.w;
        }
        return { runs: merged, width: totalW };
      };
      const lines = [];
      let runs = [];
      let lineW = 0;
      for (const tok of tokens) {
        if (tok.space && runs.length === 0) continue;
        c.font = tok.italic ? fontItalic : fontBase;
        const w = safeMeasureText(c, tok.text);
        if (!tok.space && runs.length > 0 && lineW + w > maxWidth) {
          lines.push(finalizeLine(runs));
          runs = [];
          lineW = 0;
        }
        runs.push({ text: tok.text, italic: tok.italic, space: tok.space });
        lineW += w;
      }
      if (runs.length > 0) lines.push(finalizeLine(runs));
      return lines;
    }

    function drawRestSpeechBubbles(c, p) {
      if (restBubbles.length === 0 || gameState === 'START') return;
      const visible = restBubbles.filter(b => b.age >= b.delay && b.age < b.delay + b.duration);
      if (visible.length === 0) return;

      const fontBase = '700 11px sans-serif';
      const fontItalic = 'italic 800 11px sans-serif';
      const lineH = 14;
      const padX = 9;
      const padY = 6;
      const maxTextW = Math.min(188, Math.max(110, viewWidth - 44));
      let nextBottomY = p.y - 42;

      // Render newest bubble closest to the carriers and stack any earlier line cleanly above it.
      for (let i = visible.length - 1; i >= 0; i--) {
        const b = visible[i];
        const localAge = b.age - b.delay;
        const remaining = b.duration - localAge;
        const popU = clamp01(localAge / 0.16);
        const scale = popU < 1 ? (0.82 + 0.42 * popU - 0.24 * popU * popU) : 1;
        const alpha = clamp01(Math.min(localAge / 0.12, remaining / 0.30));
        if (alpha <= 0.01) continue;

        c.save();
        const lines = wrapStyledText(c, b.text, maxTextW, fontBase, fontItalic);
        const textW = lines.reduce((m, l) => Math.max(m, l.width), 24);
        const boxW = Math.ceil(textW + padX * 2);
        const boxH = lines.length * lineH + padY * 2;

        const speakerX = carrierCenterX(p, b.carrier);
        const bias = b.carrier === 0 ? -18 : 18;
        const minX = cameraX + 10;
        const maxX = Math.max(minX, cameraX + viewWidth - boxW - 10);
        const boxX = Math.max(minX, Math.min(maxX, speakerX + bias - boxW * 0.5));
        const boxY = Math.max(10, nextBottomY - boxH);
        const tailX = Math.max(boxX + 12, Math.min(boxX + boxW - 12, speakerX));

        c.globalAlpha = alpha;
        c.translate(tailX, boxY + boxH);
        c.scale(scale, scale);
        c.translate(-tailX, -(boxY + boxH));

        // Soft drop shadow
        c.fillStyle = 'rgba(15, 23, 42, 0.32)';
        c.beginPath();
        c.roundRect(boxX + 1.5, boxY + 2.5, boxW, boxH, 9);
        c.fill();

        // Rounded speech bubble + speaker-tinted outline
        c.fillStyle = 'rgba(255, 255, 255, 0.96)';
        c.strokeStyle = b.accent;
        c.lineWidth = 2;
        c.beginPath();
        c.roundRect(boxX, boxY, boxW, boxH, 9);
        c.fill();
        c.stroke();

        // Pointer tail (only for the bottom-most bubble nearest the speaker)
        if (i === visible.length - 1) {
          c.beginPath();
          c.moveTo(tailX - 5, boxY + boxH - 1.5);
          c.lineTo(tailX, boxY + boxH + 7);
          c.lineTo(tailX + 5, boxY + boxH - 1.5);
          c.closePath();
          c.fill();
          c.beginPath();
          c.moveTo(tailX - 5, boxY + boxH - 0.5);
          c.lineTo(tailX, boxY + boxH + 7);
          c.lineTo(tailX + 5, boxY + boxH - 0.5);
          c.stroke();
        }

        // Styled wrapped text
        c.fillStyle = '#0f172a';
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        lines.forEach((line, li) => {
          let cursorX = boxX + (boxW - line.width) * 0.5;
          const cy = boxY + padY + lineH * (li + 0.5);
          for (const run of line.runs) {
            c.font = run.italic ? fontItalic : fontBase;
            c.fillText(run.text, cursorX, cy);
            cursorX += run.w;
          }
        });

        c.restore();
        nextBottomY = boxY - 6;
      }
    }

    // ----------------------------------------------------------------------------
