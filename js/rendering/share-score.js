// Victory score sharing: a copyable challenge plus a downloadable/native-shareable
// card rendered from the same equipped cosmetics and final run data as the results.
function getVictoryShareData() {
  const score = calculateRunScore();
  const isSeeded = runMode === 'seeded';
  const isDaily = isSeeded && Boolean(activeDailyDate);
  // The daily challenge shares as "20/12/2026 daily challenge" so the card
  // names the day rather than only the raw seed.
  const routeLabel = isSeeded
    ? (isDaily ? tr('share.dailySeed', { date: activeDailyDate }) : activeSeed)
    : isRemixRun() ? tr('share.remixSeed', { seed: activeSeed })
      : tr('share.campaign');
  const seedLabel = activeCustom ? tr('share.custom', { run: routeLabel }) : routeLabel;
  const effects = activeEffects.map(effectLabel).join(' · ');
  const shareUrl = buildRunShareUrl(score.total);
  const challenge = activeCustom ? tr('share.challengeCustom')
    : isRemixRun() ? tr('share.challengeRemix', { seed: activeSeed })
      : isSeeded
        ? (isDaily
          ? tr('share.challengeDaily', { seed: seedLabel })
          : tr('share.challengeSeed', { seed: activeSeed }))
        : tr('share.challengeCampaign');
  const text = [
    tr('share.intro'),
    `${tr('share.score')}: ${formatScore(score.total)}`,
    `${tr('share.difficulty')}: ${getDifficultyName(currentDifficulty)}`,
    `${tr('share.seed')}: ${seedLabel}`,
    ...(effects ? [`${tr('share.effects')}: ${effects}`] : []),
    `${tr('share.baubles')}: ${player.collectedBaubles.length}/${baubles.length}`,
    `${tr('share.star')}: ${score.isPerfect ? tr('share.starYes') : tr('share.starNo')}`,
    `${tr('share.companion')}: ${getCosmeticName(getCompanionSkin())}`,
    '',
    challenge,
    shareUrl
  ].join('\n');
  return {
    score,
    text,
    shareUrl,
    seedLabel,
    effects,
    isCustom: activeCustom,
    difficulty: getDifficultyName(currentDifficulty),
    scoreLabel: formatScore(score.total),
    baubleCount: player.collectedBaubles.length,
    baubleTotal: baubles.length,
    fullness: player.treeFullness,
    collectedBaubles: player.collectedBaubles.slice(),
    hasGoldenStar: score.isPerfect,
    isSeeded,
    isDaily
  };
}

function refreshVictoryShareUi() {
  const labels = [
    ['shareScoreBtn', 'share.shareBtn'],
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
  canvas.height = 1000;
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
  // collected colour, equipped tree variety and the perfect-run golden topper.
  drawVictoryTree(c, { x: 440, y: 205, width: 320, height: 405 }, data.fullness,
    data.collectedBaubles, data.hasGoldenStar, { lightsOn: true, lightTime: 0 });
  drawShareCarrier(c, 292, 625, 0);
  drawShareCarrier(c, 908, 625, 1);
  // The score portrait includes the actual pet from the run, not a hostile dog.
  c.save();
  c.translate(155, 625);
  c.scale(2, 2);
  drawCompanion(c, { x: 0, y: 0, dir: 1, step: 0, time: 0, moving: false }, getCompanionSkin().render);
  c.restore();

  c.fillStyle = 'rgba(15, 23, 42, 0.9)';
  c.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  c.lineWidth = 2;
  c.beginPath();
  c.roundRect(64, 670, 1072, 302, 20);
  c.fill();
  c.stroke();

  // An image cannot hold a tappable link, so the QR code carries it instead.
  // It keeps working when an app drops the text sent along with the picture.
  const hasQr = drawQrCode(c, data.shareUrl, 872, 686, 245);
  const textX = hasQr ? 468 : 600;
  const textWidth = hasQr ? 760 : 1020;
  if (hasQr) {
    c.fillStyle = '#f8fafc';
    c.font = '800 17px system-ui, sans-serif';
    c.fillText(tr('share.scan'), 994, 956, 250);
  }
  c.fillStyle = '#f8fafc';
  c.font = '800 24px system-ui, sans-serif';
  c.fillText(`${tr('share.baubles')}: ${data.baubleCount}/${data.baubleTotal}`, textX - 190, 724, 360);
  c.fillText(`${tr('share.star')}: ${data.hasGoldenStar ? tr('share.starYes') : tr('share.starNo')}`, textX + 190, 724, 360);

  const equipped = cosmeticsStore.getEquipped();
  const outfitName = getCosmeticName(Cosmetics.getOutfit(equipped.outfit));
  const treeName = getCosmeticName(Cosmetics.getTree(equipped.tree));
  const companionName = getCosmeticName(getCompanionSkin());
  c.fillStyle = '#cbd5e1';
  c.font = '600 19px system-ui, sans-serif';
  c.fillText(`${tr('share.outfit')}: ${outfitName}`, textX, 770, textWidth);
  c.fillText(`${tr('share.tree')}: ${treeName}`, textX, 800, textWidth);
  c.fillText(`${tr('share.companion')}: ${companionName}`, textX, 830, textWidth);
  if (data.effects) {
    c.fillStyle = '#7dd3fc';
    c.font = '800 19px system-ui, sans-serif';
    c.fillText(`${tr('share.effects')}: ${data.effects}`, textX, 860, textWidth);
  }
  c.fillStyle = '#fde047';
  c.font = '800 19px system-ui, sans-serif';
  const footerKey = data.isCustom
    ? 'share.cardFooterCustom'
    : data.isDaily ? 'share.cardFooterDaily' : data.isSeeded ? 'share.cardFooterSeed' : 'share.cardFooterCampaign';
  c.fillText(tr(footerKey), textX, data.effects ? 896 : 884, textWidth);
  c.fillStyle = '#cbd5e1';
  c.font = '600 14px system-ui, sans-serif';
  c.fillText(`${tr('share.link')}: ${data.shareUrl}`, textX, 926, textWidth);
  return canvas;
}

function canvasToPngBlob(canvas) {
  // Convert synchronously so the native share call can still use the click's
  // transient user activation (some mobile browsers reject delayed share calls).
  const dataUrl = canvas.toDataURL('image/png');
  const binary = atob(dataUrl.split(',')[1]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: 'image/png' });
}

async function shareVictoryImage() {
  try {
    const data = getVictoryShareData();
    const canvas = createVictoryShareCanvas(data);
    const blob = canvasToPngBlob(canvas);
    const file = typeof File === 'function'
      ? new File([blob], 'tinsel-timber-score.png', { type: 'image/png' })
      : null;
    const canTryNativeShare = file && typeof navigator.share === 'function'
      && (typeof navigator.canShare !== 'function' || navigator.canShare({ files: [file] }));

    if (canTryNativeShare) {
      try {
        // Call share before the first await so the device share sheet opens from
        // this tap wherever the browser supports sharing image files.
        const shareRequest = navigator.share({
          title: tr('share.cardTitle'),
          text: data.text,
          files: [file]
        });
        await shareRequest;
        setVictoryShareStatus('share.shared');
        return;
      } catch (error) {
        if (error && error.name === 'AbortError') return;
        // Unsupported file sharing falls through to a normal PNG download.
      }
    }

    const link = document.createElement('a');
    link.download = 'tinsel-timber-score.png';
    link.href = URL.createObjectURL(blob);
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    setVictoryShareStatus('share.downloaded');
  } catch (error) {
    setVictoryShareStatus('share.imageFailed');
  }
}

async function shareVictoryScore() {
  const data = getVictoryShareData();
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: tr('share.cardTitle'), text: data.text });
      setVictoryShareStatus('share.shared');
      return;
    } catch (error) {
      if (error && error.name === 'AbortError') return;
    }
  }
  // Browsers without a share sheet (mostly desktop) still need a way to get the link.
  try {
    await navigator.clipboard.writeText(data.text);
    setVictoryShareStatus('share.copied');
  } catch (error) {
    setVictoryShareStatus('share.unsupported');
  }
}

document.getElementById('shareScoreBtn')?.addEventListener('click', shareVictoryScore);
document.getElementById('shareScoreImageBtn')?.addEventListener('click', shareVictoryImage);
