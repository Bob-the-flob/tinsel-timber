// 12. UI BUTTON WIRING & MAIN LOOP
    // ----------------------------------------------------------------------------
    function refreshPauseSummary() {
      const levelSummary = runMode === 'seeded'
        ? (activeDailyDate
          ? tr('pause.levelDaily', { date: activeDailyDate })
          : tr('pause.levelSeeded', { seed: activeSeed }))
        : isEndlessRun()
          ? tr('pause.levelEndless', {
            name: getBiomeName(biomeAt(player.x + player.w * 0.5))
          })
          : tr('pause.levelCampaign', {
            current: levelIndex + 1,
            total: activeLevels.length,
            name: getBiomeName(activeLevels[levelIndex])
          });
      document.getElementById('pauseSummary').textContent = tr('pause.summary', {
        levelSummary: activeCustom ? tr('pause.levelCustom', { level: levelSummary }) : levelSummary,
        difficulty: getDifficultyName(currentDifficulty)
      });
      renderEffectList('pauseEffects', activeEffects, activeCustom);
      document.getElementById('pauseTree').textContent = `${player.treeFullness}%`;
      // 1 last street has no total: the street — and its baubles — are endless.
      document.getElementById('pauseBaubles').textContent = isEndlessRun()
        ? String(player.collectedBaubles.length)
        : `${player.collectedBaubles.length}/${baubles.length}`;
      document.getElementById('pauseTime').textContent = formatRunTime(player.elapsedTime);
    }

    // Every menu turns orange for Nightfall and purple for Midnight (css/game.css).
    function refreshDifficultyTheme() {
      const mood = difficultyMood();
      const container = document.getElementById('game-container');
      container.classList.toggle('theme-nightmare', mood === 'nightmare');
      container.classList.toggle('theme-helpless', mood === 'helpless');
    }

    function formatRunTime(seconds) {
      const whole = Math.max(0, Math.floor(seconds));
      return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
    }

    function pauseGame() {
      if (!gameLogic.canEndRun(gameState)) return;
      gameState = 'PAUSED';
      clearInputState();
      document.getElementById('pauseBtn').classList.add('hidden');
      refreshPauseSummary();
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

    // --- Leaving a run that is still going: ask first, and keep its baubles ---
    // Game over and victory have already banked theirs, so only an unfinished run
    // (paused, or waiting at the level gate) gets here.
    let runExit = null; // { restart, openerId } while the question is on screen

    function isRunExitPromptOpen() {
      return !document.getElementById('runExitOverlay').classList.contains('hidden');
    }

    function askToLeaveRun(openerId, restart) {
      if (gameState !== 'PAUSED' && gameState !== 'LEVEL_COMPLETE') return;
      runExit = { restart, openerId };
      const count = activeCustom ? 0 : player.collectedBaubles.length; // custom runs bank nothing
      const textKey = count === 0 ? 'runExit.textNone' : count === 1 ? 'runExit.textOne' : 'runExit.textMany';
      document.getElementById('runExitTitle').textContent = tr(restart ? 'runExit.restartTitle' : 'runExit.endTitle');
      document.getElementById('runExitText').textContent = tr(textKey, { count });
      document.getElementById('runExitConfirmBtn').textContent = tr(restart ? 'pause.restartBtn' : 'runExit.endBtn');
      // Leaving is one of the two ways a 1 last street run ends, so say what
      // the score in its own category will be.
      const scoreNote = document.getElementById('runExitScoreNote');
      if (scoreNote) {
        if (isEndlessRun()) {
          scoreNote.textContent = tr('runExit.endlessNote', {
            score: formatScore(calculateEndlessRunScore().total)
          });
          scoreNote.classList.remove('hidden');
        } else {
          scoreNote.classList.add('hidden');
        }
      }
      document.getElementById('runExitOverlay').classList.remove('hidden');
      document.getElementById('runExitCancelBtn').focus();
    }

    function closeRunExitPrompt() {
      document.getElementById('runExitOverlay').classList.add('hidden');
      if (runExit) document.getElementById(runExit.openerId).focus();
      runExit = null;
    }

    function confirmRunExit() {
      if (!runExit) return;
      const { restart } = runExit;
      closeRunExitPrompt();
      if (isEndlessRun()) {
        // Leaving ends the run on its score screen; the card's own buttons
        // then restart (Try Again) or return to the menu, so either choice
        // from the prompt still finishes the way the player intended.
        triggerEndlessQuitScreen();
        return;
      }
      bankRunBaubles();
      if (restart) restartCurrentRun();
      else returnToMainMenu();
    }

    // Home again: pause, the level-clear gate, game over and the victory screen
    // (including its "hinge"/homecoming finale) all offer a route back here.
    function returnToMainMenu() {
      const returnableStates = ['PAUSED', 'LEVEL_COMPLETE', 'GAMEOVER', 'VICTORY'];
      if (!returnableStates.includes(gameState)) return;
      gameState = 'START';
      refreshDifficultyTheme();
      clearInputState();
      clearStreetEventEntities();
      streetEvents.phase = 'idle';
      streetEvents.warningDef = null;
      streetEvents.active = null;
      streetEvents.activeTimer = 0;
      if (typeof stopVictorySequence === 'function') stopVictorySequence();
      clearSharedRunFromAddress();
      // Stage a fresh world behind the title screen instead of leaving the
      // camera at the end of the run that just ended.
      resetGame();
      for (const overlayId of ['pauseOverlay', 'levelCompleteOverlay', 'gameOverOverlay', 'victoryOverlay']) {
        document.getElementById(overlayId).classList.add('hidden');
      }
      document.getElementById('pauseBtn').classList.add('hidden');
      document.getElementById('startOverlay').classList.remove('hidden');
      if (typeof refreshWardrobeButton === 'function') refreshWardrobeButton();
      if (typeof refreshDailyChallengeButton === 'function') refreshDailyChallengeButton();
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
      for (const overlayId of ['startOverlay', 'pauseOverlay', 'levelCompleteOverlay', 'gameOverOverlay', 'victoryOverlay']) {
        document.getElementById(overlayId).classList.add('hidden');
      }
      document.getElementById('pauseBtn').classList.remove('hidden');
      gameState = 'PLAYING';
      refreshDifficultyTheme();
      startTutorialForRun();
      startEffectNotice();
      canvas.focus();
    }

    // Every run starts here. `effects` are the ones picked for a custom challenge;
    // a daily challenge brings its own.
    function startRun({ mode, seed = '', daily = false, effects = [] }) {
      runMode = mode;
      activeSeed = seed;
      activeDailyDate = daily ? seed : '';
      activeDailyPast = daily && seed !== getDailyChallengeSeed();
      activeCustom = effects.length > 0;
      activeEffects = daily ? [dailyEffectId(seed)].filter(Boolean) : effects;
      activeLevels = mode === 'seeded'
        ? [createSeededLevel(seed, planRoute())]
        : mode === 'endless'
          ? [createEndlessLevel(planRoute())]
          : buildCampaignLevels(planRoute());
      levelIndex = 0;
      launchConfiguredRun();
    }

    function startNewRun() {
      startRun({ mode: 'campaign' });
    }

    function startSeededRun(seedValue) {
      const seedInput = document.getElementById('levelSeedInput');
      const requestedSeed = seedValue === undefined ? seedInput.value : seedValue;
      const seed = String(requestedSeed).trim() || makeRandomLevelSeed();
      seedInput.value = seed;
      startRun({ mode: 'seeded', seed });
    }

    // The daily challenge is a seeded run whose seed is today's UTC date, so the
    // whole world shares the same route and effect until 00:00 UTC.
    function startDailyChallenge() {
      startRun({ mode: 'seeded', seed: getDailyChallengeSeed(), daily: true });
    }

    // 1 last street: one shuffled street that keeps growing until the tree is
    // stripped. Every visit gets a fresh seed; a retry replays that seed, so
    // the same street (and street events) come back for another attempt.
    function startEndlessRun() {
      startRun({ mode: 'endless', seed: makeRandomLevelSeed() });
    }

    function restartCurrentRun() {
      startRun({
        mode: runMode,
        seed: activeSeed,
        daily: Boolean(activeDailyDate),
        effects: activeCustom ? activeEffects : []
      });
    }

    document.getElementById('difficultySelect').addEventListener('change', () => {
      sfx.unlock(); // picking a mode is a gesture, so its title theme can start at once
      refreshDifficultyTheme();
      // Midnight cancels some daily effects, so every line about one follows the pick.
      refreshDailyChallengeButton();
      renderSharedRunEffects();
      if (isCalendarOpen()) renderCalendarDay();
    });
    document.getElementById('startBtn').addEventListener('click', startNewRun);
    document.getElementById('dailyChallengeBtn').addEventListener('click', startDailyChallenge);
    document.getElementById('endlessBtn').addEventListener('click', startEndlessRun);
    document.getElementById('generateLevelBtn').addEventListener('click', () => startSeededRun());
    document.getElementById('levelSeedInput').addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        event.preventDefault();
        startSeededRun();
      }
    });
    document.getElementById('pauseBtn').addEventListener('click', pauseGame);
    document.getElementById('resumeBtn').addEventListener('click', resumeGame);
    for (const menuButtonId of ['backToMenuBtn', 'levelCompleteMenuBtn']) {
      document.getElementById(menuButtonId).addEventListener('click', () => askToLeaveRun(menuButtonId, false));
    }
    document.getElementById('restartPausedBtn').addEventListener('click', () => askToLeaveRun('restartPausedBtn', true));
    document.getElementById('runExitCancelBtn').addEventListener('click', closeRunExitPrompt);
    document.getElementById('runExitConfirmBtn').addEventListener('click', confirmRunExit);
    for (const menuButtonId of ['gameOverMenuBtn', 'victoryMenuBtn', 'victoryMenuBtnFinale']) {
      document.getElementById(menuButtonId).addEventListener('click', returnToMainMenu);
    }
    document.getElementById('continueLevelBtn').addEventListener('click', continueToNextLevel);
    document.getElementById('retryBtn').addEventListener('click', restartCurrentRun);
    document.getElementById('playAgainBtn').addEventListener('click', restartCurrentRun);
    document.getElementById('newSeededLevelBtn').addEventListener('click', () => startSeededRun(''));

    // Updates may replace the page only at the title screen, never mid-run.
    window.__tinselTimberCanReloadForUpdate = () => gameState === 'START';

    function gameLoop(timestamp) {
      if (!lastTimestamp) lastTimestamp = timestamp;
      const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
      lastTimestamp = timestamp;

      // One bad frame must never stop the loop: a dead loop freezes the canvas
      // on its last picture, and no later run can draw over it.
      try {
        update(dt);
        biomeMusic.update(dt);
        render();
        renderMenuScene(dt);
      } catch (error) {
        console.error('Frame failed; recovering', error);
        recoverFromFrameError();
      }
      requestAnimationFrame(gameLoop);
    }

    // Drops any half-finished street event so the next frame can run cleanly.
    function recoverFromFrameError() {
      try {
        streetEvents.phase = 'idle';
        streetEvents.active = null;
        streetEvents.activeTimer = 0;
        streetEvents.warningDef = null;
        streetEvents.warningTimer = 0;
        clearStreetEventEntities();
        streetEvents.nextIn = drawStreetEventDelay();
      } catch (secondError) {
        console.error('Street event recovery failed', secondError);
      }
    }

    if (typeof refreshDailyChallengeButton === 'function') refreshDailyChallengeButton();
    resetGame();
    refreshDifficultyTheme(); // a reload can restore the picked difficulty
    openSharedRun();
    requestAnimationFrame(gameLoop);
