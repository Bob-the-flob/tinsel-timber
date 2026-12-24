/* Small, DOM-free rules shared by the game and its Node.js tests. */
(function (root, factory) {
  const logic = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = logic;
  if (root) root.GameLogic = logic;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  // Difficulty keys and internal `name` values are stable identifiers (the
  // seeded/daily layouts, music variants and menu moods key off them); the
  // player-facing names are times of day — Noon, Afternoon, Dusk, Nightfall,
  // Midnight — translated in js/core/i18n.js (`difficultyName.*`).
  // Baseline recovery placed per biome stretch on Easy/Normal/Hard. Nightmare
  // scales these down (never to zero) so mistakes are harder to absorb and
  // recovery is scarcer, without touching bauble counts (score/rewards).
  const BASE_COCOA_PER_SEGMENT = 4;
  const BASE_SHIELD_STARS_PER_SEGMENT = 6;
  const DIFFICULTIES = Object.freeze({
    easy: Object.freeze({ name: 'Easy', damageMultiplier: 0.7, cocoaStandsPerSegment: BASE_COCOA_PER_SEGMENT, shieldStarsPerSegment: BASE_SHIELD_STARS_PER_SEGMENT }),
    normal: Object.freeze({ name: 'Normal', damageMultiplier: 1, cocoaStandsPerSegment: BASE_COCOA_PER_SEGMENT, shieldStarsPerSegment: BASE_SHIELD_STARS_PER_SEGMENT }),
    hard: Object.freeze({ name: 'Hard', damageMultiplier: 1.35, cocoaStandsPerSegment: BASE_COCOA_PER_SEGMENT, shieldStarsPerSegment: BASE_SHIELD_STARS_PER_SEGMENT }),
    // ~1.6x damage (vs Hard's 1.35x) plus half the cocoa stands and half the
    // shield stars per stretch: 2 cocoa and 3 shields instead of 4 and 6.
    nightmare: Object.freeze({ name: 'Nightmare', damageMultiplier: 1.6, cocoaStandsPerSegment: 2, shieldStarsPerSegment: 3 }),
    // Hard's damage with no cocoa, shields, candy canes or healing of any kind.
    // finishMultiplier doubles the score and banked baubles, but only on a win.
    helpless: Object.freeze({ name: 'Helpless', damageMultiplier: 1.35, cocoaStandsPerSegment: 0, shieldStarsPerSegment: 0, helpless: true, finishMultiplier: 2 })
  });

  function canEndRun(gameState) {
    return gameState === 'PLAYING';
  }

  function getDifficulty(key) {
    return DIFFICULTIES[key] || DIFFICULTIES.normal;
  }

  function scaleDamage(amount, difficulty) {
    const multiplier = difficulty && Number.isFinite(difficulty.damageMultiplier)
      ? difficulty.damageMultiplier
      : 1;
    return Math.max(1, Math.round(amount * multiplier));
  }

  // Recovery counts for world generation. Unknown/stale difficulty objects
  // (e.g. from a cached older helper without these fields) fall back to the
  // baseline, and counts are clamped to [1, baseline] so a difficulty can
  // scale recovery down but never remove it entirely. Helpless is the one
  // explicit exception.
  function getRecoveryCounts(difficulty) {
    if (difficulty && difficulty.helpless) return { cocoaStandsPerSegment: 0, shieldStarsPerSegment: 0 };
    const cocoa = difficulty && Number.isFinite(difficulty.cocoaStandsPerSegment)
      ? Math.round(difficulty.cocoaStandsPerSegment)
      : BASE_COCOA_PER_SEGMENT;
    const shields = difficulty && Number.isFinite(difficulty.shieldStarsPerSegment)
      ? Math.round(difficulty.shieldStarsPerSegment)
      : BASE_SHIELD_STARS_PER_SEGMENT;
    return {
      cocoaStandsPerSegment: Math.max(1, Math.min(BASE_COCOA_PER_SEGMENT, cocoa)),
      shieldStarsPerSegment: Math.max(1, Math.min(BASE_SHIELD_STARS_PER_SEGMENT, shields))
    };
  }

  function registerBaubleCombo(combo, remainingTime, comboWindow = 5) {
    const nextCombo = remainingTime > 0 ? combo + 1 : 1;
    return {
      combo: nextCombo,
      timer: comboWindow,
      points: nextCombo > 1 ? nextCombo * 50 : 0
    };
  }

  function absorbShield(shieldCharges) {
    return shieldCharges > 0
      ? { absorbed: true, remainingCharges: shieldCharges - 1 }
      : { absorbed: false, remainingCharges: 0 };
  }

  // 1 last street (endless): the run only ever ends in defeat, so the score
  // leaves out the time bonus (which would reward dying fast), the tree
  // fullness payout (always zero on a loss) and the finish multiplier (there
  // is no finish to reach). Baubles, streaks and bonus points are all that
  // survive — a quit from the pause screen banks the same score as a defeat.
  function calculateEndlessScore({ collectedBaubleCount, bonusPoints = 0, comboPoints = 0 }) {
    const baublePoints = collectedBaubleCount * 150;
    const extraPoints = bonusPoints;
    return {
      baublePoints,
      extraPoints,
      comboPoints,
      total: baublePoints + extraPoints + comboPoints
    };
  }

  // finishBonus is the extra awarded by a finishMultiplier above 1, kept as its
  // own line so the breakdown still sums to the total.
  function calculateScore({ treeFullness, collectedBaubleCount, totalBaubleCount, timeBonus, bonusPoints, comboPoints = 0, finishMultiplier = 1 }) {
    const fullnessPoints = treeFullness * 20;
    const baublePoints = collectedBaubleCount * 150;
    const timePoints = Math.max(0, Math.round(timeBonus));
    const isPerfect = treeFullness >= 100 && collectedBaubleCount === totalBaubleCount;
    const starPoints = isPerfect ? 1500 : 0;
    const extraPoints = bonusPoints;
    const subtotal = fullnessPoints + baublePoints + timePoints + starPoints + extraPoints + comboPoints;
    const finishBonus = subtotal * (finishMultiplier - 1);
    return {
      fullnessPoints,
      baublePoints,
      timePoints,
      starPoints,
      extraPoints,
      comboPoints,
      finishBonus,
      isPerfect,
      total: subtotal + finishBonus
    };
  }

  return { DIFFICULTIES, BASE_COCOA_PER_SEGMENT, BASE_SHIELD_STARS_PER_SEGMENT, canEndRun, getDifficulty, scaleDamage, getRecoveryCounts, registerBaubleCombo, absorbShield, calculateScore, calculateEndlessScore };
});
