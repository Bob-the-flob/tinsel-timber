/* Small, DOM-free rules shared by the game and its Node.js tests. */
(function (root, factory) {
  const logic = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = logic;
  if (root) root.GameLogic = logic;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function canEndRun(gameState) {
    return gameState === 'PLAYING';
  }

  function calculateScore({ treeFullness, collectedBaubleCount, totalBaubleCount, timeBonus, bonusPoints }) {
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
      isPerfect,
      total: fullnessPoints + baublePoints + timePoints + starPoints + extraPoints
    };
  }

  return { canEndRun, calculateScore };
});
