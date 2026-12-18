// 12. UI BUTTON WIRING & MAIN LOOP
    // ----------------------------------------------------------------------------
    function pauseGame() {
      if (!gameLogic.canEndRun(gameState)) return;
      gameState = 'PAUSED';
      clearInputState();
      document.getElementById('pauseBtn').classList.add('hidden');
      const levelSummary = runMode === 'seeded'
        ? `Seeded level ${activeSeed}`
        : `Level ${levelIndex + 1} of ${activeLevels.length}: ${activeLevels[levelIndex].name}`;
      document.getElementById('pauseSummary').textContent = `${levelSummary}. Challenge: ${currentDifficulty.name}. Your run is waiting right here.`;
      document.getElementById('pauseOverlay').classList.remove('hidden');
      document.getElementById('resumeBtn').focus();
    }

    function resumeGame() {
      if (gameState !== 'PAUSED') return;
      gameState = 'PLAYING';
      document.getElementById('pauseOverlay').classList.add('hidden');
      document.getElementById('pauseBtn').classList.remove('hidden');
      canvas.focus();
    }

    function returnToMainMenu() {
      if (gameState !== 'PAUSED') return;
      gameState = 'START';
      clearInputState();
      clearStreetEventEntities();
      streetEvents.phase = 'idle';
      streetEvents.warningDef = null;
      streetEvents.active = null;
      streetEvents.activeTimer = 0;
      document.getElementById('pauseOverlay').classList.add('hidden');
      document.getElementById('pauseBtn').classList.add('hidden');
      document.getElementById('startOverlay').classList.remove('hidden');
      document.getElementById('startTitle').focus();
      if (typeof window.__tinselTimberApplyPendingUpdate === 'function') {
        window.__tinselTimberApplyPendingUpdate();
      }
    }

    function launchConfiguredRun() {
      sfx.unlock();
      clearInputState();
      currentDifficulty = gameLogic.getDifficulty(document.getElementById('difficultySelect').value);
      resetGame();
      document.getElementById('startOverlay').classList.add('hidden');
      document.getElementById('pauseOverlay').classList.add('hidden');
      document.getElementById('levelCompleteOverlay').classList.add('hidden');
      document.getElementById('gameOverOverlay').classList.add('hidden');
      document.getElementById('victoryOverlay').classList.add('hidden');
      document.getElementById('pauseBtn').classList.remove('hidden');
      gameState = 'PLAYING';
      canvas.focus();
    }

    function startNewRun() {
      runMode = 'campaign';
      activeSeed = '';
      activeLevels = LEVELS;
      levelIndex = 0;
      launchConfiguredRun();
    }

    function startSeededRun(seedValue) {
      const seedInput = document.getElementById('levelSeedInput');
      const requestedSeed = seedValue === undefined ? seedInput.value : seedValue;
      activeSeed = String(requestedSeed).trim() || makeRandomLevelSeed();
      seedInput.value = activeSeed;
      runMode = 'seeded';
      activeLevels = [createSeededLevel(activeSeed)];
      levelIndex = 0;
      launchConfiguredRun();
    }

    function restartCurrentRun() {
      if (runMode === 'seeded') startSeededRun(activeSeed);
      else startNewRun();
    }

    document.getElementById('startBtn').addEventListener('click', startNewRun);
    document.getElementById('generateLevelBtn').addEventListener('click', () => startSeededRun());
    document.getElementById('levelSeedInput').addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        event.preventDefault();
        startSeededRun();
      }
    });
    document.getElementById('pauseBtn').addEventListener('click', pauseGame);
    document.getElementById('resumeBtn').addEventListener('click', resumeGame);
    document.getElementById('backToMenuBtn').addEventListener('click', returnToMainMenu);
    document.getElementById('continueLevelBtn').addEventListener('click', continueToNextLevel);
    document.getElementById('restartPausedBtn').addEventListener('click', restartCurrentRun);
    document.getElementById('retryBtn').addEventListener('click', restartCurrentRun);
    document.getElementById('playAgainBtn').addEventListener('click', restartCurrentRun);
    document.getElementById('newSeededLevelBtn').addEventListener('click', () => startSeededRun(''));

    // Updates may replace the page only at the title screen, never mid-run.
    window.__tinselTimberCanReloadForUpdate = () => gameState === 'START';

    function gameLoop(timestamp) {
      if (!lastTimestamp) lastTimestamp = timestamp;
      const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
      lastTimestamp = timestamp;

      update(dt);
      render();
      requestAnimationFrame(gameLoop);
    }

    resetGame();
    requestAnimationFrame(gameLoop);
