// 11B. ANIMATED HOMECOMING — the final delivery before the existing results card
// ----------------------------------------------------------------------------
// The sequence uses a snapshot of the run, so celebration timing never changes
// fullness, collectibles, the score, or the personal best.
const HOME_COMING_PHASES = Object.freeze([
  Object.freeze({ id: 'approach', start: 0, duration: 1.8 }),
  Object.freeze({ id: 'door', start: 1.8, duration: 1.1 }),
  Object.freeze({ id: 'struggle', start: 2.9, duration: 2.4 }),
  Object.freeze({ id: 'living', start: 5.3, duration: 1.0 }),
  Object.freeze({ id: 'reveal', start: 6.3, duration: 1.1 }),
  Object.freeze({ id: 'baubles', start: 7.4, duration: 2.0 }),
  Object.freeze({ id: 'lights', start: 9.4, duration: 1.1 }),
  Object.freeze({ id: 'flourish', start: 10.5, duration: 1.8 })
]);
const HOME_COMING_DURATION = 12.3;
let homecomingState = null;

function homecomingClamp01(value) {
  return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
}

function homecomingEase(value) {
  const t = homecomingClamp01(value);
  return t * t * (3 - 2 * t);
}

function getHomecomingPhaseIndex(elapsed) {
  for (let i = 0; i < HOME_COMING_PHASES.length; i++) {
    const phase = HOME_COMING_PHASES[i];
    if (elapsed < phase.start + phase.duration) return i;
  }
  return HOME_COMING_PHASES.length - 1;
}

function getHomecomingPhaseProgress(state) {
  const phase = HOME_COMING_PHASES[state.phaseIndex];
  return homecomingClamp01((state.elapsed - phase.start) / phase.duration);
}

function createHomecomingState(fullness, collectedList, totalBaubleCount, hasGoldenStar, reducedMotion = false) {
  const safeFullness = Number.isFinite(fullness) ? Math.max(0, Math.min(100, fullness)) : 0;
  const baubles = Array.isArray(collectedList) ? collectedList.slice() : [];
  const total = Number.isFinite(totalBaubleCount) ? Math.max(0, totalBaubleCount) : baubles.length;
  return {
    active: true,
    elapsed: 0,
    phaseIndex: 0,
    fullness: safeFullness,
    baubles,
    totalBaubleCount: total,
    hasGoldenStar: Boolean(hasGoldenStar),
    quality: getTreeCelebrationQuality(safeFullness, baubles.length, total),
    ornamentOverload: isOrnamentOverload(safeFullness, baubles.length, total),
    placedBaubles: 0,
    lightsOn: false,
    reducedMotion: Boolean(reducedMotion)
  };
}

function getHomecomingCaption(state) {
  const phase = HOME_COMING_PHASES[state.phaseIndex];
  const count = state.baubles.length;
  const fullness = Math.round(state.fullness);
  switch (phase.id) {
    case 'approach':
      return 'Five levels down. One warmly lit house—and the bauble bag—to go!';
    case 'door':
      return 'The front door opens. A wall of cocoa-scented warmth rolls out.';
    case 'struggle':
      if (state.ornamentOverload) return `The stick fits. The ${count} baubles have other plans.`;
      if (state.fullness >= 75) return 'It fits! …After only several extremely dignified wedges.';
      if (state.fullness <= 25) return 'Good news: the stick fits. Bad news: everyone heard it scrape.';
      return 'Left a bit. Right a bit. Please stop holding the door frame!';
    case 'living':
      return 'Inside at last! Out of the snow, out of the wind…';
    case 'reveal':
      if (state.ornamentOverload) return `${fullness}% tree. ${count} baubles. A truly questionable ratio.`;
      if (state.fullness <= 25) return `There’s… technically… a ${fullness}% tree.`;
      if (state.quality >= 0.85) return `Look at that magnificent ${fullness}% tree!`;
      return `Home, with exactly the ${fullness}% tree you protected.`;
    case 'baubles':
      if (count === 0) return 'Not a single bauble. Very minimalist. The carriers shrug.';
      if (state.ornamentOverload) return 'Where exactly do you put the last forty baubles on a stick?';
      return `${count} collected ${count === 1 ? 'bauble' : 'baubles'}, each finding its proud place.`;
    case 'lights':
      if (state.quality >= 0.85) return 'Christmas lights: maximum sparkle!';
      if (state.quality <= 0.3) return 'One brave little light switches on. It tries its best.';
      return 'The Christmas lights switch on!';
    case 'flourish':
      if (state.hasGoldenStar) return 'A golden-star finale for a perfect delivery!';
      if (state.ornamentOverload) return 'A festive flourish for a truly questionable tree.';
      return 'Home sweet holiday home!';
    default:
      return '';
  }
}

function syncHomecomingUI() {
  if (!homecomingState) return;
  const caption = document.getElementById('homecomingCaption');
  const nextCaption = getHomecomingCaption(homecomingState);
  if (caption && caption.textContent !== nextCaption) caption.textContent = nextCaption;
  const progress = Math.round(homecomingClamp01(homecomingState.elapsed / HOME_COMING_DURATION) * 100);
  const progressEl = document.getElementById('homecomingProgress');
  const progressBar = document.getElementById('homecomingProgressBar');
  if (progressBar) progressBar.style.width = `${progress}%`;
  if (progressEl) progressEl.setAttribute?.('aria-valuenow', String(progress));
}

function enterHomecomingPhase(index) {
  if (!homecomingState || index < 0 || index >= HOME_COMING_PHASES.length) return;
  homecomingState.phaseIndex = index;
  const phase = HOME_COMING_PHASES[index];
  if (phase.id === 'door') sfx.sfxHomecomingDoor();
  if (phase.id === 'struggle') sfx.sfxHomecomingStruggle();
  if (phase.id === 'baubles') sfx.sfxBauble();
  if (phase.id === 'lights') {
    homecomingState.lightsOn = true;
    sfx.sfxLightsChime();
  }
  if (phase.id === 'flourish') {
    sfx.sfxHomecomingFlourish(homecomingState.quality, homecomingState.hasGoldenStar);
  }
}

function updateHomecoming(dt) {
  if (!homecomingState || !homecomingState.active) return;
  const safeDt = Number.isFinite(dt) ? Math.max(0, dt) : 0;
  const previousPhase = homecomingState.phaseIndex;
  homecomingState.elapsed = Math.min(HOME_COMING_DURATION, homecomingState.elapsed + safeDt);
  const nextPhase = getHomecomingPhaseIndex(homecomingState.elapsed);
  for (let i = previousPhase + 1; i <= nextPhase; i++) enterHomecomingPhase(i);
  homecomingState.phaseIndex = nextPhase;

  const phaseId = HOME_COMING_PHASES[nextPhase].id;
  if (phaseId === 'baubles') {
    homecomingState.placedBaubles = Math.min(
      homecomingState.baubles.length,
      Math.floor(homecomingState.baubles.length * getHomecomingPhaseProgress(homecomingState))
    );
  } else if (nextPhase > HOME_COMING_PHASES.findIndex(phase => phase.id === 'baubles')) {
    homecomingState.placedBaubles = homecomingState.baubles.length;
  } else {
    homecomingState.placedBaubles = 0;
  }
  homecomingState.lightsOn = nextPhase >= HOME_COMING_PHASES.findIndex(phase => phase.id === 'lights');
  syncHomecomingUI();

  if (homecomingState.elapsed >= HOME_COMING_DURATION) finishHomecoming();
}

function finishHomecoming() {
  if (!homecomingState || !homecomingState.active) return;
  homecomingState.active = false;
  homecomingState.elapsed = HOME_COMING_DURATION;
  homecomingState.placedBaubles = homecomingState.baubles.length;
  homecomingState.lightsOn = true;
  document.getElementById('homecomingOverlay').classList.add('hidden');
  document.getElementById('game-container').classList.remove('homecoming-active');
  clearInputState();
  if (gameState === 'VICTORY') {
    document.getElementById('victoryOverlay').classList.remove('hidden');
    document.getElementById('victoryTitle').focus();
  }
}

function cancelHomecoming() {
  if (homecomingState) homecomingState.active = false;
  const overlay = document.getElementById('homecomingOverlay');
  if (overlay) overlay.classList.add('hidden');
  document.getElementById('game-container').classList.remove('homecoming-active');
}

function startHomecoming(hasGoldenStar) {
  const reducedMotion = typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  homecomingState = createHomecomingState(
    player.treeFullness,
    player.collectedBaubles,
    baubles.length,
    hasGoldenStar,
    reducedMotion
  );
  document.getElementById('victoryOverlay').classList.add('hidden');
  document.getElementById('game-container').classList.add('homecoming-active');
  if (reducedMotion) {
    // Reduced-motion players still get the final decorated illustration and all
    // results, without being moved through a full-screen animated sequence.
    finishHomecoming();
    return;
  }
  document.getElementById('homecomingOverlay').classList.remove('hidden');
  syncHomecomingUI();
  document.getElementById('homecomingTitle').focus();
}

document.getElementById('skipHomecomingBtn').addEventListener('click', finishHomecoming);

// ----------------------------------------------------------------------------
// Homecoming canvas art
// ----------------------------------------------------------------------------
function drawHomecomingCarrierGroup(c, x, footY, scale, options) {
  const ratio = homecomingClamp01(options.fullness / 100);
  const cycle = options.walkCycle || 0;
  const expression = options.expression || 'normal';
  c.save();
  c.translate(x, footY);
  c.scale(scale, scale);

  // Horizontal tree, deliberately a little too wide for the front door.
  c.save();
  c.translate(options.shiftX || 0, -30 + (options.shiftY || 0));
  c.rotate(options.angle || 0);
  c.fillStyle = '#78350f';
  c.fillRect(-40, -4, 82, 8);
  if (ratio > 0.02) {
    const tiers = [
      { x: -30, len: 26, halfH: 20 * ratio, color: '#14532d' },
      { x: -12, len: 26, halfH: 17 * ratio, color: '#15803d' },
      { x: 6, len: 24, halfH: 14 * ratio, color: '#16a34a' },
      { x: 22, len: 20, halfH: 10 * ratio, color: '#22c55e' }
    ];
    for (const tier of tiers) {
      if (tier.halfH < 2.2) continue;
      c.fillStyle = tier.color;
      c.beginPath();
      c.moveTo(tier.x, -tier.halfH);
      c.lineTo(tier.x + tier.len, 0);
      c.lineTo(tier.x, tier.halfH);
      c.closePath();
      c.fill();
    }
  }
  c.restore();

  // The collected ornaments travel in a bag and are hung during the finale.
  if (options.sack) {
    c.fillStyle = '#9a3412';
    c.beginPath();
    c.roundRect(-69, -25, 27, 25, 8);
    c.fill();
    c.strokeStyle = '#fdba74';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-65, -24);
    c.lineTo(-46, -24);
    c.stroke();
    const bagBaubles = options.baubles || [];
    for (let i = 0; i < Math.min(8, bagBaubles.length); i++) {
      drawBauble(c, -64 + (i % 4) * 5.5, -20 + Math.floor(i / 4) * 7, 3.2, bagBaubles[i]);
    }
  }

  const carrierPlayer = { facing: 1 };
  const pose0 = makeWalkPose(carrierPlayer, 0);
  const pose1 = makeWalkPose(carrierPlayer, 1);
  pose0.expression = expression;
  pose1.expression = expression;
  pose0.sweatDrop = expression === 'grimace';
  pose1.sweatDrop = expression === 'grimace';
  pose0.shiverX = expression === 'grimace' ? Math.sin(cycle * 2.7) * 1.8 : 0;
  pose1.shiverX = expression === 'grimace' ? Math.cos(cycle * 2.9) * 1.8 : 0;
  drawCarrierCharacter(c, -38, 0, CARRIER_STYLES[0].jacket, CARRIER_STYLES[0].trim, cycle, false, pose0);
  drawCarrierCharacter(c, 38, 0, CARRIER_STYLES[1].jacket, CARRIER_STYLES[1].trim, cycle + Math.PI, false, pose1);
  c.restore();
}

function drawHomecomingExterior(c, state, phaseIndex, phaseT, alpha = 1) {
  const w = viewWidth;
  const h = viewHeight;
  const t = homecomingClamp01(phaseT);
  const groundY = h * (h < 520 ? 0.70 : (w < 640 ? 0.72 : 0.82));
  const unit = Math.max(0.62, Math.min(1.25, Math.min(w / 1000, h / 650)));
  const houseW = 330 * unit;
  const houseH = 250 * unit;
  const houseCx = w * (w < 600 ? 0.58 : 0.67);
  const houseX = houseCx - houseW * 0.5;
  const houseY = groundY - houseH;
  const doorW = 70 * unit;
  const doorH = 132 * unit;
  const doorX = houseCx - doorW * 0.5;
  const doorY = groundY - doorH;
  const doorOpen = phaseIndex === 0 ? 0 : (phaseIndex === 1 ? homecomingEase(t) : 1);

  c.save();
  const parentAlpha = typeof c.globalAlpha === 'number' ? c.globalAlpha : 1;
  c.globalAlpha = parentAlpha * homecomingClamp01(alpha);

  const sky = c.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, '#080f25');
  sky.addColorStop(0.65, '#17264a');
  sky.addColorStop(1, '#475569');
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);

  // Deterministic stars and snow keep the scene stable from frame to frame.
  c.fillStyle = '#fef9c3';
  for (let i = 0; i < 42; i++) {
    const sx = (i * 173 + 41) % Math.max(1, w);
    const sy = 28 + (i * 79) % Math.max(40, groundY * 0.65);
    c.globalAlpha = parentAlpha * homecomingClamp01(alpha) * (0.35 + (i % 4) * 0.15);
    c.beginPath();
    c.arc(sx, sy, 1 + (i % 3) * 0.45, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = parentAlpha * homecomingClamp01(alpha);
  c.beginPath();
  c.arc(w * 0.16, h * 0.2, 28 * unit, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#101a35';
  c.beginPath();
  c.arc(w * 0.16 + 10 * unit, h * 0.2 - 7 * unit, 24 * unit, 0, Math.PI * 2);
  c.fill();

  // Distant snowy rooftops.
  c.fillStyle = '#1e293b';
  for (let i = 0; i < 7; i++) {
    const bw = 90 * unit;
    const bx = i * 170 * unit - 40;
    const bh = (70 + (i % 3) * 28) * unit;
    c.fillRect(bx, groundY - bh, bw, bh);
    c.beginPath();
    c.moveTo(bx - 8, groundY - bh);
    c.lineTo(bx + bw * 0.5, groundY - bh - 35 * unit);
    c.lineTo(bx + bw + 8, groundY - bh);
    c.closePath();
    c.fill();
  }

  c.fillStyle = '#dbe4ee';
  c.fillRect(0, groundY, w, h - groundY);
  c.fillStyle = '#f8fafc';
  c.fillRect(0, groundY - 4, w, 9);

  // Warm light spilling from the open doorway.
  if (doorOpen > 0) {
    c.save();
    c.globalAlpha = parentAlpha * homecomingClamp01(alpha) * doorOpen * 0.34;
    const spill = c.createRadialGradient(houseCx, groundY - 30 * unit, 4, houseCx, groundY - 30 * unit, 170 * unit);
    spill.addColorStop(0, '#fde047');
    spill.addColorStop(1, 'rgba(253, 224, 71, 0)');
    c.fillStyle = spill;
    c.beginPath();
    c.moveTo(doorX, doorY);
    c.lineTo(doorX + doorW, doorY);
    c.lineTo(houseCx + 150 * unit, h);
    c.lineTo(houseCx - 150 * unit, h);
    c.closePath();
    c.fill();
    c.restore();
  }

  // House, roof, chimney and glowing windows.
  c.fillStyle = '#991b1b';
  c.fillRect(houseX, houseY, houseW, houseH);
  c.fillStyle = '#7f1d1d';
  c.fillRect(houseX + houseW * 0.76, houseY - 62 * unit, 28 * unit, 70 * unit);
  c.fillStyle = '#1e293b';
  c.beginPath();
  c.moveTo(houseX - 22 * unit, houseY);
  c.lineTo(houseCx, houseY - 92 * unit);
  c.lineTo(houseX + houseW + 22 * unit, houseY);
  c.closePath();
  c.fill();
  c.strokeStyle = '#f8fafc';
  c.lineWidth = 9 * unit;
  c.beginPath();
  c.moveTo(houseX - 22 * unit, houseY);
  c.lineTo(houseCx, houseY - 92 * unit);
  c.lineTo(houseX + houseW + 22 * unit, houseY);
  c.stroke();

  const windowY = houseY + 64 * unit;
  const windowW = 58 * unit;
  const windowH = 62 * unit;
  for (const wx of [houseX + 28 * unit, houseX + houseW - 28 * unit - windowW]) {
    c.save();
    c.shadowColor = '#fde047';
    c.shadowBlur = 24 * unit;
    c.fillStyle = '#fef08a';
    c.fillRect(wx, windowY, windowW, windowH);
    c.restore();
    c.strokeStyle = '#451a03';
    c.lineWidth = 5 * unit;
    c.strokeRect(wx, windowY, windowW, windowH);
    c.beginPath();
    c.moveTo(wx + windowW * 0.5, windowY);
    c.lineTo(wx + windowW * 0.5, windowY + windowH);
    c.moveTo(wx, windowY + windowH * 0.5);
    c.lineTo(wx + windowW, windowY + windowH * 0.5);
    c.stroke();
  }

  // Dark open doorway and a door panel that visibly swings inward.
  c.fillStyle = '#2b160f';
  c.fillRect(doorX, doorY, doorW, doorH);
  const panelW = Math.max(5 * unit, doorW * (1 - doorOpen * 0.88));
  c.fillStyle = '#7f1d1d';
  c.fillRect(doorX, doorY, panelW, doorH);
  c.strokeStyle = '#b45309';
  c.lineWidth = 3 * unit;
  c.strokeRect(doorX + 5 * unit, doorY + 7 * unit, Math.max(0, panelW - 10 * unit), doorH - 14 * unit);
  c.fillStyle = '#fde047';
  c.beginPath();
  c.arc(doorX + Math.max(4 * unit, panelW - 9 * unit), doorY + doorH * 0.55, 3.5 * unit, 0, Math.PI * 2);
  c.fill();

  const carrierScale = Math.max(0.62, Math.min(1.15, unit * 1.05));
  let carrierX;
  if (phaseIndex === 0) {
    carrierX = -90 + (doorX - 72 * carrierScale + 90) * homecomingEase(t);
  } else if (phaseIndex === 1) {
    carrierX = doorX - 72 * carrierScale;
  } else {
    carrierX = doorX - 58 * carrierScale + doorW * 0.72 * homecomingEase(t);
  }
  let treeAngle = 0;
  let treeShiftY = 0;
  if (phaseIndex >= 2) {
    treeAngle = Math.sin(t * Math.PI) * 1.08 + Math.sin(t * Math.PI * 6) * 0.12;
    treeShiftY = -Math.abs(Math.sin(t * Math.PI * 3)) * 12;
    carrierX += Math.sin(t * 42) * 3 * (1 - t);
  }
  drawHomecomingCarrierGroup(c, carrierX, groundY, carrierScale, {
    fullness: state.fullness,
    baubles: state.baubles,
    sack: true,
    angle: treeAngle,
    shiftY: treeShiftY,
    walkCycle: state.elapsed * 11,
    expression: phaseIndex >= 2 ? 'grimace' : 'normal'
  });

  // Foreground frame occludes the carriers and tree as they wedge through.
  c.fillStyle = '#451a03';
  c.fillRect(doorX - 8 * unit, doorY - 8 * unit, 9 * unit, doorH + 8 * unit);
  c.fillRect(doorX + doorW - unit, doorY - 8 * unit, 9 * unit, doorH + 8 * unit);
  c.fillRect(doorX - 8 * unit, doorY - 10 * unit, doorW + 16 * unit, 12 * unit);
  c.strokeStyle = '#15803d';
  c.lineWidth = 6 * unit;
  c.beginPath();
  c.arc(houseCx, doorY - 28 * unit, 15 * unit, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = '#ef4444';
  c.beginPath();
  c.arc(houseCx, doorY - 13 * unit, 4 * unit, 0, Math.PI * 2);
  c.fill();

  if (phaseIndex === 2 && t > 0.18 && t < 0.88) {
    c.save();
    c.globalAlpha = parentAlpha * homecomingClamp01(alpha) * Math.sin(t * Math.PI);
    c.fillStyle = '#fde047';
    c.font = `900 ${Math.max(15, 24 * unit)}px sans-serif`;
    c.textAlign = 'center';
    c.fillText('WHUMP!', houseCx + 85 * unit, doorY + 25 * unit);
    c.strokeStyle = '#fde047';
    c.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 0.4;
      c.beginPath();
      c.moveTo(doorX + doorW + Math.cos(a) * 12, doorY + 45 + Math.sin(a) * 12);
      c.lineTo(doorX + doorW + Math.cos(a) * 28, doorY + 45 + Math.sin(a) * 28);
      c.stroke();
    }
    c.restore();
  }

  c.fillStyle = '#f8fafc';
  for (let i = 0; i < 38; i++) {
    const fall = (state.elapsed * (28 + (i % 5) * 9) + i * 97) % (h + 40);
    const sx = (i * 149 + Math.sin(state.elapsed + i) * 20) % Math.max(1, w);
    c.beginPath();
    c.arc(sx, fall - 20, 1.2 + (i % 3) * 0.65, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

function drawHomecomingStandingCarrier(c, x, footY, scale, index, expression, cycle, jump) {
  const style = CARRIER_STYLES[index];
  c.save();
  c.translate(x, footY - jump);
  c.scale(scale, scale);
  const pose = {
    facing: index === 0 ? 1 : -1,
    scarfColor: style.scarf,
    gloveColor: style.glove,
    crouch: 0,
    useWalkLegs: false,
    frontHand: { x: 9, y: expression === 'happy' ? -12 : 8 },
    backHand: { x: 5, y: expression === 'happy' ? -10 : 9 },
    expression,
    offsetY: 0
  };
  drawCarrierCharacter(c, 0, 0, style.jacket, style.trim, cycle, false, pose);
  c.restore();
}

function drawHomecomingBaubleBasket(c, state, x, baseY, scale) {
  const remaining = Math.max(0, state.baubles.length - state.placedBaubles);
  c.save();
  c.translate(x, baseY);
  c.scale(scale, scale);
  for (let i = 0; i < Math.min(9, remaining); i++) {
    const color = state.baubles[state.placedBaubles + i];
    drawBauble(c, -18 + (i % 5) * 9, -19 - Math.floor(i / 5) * 7, 5, color);
  }
  c.fillStyle = '#92400e';
  c.beginPath();
  c.moveTo(-30, -15);
  c.lineTo(30, -15);
  c.lineTo(22, 4);
  c.lineTo(-22, 4);
  c.closePath();
  c.fill();
  c.strokeStyle = '#d97706';
  c.lineWidth = 3;
  c.beginPath();
  c.arc(0, -12, 27, Math.PI, 0);
  c.stroke();
  c.restore();
}

function drawHomecomingLivingRoom(c, state, phaseIndex, phaseT, alpha = 1) {
  const w = viewWidth;
  const h = viewHeight;
  const phase = HOME_COMING_PHASES[phaseIndex];
  const t = homecomingClamp01(phaseT);
  const baseY = h * (h < 520 ? 0.68 : (w < 640 ? 0.73 : 0.79));
  const floorY = Math.min(h * 0.72, baseY);
  const treeX = w * 0.5;
  const treeScale = Math.max(0.78, Math.min(1.75, Math.min(w / 370, h / 450)));
  const baublesIndex = HOME_COMING_PHASES.findIndex(item => item.id === 'baubles');
  const lightsIndex = HOME_COMING_PHASES.findIndex(item => item.id === 'lights');

  c.save();
  const parentAlpha = typeof c.globalAlpha === 'number' ? c.globalAlpha : 1;
  const sceneAlpha = parentAlpha * homecomingClamp01(alpha);
  c.globalAlpha = sceneAlpha;

  const wall = c.createLinearGradient(0, 0, 0, h);
  wall.addColorStop(0, '#3b2530');
  wall.addColorStop(0.7, '#6b3f35');
  wall.addColorStop(1, '#2b1c22');
  c.fillStyle = wall;
  c.fillRect(0, 0, w, h);

  // Warm pool of lamplight grows with the quality of the final tree.
  const roomGlow = c.createRadialGradient(w * 0.78, h * 0.36, 10, w * 0.78, h * 0.36, Math.max(w, h) * 0.65);
  roomGlow.addColorStop(0, `rgba(253, 186, 116, ${0.2 + state.quality * 0.16})`);
  roomGlow.addColorStop(1, 'rgba(253, 186, 116, 0)');
  c.fillStyle = roomGlow;
  c.fillRect(0, 0, w, h);

  // Snowy window and curtains.
  const windowX = w * 0.07;
  const windowY = h * 0.2;
  const windowW = Math.min(210, w * 0.22);
  const windowH = Math.min(190, h * 0.28);
  c.fillStyle = '#172554';
  c.fillRect(windowX, windowY, windowW, windowH);
  c.fillStyle = '#fef9c3';
  c.beginPath();
  c.arc(windowX + windowW * 0.72, windowY + windowH * 0.25, 15, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#f8fafc';
  for (let i = 0; i < 14; i++) {
    c.beginPath();
    c.arc(windowX + (i * 41) % windowW, windowY + (i * 67) % windowH, 1.5 + (i % 2), 0, Math.PI * 2);
    c.fill();
  }
  c.strokeStyle = '#d6a477';
  c.lineWidth = 7;
  c.strokeRect(windowX, windowY, windowW, windowH);
  c.beginPath();
  c.moveTo(windowX + windowW * 0.5, windowY);
  c.lineTo(windowX + windowW * 0.5, windowY + windowH);
  c.moveTo(windowX, windowY + windowH * 0.5);
  c.lineTo(windowX + windowW, windowY + windowH * 0.5);
  c.stroke();
  c.fillStyle = '#991b1b';
  c.beginPath();
  c.moveTo(windowX - 18, windowY - 12);
  c.lineTo(windowX + 18, windowY - 12);
  c.lineTo(windowX + 8, windowY + windowH + 20);
  c.lineTo(windowX - 25, windowY + windowH + 20);
  c.closePath();
  c.fill();
  c.beginPath();
  c.moveTo(windowX + windowW - 18, windowY - 12);
  c.lineTo(windowX + windowW + 18, windowY - 12);
  c.lineTo(windowX + windowW + 25, windowY + windowH + 20);
  c.lineTo(windowX + windowW - 8, windowY + windowH + 20);
  c.closePath();
  c.fill();

  // Fireplace and animated fire on the right.
  const fireW = Math.min(150, w * 0.17);
  const fireX = w * 0.82 - fireW * 0.5;
  const fireH = Math.min(180, h * 0.25);
  const fireY = Math.min(h * 0.47, floorY - fireH);
  c.fillStyle = '#451a03';
  c.fillRect(fireX - 12, fireY - 18, fireW + 24, 18);
  c.fillRect(fireX, fireY, fireW, fireH);
  c.fillStyle = '#1c1917';
  c.beginPath();
  c.roundRect(fireX + 15, fireY + 28, fireW - 30, fireH - 28, 8);
  c.fill();
  const flicker = state.reducedMotion ? 0 : Math.sin(state.elapsed * 13) * 5;
  const fireBase = fireY + fireH - 18;
  c.fillStyle = '#f97316';
  c.beginPath();
  c.moveTo(fireX + fireW * 0.5, fireBase);
  c.quadraticCurveTo(fireX + fireW * 0.14, fireY + fireH * 0.68, fireX + fireW * 0.48, fireY + fireH * 0.28 + flicker);
  c.quadraticCurveTo(fireX + fireW * 0.86, fireY + fireH * 0.7, fireX + fireW * 0.5, fireBase);
  c.fill();
  c.fillStyle = '#fde047';
  c.beginPath();
  c.moveTo(fireX + fireW * 0.5, fireY + fireH - 20);
  c.quadraticCurveTo(fireX + fireW * 0.28, fireY + fireH * 0.78, fireX + fireW * 0.52, fireY + fireH * 0.48 - flicker * 0.4);
  c.quadraticCurveTo(fireX + fireW * 0.74, fireY + fireH * 0.8, fireX + fireW * 0.5, fireY + fireH - 20);
  c.fill();

  // Floor, rug and a garland make the new space unmistakably cosy.
  c.fillStyle = '#3f2d2a';
  c.fillRect(0, floorY, w, h - floorY);
  c.strokeStyle = 'rgba(214, 164, 119, 0.2)';
  c.lineWidth = 2;
  for (let y = floorY + 22; y < h; y += 34) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(w, y);
    c.stroke();
  }
  c.fillStyle = '#7f1d1d';
  c.beginPath();
  c.ellipse(treeX, baseY + 10, Math.min(w * 0.34, 270), Math.max(28, h * 0.065), 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#fbbf24';
  c.lineWidth = 3;
  c.stroke();

  c.strokeStyle = '#14532d';
  c.lineWidth = 13;
  c.beginPath();
  c.moveTo(w * 0.03, h * 0.12);
  c.quadraticCurveTo(w * 0.5, h * 0.2, w * 0.97, h * 0.12);
  c.stroke();
  const garlandColors = ['#ef4444', '#fde047', '#60a5fa', '#4ade80'];
  for (let i = 0; i < 15; i++) {
    const gx = w * (0.05 + i * 0.064);
    const gy = h * (0.135 + Math.sin(i / 14 * Math.PI) * 0.035);
    c.fillStyle = garlandColors[i % garlandColors.length];
    c.beginPath();
    c.arc(gx, gy, 4, 0, Math.PI * 2);
    c.fill();
  }

  if (phase.id === 'living') {
    // The duo carries the bag through the room; the upright tree is revealed next.
    const carrierX = -90 + (treeX - w * 0.18 + 90) * homecomingEase(t);
    drawHomecomingCarrierGroup(c, carrierX, baseY + 18, Math.max(0.68, treeScale * 0.72), {
      fullness: state.fullness,
      baubles: state.baubles,
      sack: true,
      walkCycle: state.elapsed * 10,
      expression: 'relieved'
    });
  } else {
    const treeAlpha = phase.id === 'reveal' ? homecomingEase(t) : 1;
    const revealScale = treeScale * (phase.id === 'reveal' ? 0.84 + homecomingEase(t) * 0.16 : 1);
    const placementProgress = phaseIndex < baublesIndex
      ? 0
      : (phaseIndex === baublesIndex ? t : 1);
    const lightsOn = phaseIndex >= lightsIndex;
    const lightPower = phase.id === 'lights' ? homecomingEase(t) : (lightsOn ? 1 : 0);
    drawVictoryTreeArt(c, w, h, state.fullness, state.baubles, state.hasGoldenStar, {
      cx: treeX,
      baseY,
      scale: revealScale,
      totalBaubleCount: state.totalBaubleCount,
      quality: state.quality,
      ornamentOverload: state.ornamentOverload,
      placementProgress,
      lightsOn,
      lightPower,
      time: state.reducedMotion ? 0 : state.elapsed,
      alpha: treeAlpha
    });

    const carrierOffset = Math.min(w * 0.3, 190);
    const carrierScale = Math.max(0.68, Math.min(1.15, treeScale * 0.72));
    const expression = state.ornamentOverload ? 'grimace' : 'happy';
    const jumpBase = phase.id === 'flourish' && !state.reducedMotion ? Math.abs(Math.sin(state.elapsed * 8)) * 13 : 0;
    drawHomecomingStandingCarrier(c, treeX - carrierOffset, baseY + 14, carrierScale, 0, expression, state.elapsed * 4, jumpBase);
    drawHomecomingStandingCarrier(c, treeX + carrierOffset, baseY + 14, carrierScale, 1, expression, state.elapsed * 4 + Math.PI, jumpBase);
    drawHomecomingBaubleBasket(c, state, treeX + Math.min(w * 0.22, 130), baseY + 2, Math.max(0.72, treeScale * 0.72));

    // A compact live readout ties the spectacle directly to the run's mechanics.
    const label = `${Math.round(state.fullness)}% FULLNESS  •  ${state.placedBaubles}/${state.baubles.length} BAUBLES`;
    const labelW = Math.min(w - 30, 330);
    const shortScreen = h < 520;
    const labelX = shortScreen ? Math.max(labelW * 0.5 + 14, w * 0.22) : treeX;
    const labelY = shortScreen ? h * 0.30 : Math.max(105, baseY - 252 * revealScale);
    c.fillStyle = 'rgba(15, 23, 42, 0.78)';
    c.beginPath();
    c.roundRect(labelX - labelW * 0.5, labelY - 20, labelW, 30, 10);
    c.fill();
    c.fillStyle = state.ornamentOverload ? '#fde047' : '#f8fafc';
    c.font = `900 ${Math.max(10, Math.min(14, w / 45))}px sans-serif`;
    c.textAlign = 'center';
    c.fillText(label, labelX, labelY);
  }

  // Better runs earn more confetti; reduced-motion players get a calm static scene.
  const confettiActive = phase.id === 'flourish' || (phase.id === 'lights' && state.quality >= 0.75);
  if (confettiActive && !state.reducedMotion) {
    const confettiColors = ['#f472b6', '#fde047', '#4ade80', '#60a5fa', '#fb923c'];
    const count = Math.round(12 + state.quality * 38);
    for (let i = 0; i < count; i++) {
      const fall = (state.elapsed * (34 + (i % 5) * 8) + i * 83) % (h + 60);
      const confX = (i * 137 + Math.sin(state.elapsed * 2 + i) * 24) % Math.max(1, w);
      c.save();
      c.translate(confX, fall - 30);
      c.rotate(state.elapsed * 2 + i);
      c.fillStyle = confettiColors[i % confettiColors.length];
      c.fillRect(-3, -5, 6, 10);
      c.restore();
    }
  }
  c.restore();
}

function renderHomecoming(c) {
  if (!homecomingState || !homecomingState.active) return;
  const phaseIndex = homecomingState.phaseIndex;
  const phase = HOME_COMING_PHASES[phaseIndex];
  const t = getHomecomingPhaseProgress(homecomingState);
  c.save();
  c.fillStyle = '#090d1a';
  c.fillRect(0, 0, viewWidth, viewHeight);
  if (phaseIndex <= 2) {
    drawHomecomingExterior(c, homecomingState, phaseIndex, t);
  } else if (phase.id === 'living') {
    const blend = homecomingEase(t);
    drawHomecomingExterior(c, homecomingState, 2, 1, 1 - blend);
    drawHomecomingLivingRoom(c, homecomingState, phaseIndex, t, blend);
  } else {
    drawHomecomingLivingRoom(c, homecomingState, phaseIndex, t);
  }
  c.restore();
}
