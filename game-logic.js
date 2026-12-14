/* Small, DOM-free rules shared by the game and its Node.js tests. */
(function (root, factory) {
  const logic = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = logic;
  if (root) root.GameLogic = logic;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const DIFFICULTIES = Object.freeze({
    easy: Object.freeze({ name: 'Easy', damageMultiplier: 0.7 }),
    normal: Object.freeze({ name: 'Normal', damageMultiplier: 1 }),
    hard: Object.freeze({ name: 'Hard', damageMultiplier: 1.35 })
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

  return { DIFFICULTIES, canEndRun, getDifficulty, scaleDamage, registerBaubleCombo, absorbShield, calculateScore };
});
