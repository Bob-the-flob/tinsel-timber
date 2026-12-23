// 1C. DAILY CHALLENGE — one shared seeded route per UTC day.
// ----------------------------------------------------------------------------
// The daily challenge reuses the seeded-level system: the seed is today's
// date (DD/MM/YYYY, read in UTC) so everyone gets the same route at the same
// time, and it resets at 00:00 UTC. Each day also has its own effect, chosen by
// the day of the month (effects.js). The date is captured when the run starts
// (activeDailyDate), so a run that crosses midnight still counts for the day
// it began. Finishing the daily route banks a modest one-time-per-day bonus
// in the wardrobe jar — no exclusive reward, so nobody feels pressured to
// log in daily. Completion is tracked in this device's localStorage (with an
// in-memory fallback when storage is blocked), so it works offline and never
// touches the network.
const DAILY_CHALLENGE_BONUS = 10;
const DAILY_CHALLENGE_STORAGE_KEY = 'ttDailyChallengeV1';
let dailyChallengeMemoryDate = '';

// Today's UTC date as the daily seed, e.g. "20/12/2026". The optional `now`
// argument exists so tests can pin the date; the game always uses the real
// clock. Reading the date in UTC keeps the route identical for every player
// worldwide until the 00:00 UTC reset.
function getDailyChallengeSeed(now) {
  // Duck-typed rather than `instanceof Date` so a Date from another realm
  // (the test harness's vm context) is still accepted.
  const date = now && typeof now.getUTCFullYear === 'function' ? now : new Date();
  const day = String(date.getUTCDate()).padStart(2, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${day}/${month}/${date.getUTCFullYear()}`;
}

// The same date as YYYY-MM-DD, for links and saved scores.
function dailyIsoDate(seed) {
  return seed.split('/').reverse().join('-');
}

// Storage is resolved at call time (not at load) so the same code works in
// the browser and in the DOM-free test harness, where tests can swap in a
// working fake storage after boot.
function readDailyChallengeDate() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(DAILY_CHALLENGE_STORAGE_KEY) || '';
    }
  } catch (error) {
    // Storage access can throw in privacy modes; fall through to memory.
  }
  return dailyChallengeMemoryDate;
}

function writeDailyChallengeDate(seed) {
  dailyChallengeMemoryDate = seed;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(DAILY_CHALLENGE_STORAGE_KEY, seed);
    }
  } catch (error) {
    // Keep the in-memory copy so the session still knows the day is done.
  }
}

function isDailyChallengeCompleted(seed) {
  return Boolean(seed) && readDailyChallengeDate() === seed;
}

function markDailyChallengeCompleted(seed) {
  if (!seed) return;
  writeDailyChallengeDate(seed);
}

// Start-screen button: shows today's date, and a tick once the day's bonus
// has been claimed. Replaying is always allowed — only the bonus is once a
// day. The line below it names today's effect. Called on boot, when returning to
// the menu, and when the language or the picked difficulty changes.
function refreshDailyChallengeButton() {
  const seed = getDailyChallengeSeed();
  const done = isDailyChallengeCompleted(seed);
  const btn = document.getElementById('dailyChallengeBtn');
  if (btn) btn.textContent = tr(done ? 'start.dailyBtnDone' : 'start.dailyBtn', { date: seed });
  const effect = dailyEffectId(seed);
  const effectLine = document.getElementById('dailyEffectLine');
  effectLine.classList.toggle('hidden', !effect);
  if (effect) {
    effectLine.textContent = tr('start.dailyEffect', {
      summary: effectSummary(effect, isEffectCancelled(effect, pickedMidnight(), false))
    });
  }
  const hint = document.getElementById('dailyChallengeHint');
  if (hint) hint.textContent = tr('start.dailyHint', { bonus: DAILY_CHALLENGE_BONUS });
}
