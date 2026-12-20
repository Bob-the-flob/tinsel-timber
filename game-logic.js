/* Small, DOM-free rules shared by the game and its Node.js tests. */
(function (root, factory) {
  const logic = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = logic;
  if (root) root.GameLogic = logic;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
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
    nightmare: Object.freeze({ name: 'Nightmare', damageMultiplier: 1.6, cocoaStandsPerSegment: 2, shieldStarsPerSegment: 3 })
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
  // scale recovery down but never remove it entirely.
  function getRecoveryCounts(difficulty) {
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

  function calculateScore({ treeFullness, collectedBaubleCount, totalBaubleCount, timeBonus, bonusPoints, comboPoints = 0 }) {
    const fullnessPoints = treeFullness * 20;
    const baublePoints = collectedBaubleCount * 150;
    const timePoints = Math.max(0, Math.round(timeBonus));
    const isPerfect = treeFullness >= 100 && collectedBaubleCount === totalBaubleCount;
    const starPoints = isPerfect ? 1500 : 0;
    const extraPoints = bonusPoints;
    return {
      fullnessPoints,
      baublePoints,
      timePoints,
      starPoints,
      extraPoints,
      comboPoints,
      isPerfect,
      total: fullnessPoints + baublePoints + timePoints + starPoints + extraPoints + comboPoints
    };
  }

  return { DIFFICULTIES, BASE_COCOA_PER_SEGMENT, BASE_SHIELD_STARS_PER_SEGMENT, canEndRun, getDifficulty, scaleDamage, getRecoveryCounts, registerBaubleCombo, absorbShield, calculateScore };
});
