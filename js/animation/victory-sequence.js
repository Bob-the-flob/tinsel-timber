// A short, skippable homecoming vignette before the existing victory results.
// The scene uses the same carrier, bauble, and fullness-aware tree artwork as play.
const VICTORY_SCENE = Object.freeze({
  width: 960,
  height: 420,
  approachEnd: 1.65,
  doorOpenEnd: 2.45,
  manoeuvreEnd: 4.15,
  roomRevealEnd: 5.05,
  treeSettleEnd: 5.62,
  ornamentsStart: 5.7,
  ornamentLaunchSpan: 1.25,
  ornamentFlight: 0.34,
  lightsOnAt: 7.38,
  resultsAt: 8.82
});

let victorySequence = null;

function victoryClamp(value, min = 0, max = 1) {
  return Math.max(min, Math.min(max, value));
}

function victoryEase(value) {
  const t = victoryClamp(value);
  return t * t * (3 - 2 * t);
}

function victoryLerp(from, to, amount) {
  return from + (to - from) * amount;
}

function victoryCaptionForTime(time, sequence) {
  if (time < VICTORY_SCENE.approachEnd) return tr('victory.captionApproach');
  if (time < VICTORY_SCENE.doorOpenEnd) return tr('victory.captionDoor');
  if (time < VICTORY_SCENE.manoeuvreEnd) return tr('victory.captionManoeuvre');
  if (time < VICTORY_SCENE.roomRevealEnd) return tr('victory.captionRoom');
  if (time < VICTORY_SCENE.ornamentsStart) return tr('victory.captionDecorate');
  if (time < VICTORY_SCENE.lightsOnAt) {
    if (sequence.fullness <= 25 && sequence.baubles.length >= 20) {
      return tr('victory.captionSparseMany');
    }
    if (sequence.baubles.length === 0) return tr('victory.captionNoBaubles');
    return tr('victory.captionBaubles');
  }
  if (sequence.fullness <= 25 && sequence.baubles.length >= 20) {
    return tr('victory.captionSparseLights');
  }
  if (sequence.fullness <= 25) return tr('victory.captionSparse');
  if (sequence.fullness >= 90 && sequence.baubles.length >= 60) return tr('victory.captionShowstopper');
  return tr('victory.captionLights');
}

function startVictorySequence({ fullness, collectedBaubles, hasGoldenStar, resultsSubtitle }) {
  const baubles = Array.isArray(collectedBaubles) ? collectedBaubles.slice() : [];
  victorySequence = {
    time: 0,
    fullness: Math.max(0, Math.min(100, Number(fullness) || 0)),
    baubles,
    hasGoldenStar: Boolean(hasGoldenStar),
    resultsSubtitle: resultsSubtitle || '',
    lightsOn: false,
    resultsShown: false,
    caption: ''
  };

  const stage = document.getElementById('finaleStage');
  const results = document.getElementById('victoryResults');
  if (stage) stage.classList.remove('hidden');
  if (results) results.classList.add('hidden');
  setVictoryCaption(victoryCaptionForTime(0, victorySequence));

  const sceneCanvas = document.getElementById('finaleCanvas');
  if (sceneCanvas) {
    sceneCanvas.width = VICTORY_SCENE.width;
    sceneCanvas.height = VICTORY_SCENE.height;
  }

  if (prefersReducedMotion()) {
    revealVictoryResults();
  } else {
    victorySequence.lastFrame = null;
    requestAnimationFrame(runVictorySequenceFrame);
  }
}

function setVictoryCaption(caption) {
  if (!victorySequence || victorySequence.caption === caption) return;
  victorySequence.caption = caption;
  const captionElement = document.getElementById('finaleCaption');
  if (captionElement) captionElement.textContent = caption;
}

function revealVictoryResults() {
  if (!victorySequence || victorySequence.resultsShown) return;
  victorySequence.resultsShown = true;
  victorySequence.lightsOn = true;

  const stage = document.getElementById('finaleStage');
  const results = document.getElementById('victoryResults');
  if (stage) stage.classList.add('hidden');
  if (results) results.classList.remove('hidden');

  const subtitle = document.getElementById('victorySubtitle');
  if (subtitle && victorySequence.resultsSubtitle) subtitle.textContent = victorySequence.resultsSubtitle;
  try {
    renderVictoryTreeIllustration(
      victorySequence.fullness,
      victorySequence.baubles,
      victorySequence.hasGoldenStar,
      { lightsOn: true, lightTime: victorySequence.time }
    );
  } catch (error) {
    // Keep the score accessible even on canvas implementations that cannot draw
    // the optional tree illustration.
    console.warn('Tinsel Timber could not draw the final tree illustration:', error);
  }

  startScoreCountUp();

  const skipButton = document.getElementById('skipFinaleBtn');
  if (skipButton && document.activeElement === skipButton) {
    document.getElementById('playAgainBtn')?.focus();
  }
}

// The results count up one line at a time, with the final score climbing alongside.
const SCORE_COUNT_ROW_SECONDS = 0.45;
let scoreCountUp = null;

function startScoreCountUp() {
  scoreCountUp = null;
  if (prefersReducedMotion()) return; // the finished numbers are already on screen
  const score = calculateRunScore();
  scoreCountUp = {
    startedAt: null,
    rows: [
      ['statFullnessPts', score.fullnessPoints],
      ['statBaublesPts', score.baublePoints],
      ['statTimePts', score.timePoints],
      ['statExtraPts', score.extraPoints],
      ['statComboPts', score.comboPoints],
      ['statStarPts', score.starPoints],
      ['statFinishPts', score.finishBonus]
    ].filter(([, points]) => points > 0)
  };
  drawScoreCountUp(0);
  requestAnimationFrame(runScoreCountUpFrame);
}

function drawScoreCountUp(seconds) {
  let total = 0;
  scoreCountUp.rows.forEach(([id, points], index) => {
    const progress = victoryClamp(seconds / SCORE_COUNT_ROW_SECONDS - index);
    const shown = Math.round(points * progress);
    total += shown;
    document.getElementById(id).textContent = `+${formatScore(shown)}`;
  });
  document.getElementById('statTotalScore').textContent = formatScore(total);
}

function runScoreCountUpFrame(timestamp) {
  const counting = scoreCountUp;
  if (!counting) return;
  if (gameState !== 'VICTORY') {
    scoreCountUp = null;
    return;
  }
  if (counting.startedAt === null) counting.startedAt = timestamp;
  const seconds = Math.max(0, (timestamp - counting.startedAt) / 1000);
  drawScoreCountUp(seconds);
  if (seconds >= counting.rows.length * SCORE_COUNT_ROW_SECONDS) scoreCountUp = null;
  else requestAnimationFrame(runScoreCountUpFrame);
}

function updateVictorySequence(dt) {
  if (!victorySequence || victorySequence.resultsShown || gameState !== 'VICTORY') return;
  const previousTime = victorySequence.time;
  victorySequence.time = Math.min(VICTORY_SCENE.resultsAt, previousTime + Math.max(0, Math.min(0.05, dt)));

  if (!victorySequence.lightsOn && previousTime < VICTORY_SCENE.lightsOnAt && victorySequence.time >= VICTORY_SCENE.lightsOnAt) {
    victorySequence.lightsOn = true;
    sfx.sfxFinaleFlourish();
  }

  setVictoryCaption(victoryCaptionForTime(victorySequence.time, victorySequence));
  if (victorySequence.time >= VICTORY_SCENE.resultsAt) revealVictoryResults();
}

function runVictorySequenceFrame(timestamp) {
  if (!victorySequence || victorySequence.resultsShown || gameState !== 'VICTORY') return;
  const previousFrame = victorySequence.lastFrame;
  victorySequence.lastFrame = timestamp;
  const dt = previousFrame === null ? 0 : Math.min(0.05, Math.max(0, (timestamp - previousFrame) / 1000));
  updateVictorySequence(dt);
  if (victorySequence.resultsShown) return;

  try {
    renderVictorySequence();
  } catch (error) {
    // A device with an incomplete canvas implementation should still reach the
    // score screen instead of getting stuck on an empty finale canvas.
    console.warn('Tinsel Timber could not draw the homecoming scene:', error);
    revealVictoryResults();
    return;
  }
  requestAnimationFrame(runVictorySequenceFrame);
}

function drawFinaleStars(c, time) {
  for (let i = 0; i < 34; i++) {
    const x = 30 + ((i * 137) % 900);
    const y = 18 + ((i * 71) % 174);
    const twinkle = 0.42 + (Math.sin(time * 2.6 + i * 1.9) + 1) * 0.22;
    c.globalAlpha = twinkle;
    c.fillStyle = i % 5 === 0 ? '#fde68a' : '#e0f2fe';
    c.beginPath();
    c.arc(x, y, i % 4 === 0 ? 1.7 : 1.05, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
}

function drawFinaleSnow(c, time, foreground = false) {
  const count = foreground ? 20 : 31;
  c.save();
  c.fillStyle = foreground ? 'rgba(255, 255, 255, 0.82)' : 'rgba(235, 246, 255, 0.72)';
  for (let i = 0; i < count; i++) {
    const speed = 13 + (i % 5) * 5;
    const x = ((i * 91 + Math.sin(time * 0.8 + i) * 14 + time * (foreground ? 8 : 3)) % 1000 + 1000) % 1000 - 20;
    const y = ((i * 53 + time * speed) % 430 + 430) % 430 - 10;
    c.beginPath();
    c.arc(x, y, foreground ? 1.3 + (i % 3) * 0.5 : 1 + (i % 3) * 0.35, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

function drawFinaleHouse(c, time, openAmount) {
  // A pool of windowlight warms the snowy path before the door opens.
  const windowGlow = c.createRadialGradient(725, 255, 12, 725, 255, 275);
  windowGlow.addColorStop(0, 'rgba(251, 191, 36, 0.2)');
  windowGlow.addColorStop(1, 'rgba(251, 191, 36, 0)');
  c.fillStyle = windowGlow;
  c.fillRect(420, 100, 540, 280);

  // House body and snow-capped roof.
  c.fillStyle = '#8b5e53';
  c.fillRect(526, 132, 382, 223);
  c.fillStyle = '#f4d8b5';
  c.fillRect(539, 144, 356, 207);
  c.fillStyle = '#5b3340';
  c.beginPath();
  c.moveTo(505, 147);
  c.lineTo(688, 45);
  c.lineTo(929, 147);
  c.closePath();
  c.fill();
  c.fillStyle = '#f8fafc';
  c.beginPath();
  c.moveTo(494, 145);
  c.lineTo(688, 35);
  c.lineTo(940, 145);
  c.lineTo(922, 151);
  c.lineTo(688, 57);
  c.lineTo(510, 155);
  c.closePath();
  c.fill();
  c.fillStyle = '#7f1d1d';
  c.fillRect(830, 70, 28, 54);
  c.fillStyle = '#e2e8f0';
  c.fillRect(824, 65, 40, 9);
  c.fillRect(841, 54, 10, 12);

  // Snowy front step and little path leading to the door.
  c.fillStyle = '#cbd5e1';
  c.fillRect(666, 345, 118, 13);
  c.fillStyle = '#e2e8f0';
  c.fillRect(679, 337, 92, 10);
  c.fillStyle = 'rgba(226, 232, 240, 0.62)';
  c.beginPath();
  c.moveTo(706, 352);
  c.lineTo(753, 352);
  c.lineTo(836, 420);
  c.lineTo(624, 420);
  c.closePath();
  c.fill();

  const drawWindow = (x, y, width, height, warm = true) => {
    c.fillStyle = '#3b2631';
    c.fillRect(x - 5, y - 5, width + 10, height + 10);
    c.fillStyle = warm ? '#fde68a' : '#93c5fd';
    c.fillRect(x, y, width, height);
    c.fillStyle = 'rgba(255, 255, 255, 0.2)';
    c.fillRect(x + 5, y + 5, width * 0.28, height - 10);
    c.strokeStyle = '#794b42';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(x + width * 0.5, y);
    c.lineTo(x + width * 0.5, y + height);
    c.moveTo(x, y + height * 0.5);
    c.lineTo(x + width, y + height * 0.5);
    c.stroke();
  };
  drawWindow(565, 183, 76, 64);
  drawWindow(817, 183, 63, 64);

  // A little evergreen wreath on the wall beside the door.
  c.strokeStyle = '#166534';
  c.lineWidth = 8;
  c.beginPath();
  c.arc(673, 197, 20, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = '#ef4444';
  c.beginPath();
  c.arc(673, 177, 5, 0, Math.PI * 2);
  c.arc(657, 192, 3, 0, Math.PI * 2);
  c.arc(689, 203, 3, 0, Math.PI * 2);
  c.fill();

  // The glowing doorway appears behind the hinged door leaf.
  const doorX = 701;
  const doorY = 222;
  const doorWidth = 72;
  const doorHeight = 124;
  c.fillStyle = '#321c23';
  c.fillRect(doorX - 3, doorY - 3, doorWidth + 6, doorHeight + 7);
  const doorGlow = c.createRadialGradient(doorX + 38, doorY + 72, 5, doorX + 38, doorY + 72, 88);
  doorGlow.addColorStop(0, 'rgba(255, 210, 110, 0.9)');
  doorGlow.addColorStop(1, 'rgba(255, 150, 50, 0)');
  c.fillStyle = doorGlow;
  c.fillRect(doorX - 18, doorY - 24, doorWidth + 44, doorHeight + 38);
  c.fillStyle = '#3f2527';
  c.fillRect(doorX, doorY, doorWidth, doorHeight);
  c.fillStyle = '#7c3f32';
  c.fillRect(doorX + 5, doorY + 5, doorWidth - 10, doorHeight - 10);

  c.save();
  c.translate(doorX, doorY);
  c.rotate(-victoryEase(openAmount) * 1.08);
  c.fillStyle = '#78350f';
  c.fillRect(0, 0, doorWidth, doorHeight);
  c.fillStyle = '#9a5b38';
  c.fillRect(6, 7, doorWidth - 12, doorHeight - 14);
  c.strokeStyle = 'rgba(255, 230, 180, 0.38)';
  c.lineWidth = 2;
  c.strokeRect(12, 14, doorWidth - 24, 39);
  c.strokeRect(12, 62, doorWidth - 24, 48);
  c.fillStyle = '#fde047';
  c.beginPath();
  c.arc(doorWidth - 12, doorHeight * 0.54, 3.2, 0, Math.PI * 2);
  c.fill();
  // Tiny wreath on the door turns with the door as it swings open.
  c.strokeStyle = '#15803d';
  c.lineWidth = 4;
  c.beginPath();
  c.arc(doorWidth * 0.5, 29, 10, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = '#ef4444';
  c.beginPath();
  c.arc(doorWidth * 0.5, 19, 3, 0, Math.PI * 2);
  c.fill();
  c.restore();

  // Eaves, porch lanterns and a welcome mat finish the cosy curb appeal.
  c.fillStyle = '#f8fafc';
  c.fillRect(519, 140, 390, 10);
  for (const lx of [685, 789]) {
    c.fillStyle = '#422b29';
    c.fillRect(lx, 174, 10, 30);
    c.fillStyle = '#fde68a';
    c.fillRect(lx + 2, 179, 6, 17);
    c.fillStyle = 'rgba(253, 224, 71, 0.18)';
    c.beginPath();
    c.arc(lx + 5, 188, 18, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = '#7f1d1d';
  c.fillRect(704, 345, 67, 8);
  c.fillStyle = '#fde68a';
  c.font = '800 8px sans-serif';
  c.textAlign = 'center';
  c.fillText(tr('victory.canvasWelcome'), 737, 351);
  c.fillStyle = '#0f766e';
  c.fillRect(568, 119, 122, 17);
  c.fillStyle = '#fef3c7';
  c.font = '900 10px sans-serif';
  c.fillText(tr('victory.canvasHome'), 629, 131);

  // A faint chimney wisp and festive roofline bulbs make the house feel lived in.
  c.fillStyle = 'rgba(255, 255, 255, 0.34)';
  for (let i = 0; i < 3; i++) {
    const drift = (time * 12 + i * 15) % 38;
    c.beginPath();
    c.arc(847 + Math.sin(time + i) * 4, 48 - drift, 4 + drift * 0.12, 0, Math.PI * 2);
    c.fill();
  }
  const bulbColors = ['#ef4444', '#fde047', '#60a5fa', '#4ade80'];
  for (let i = 0; i < 14; i++) {
    const bx = 548 + i * 24;
    const by = 127 + Math.abs(bx - 688) * 0.42;
    c.fillStyle = bulbColors[i % bulbColors.length];
    c.beginPath();
    c.arc(bx, by, 2.5, 0, Math.PI * 2);
    c.fill();
  }
}

function drawFinaleCarrierGroup(c, time, sequence) {
  let x;
  let angle = 0;
  if (time < VICTORY_SCENE.approachEnd) {
    const arrive = victoryEase(time / VICTORY_SCENE.approachEnd);
    x = victoryLerp(95, 592, arrive);
  } else if (time < VICTORY_SCENE.doorOpenEnd) {
    x = 592;
  } else {
    const squeeze = victoryEase((time - VICTORY_SCENE.doorOpenEnd) / (VICTORY_SCENE.manoeuvreEnd - VICTORY_SCENE.doorOpenEnd));
    x = victoryLerp(592, 684, squeeze) + Math.sin(time * 17) * (1 - squeeze) * 4;
    angle = -Math.sin(squeeze * Math.PI) * 0.68;
  }

  const pose = {
    x,
    y: 298,
    w: 96,
    h: 52,
    facing: 1,
    onGround: true,
    isResting: false,
    invulnTimer: 0,
    shieldCharges: 0,
    treeFullness: sequence.fullness,
    collectedBaubles: [],
    walkCycle: time * 8,
    workTimer: 0,
    restTimer: 0
  };
  // The same equipped pal makes it home with the carriers. Keep it on the
  // sidewalk rather than rotating it when the tree squeezes through the door.
  drawCompanion(c, {
    x: x - 35, y: 350, dir: 1, step: time * 12, time,
    moving: time < VICTORY_SCENE.approachEnd || (time > VICTORY_SCENE.doorOpenEnd && time < VICTORY_SCENE.manoeuvreEnd)
  }, getCompanionSkin().render);
  c.save();
  c.translate(x + 48, 324);
  c.rotate(angle);
  c.translate(-(x + 48), -324);
  drawPlayerAndTree(c, pose);
  c.restore();

  // A wobbling carry-bag hints that the baubles are waiting to be hung indoors.
  if (time > VICTORY_SCENE.roomRevealEnd - 0.42) {
    const bagX = x + 89;
    const bagY = 329 + Math.sin(time * 15) * 2;
    c.fillStyle = '#991b1b';
    c.beginPath();
    c.ellipse(bagX, bagY, 12, 15, -0.3, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#fde047';
    c.beginPath();
    c.arc(bagX - 3, bagY - 3, 3, 0, Math.PI * 2);
    c.arc(bagX + 4, bagY + 3, 2.5, 0, Math.PI * 2);
    c.fill();
  }

  if (time >= 2.83 && time <= 3.42) {
    const pop = Math.sin(((time - 2.83) / 0.59) * Math.PI);
    c.save();
    c.globalAlpha = pop;
    c.fillStyle = '#fff7ed';
    c.strokeStyle = '#f97316';
    c.lineWidth = 2;
    c.beginPath();
    c.roundRect(646, 164, 114, 34, 12);
    c.fill();
    c.stroke();
    c.fillStyle = '#c2410c';
    c.font = '1000 17px sans-serif';
    c.textAlign = 'center';
    c.fillText(tr('victory.canvasSqueeze'), 703, 187);
    c.restore();
  }
}

function drawFinaleExterior(c, time, sequence) {
  const sky = c.createLinearGradient(0, 0, 0, VICTORY_SCENE.height);
  sky.addColorStop(0, '#101a38');
  sky.addColorStop(0.62, '#3b2a54');
  sky.addColorStop(1, '#bf9b9a');
  c.fillStyle = sky;
  c.fillRect(0, 0, VICTORY_SCENE.width, VICTORY_SCENE.height);
  drawFinaleStars(c, time);

  const moonGlow = c.createRadialGradient(142, 79, 7, 142, 79, 68);
  moonGlow.addColorStop(0, 'rgba(254, 240, 138, 0.5)');
  moonGlow.addColorStop(1, 'rgba(254, 240, 138, 0)');
  c.fillStyle = moonGlow;
  c.beginPath();
  c.arc(142, 79, 68, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#fef3c7';
  c.beginPath();
  c.arc(142, 79, 23, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#a68eaa';
  c.beginPath();
  c.arc(151, 72, 19, 0, Math.PI * 2);
  c.fill();

  // Distant snowy rooftops create a little depth behind the destination.
  c.fillStyle = '#252d4c';
  c.fillRect(0, 230, 275, 120);
  c.fillRect(190, 203, 154, 147);
  c.fillStyle = '#e2e8f0';
  c.fillRect(0, 225, 279, 7);
  c.fillRect(186, 198, 162, 7);
  for (let i = 0; i < 7; i++) {
    c.fillStyle = i % 2 === 0 ? '#fde68a' : '#bfdbfe';
    c.fillRect(21 + i * 38, 260 + (i % 2) * 24, 15, 20);
  }

  const ground = c.createLinearGradient(0, 345, 0, 420);
  ground.addColorStop(0, '#e2e8f0');
  ground.addColorStop(1, '#b8c7d7');
  c.fillStyle = ground;
  c.fillRect(0, 350, VICTORY_SCENE.width, 70);
  c.fillStyle = 'rgba(255, 255, 255, 0.8)';
  c.fillRect(0, 350, VICTORY_SCENE.width, 5);

  const doorOpen = victoryEase((time - VICTORY_SCENE.approachEnd) / (VICTORY_SCENE.doorOpenEnd - VICTORY_SCENE.approachEnd));
  drawFinaleHouse(c, time, doorOpen);
  drawFinaleCarrierGroup(c, time, sequence);
  drawFinaleSnow(c, time, true);
}

function drawFinaleWindow(c, time) {
  c.fillStyle = '#382b36';
  c.fillRect(330, 50, 235, 145);
  const view = c.createLinearGradient(0, 55, 0, 188);
  view.addColorStop(0, '#1e3a5f');
  view.addColorStop(1, '#688aa5');
  c.fillStyle = view;
  c.fillRect(340, 60, 215, 125);
  c.fillStyle = '#fef3c7';
  c.beginPath();
  c.arc(500, 92, 17, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#688aa5';
  c.beginPath();
  c.arc(507, 86, 14, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#7c3f32';
  c.lineWidth = 7;
  c.beginPath();
  c.moveTo(447, 60);
  c.lineTo(447, 185);
  c.moveTo(340, 122);
  c.lineTo(555, 122);
  c.stroke();
  c.fillStyle = '#9f3b42';
  c.fillRect(310, 49, 28, 154);
  c.fillRect(557, 49, 28, 154);
  c.fillStyle = '#fff7ed';
  c.fillRect(300, 49, 46, 12);
  c.fillRect(549, 49, 46, 12);
  for (let i = 0; i < 10; i++) {
    const x = 350 + ((i * 47 + time * 9) % 200);
    const y = 75 + ((i * 31 + time * 13) % 100);
    c.fillStyle = 'rgba(255, 255, 255, 0.72)';
    c.beginPath();
    c.arc(x, y, 1.6, 0, Math.PI * 2);
    c.fill();
  }
}

function drawFinaleFireplace(c, time) {
  c.fillStyle = '#845b4b';
  c.fillRect(54, 138, 194, 198);
  c.fillStyle = '#d2b39b';
  c.fillRect(67, 150, 168, 177);
  c.fillStyle = '#3d2a2b';
  c.fillRect(82, 178, 138, 137);
  c.fillStyle = '#130f17';
  c.fillRect(92, 190, 118, 119);

  const fireGlow = c.createRadialGradient(150, 276, 8, 150, 276, 92);
  fireGlow.addColorStop(0, 'rgba(251, 146, 60, 0.72)');
  fireGlow.addColorStop(1, 'rgba(251, 146, 60, 0)');
  c.fillStyle = fireGlow;
  c.fillRect(68, 204, 168, 132);
  c.fillStyle = '#f97316';
  c.beginPath();
  c.moveTo(107, 306);
  c.quadraticCurveTo(92, 275, 119, 250 + Math.sin(time * 8) * 4);
  c.quadraticCurveTo(124, 278, 139, 260);
  c.quadraticCurveTo(152, 230 + Math.sin(time * 7 + 1) * 5, 164, 267);
  c.quadraticCurveTo(188, 252, 192, 306);
  c.closePath();
  c.fill();
  c.fillStyle = '#fde047';
  c.beginPath();
  c.moveTo(128, 306);
  c.quadraticCurveTo(119, 281, 143, 270 + Math.sin(time * 9) * 3);
  c.quadraticCurveTo(166, 282, 168, 306);
  c.closePath();
  c.fill();
  c.fillStyle = '#5b3340';
  c.fillRect(43, 132, 218, 14);
  c.fillStyle = '#f1d5ae';
  c.fillRect(50, 125, 204, 8);

  // Stockings on the mantel.
  for (const [x, color] of [[105, '#b91c1c'], [145, '#15803d'], [185, '#2563eb']]) {
    c.fillStyle = color;
    c.fillRect(x, 145, 15, 28);
    c.fillRect(x, 164, 23, 10);
    c.fillStyle = '#fff7ed';
    c.fillRect(x - 2, 143, 19, 6);
  }

  // Garland and small mantel lights.
  c.strokeStyle = '#166534';
  c.lineWidth = 8;
  c.beginPath();
  c.moveTo(60, 121);
  c.quadraticCurveTo(145, 158, 244, 121);
  c.stroke();
  const colors = ['#ef4444', '#fde047', '#60a5fa', '#4ade80'];
  for (let i = 0; i < 10; i++) {
    c.fillStyle = colors[i % colors.length];
    c.beginPath();
    c.arc(68 + i * 18, 126 + Math.sin(i / 9 * Math.PI) * 17, 2.5, 0, Math.PI * 2);
    c.fill();
  }
}

function drawFinaleSofa(c) {
  // A warm, inviting sofa stays low in the scene so it never hides the tree.
  c.fillStyle = '#163b46';
  c.beginPath();
  c.roundRect(265, 260, 232, 76, 20);
  c.fill();
  c.fillStyle = '#2b6970';
  c.beginPath();
  c.roundRect(281, 233, 202, 78, 20);
  c.fill();
  c.fillStyle = '#e8b864';
  c.beginPath();
  c.roundRect(313, 249, 54, 43, 12);
  c.roundRect(391, 249, 54, 43, 12);
  c.fill();
  c.fillStyle = '#b4534d';
  c.beginPath();
  c.roundRect(355, 250, 52, 42, 12);
  c.fill();
  c.fillStyle = '#134e4a';
  c.fillRect(285, 323, 14, 18);
  c.fillRect(464, 323, 14, 18);
}

function drawFinaleInterior(c, time, sequence) {
  const wall = c.createLinearGradient(0, 0, 0, 340);
  wall.addColorStop(0, '#eac9a7');
  wall.addColorStop(1, '#bd8c72');
  c.fillStyle = wall;
  c.fillRect(0, 0, VICTORY_SCENE.width, VICTORY_SCENE.height);
  c.fillStyle = '#f3dfc3';
  c.fillRect(0, 0, VICTORY_SCENE.width, 34);
  c.fillStyle = '#9f5846';
  c.fillRect(0, 326, VICTORY_SCENE.width, 14);

  // Wooden floorboards and a soft rug under the tree.
  const floor = c.createLinearGradient(0, 340, 0, 420);
  floor.addColorStop(0, '#91583b');
  floor.addColorStop(1, '#603a31');
  c.fillStyle = floor;
  c.fillRect(0, 340, VICTORY_SCENE.width, 80);
  c.strokeStyle = 'rgba(255, 220, 180, 0.22)';
  c.lineWidth = 2;
  for (let y = 355; y < 420; y += 20) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(VICTORY_SCENE.width, y);
    c.stroke();
  }
  for (let x = 0; x < VICTORY_SCENE.width; x += 130) {
    c.beginPath();
    c.moveTo(x + ((Math.floor(x / 130) % 2) * 55), 340);
    c.lineTo(x + ((Math.floor(x / 130) % 2) * 55), 420);
    c.stroke();
  }

  drawFinaleWindow(c, time);
  drawFinaleFireplace(c, time);

  // A tiny picture, a candle and a house plant make the room feel occupied.
  c.fillStyle = '#6b3f42';
  c.fillRect(620, 89, 98, 70);
  c.fillStyle = '#dbeafe';
  c.fillRect(627, 96, 84, 56);
  c.fillStyle = '#0f766e';
  c.beginPath();
  c.moveTo(632, 146);
  c.lineTo(653, 113);
  c.lineTo(674, 146);
  c.closePath();
  c.fill();
  c.fillStyle = '#facc15';
  c.beginPath();
  c.arc(695, 106, 7, 0, Math.PI * 2);
  c.fill();

  drawFinaleSofa(c);

  // Low table with cocoa, cinnamon buns and a folded blanket.
  c.fillStyle = '#754332';
  c.fillRect(500, 300, 94, 12);
  c.fillRect(510, 312, 7, 29);
  c.fillRect(578, 312, 7, 29);
  c.fillStyle = '#f8fafc';
  c.fillRect(526, 284, 14, 17);
  c.fillStyle = '#a16207';
  c.fillRect(529, 288, 8, 7);
  c.fillStyle = '#b45309';
  c.beginPath();
  c.arc(564, 295, 7, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#fde68a';
  c.beginPath();
  c.arc(564, 295, 3, 0, Math.PI * 2);
  c.fill();

  // A circular rug anchors the tree once it settles in its new home.
  c.fillStyle = 'rgba(190, 87, 67, 0.48)';
  c.beginPath();
  c.ellipse(759, 356, 196, 28, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(255, 224, 189, 0.62)';
  c.lineWidth = 2;
  c.beginPath();
  c.ellipse(759, 356, 178, 19, 0, 0, Math.PI * 2);
  c.stroke();

  // The pal settles by the tree once inside. It stays purely decorative here
  // too, just as it is on the street and in the wardrobe preview.
  drawCompanion(c, {
    x: 622, y: 350, dir: 1, step: time * 4, time,
    moving: time < VICTORY_SCENE.treeSettleEnd
  }, getCompanionSkin().render);

  // Let the room settle into view before the tree is carefully stood upright.
  const treeStart = 5.03;
  if (time < treeStart) return;

  // Ornament sack and a few wrapped gifts beside the tree.
  const settle = victoryEase((time - treeStart) / (VICTORY_SCENE.treeSettleEnd - treeStart));
  const treeScale = 0.78 + 0.22 * settle;
  const treeCenterX = 758;
  const treeBaseY = 338;
  const treeWidth = 255;
  const treeHeight = 322;
  const treeLeft = treeCenterX - (treeWidth * treeScale) / 2;
  const treeTop = treeBaseY - treeHeight * treeScale;
  const baubleCount = sequence.baubles.length;
  const ornamentElapsed = time >= VICTORY_SCENE.ornamentsStart
    ? time - VICTORY_SCENE.ornamentsStart
    : -1;
  const launchInterval = baubleCount > 1 ? VICTORY_SCENE.ornamentLaunchSpan / (baubleCount - 1) : 0;
  let placedCount = 0;
  const flying = [];

  for (let i = 0; i < baubleCount; i++) {
    const sinceLaunch = ornamentElapsed - i * launchInterval;
    if (sinceLaunch < 0) break;
    if (sinceLaunch >= VICTORY_SCENE.ornamentFlight) {
      placedCount = i + 1;
      continue;
    }
    const ornament = getVictoryOrnamentPosition(i, sequence.fullness, baubleCount);
    const travel = victoryEase(sinceLaunch / VICTORY_SCENE.ornamentFlight);
    const startX = 596;
    const startY = 315;
    const targetX = treeLeft + ornament.x * (treeWidth / 230) * treeScale;
    const targetY = treeTop + ornament.y * (treeHeight / 290) * treeScale;
    const arc = Math.sin(travel * Math.PI) * 32;
    flying.push({
      x: victoryLerp(startX, targetX, travel),
      y: victoryLerp(startY, targetY, travel) - arc,
      color: sequence.baubles[i],
      radius: ornament.radius * (0.65 + 0.35 * travel)
    });
  }

  // Gifts are drawn before the tree so the stand lands naturally in the room.
  const drawGift = (x, y, width, height, color) => {
    c.fillStyle = color;
    c.fillRect(x, y, width, height);
    c.fillStyle = '#fde68a';
    c.fillRect(x + width * 0.44, y, width * 0.12, height);
    c.fillRect(x, y + height * 0.42, width, height * 0.14);
    c.beginPath();
    c.arc(x + width * 0.5 - 4, y - 2, 4, 0, Math.PI * 2);
    c.arc(x + width * 0.5 + 4, y - 2, 4, 0, Math.PI * 2);
    c.fill();
  };
  drawGift(820, 314, 36, 25, '#b91c1c');
  drawGift(854, 321, 28, 18, '#0f766e');
  if (time >= VICTORY_SCENE.roomRevealEnd) {
    c.fillStyle = '#7f1d1d';
    c.beginPath();
    c.ellipse(592, 329, 16, 18, -0.1, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#fde68a';
    c.beginPath();
    c.arc(586, 325, 3.1, 0, Math.PI * 2);
    c.arc(598, 331, 2.5, 0, Math.PI * 2);
    c.fill();
  }

  c.save();
  c.translate(treeCenterX, treeBaseY);
  c.rotate((1 - settle) * -0.22);
  c.scale(treeScale, treeScale);
  drawVictoryTree(c, {
    x: -treeWidth / 2,
    y: -treeHeight,
    width: treeWidth,
    height: treeHeight
  }, sequence.fullness, sequence.baubles, sequence.hasGoldenStar, {
    ornamentCount: placedCount,
    lightsOn: sequence.lightsOn,
    lightTime: time
  });
  c.restore();

  for (const ornament of flying) {
    drawBauble(c, ornament.x, ornament.y, ornament.radius, ornament.color);
  }

  // Soft firelit vignette and a few drifting indoor sparkles after the lights turn on.
  const warmOverlay = c.createRadialGradient(759, 210, 60, 759, 210, 410);
  warmOverlay.addColorStop(0, sequence.lightsOn ? 'rgba(255, 226, 153, 0.05)' : 'rgba(255, 226, 153, 0)');
  warmOverlay.addColorStop(1, 'rgba(255, 226, 153, 0)');
  c.fillStyle = warmOverlay;
  c.fillRect(390, 0, 570, 420);
  if (sequence.lightsOn) {
    for (let i = 0; i < 12; i++) {
      const x = 615 + ((i * 83 + time * 15) % 295);
      const y = 70 + ((i * 59 + time * 7) % 250);
      c.globalAlpha = 0.5 + (Math.sin(time * 6 + i) + 1) * 0.22;
      c.fillStyle = '#fef3c7';
      c.beginPath();
      c.arc(x, y, 1.4, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
  }
}

function renderVictorySequence() {
  if (!victorySequence || victorySequence.resultsShown || gameState !== 'VICTORY') return;
  const sceneCanvas = document.getElementById('finaleCanvas');
  if (!sceneCanvas) return;
  const c = sceneCanvas.getContext('2d');
  if (!c) return;

  const scaleX = sceneCanvas.width / VICTORY_SCENE.width;
  const scaleY = sceneCanvas.height / VICTORY_SCENE.height;
  c.setTransform(scaleX, 0, 0, scaleY, 0, 0);
  c.clearRect(0, 0, VICTORY_SCENE.width, VICTORY_SCENE.height);

  const time = victorySequence.time;
  const roomReveal = victoryEase((time - 4.02) / (VICTORY_SCENE.roomRevealEnd - 4.02));
  if (roomReveal < 1) {
    c.save();
    c.globalAlpha = 1 - roomReveal;
    drawFinaleExterior(c, time, victorySequence);
    c.restore();
  }
  if (roomReveal > 0) {
    c.save();
    c.globalAlpha = roomReveal;
    drawFinaleInterior(c, time, victorySequence);
    c.restore();
  }
}

// Leaving the victory screen for the main menu tears the vignette down so its
// animation loop stops and nothing draws over the title screen.
function stopVictorySequence() {
  victorySequence = null;
  const stage = document.getElementById('finaleStage');
  const results = document.getElementById('victoryResults');
  if (stage) stage.classList.add('hidden');
  if (results) results.classList.add('hidden');
}

document.getElementById('skipFinaleBtn')?.addEventListener('click', revealVictoryResults);
