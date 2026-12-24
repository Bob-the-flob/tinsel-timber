// 1H. FEATS — one-time goals that give every run something extra to chase.
// ----------------------------------------------------------------------------
// A feat is a single, plainly worded challenge ("bring the tree home without
// taking a hit") checked at the moment a run ends. The first time a run clears
// one, its baubles go straight into the wardrobe jar and the feat is ticked
// off for good; after that it is just a reminder of a route worth trying
// again. Because each feat pays exactly once, replaying the same route to
// farm it earns nothing — the variety has to come from playing differently,
// which is the point. Custom challenges bank nothing and set no records
// (see progress.js), so they earn no feats either. Names and descriptions
// live in i18n.js (feats.<id>.name / .text); ids are saved on this device, so
// never rename or reuse one. Rewards are baubles for the jar, never score
// points, so feats can never change a run's score or best-score standing.
const FEAT_DEFINITIONS = Object.freeze([
  { id: 'homeSafe', icon: '🌲', reward: 10, outcome: 'victory' },
  { id: 'bauble60', icon: '🔮', reward: 15, outcome: 'victory' },
  { id: 'streak10', icon: '✨', reward: 15, outcome: 'victory' },
  { id: 'untouched', icon: '🛡️', reward: 25, outcome: 'victory' },
  { id: 'nightOwl', icon: '🌙', reward: 20, outcome: 'victory' },
  { id: 'goldenStar', icon: '⭐', reward: 30, outcome: 'victory' },
  { id: 'bank40', icon: '💪', reward: 10, outcome: 'gameover' }
].map(Object.freeze));
const FEAT_BY_ID = Object.freeze(Object.assign(Object.create(null),
  Object.fromEntries(FEAT_DEFINITIONS.map(feat => [feat.id, feat]))));

const FEATS_STORAGE_KEY = 'ttFeatsV1';

function readFeatsEarned() {
  try {
    const saved = JSON.parse(readSaved(FEATS_STORAGE_KEY));
    if (!Array.isArray(saved)) return [];
    return saved.filter((id, i) => FEAT_BY_ID[id] && saved.indexOf(id) === i);
  } catch (error) {
    return [];
  }
}

let featsEarned = readFeatsEarned(); // feat ids already paid out, this device
let lastFeatAwards = [];             // [{ id, reward }] earned by the last finished run

function writeFeatsEarned() {
  writeSaved(FEATS_STORAGE_KEY, JSON.stringify(featsEarned));
}

// "🌲 Safe & sound"
function featLabel(id) {
  return `${FEAT_BY_ID[id].icon} ${tr(`feats.${id}.name`)}`;
}

function featQualifies(id, outcome, isPerfect) {
  if (FEAT_BY_ID[id].outcome !== outcome) return false;
  switch (id) {
    case 'homeSafe': return player.treeFullness >= 80;
    case 'bauble60': return player.collectedBaubles.length >= 60;
    case 'streak10': return (player.maxBaubleCombo || 0) >= 10;
    case 'untouched': return (player.hitsTaken || 0) === 0;
    case 'nightOwl': return currentDifficulty.name === 'Nightmare' || currentDifficulty.name === 'Helpless';
    case 'goldenStar': return Boolean(isPerfect);
    case 'bank40': return player.collectedBaubles.length >= 40;
    default: return false;
  }
}

// Called once from triggerVictory / triggerGameOver, before the end screen's
// jar total is read, so the reward is already in the jar it reports. Returns
// the feats this run earned (also kept in lastFeatAwards for the end screens,
// which re-render them when the language changes).
function evaluateFeats(outcome, isPerfect = false) {
  lastFeatAwards = [];
  if (activeCustom) return lastFeatAwards;
  for (const feat of FEAT_DEFINITIONS) {
    if (featsEarned.includes(feat.id) || !featQualifies(feat.id, outcome, isPerfect)) continue;
    featsEarned.push(feat.id);
    cosmeticsStore.credit(feat.reward);
    lastFeatAwards.push({ id: feat.id, reward: feat.reward });
  }
  if (lastFeatAwards.length) {
    writeFeatsEarned();
    refreshFeatsButton();
  }
  return lastFeatAwards;
}

// The "🏅 Feat earned: …" line(s) on an end screen; hidden when the run
// earned none.
function renderFeatAwards(elementId) {
  const el = document.getElementById(elementId);
  if (!el) return;
  el.textContent = lastFeatAwards
    .map(award => tr('feats.earned', { name: featLabel(award.id), reward: award.reward }))
    .join('\n');
  el.classList.toggle('hidden', lastFeatAwards.length === 0);
}

function refreshFeatsButton() {
  const btn = document.getElementById('featsBtn');
  if (btn) btn.textContent = tr('start.featsBtn', { done: featsEarned.length, total: FEAT_DEFINITIONS.length });
}

function renderFeatsScreen() {
  document.getElementById('featsTitle').textContent = tr('feats.title');
  document.getElementById('featsHint').textContent = tr('feats.hint');
  document.getElementById('featsCloseBtn').textContent = tr('feats.closeBtn');
  for (const { id, reward } of FEAT_DEFINITIONS) {
    document.getElementById(`featName-${id}`).textContent = featLabel(id);
    document.getElementById(`featText-${id}`).textContent = tr(`feats.${id}.text`);
    document.getElementById(`featState-${id}`).textContent = featsEarned.includes(id)
      ? tr('feats.done')
      : tr('feats.reward', { reward });
  }
}

function isFeatsOpen() {
  return !document.getElementById('featsOverlay').classList.contains('hidden');
}

function openFeatsScreen() {
  renderFeatsScreen();
  showMenuScreen('featsOverlay', 'featsHint', 'featsTitle');
}

function closeFeatsScreen() {
  hideMenuScreen('featsOverlay', 'featsBtn');
}

document.getElementById('featsBtn').addEventListener('click', openFeatsScreen);
document.getElementById('featsCloseBtn').addEventListener('click', closeFeatsScreen);
refreshFeatsButton();
