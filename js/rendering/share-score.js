// Victory score sharing: a copyable challenge plus a downloadable/native-shareable
// card rendered from the same equipped cosmetics and final run data as the results.
function getVictoryShareData() {
  const score = gameLogic.calculateScore({
    treeFullness: player.treeFullness,
    collectedBaubleCount: player.collectedBaubles.length,
    totalBaubleCount: baubles.length,
    timeBonus: player.timeBonus,
    bonusPoints: player.bonusPoints,
    comboPoints: player.baubleComboPoints
  });
  const isSeeded = runMode === 'seeded';
  const seedLabel = isSeeded ? activeSeed : tr('share.campaign');
  const shareUrl = (() => {
    try {
      const url = new URL(window.location.href);
      url.hash = '';
      return url.toString();
    } catch (error) {
      return typeof window !== 'undefined' && window.location ? window.location.href : '';
    }
  })();
  const challenge = isSeeded
    ? tr('share.challengeSeed', { seed: activeSeed })
    : tr('share.challengeCampaign');
  const text = [
    tr('share.intro'),
    `${tr('share.score')}: ${formatScore(score.total)}`,
    `${tr('share.difficulty')}: ${getDifficultyName(currentDifficulty)}`,
    `${tr('share.seed')}: ${seedLabel}`,
    `${tr('share.baubles')}: ${player.collectedBaubles.length}/${baubles.length}`,
    `${tr('share.star')}: ${score.isPerfect ? tr('share.starYes') : tr('share.starNo')}`,
    '',
    challenge,
    shareUrl
  ].join('\n');
  return {
    score,
    text,
    shareUrl,
    seedLabel,
    difficulty: getDifficultyName(currentDifficulty),
    scoreLabel: formatScore(score.total),
    baubleCount: player.collectedBaubles.length,
    baubleTotal: baubles.length,
    fullness: player.treeFullness,
    collectedBaubles: player.collectedBaubles.slice(),
    hasGoldenStar: score.isPerfect,
    isSeeded
  };
}

function refreshVictoryShareUi() {
  const labels = [
    ['shareScoreBtn', 'share.shareBtn'],
    ['copyScoreTextBtn', 'share.copyBtn'],
    ['shareScoreImageBtn', 'share.imageBtn']
  ];
  for (const [id, key] of labels) {
    const button = document.getElementById(id);
    if (button) button.textContent = tr(key);
  }
  const status = document.getElementById('shareScoreStatus');
  if (status) status.textContent = '';
}

function setVictoryShareStatus(key) {
  const status = document.getElementById('shareScoreStatus');
  if (status) status.textContent = tr(key);
}

async function copyVictoryShareText() {
  const data = getVictoryShareData();
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(data.text);
    } else {
      const input = document.createElement('textarea');
      input.value = data.text;
      input.setAttribute('readonly', '');
      input.style.position = 'fixed';
      input.style.opacity = '0';
      document.body.appendChild(input);
      input.select();
      const copied = document.execCommand('copy');
      input.remove();
      if (!copied) throw new Error('Clipboard copy was not available');
    }
    setVictoryShareStatus('share.copied');
  } catch (error) {
    setVictoryShareStatus('share.copyFailed');
  }
}

function drawShareCarrier(c, centerX, footY, carrierIndex) {
  const style = getCarrierStyle(carrierIndex);
  const outfit = Cosmetics.getOutfit(cosmeticsStore.getEquipped().outfit);
  const facing = carrierIndex === 0 ? 1 : -1;
  const pose = {
    facing,
    scarfColor: style.scarf,
    gloveColor: style.glove,
    crouch: 0,
    frontHand: { x: 8, y: 8 },
    backHand: { x: 4, y: 10 },
    expression: 'normal'
  };
  c.save();
  c.translate(centerX, footY);
  c.scale(3.2, 3.2);
  drawCarrierCharacter(c, 0, 0, style.jacket, style.trim, 0, false, pose, outfit);
  c.restore();
}

function createVictoryShareCanvas(data) {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 875;
  const c = canvas.getContext('2d');
  if (!c) throw new Error('Canvas is not supported');

  const background = c.createLinearGradient(0, 0, canvas.width, canvas.height);
  background.addColorStop(0, '#14213a');
  background.addColorStop(0.55, '#263858');
  background.addColorStop(1, '#101827');
  c.fillStyle = background;
  c.fillRect(0, 0, canvas.width, canvas.height);

  // A softly lit, snowy backdrop frames the final tree and its two actual carriers.
  const glow = c.createRadialGradient(600, 415, 40, 600, 415, 530);
  glow.addColorStop(0, 'rgba(253, 224, 71, 0.13)');
  glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
  c.fillStyle = glow;
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = 'rgba(255, 255, 255, 0.55)';
  for (let i = 0; i < 90; i++) {
    const x = (i * 173 + 37) % canvas.width;
    const y = 135 + ((i * 97 + 19) % 560);
    c.beginPath();
    c.arc(x, y, i % 5 === 0 ? 2 : 1.2, 0, Math.PI * 2);
    c.fill();
  }

  c.textAlign = 'center';
  c.fillStyle = '#fef3c7';
  c.font = '900 38px system-ui, sans-serif';
  c.fillText(tr('share.cardTitle'), 600, 59);
  c.fillStyle = '#fde047';
  c.font = '900 62px system-ui, sans-serif';
  c.fillText(`${tr('share.score')}: ${data.scoreLabel}`, 600, 130);
  c.fillStyle = '#e2e8f0';
  c.font = '700 23px system-ui, sans-serif';
  c.fillText(`${tr('share.difficulty')}: ${data.difficulty}   ·   ${tr('share.seed')}: ${data.seedLabel}`, 600, 174, 1100);

  // Reuse the game's final-tree renderer, including fullness, each bauble's
  // collected colour, equipped tree variety and the perfect-run golden star.
  drawVictoryTree(c, { x: 440, y: 205, width: 320, height: 405 }, data.fullness,
    data.collectedBaubles, data.hasGoldenStar, { lightsOn: true, lightTime: 0 });
  drawShareCarrier(c, 292, 625, 0);
  drawShareCarrier(c, 908, 625, 1);

  c.fillStyle = 'rgba(15, 23, 42, 0.9)';
  c.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  c.lineWidth = 2;
  c.beginPath();
  c.roundRect(64, 674, 1072, 170, 20);
  c.fill();
  c.stroke();
  c.fillStyle = '#f8fafc';
  c.font = '800 24px system-ui, sans-serif';
  c.fillText(`${tr('share.baubles')}: ${data.baubleCount}/${data.baubleTotal}`, 330, 713);
  c.fillText(`${tr('share.star')}: ${data.hasGoldenStar ? tr('share.starYes') : tr('share.starNo')}`, 850, 713);

  const equipped = cosmeticsStore.getEquipped();
  const outfitName = getCosmeticName(equipped.outfit);
  const treeName = getCosmeticName(equipped.tree);
  c.fillStyle = '#cbd5e1';
  c.font = '600 17px system-ui, sans-serif';
  c.fillText(`${tr('share.outfit')}: ${outfitName}   ·   ${tr('share.tree')}: ${treeName}`, 600, 746, 1020);
  c.fillStyle = '#cbd5e1';
  c.font = '600 14px system-ui, sans-serif';
  c.fillText(`${tr('share.link')}: ${data.shareUrl}`, 600, 777, 1020);
  c.fillStyle = '#fde047';
  c.font = '800 16px system-ui, sans-serif';
  c.fillText(tr(data.isSeeded ? 'share.cardFooterSeed' : 'share.cardFooterCampaign'), 600, 820, 1020);
  return canvas;
}

function canvasToPngBlob(canvas) {
  return new Promise((resolve, reject) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Could not export the image')), 'image/png');
      return;
    }
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const binary = atob(dataUrl.split(',')[1]);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      resolve(new Blob([bytes], { type: 'image/png' }));
    } catch (error) {
      reject(error);
    }
  });
}

async function shareVictoryImage() {
  try {
    const data = getVictoryShareData();
    const canvas = createVictoryShareCanvas(data);
    const blob = await canvasToPngBlob(canvas);
    const file = typeof File === 'function'
      ? new File([blob], 'tinsel-timber-score.png', { type: 'image/png' })
      : null;
    if (file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        title: tr('share.cardTitle'),
        text: data.text,
        files: [file]
      });
      setVictoryShareStatus('share.shared');
      return;
    }

    const link = document.createElement('a');
    link.download = 'tinsel-timber-score.png';
    link.href = URL.createObjectURL(blob);
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    setVictoryShareStatus('share.downloaded');
  } catch (error) {
    if (error && error.name === 'AbortError') return;
    setVictoryShareStatus('share.imageFailed');
  }
}

async function shareVictoryScore() {
  const data = getVictoryShareData();
  if (navigator.share) {
    try {
      await navigator.share({ title: tr('share.cardTitle'), text: data.text });
      setVictoryShareStatus('share.shared');
      return;
    } catch (error) {
      if (error && error.name === 'AbortError') return;
    }
  }
  await copyVictoryShareText();
}

document.getElementById('shareScoreBtn')?.addEventListener('click', shareVictoryScore);
document.getElementById('copyScoreTextBtn')?.addEventListener('click', copyVictoryShareText);
document.getElementById('shareScoreImageBtn')?.addEventListener('click', shareVictoryImage);
