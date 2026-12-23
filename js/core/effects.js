// 1B. RUN EFFECTS — one rule change per daily challenge, up to five in a custom one.
// ----------------------------------------------------------------------------
// Names and descriptions live in i18n.js (I18N_EFFECTS); the rules themselves are
// applied where they belong (physics in update.js, pickups in generation.js, …)
// by asking hasEffect(). Ids travel in shared links, so never rename or reuse one.
//   help      gives the player something, so Midnight cancels it in the daily
//   opposite  the effect it cannot be combined with
const RUN_EFFECTS = Object.freeze([
  { id: 'lowgrav', icon: '🚀', section: 'movement', opposite: 'heavy' },
  { id: 'heavy', icon: '🏋️', section: 'movement', opposite: 'lowgrav' },
  { id: 'espresso', icon: '⚡', section: 'movement', opposite: 'boots' },
  { id: 'boots', icon: '🥾', section: 'movement', opposite: 'espresso' },
  { id: 'spring', icon: '🐇', section: 'movement' },
  { id: 'ice', icon: '⛸️', section: 'movement' },
  { id: 'norest', icon: '💪', section: 'movement', opposite: 'tired' },
  { id: 'tired', icon: '😴', section: 'movement', opposite: 'norest' },
  { id: 'swap', icon: '🔀', section: 'movement' },
  { id: 'canes', icon: '🍬', section: 'pickups', help: true },
  { id: 'cocoafest', icon: '☕', section: 'pickups', help: true, opposite: 'cocoaless' },
  { id: 'cocoaless', icon: '🥛', section: 'pickups', help: true, opposite: 'cocoafest' },
  { id: 'stars', icon: '🌟', section: 'pickups', help: true },
  { id: 'present', icon: '🎁', section: 'pickups', help: true },
  { id: 'golden', icon: '🏅', section: 'pickups' },
  { id: 'magnet', icon: '🧲', section: 'pickups' },
  { id: 'shortstreak', icon: '⏱️', section: 'pickups' },
  { id: 'dry', icon: '🍂', section: 'tree' },
  { id: 'needles', icon: '🍃', section: 'tree', opposite: 'evergreen' },
  { id: 'evergreen', icon: '🌱', section: 'tree', help: true, opposite: 'needles' },
  { id: 'giant', icon: '🌲', section: 'tree' },
  { id: 'glass', icon: '💎', section: 'tree' },
  { id: 'fast', icon: '🏃', section: 'street', opposite: 'sleepy' },
  { id: 'sleepy', icon: '🐌', section: 'street', opposite: 'fast' },
  { id: 'dogs', icon: '🐕', section: 'street' },
  { id: 'crowds', icon: '👥', section: 'street' },
  { id: 'rush', icon: '🚗', section: 'street' },
  { id: 'wardenoff', icon: '🏖️', section: 'street' },
  { id: 'icicles', icon: '🧊', section: 'street' },
  { id: 'roadworks', icon: '🚧', section: 'street' },
  { id: 'frenzy', icon: '🎪', section: 'route' },
  { id: 'reindeer', icon: '🦌', section: 'route' },
  { id: 'wind', icon: '💨', section: 'route' },
  { id: 'onebiome', icon: '📍', section: 'route' },
  { id: 'sprint', icon: '🏁', section: 'route', opposite: 'marathon' },
  { id: 'marathon', icon: '🛣️', section: 'route', opposite: 'sprint' },
  { id: 'powercut', icon: '🔦', section: 'route' },
  { id: 'hidden', icon: '🙈', section: 'route' }
].map(Object.freeze));
// No prototype, so an id from a link can never match a built-in such as "constructor".
const RUN_EFFECT_BY_ID = Object.freeze(Object.assign(Object.create(null),
  Object.fromEntries(RUN_EFFECTS.map(effect => [effect.id, effect]))));

// The daily challenge's effect, by day of the month. Harder effects sit on even
// days so two never follow each other, even from one month into the next.
// Past days stay playable and their links are out there: once a day has been
// played, its effect must not change. To reshuffle, add a second list with its
// own start date instead of editing this one.
const DAILY_EFFECTS = Object.freeze([
  'lowgrav', 'ice', 'canes', 'dogs', 'norest', 'heavy', 'golden', 'rush',
  'sleepy', 'cocoaless', 'magnet', 'fast', 'onebiome', 'wind', 'cocoafest', 'roadworks',
  'spring', 'tired', 'wardenoff', 'dry', 'evergreen', 'crowds', 'espresso', 'reindeer',
  'present', 'boots', 'shortstreak', 'icicles', 'stars', 'needles', 'frenzy'
]);
const DAILY_EFFECTS_START = Date.UTC(2026, 11, 24); // earlier dailies had no effect

const CUSTOM_EFFECT_LIMIT = 5;

// The current run. A custom run is a campaign or seeded run with chosen effects;
// it never touches records, campaign progress or the bauble jar.
let activeEffects = [];
let activeCustom = false;

// `seed` is the daily seed, DD/MM/YYYY. Returns the day's effect id, or ''.
function dailyEffectId(seed) {
  const [day, month, year] = String(seed).split('/').map(Number);
  return Date.UTC(year, month - 1, day) >= DAILY_EFFECTS_START ? DAILY_EFFECTS[day - 1] : '';
}

// Midnight gives no help, so it wins over helping effects in the daily challenge.
// In a custom challenge the player asked for the effect, so the effect wins.
function isEffectCancelled(id, helpless, custom) {
  return Boolean(RUN_EFFECT_BY_ID[id].help && helpless && !custom);
}

function hasEffect(id) {
  return activeEffects.includes(id) && !isEffectCancelled(id, isHelplessRun(), activeCustom);
}

// A set of effects as written in a link ("dogs.wind"). Links are untrusted, so
// anything a player could not have picked on the custom screen gives null.
function parseEffectList(text) {
  const ids = String(text).split('.');
  const valid = ids.length <= CUSTOM_EFFECT_LIMIT
    && new Set(ids).size === ids.length
    && ids.every(id => RUN_EFFECT_BY_ID[id] && !ids.includes(RUN_EFFECT_BY_ID[id].opposite));
  return valid ? ids : null;
}

// --- Rules read every frame ---
const NEEDLE_DROP_SECONDS = 5;   // Dropping needles: -1% each time
const NEEDLE_GROW_SECONDS = 4;   // Evergreen: +1% each time
const MAGNET_REACH = 210;
const MAGNET_SPEED = 620;        // faster than the carriers can walk away
const POWER_CUT_CLEAR = 170;     // fully lit radius around the carriers
const POWER_CUT_DARK = 360;      // nothing is visible beyond this

function runGravity() {
  return GRAVITY * (hasEffect('lowgrav') ? 0.6 : hasEffect('heavy') ? 1.4 : 1);
}

function runMoveSpeed() {
  return MOVE_SPEED * (hasEffect('espresso') ? 1.3 : hasEffect('boots') ? 0.8 : 1);
}

// Infinity when the carriers never rest.
function runRestInterval() {
  return hasEffect('norest') ? Infinity : hasEffect('tired') ? 6 : REST_INTERVAL;
}

// How fast dogs, people and traffic move.
function streetPace() {
  return hasEffect('fast') ? 1.4 : hasEffect('sleepy') ? 0.6 : 1;
}

function updateNeedleEffects(dt) {
  const growing = hasEffect('evergreen');
  if (!growing && !hasEffect('needles')) return;
  player.needleTimer += dt;
  if (player.needleTimer < (growing ? NEEDLE_GROW_SECONDS : NEEDLE_DROP_SECONDS)) return;
  player.needleTimer = 0;
  if (growing) {
    restoreTree(1, true);
  } else {
    // Losing needles never ends a run by itself; only a hit can do that.
    player.treeFullness = Math.max(1, player.treeFullness - 1);
    spawnParticles(player.x + player.w * 0.5, player.y + player.h * 0.45, 4, '#15803d', 60, true);
  }
}

// Bauble magnet: how far something at (x, y) moves towards the carriers this frame.
function magnetPull(x, y, dt) {
  if (!hasEffect('magnet')) return { x: 0, y: 0 };
  const dx = player.x + player.w * 0.5 - x;
  const dy = player.y + player.h * 0.5 - y;
  const distance = Math.hypot(dx, dy);
  if (distance > MAGNET_REACH || distance < 1) return { x: 0, y: 0 };
  const share = Math.min(1, (MAGNET_SPEED * dt) / distance);
  return { x: dx * share, y: dy * share };
}

// Power cut: everything beyond the carriers' own light goes dark (screen space).
function drawPowerCut(c) {
  const x = player.x + player.w * 0.5 - cameraX;
  const y = player.y + player.h * 0.5;
  const dark = c.createRadialGradient(x, y, POWER_CUT_CLEAR, x, y, POWER_CUT_DARK);
  dark.addColorStop(0, 'rgba(2, 6, 23, 0)');
  dark.addColorStop(1, 'rgba(2, 6, 23, 0.97)');
  c.fillStyle = dark;
  c.fillRect(0, 0, viewWidth, viewHeight);
}

// --- Words ---
// "🐕 Dog day"
function effectLabel(id) {
  return `${RUN_EFFECT_BY_ID[id].icon} ${getEffectText(id).name}`;
}

// "🐕 Dog day: Twice as many dogs.", or a note that Midnight cancels it.
function effectSummary(id, cancelled) {
  return tr('effect.summary', {
    label: effectLabel(id),
    text: cancelled ? tr('effect.cancelled') : getEffectText(id).text
  });
}

function pickedMidnight() {
  return Boolean(gameLogic.getDifficulty(document.getElementById('difficultySelect').value).helpless);
}

// What each effect does, one per line, for a run on the picked difficulty.
function renderEffectList(elementId, ids, custom) {
  const el = document.getElementById(elementId);
  el.classList.toggle('hidden', ids.length === 0);
  el.textContent = ids.map(id => effectSummary(id, isEffectCancelled(id, pickedMidnight(), custom))).join('\n');
}

// The current run's effects in as few words as possible, for the end screens.
function renderRunEffects(elementId) {
  if (activeEffects.length <= 1) {
    renderEffectList(elementId, activeEffects, activeCustom);
    return;
  }
  const el = document.getElementById(elementId);
  el.classList.remove('hidden');
  el.textContent = activeEffects.map(effectLabel).join(' · ');
}

// A line at the top of the screen says what is different when a run starts.
const EFFECT_NOTICE_SECONDS = 6;
let effectNoticeTimer = 0;

function startEffectNotice() {
  effectNoticeTimer = activeEffects.length ? EFFECT_NOTICE_SECONDS : 0;
}

function updateEffectNotice(dt) {
  const el = document.getElementById('effectNotice');
  const visible = effectNoticeTimer > 0 && gameState === 'PLAYING';
  // Only written when it appears, so screen readers announce it once.
  if (visible && !el.classList.contains('is-visible')) renderRunEffects('effectNotice');
  el.classList.toggle('is-visible', visible);
  if (visible) effectNoticeTimer -= dt;
}
