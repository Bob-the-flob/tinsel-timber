// 6. HELPERS: PARTICLES, FLOATING TEXT, DAMAGE, WARDEN & END STATES
    // ----------------------------------------------------------------------------
    function spawnParticles(x, y, count, color, speed = 160, isNeedle = false) {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const spd = 30 + Math.random() * speed;
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd - 70,
          life: 0.45 + Math.random() * 0.45,
          maxLife: 0.9,
          color,
          size: isNeedle ? 5 : 3 + Math.random() * 3,
          isNeedle,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 10
        });
      }
    }

    function spawnFloatingText(x, y, text, color = '#fde047') {
      floatingTexts.push({
        x,
        y,
        text,
        color,
        life: 1.25
      });
    }

    function applyTreeDamage(amount, reasonText, knockbackVx = -140) {
      if (player.invulnTimer > 0 || gameState !== 'PLAYING') return;
      if (player.shieldCharges > 0) {
        const shield = gameLogic.absorbShield(player.shieldCharges);
        player.shieldCharges = shield.remainingCharges;
        player.invulnTimer = 0.65;
        sfx.sfxShield();
        const cx = player.x + player.w * 0.5;
        const cy = player.y + player.h * 0.45;
        spawnParticles(cx, cy, 18, '#67e8f9', 190, false);
        spawnFloatingText(cx, player.y - 14, tr('float.shieldBlock'), '#67e8f9');
        return;
      }
      amount = gameLogic.scaleDamage(amount, currentDifficulty) * (hasEffect('dry') ? 2 : 1);
      if (hasEffect('glass')) amount = 100;

      player.treeFullness = Math.max(0, Math.round(player.treeFullness - amount));
      player.invulnTimer = 1.15;
      shakeTime = 0.25;
      shakeIntensity = Math.min(12, 4 + amount * 0.25);

      if (!player.isResting) {
        player.vx = knockbackVx;
        player.vy = -210;
        player.onGround = false;
      }

      sfx.sfxDamage();

      const cx = player.x + player.w * 0.5;
      const cy = player.y + player.h * 0.45;
      spawnParticles(cx, cy, Math.max(12, amount), '#15803d', 200, true);
      spawnParticles(cx, cy, 8, '#bbf7d0', 140, false);
      spawnFloatingText(cx, player.y - 14, `-${amount}% ${translateEnglish(reasonText)}`, '#f87171');

      if (player.treeFullness <= 0) {
        triggerGameOver(reasonText);
      }
    }

    function triggerTrafficWarden(tc) {
      if (tc.jumpViolationCooldown > 0 || hasEffect('wardenoff')) return;
      tc.jumpViolationCooldown = 3.5;

      sfx.sfxWhistle();
      const spawnX = tc.x - 24;
      spawnFloatingText(spawnX + 14, getGroundY() - 82, tr('float.noJumping'), '#fde047');

      wardens.push({
        x: spawnX,
        y: getGroundY() - 54,
        w: 30,
        h: 54,
        vy: 0,
        onGround: true,
        speed: 315,
        step: 0,
        chaseDist: 0,
        maxChaseDist: 620,
        whistleTimer: 0.9,
        active: true
      });
    }

    // End screens are re-rendered from the run's current state so switching
    // language while a result screen is open updates it in place.
    let lastGameOverReason = '';
    let lastBankedBaubles = 0;
    let lastBankedTotal = 0;
    let lastVictoryRecord = false;
    let lastDailyBonus = 0;
    // Whether the endless run's score set a new best, for the results card.
    let lastEndlessRecord = false;
    // Set when this card follows a confirmed quit from 1 last street rather
    // than the tree being stripped, so it words and paints itself accordingly.
    let lastGameOverQuit = false;

    // Every way a run can end puts its baubles in the wardrobe jar here. Custom
    // challenges never do. Returns how many went in.
    function bankRunBaubles(multiplier = 1) {
      const banked = activeCustom ? 0 : player.collectedBaubles.length * multiplier;
      if (banked > 0) cosmeticsStore.credit(banked);
      return banked;
    }

    function bankSummaryText(banked, bankTotal) {
      if (activeCustom) return tr('custom.noRecords');
      if (banked <= 0) return tr('gameOver.bankNone', { total: bankTotal });
      const key = banked === 1 ? 'gameOver.bankedOne' : 'gameOver.bankedMany';
      return tr(key, { banked: formatScore(banked), total: formatScore(bankTotal) });
    }

    function renderGameOverScreen() {
      // A confirmed quit from 1 last street shares this card with a defeat,
      // but words it for a run that simply stopped, and paints the tree as
      // it still stands instead of stripped bare.
      const quit = lastGameOverQuit;
      const titleEl = document.getElementById('gameOverTitle');
      if (titleEl) titleEl.textContent = tr(quit ? 'gameOver.quitTitle' : 'gameOver.title');
      const reasonEl = document.getElementById('gameOverReason');
      if (reasonEl) {
        reasonEl.textContent = quit
          ? tr('gameOver.quitReason', { fullness: player.treeFullness })
          : tr('gameOver.reason', { reason: translateEnglish(lastGameOverReason) });
      }
      const tipEl = document.getElementById('gameOverTip');
      if (tipEl) {
        const tip = getHazardTip(lastGameOverReason);
        tipEl.textContent = tip ? tr('gameOver.tip', { tip }) : '';
        tipEl.classList.toggle('hidden', !tip);
      }
      drawCarrierScene(document.getElementById('gameOverScene'), {
        treeFullness: quit ? player.treeFullness : 0,
        collectedBaubles: player.collectedBaubles,
        defeated: !quit
      });
      renderRunEffects('gameOverEffects');
      const bankEl = document.getElementById('gameOverBankSummary');
      if (bankEl) {
        bankEl.textContent = bankSummaryText(lastBankedBaubles, lastBankedTotal);
      }
      renderGameOverEndlessStats();
    }

    // 1 last street gets its own results card: how far the run got, how long
    // it lasted, and the score that now counts in its own best-score list.
    function renderGameOverEndlessStats() {
      const box = document.getElementById('gameOverEndlessStats');
      if (!box) return;
      const endless = isEndlessRun();
      box.classList.toggle('hidden', !endless);
      const recordEl = document.getElementById('gameOverRecordNotice');
      if (recordEl) recordEl.classList.toggle('hidden', !endless || !lastEndlessRecord);
      if (!endless) return;
      const score = calculateEndlessRunScore();
      document.getElementById('gameOverDistanceVal').textContent = `${formatScore(endlessDistanceMetres())} m`;
      document.getElementById('gameOverTimeVal').textContent = formatRunTime(player.elapsedTime);
      document.getElementById('gameOverBaublesVal').textContent = String(player.collectedBaubles.length);
      document.getElementById('gameOverScoreVal').textContent = formatScore(score.total);
      const bestRow = document.getElementById('gameOverBestRow');
      const hasBest = bestScores.endless > 0;
      bestRow.style.display = hasBest ? 'flex' : 'none';
      if (hasBest) {
        document.getElementById('gameOverBestVal').textContent = formatScore(bestScores.endless);
      }
    }

    // Only completed runs are scored, so the finish multiplier always applies here.
    function calculateRunScore() {
      return gameLogic.calculateScore({
        treeFullness: player.treeFullness,
        collectedBaubleCount: player.collectedBaubles.length,
        totalBaubleCount: baubles.length,
        timeBonus: player.timeBonus,
        bonusPoints: player.bonusPoints,
        comboPoints: player.baubleComboPoints,
        finishMultiplier: getFinishMultiplier()
      });
    }

    // 1 last street is scored the moment it ends — defeat or a quit from the
    // pause screen — because it can never be won: no time bonus, no tree
    // payout, no finish multiplier, just baubles, streaks and bonuses.
    function calculateEndlessRunScore() {
      return gameLogic.calculateEndlessScore({
        collectedBaubleCount: player.collectedBaubles.length,
        bonusPoints: player.bonusPoints,
        comboPoints: player.baubleComboPoints
      });
    }

    // Records the endless score in its own best-score category. Returns the
    // score, or null when the current run is not a 1 last street run.
    function recordEndlessRunScore() {
      if (!isEndlessRun()) return null;
      const score = calculateEndlessRunScore();
      lastEndlessRecord = recordScore('endless', score.total);
      renderBestScores();
      return score;
    }

    function renderVictoryScreen() {
      const score = calculateRunScore();
      const fullnessPts = score.fullnessPoints;
      const baublesPts = score.baublePoints;
      const timePts = score.timePoints;
      const isPerfect = score.isPerfect;
      const totalScore = score.total;

      const isDaily = runMode === 'seeded' && Boolean(activeDailyDate);
      const kind = activeCustom ? 'Custom' : isDaily ? 'Daily' : runMode === 'seeded' ? 'Seeded' : 'Campaign';
      document.getElementById('victoryTitle').textContent = tr(`victory.title${kind}`);
      document.getElementById('victorySubtitle').textContent = tr(
        activeDailyPast ? 'victory.subtitlePastDaily' : `victory.subtitle${kind}`,
        { date: activeDailyDate, seed: activeSeed }
      );
      const scoreMode = currentScoreMode();
      document.getElementById('statBestRow').classList.toggle('hidden', !scoreMode);
      if (scoreMode) {
        document.getElementById('statBestLabel').textContent = tr(`victory.statBest.${scoreMode}`);
        document.getElementById('statBestScore').textContent = formatScore(bestScores[scoreMode]);
      }
      renderRunEffects('victoryEffects');
      // A new random level would drop the chosen effects without saying so.
      document.getElementById('newSeededLevelBtn').classList.toggle('hidden', activeCustom);
      document.getElementById('newRecordNotice').classList.toggle('hidden', !lastVictoryRecord);

      const victoryBankEl = document.getElementById('victoryBankSummary');
      if (victoryBankEl) {
        victoryBankEl.textContent = lastBankedBaubles > player.collectedBaubles.length
          ? tr('victory.bankedMultiplied', {
            collected: formatScore(player.collectedBaubles.length),
            multiplier: getFinishMultiplier(),
            banked: formatScore(lastBankedBaubles),
            total: formatScore(lastBankedTotal)
          })
          : bankSummaryText(lastBankedBaubles, lastBankedTotal);
      }

      // Daily challenge: show the one-a-day jar bonus (or that it was already
      // claimed earlier today — the run itself is still replayable).
      const dailyNoticeEl = document.getElementById('victoryDailyNotice');
      if (dailyNoticeEl) {
        const saved = isDaily && getDailyBest(activeDailyDate);
        const dayBest = saved ? tr('victory.dayBest', { score: formatScore(saved.score) }) : '';
        if (isDaily && lastDailyBonus > 0) {
          dailyNoticeEl.textContent = `${tr('victory.dailyBonus', { bonus: formatScore(lastDailyBonus) })} ${dayBest}`;
          dailyNoticeEl.classList.remove('hidden');
        } else if (isDaily && !activeDailyPast) {
          dailyNoticeEl.textContent = `${tr('victory.dailyBonusClaimed', { date: activeDailyDate })} ${dayBest}`;
          dailyNoticeEl.classList.remove('hidden');
        } else {
          dailyNoticeEl.textContent = '';
          dailyNoticeEl.classList.add('hidden');
        }
      }

      document.getElementById('statFullnessPct').textContent = `${player.treeFullness}%`;
      document.getElementById('statFullnessPts').textContent = `+${formatScore(fullnessPts)}`;
      document.getElementById('statBaublesCnt').textContent = `${player.collectedBaubles.length}/${baubles.length}`;
      document.getElementById('statBaublesPts').textContent = `+${formatScore(baublesPts)}`;
      document.getElementById('statTimeSec').textContent = `${player.elapsedTime.toFixed(1)}s`;
      document.getElementById('statTimePts').textContent = `+${formatScore(timePts)}`;
      document.getElementById('statExtraLabel').textContent = tr(hasEffect('golden') ? 'victory.statExtraGolden' : 'victory.statExtra');
      document.getElementById('statExtraPts').textContent = `+${formatScore(score.extraPoints)}`;
      document.getElementById('extraBonusRow').style.display = score.extraPoints > 0 ? 'flex' : 'none';
      document.getElementById('statComboPts').textContent = `+${formatScore(score.comboPoints)}`;
      document.getElementById('comboBonusRow').style.display = score.comboPoints > 0 ? 'flex' : 'none';

      document.getElementById('statFinishLabel').textContent = tr('victory.statFinish', { multiplier: getFinishMultiplier() });
      document.getElementById('statFinishPts').textContent = `+${formatScore(score.finishBonus || 0)}`;
      document.getElementById('finishBonusRow').style.display = score.finishBonus > 0 ? 'flex' : 'none';

      const starRow = document.getElementById('starBonusRow');
      const badge = document.getElementById('perfectBadge');
      if (isPerfect) {
        starRow.style.display = 'flex';
        badge.classList.remove('hidden');
      } else {
        starRow.style.display = 'none';
        badge.classList.add('hidden');
      }

      document.getElementById('statTotalScore').textContent = formatScore(totalScore);
      if (typeof refreshVictoryShareUi === 'function') refreshVictoryShareUi();
      // Keep the finale's stored subtitle in step so the results panel matches
      // the language chosen while the homecoming was still playing.
      if (typeof victorySequence !== 'undefined' && victorySequence) {
        victorySequence.resultsSubtitle = document.getElementById('victorySubtitle').textContent;
      }
      return { totalScore, isPerfect };
    }

    function renderLevelCompleteScreen() {
      const level = activeLevels[levelIndex];
      const nextLevel = activeLevels[levelIndex + 1];
      document.getElementById('levelCompleteBadge').textContent = tr('levelComplete.badge', {
        current: levelIndex + 1,
        total: activeLevels.length
      });
      document.getElementById('levelCompleteTitle').textContent = tr('levelComplete.title', {
        name: getBiomeName(level).toUpperCase()
      });
      // The usual line names the next area, which One area only has replaced.
      document.getElementById('levelCompleteSummary').textContent = hasEffect('onebiome')
        ? tr('levelComplete.oneArea')
        : getBiomeClearMessage(level);
      document.getElementById('levelCarryoverSummary').textContent = tr('levelComplete.carryover', {
        fullness: player.treeFullness,
        baubles: player.collectedBaubles.length,
        total: baubles.length,
        shields: player.shieldCharges
      });
      drawCarrierScene(document.getElementById('levelScene'), {
        treeFullness: player.treeFullness,
        collectedBaubles: player.collectedBaubles
      });
      for (let stop = 0; stop < activeLevels.length; stop++) {
        const stopEl = document.getElementById(`routeStop${stop + 1}`);
        stopEl.classList.toggle('is-done', stop <= levelIndex);
        stopEl.classList.toggle('is-next', stop === levelIndex + 1);
        document.getElementById(`routeName${stop + 1}`).textContent = getBiomeName(activeLevels[stop]);
      }
      document.getElementById('levelNextDanger').textContent = nextLevel
        ? tr('levelComplete.danger', { danger: tr(`danger.${nextLevel.biomeId}`) })
        : '';
      if (nextLevel) {
        document.getElementById('continueLevelBtn').textContent = tr('levelComplete.continueBtn', {
          next: levelIndex + 2,
          name: getBiomeName(nextLevel)
        });
      }
    }

    // Called by the language switcher so an open result screen follows the UI.
    function refreshEndScreenLanguage() {
      const isVisible = id => {
        const el = document.getElementById(id);
        return Boolean(el && el.classList && !el.classList.contains('hidden'));
      };
      try {
        if (isVisible('gameOverOverlay')) renderGameOverScreen();
        if (isVisible('victoryOverlay')) renderVictoryScreen();
        if (isVisible('levelCompleteOverlay')) renderLevelCompleteScreen();
      } catch (error) {
        // A partially torn-down run should never break the language switch.
      }
    }

    function triggerGameOver(reason) {
      if (!gameLogic.canEndRun(gameState)) return;
      gameState = 'GAMEOVER';
      clearInputState();
      sfx.sfxGameOver();
      document.getElementById('pauseBtn').classList.add('hidden');
      lastGameOverReason = reason || '';
      lastGameOverQuit = false;
      // Bank this run's baubles toward cosmetic wardrobe unlocks (win or lose).
      lastBankedBaubles = bankRunBaubles();
      lastBankedTotal = cosmeticsStore.getBank();
      // 1 last street is over the moment the tree is stripped: its score
      // counts here, before the card is drawn.
      if (isEndlessRun()) recordEndlessRunScore();
      renderGameOverScreen();
      if (typeof refreshWardrobeButton === 'function') refreshWardrobeButton();
      document.getElementById('gameOverOverlay').classList.remove('hidden');
      document.getElementById('gameOverTitle').focus();
    }

    // 1 last street also ends when the player walks away: the pause screen's
    // End Run / Restart asks first, then this card shows the score (and
    // banks the baubles) — its own Try Again and Back to Main Menu buttons
    // then finish whichever action was originally chosen.
    function triggerEndlessQuitScreen() {
      if (!isEndlessRun()) return;
      gameState = 'GAMEOVER';
      clearInputState();
      sfx.sfxGameOver();
      document.getElementById('pauseBtn').classList.add('hidden');
      lastGameOverReason = '';
      lastGameOverQuit = true;
      // Bank this run's baubles toward cosmetic wardrobe unlocks, exactly
      // once — the card's buttons never bank again.
      lastBankedBaubles = bankRunBaubles();
      lastBankedTotal = cosmeticsStore.getBank();
      recordEndlessRunScore();
      renderGameOverScreen();
      if (typeof refreshWardrobeButton === 'function') refreshWardrobeButton();
      document.getElementById('gameOverOverlay').classList.remove('hidden');
      document.getElementById('gameOverTitle').focus();
    }

    function triggerVictory() {
      if (!gameLogic.canEndRun(gameState)) return;
      gameState = 'VICTORY';
      clearInputState();
      document.getElementById('pauseBtn').classList.add('hidden');
      const totalScore = calculateRunScore().total;
      lastVictoryRecord = recordScore(currentScoreMode(), totalScore);
      if (currentScoreMode() === 'daily') recordDailyBest(activeDailyDate, totalScore);
      recordCampaignLevelCleared(activeLevels.length);
      renderBestScores();

      // Bank this run's baubles toward cosmetic wardrobe unlocks. Finishing a
      // Helpless run doubles them; quitting, restarting or losing never does.
      const banked = bankRunBaubles(getFinishMultiplier());

      // Daily challenge: track completion locally and pay a modest one-a-day
      // jar bonus. Replays finish the same route again without the bonus, so
      // there is no exclusive reward pushing players to log in.
      lastDailyBonus = 0;
      if (runMode === 'seeded' && activeDailyDate && !activeDailyPast) {
        if (!isDailyChallengeCompleted(activeDailyDate)) {
          cosmeticsStore.credit(DAILY_CHALLENGE_BONUS);
          lastDailyBonus = DAILY_CHALLENGE_BONUS;
        }
        markDailyChallengeCompleted(activeDailyDate);
      }
      lastBankedBaubles = banked;
      lastBankedTotal = cosmeticsStore.getBank();
      if (typeof refreshWardrobeButton === 'function') refreshWardrobeButton();
      if (typeof refreshDailyChallengeButton === 'function') refreshDailyChallengeButton();

      const { isPerfect } = renderVictoryScreen();
      document.getElementById('victoryOverlay').classList.remove('hidden');
      document.getElementById('victoryTitle').focus();
      startVictorySequence({
        fullness: player.treeFullness,
        collectedBaubles: player.collectedBaubles,
        hasGoldenStar: isPerfect,
        resultsSubtitle: document.getElementById('victorySubtitle').textContent
      });
    }

    function completeCurrentLevel() {
      if (!gameLogic.canEndRun(gameState)) return;
      if (levelIndex >= activeLevels.length - 1) {
        triggerVictory();
        return;
      }

      const level = activeLevels[levelIndex];
      const nextLevel = activeLevels[levelIndex + 1];
      gameState = 'LEVEL_COMPLETE';
      clearInputState();
      recordCampaignLevelCleared(levelIndex + 1);
      player.x = level.endX - player.w;
      player.vx = 0;
      document.getElementById('pauseBtn').classList.add('hidden');
      renderLevelCompleteScreen();
      document.getElementById('levelCompleteOverlay').classList.remove('hidden');
      document.getElementById('levelCompleteTitle').focus();
    }

    function continueToNextLevel() {
      if (gameState !== 'LEVEL_COMPLETE' || levelIndex >= activeLevels.length - 1) return;
      levelIndex += 1;
      document.getElementById('levelCompleteOverlay').classList.add('hidden');
      gameState = 'PLAYING';
      document.getElementById('pauseBtn').classList.remove('hidden');
      canvas.focus();
    }

    // ----------------------------------------------------------------------------
    // 6B. RANDOM STREET EVENTS — occasional surprises roughly every 30–60 seconds
    // ----------------------------------------------------------------------------
    // Every event warns first (visual banner + horn), then plays for a short
    // duration. Seeded runs derive the whole schedule from the level seed, so the
    // same seed always replays the same events in the same order.
    const STREET_EVENTS = Object.freeze([
      Object.freeze({ id: 'santa',     emoji: '🎅', name: "SANTA'S SLEIGH",             duration: 8,  hint: 'Grab the golden baubles!' }),
      Object.freeze({ id: 'blizzard',  emoji: '🌬️', name: 'SUDDEN BLIZZARD',            duration: 6,  hint: 'The wind pushes you along!' }),
      Object.freeze({ id: 'dogwalker', emoji: '🐕', name: 'DOG WALKER',                 duration: 10, hint: 'Three dogs on tangled leads!' }),
      Object.freeze({ id: 'carolers',  emoji: '🎶', name: 'CHRISTMAS CAROLERS',         duration: 14, hint: 'Rest beside them to heal!' }),
      Object.freeze({ id: 'snowfall',  emoji: '❄️', name: 'ROOFTOP SNOWFALL',           duration: 6,  hint: 'Mind the falling snow!' }),
      Object.freeze({ id: 'sledge',    emoji: '🛷', name: 'RUNAWAY SLEDGE',             duration: 6,  hint: 'Jump over it!' }),
      Object.freeze({ id: 'delivery',  emoji: '🎁', name: 'DELIVERY DISASTER',          duration: 9,  hint: 'Presents everywhere!' }),
      Object.freeze({ id: 'reindeer',  emoji: '🦌', name: 'ESCAPED REINDEER',           duration: 6,  hint: 'Dodge the charge!' }),
      Object.freeze({ id: 'snowplough', emoji: '🚜', name: 'SNOWPLOUGH',                duration: 9,  hint: 'Snowbanks slow your steps!' }),
      Object.freeze({ id: 'lights',    emoji: '✨', name: 'CHRISTMAS LIGHTS SWITCH-ON', duration: 10, hint: 'Baubles are worth double!' })
    ]);

    const EVENT_WARNING_SECONDS = 2.2;
    const EVENT_MIN_DELAY = 30;
    const EVENT_DELAY_SPREAD = 30;

    const streetEvents = {
      rng: null,
      phase: 'idle', // 'idle' -> 'warning' -> 'active' -> 'idle'
      nextIn: 0,
      warningDef: null,
      warningTimer: 0,
      active: null,
      activeTimer: 0,
      lastEventId: null,
      history: [],
      triggerTimes: [],
      wind: 0,
      lightsOn: false,
      sleigh: null,
      eventBaubles: [],
      dogWalker: null,
      carolers: [],
      carolHealAcc: 0,
      carolTextTimer: 0,
      snowfall: null,
      sledge: null,
      delivery: null,
      presentBoxes: [],
      eventPlatforms: [],
      reindeer: null,
      plough: null,
      snowbanks: [],
      ploughBankTimer: 0,
      ploughShoveCooldown: 0,
      rand: Math.random
    };

    function clampWorldX(x) {
      return Math.max(80, Math.min(HOME_X + 260, x));
    }

    function drawStreetEventDelay() {
      const roll = streetEvents.rng();
      return hasEffect('frenzy') ? 15 + roll * 5 : EVENT_MIN_DELAY + roll * EVENT_DELAY_SPREAD;
    }

    function clearStreetEventEntities() {
      const se = streetEvents;
      se.wind = 0;
      se.lightsOn = false;
      se.sleigh = null;
      se.eventBaubles = [];
      se.dogWalker = null;
      se.carolers = [];
      se.carolHealAcc = 0;
      se.carolTextTimer = 0;
      se.snowfall = null;
      se.sledge = null;
      se.delivery = null;
      se.presentBoxes = [];
      se.eventPlatforms = [];
      se.reindeer = null;
      se.plough = null;
      se.snowbanks = [];
      se.ploughBankTimer = 0;
      se.ploughShoveCooldown = 0;
    }

    function initStreetEvents() {
      const se = streetEvents;
      // Seeded and endless runs replay the exact same event schedule (both
      // carry a run seed); campaign runs roll a fresh internal seed so every
      // playthrough feels different.
      const seedSource = (runMode === 'seeded' || isEndlessRun()) && activeSeed
        ? `events:${activeSeed}`
        : `events:run:${Math.floor(Math.random() * 0x100000000)}`;
      se.rng = createSeededRandom(hashLevelSeed(seedSource));
      se.phase = 'idle';
      se.warningDef = null;
      se.warningTimer = 0;
      se.active = null;
      se.activeTimer = 0;
      se.lastEventId = null;
      se.history = [];
      se.triggerTimes = [];
      se.nextIn = drawStreetEventDelay();
      clearStreetEventEntities();
    }

    function pickStreetEventType() {
      const se = streetEvents;
      if (hasEffect('reindeer')) return STREET_EVENTS.find(event => event.id === 'reindeer');
      let index = Math.floor(se.rng() * STREET_EVENTS.length) % STREET_EVENTS.length;
      // Avoid the same surprise twice in a row when there is a choice.
      if (STREET_EVENTS.length > 1 && STREET_EVENTS[index].id === se.lastEventId) {
        index = Math.floor(se.rng() * STREET_EVENTS.length) % STREET_EVENTS.length;
      }
      return STREET_EVENTS[index];
    }

    function beginStreetEventWarning() {
      const se = streetEvents;
      const def = pickStreetEventType();
      const paramSeed = Math.floor(se.rng() * 0x100000000) >>> 0;
      se.warningDef = { def, paramSeed };
      se.phase = 'warning';
      se.warningTimer = EVENT_WARNING_SECONDS;
      // The countdown keeps running through the event, so triggers stay spaced
      // roughly 30–60 seconds apart instead of drifting by each event's length.
      se.nextIn = drawStreetEventDelay();
      sfx.sfxEventWarning();
      spawnFloatingText(
        player.x + player.w * 0.5,
        player.y - 64,
        tr('float.eventIncoming', { emoji: def.emoji, name: getStreetEventName(def) }),
        '#fde047'
      );
    }

    function activateStreetEvent() {
      const se = streetEvents;
      if (!se.warningDef) {
        se.phase = 'idle';
        return;
      }
      const { def, paramSeed } = se.warningDef;
      se.warningDef = null;
      se.phase = 'active';
      se.active = def;
      se.activeTimer = def.duration;
      se.lastEventId = def.id;
      se.history.push(def.id);
      se.triggerTimes.push(Number(player.elapsedTime.toFixed(2)));
      // Each event gets its own sub-generator so in-event randomness can never
      // disturb the reproducible schedule for a seed.
      startStreetEvent(def, createSeededRandom(paramSeed));
      sfx.sfxEventStart();
    }

    function endStreetEvent() {
      const se = streetEvents;
      clearStreetEventEntities();
      se.active = null;
      se.activeTimer = 0;
      se.phase = 'idle';
    }

    function startStreetEvent(def, random) {
      const se = streetEvents;
      const gy = getGroundY();
      const pCenter = player.x + player.w * 0.5;
      se.rand = random;
      se.wind = 0;
      se.lightsOn = false;

      switch (def.id) {
        case 'santa': {
          se.sleigh = { x: clampWorldX(pCenter - viewWidth * 0.55), y: gy - 305, vx: 470, dropTimer: 0.7 };
          se.eventBaubles = [];
          sfx.sfxSleighBells();
          break;
        }
        case 'blizzard': {
          se.wind = (random() < 0.5 ? -1 : 1) * (1250 + random() * 350);
          sfx.sfxWindGust();
          break;
        }
        case 'dogwalker': {
          const approach = player.facing >= 0 ? 1 : -1;
          const spawnX = clampWorldX(pCenter + approach * 430);
          se.dogWalker = {
            x: spawnX,
            dir: -approach,
            speed: 92,
            step: 0,
            dogs: [-46, 4, 50].map((offset, i) => ({
              x: spawnX + offset,
              homeOffset: offset,
              dir: i % 2 === 0 ? 1 : -1,
              w: 36,
              h: 24,
              biteCooldown: 0,
              barkTimer: 0,
              phase: random() * Math.PI * 2
            }))
          };
          sfx.sfxDogBark();
          break;
        }
        case 'carolers': {
          const approach = player.facing >= 0 ? 1 : -1;
          const baseX = clampWorldX(pCenter + approach * 350);
          se.carolers = [0, 1, 2].map(i => ({ x: baseX + i * 38, phase: random() * Math.PI * 2 }));
          se.carolHealAcc = 0;
          se.carolTextTimer = 0;
          sfx.sfxCarolersSing();
          break;
        }
        case 'snowfall': {
          const approach = player.facing >= 0 ? 1 : -1;
          const targetX = clampWorldX(pCenter + approach * 260);
          // The drift works itself loose on a real rooftop: the skyline
          // building drawn nearest the spot beside the carriers.
          const building = pickSnowfallBuilding(targetX);
          const roof = building ? snowfallRoofPoint(building) : { x: targetX, y: gy - 330 };
          se.snowfall = {
            state: 'shake',
            shakeTimer: 1.3,
            dripTimer: 0,
            building,
            pile: {
              x: roof.x,
              y: roof.y,
              vy: 0,
              w: SNOWFALL_DRIFT_W,
              h: SNOWFALL_DRIFT_H,
              hit: false
            }
          };
          break;
        }
        case 'sledge': {
          const approach = player.facing >= 0 ? 1 : -1;
          se.sledge = {
            x: clampWorldX(pCenter + approach * 540),
            dir: -approach,
            speed: 470 + random() * 90,
            w: 74,
            h: 30,
            hitDone: false
          };
          sfx.sfxSledgeWhoosh();
          break;
        }
        case 'delivery': {
          const flee = player.facing >= 0 ? 1 : -1;
          se.delivery = {
            x: clampWorldX(pCenter + flee * 420),
            dir: flee,
            speed: 132,
            dropTimer: 0.45,
            dropsLeft: 6,
            step: 0
          };
          se.presentBoxes = [];
          se.eventPlatforms = [];
          sfx.sfxPresentsDrop();
          break;
        }
        case 'reindeer': {
          releaseReindeer(pCenter);
          break;
        }
        case 'snowplough': {
          const dir = player.facing >= 0 ? -1 : 1;
          se.plough = { x: clampWorldX(pCenter - dir * 740), dir, speed: 250, w: 120, h: 64 };
          se.snowbanks = [];
          se.ploughBankTimer = 0.3;
          se.ploughShoveCooldown = 0;
          sfx.sfxPloughRumble();
          break;
        }
        case 'lights': {
          se.lightsOn = true;
          sfx.sfxLightsChime();
          spawnFloatingText(pCenter, player.y - 78, tr('float.lightsOn'), '#fde047');
          break;
        }
        default:
          break;
      }
    }

    function updateSantaEvent(dt, gy, pCenter) {
      const se = streetEvents;
      if (se.sleigh) {
        se.sleigh.x += se.sleigh.vx * dt;
        se.sleigh.dropTimer -= dt;
        const onScreen = se.sleigh.x > cameraX - 80 && se.sleigh.x < cameraX + viewWidth + 200;
        if (se.sleigh.dropTimer <= 0 && onScreen && se.eventBaubles.length < 12) {
          se.sleigh.dropTimer = 0.55;
          se.eventBaubles.push({ x: se.sleigh.x, y: se.sleigh.y + 16, vy: 70, r: 13, landed: false });
        }
        if (se.sleigh.x > cameraX + viewWidth + 420) se.sleigh = null;
      }

      for (let i = se.eventBaubles.length - 1; i >= 0; i--) {
        const gb = se.eventBaubles[i];
        if (!gb.landed) {
          gb.vy += 880 * dt;
          gb.y += gb.vy * dt;
          if (gb.y >= gy - 44) {
            gb.y = gy - 44;
            gb.landed = true;
            spawnParticles(gb.x, gb.y, 8, '#fde047', 120, false);
          }
          continue;
        }
        const pull = magnetPull(gb.x, gb.y, dt);
        gb.x += pull.x;
        gb.y += pull.y;
        if (rectsOverlap(player.x, player.y, player.w, player.h, gb.x - gb.r, gb.y - gb.r, gb.r * 2, gb.r * 2)) {
          se.eventBaubles.splice(i, 1);
          player.bonusPoints += 300;
          sfx.sfxBauble();
          spawnParticles(gb.x, gb.y, 16, '#fde047', 170, false);
          spawnFloatingText(gb.x, gb.y - 18, tr('float.goldenBauble'), '#fde047');
        }
      }
    }

    function updateDogWalkerEvent(dt, gy, pCenter) {
      const walker = streetEvents.dogWalker;
      if (!walker) return;
      walker.step += dt * 9;
      walker.x += walker.dir * walker.speed * dt;

      for (const dog of walker.dogs) {
        if (dog.biteCooldown > 0) dog.biteCooldown = Math.max(0, dog.biteCooldown - dt);
        if (dog.barkTimer > 0) dog.barkTimer = Math.max(0, dog.barkTimer - dt);

        const dogCenter = dog.x + dog.w * 0.5;
        if (Math.abs(pCenter - dogCenter) < 132 && dog.biteCooldown <= 0) {
          // A strained lead: one of the dogs lunges at the carriers.
          if (dog.barkTimer <= 0) {
            dog.barkTimer = 0.8;
            sfx.sfxDogBark();
          }
          dog.dir = pCenter >= dogCenter ? 1 : -1;
          dog.x += dog.dir * 168 * dt;
        } else {
          const target = walker.x + dog.homeOffset + Math.sin(globalTime * 2.4 + dog.phase) * 26;
          const pull = target - dogCenter;
          dog.dir = pull >= 0 ? 1 : -1;
          dog.x += Math.max(-150, Math.min(150, pull * 4)) * dt;
        }

        if (rectsOverlap(player.x + 6, player.y + 8, player.w - 12, player.h - 8, dog.x, gy - dog.h, dog.w, dog.h)) {
          dog.biteCooldown = 1.6;
          dog.barkTimer = 0.9;
          sfx.sfxDogBark();
          applyTreeDamage(10, 'TANGLED DOG LEADS!', -dog.dir * 120);
        }
      }
    }

    function updateCarolersEvent(dt, pCenter) {
      const se = streetEvents;
      if (se.carolers.length === 0) return;
      const groupX = se.carolers.reduce((sum, c) => sum + c.x, 0) / se.carolers.length + 18;
      const near = Math.abs(pCenter - groupX) < 215;

      // Carriers who never rest only have to stand still.
      const listening = player.isResting || (hasEffect('norest') && player.vx === 0);
      if (near && listening && player.treeFullness < 100) {
        se.carolHealAcc += restoreTree(8 * dt);
        se.carolTextTimer -= dt;
        if (se.carolTextTimer <= 0) {
          const healed = Math.floor(se.carolHealAcc);
          if (healed > 0) {
            se.carolHealAcc -= healed;
            spawnFloatingText(groupX, getGroundY() - 96, tr('float.carols', { healed }), '#4ade80');
          }
          se.carolTextTimer = 1;
        }
      }

      // A stray note now and then (purely visual).
      if (Math.random() < dt * 1.5) {
        const singer = se.carolers[Math.floor(Math.random() * se.carolers.length)];
        spawnFloatingText(singer.x + 12, getGroundY() - 74, Math.random() < 0.5 ? '♪' : '♫', '#fde047');
      }
    }

    // ----------------------------------------------------------------------------
    // Rooftop snowfall helpers. The skyline scrolls at SKYLINE_PARALLAX of the
    // camera's speed, so a background building's place on screen drifts as the
    // camera moves. These put the snow on a real rooftop rather than on a ledge
    // floating above the skyline.
    // ----------------------------------------------------------------------------
    const SNOWFALL_DRIFT_W = 86;
    const SNOWFALL_DRIFT_H = 64;

    // Where a skyline building stands in the street's own coordinates: the
    // skyline keeps SKYLINE_PARALLAX of the camera's travel.
    function skylineBuildingWorldX(building) {
      return building.x + cameraX * SKYLINE_PARALLAX;
    }

    // The background building the snowfall clings to: the one standing closest
    // to the spot the event picked beside the carriers.
    function pickSnowfallBuilding(worldTargetX) {
      let best = null;
      let bestDistance = Infinity;
      for (const building of buildings) {
        const distance = Math.abs(skylineBuildingWorldX(building) + building.w * 0.5 - worldTargetX);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = building;
        }
      }
      return best;
    }

    // Middle of that building's snow-capped roof. `y` is the top of the drift,
    // so its underside rests on the roof instead of hanging down the facade.
    function snowfallRoofPoint(building) {
      return {
        x: skylineBuildingWorldX(building) + building.w * 0.5,
        y: getGroundY() - building.h - 6 - SNOWFALL_DRIFT_H
      };
    }

    function snowfallRoofAnchor() {
      const sf = streetEvents.snowfall;
      return sf && sf.building ? snowfallRoofPoint(sf.building) : null;
    }

    // The loose snow shivers on the roof. The skyline pass applies the same
    // offset to that one building, so the rooftop it hangs from shakes too.
    function snowfallRoofShake(building) {
      const sf = streetEvents.snowfall;
      if (!sf || sf.building !== building || sf.state !== 'shake') return null;
      const amount = screenShakeScale();
      return {
        x: Math.sin(globalTime * 42) * 3 * amount,
        // Only ever nudged down, so the shivering building never lifts its
        // footings off the pavement and shows a sliver of sky beneath.
        y: Math.abs(Math.sin(globalTime * 33 + 1.1)) * 1.5 * amount
      };
    }

    function drawSnowPile(c, x, y, w, h) {
      c.fillStyle = '#f1f5f9';
      c.beginPath();
      c.roundRect(x - w * 0.5, y, w, h, 10);
      c.fill();
      c.fillStyle = '#e2e8f0';
      c.beginPath();
      c.ellipse(x, y + h - 8, w * 0.5, 10, 0, 0, Math.PI * 2);
      c.fill();
    }

    function updateSnowfallEvent(dt, gy, pCenter) {
      const se = streetEvents;
      const sf = se.snowfall;
      if (!sf) return;

      if (sf.state === 'shake') {
        sf.shakeTimer -= dt;
        sf.dripTimer -= dt;
        const roof = snowfallRoofAnchor();
        if (sf.dripTimer <= 0) {
          sf.dripTimer = 0.22;
          if (roof) {
            spawnParticles(
              roof.x + (se.rand() - 0.5) * SNOWFALL_DRIFT_W,
              roof.y + SNOWFALL_DRIFT_H - 8,
              3, '#f8fafc', 60, false
            );
          }
        }
        if (sf.shakeTimer <= 0) {
          // The drift lets go of the roof it was resting on.
          if (roof) {
            sf.pile.x = roof.x;
            sf.pile.y = roof.y;
          }
          sf.state = 'fall';
          sf.pile.vy = 130;
          sfx.sfxTickWarning();
        }
      } else if (sf.state === 'fall') {
        const pile = sf.pile;
        pile.vy += 1150 * dt;
        pile.y += pile.vy * dt;
        if (!pile.hit && rectsOverlap(player.x + 6, player.y + 4, player.w - 12, player.h - 6, pile.x - pile.w * 0.5, pile.y, pile.w, pile.h)) {
          pile.hit = true;
          applyTreeDamage(11, 'CRUSHED BY SNOW!', player.x + player.w * 0.5 < pile.x ? -170 : 170);
        }
        if (pile.y + pile.h >= gy) {
          pile.y = gy - pile.h;
          sf.state = 'landed';
          se.snowbanks.push({ x: pile.x - pile.w * 0.5, w: pile.w });
          sfx.sfxSnowCrash();
          shakeTime = 0.3;
          shakeIntensity = 9;
          spawnParticles(pile.x, gy - 26, 30, '#f8fafc', 300, false);
          if (!pile.hit && Math.abs(pCenter - pile.x) < pile.w * 0.6) {
            pile.hit = true;
            applyTreeDamage(9, 'BURIED IN SNOW!', pCenter < pile.x ? -160 : 160);
          }
        }
      }
    }

    function updateSledgeEvent(dt, gy, pCenter) {
      const se = streetEvents;
      const s = se.sledge;
      if (!s) return;
      s.x += s.dir * s.speed * dt;
      const lowEnough = player.y + player.h > gy - 40;
      if (!s.hitDone && lowEnough && rectsOverlap(player.x + 8, player.y + 6, player.w - 16, player.h - 6, s.x - s.w * 0.5, gy - s.h, s.w, s.h)) {
        s.hitDone = true;
        applyTreeDamage(12, 'RUNAWAY SLEDGE!', s.dir * 210);
      }
      if (Math.abs(s.x - pCenter) > 850) se.sledge = null;
    }

    function updateDeliveryEvent(dt, gy, pCenter) {
      const se = streetEvents;
      const d = se.delivery;
      if (d) {
        d.step += dt * 10;
        d.x += d.dir * d.speed * dt;
        d.dropTimer -= dt;
        if (d.dropsLeft > 0 && d.dropTimer <= 0) {
          d.dropTimer = 0.5;
          d.dropsLeft -= 1;
          se.presentBoxes.push({
            x: d.x - d.dir * 16 + (se.rand() - 0.5) * 40,
            y: gy - 300,
            vy: 60,
            w: 42,
            h: 36,
            state: 'falling',
            hit: false,
            color: BAUBLE_COLORS[Math.floor(se.rand() * BAUBLE_COLORS.length)]
          });
        }
        if (d.dropsLeft <= 0 && Math.abs(d.x - pCenter) > 640) se.delivery = null;
      }

      for (let i = se.presentBoxes.length - 1; i >= 0; i--) {
        const box = se.presentBoxes[i];
        if (box.state === 'falling') {
          box.vy += 1150 * dt;
          box.y += box.vy * dt;
          if (!box.hit && rectsOverlap(player.x + 8, player.y + 4, player.w - 16, player.h - 6, box.x - box.w * 0.5, box.y, box.w, box.h)) {
            box.hit = true;
            applyTreeDamage(9, 'FALLING PARCELS!', player.x + player.w * 0.5 < box.x ? -150 : 150);
          }
          if (box.y + box.h >= gy) {
            box.y = gy - box.h;
            box.state = 'landed';
            se.eventPlatforms.push({ x: box.x - box.w * 0.5, w: box.w, yOffset: box.h });
            spawnParticles(box.x, gy - 8, 10, box.color.light, 130, false);
          }
        } else if (box.state === 'landed') {
          const py = gy - box.h;
          if (rectsOverlap(player.x, player.y, player.w, player.h, box.x - box.w * 0.5, py, box.w, box.h)) {
            se.presentBoxes.splice(i, 1);
            const platformIndex = se.eventPlatforms.findIndex(p => p.x === box.x - box.w * 0.5);
            if (platformIndex >= 0) se.eventPlatforms.splice(platformIndex, 1);
            player.bonusPoints += 150;
            sfx.sfxBauble();
            spawnParticles(box.x, py, 14, box.color.light, 150, false);
            spawnFloatingText(box.x, py - 16, tr('float.gift'), box.color.light);
          }
        }
      }
    }

    // It charges from in front of the carriers, whichever way they face.
    function releaseReindeer(pCenter) {
      const chargeDir = player.facing >= 0 ? -1 : 1;
      streetEvents.reindeer = {
        x: clampWorldX(pCenter - chargeDir * 660),
        dir: chargeDir,
        speed: 590 + streetEvents.rand() * 90,
        w: 78,
        h: 52,
        hitDone: false
      };
      sfx.sfxReindeerCharge();
    }

    function updateReindeerEvent(dt, gy, pCenter) {
      const se = streetEvents;
      const r = se.reindeer;
      if (!r) return;
      r.x += r.dir * r.speed * dt;

      for (const ped of pedestrians) {
        if (Math.abs(ped.x + ped.w * 0.5 - r.x) < 175) {
          ped.dir = r.dir;
          ped.x += r.dir * 320 * dt;
          ped.x = Math.max(ped.minX, Math.min(ped.maxX, ped.x));
        }
      }
      for (const b of baubles) {
        if (!b.collected && Math.abs(b.x - r.x) < 150) b.scatterVx = r.dir * 175;
      }

      if (!r.hitDone && rectsOverlap(player.x + 8, player.y + 6, player.w - 16, player.h - 6, r.x - r.w * 0.5, gy - r.h, r.w, r.h)) {
        r.hitDone = true;
        applyTreeDamage(14, 'CHARGED BY REINDEER!', r.dir * 250);
      }
      if (Math.abs(r.x - pCenter) > 950) {
        se.reindeer = null;
        // The Reindeer stampede effect sends another as long as the event lasts.
        if (hasEffect('reindeer') && se.activeTimer > 1) releaseReindeer(pCenter);
      }
    }

    function updateSnowploughEvent(dt, gy, pCenter) {
      const se = streetEvents;
      const p = se.plough;
      if (!p) return;
      p.x += p.dir * p.speed * dt;

      if (Math.random() < dt * 14) {
        spawnParticles(p.x + p.dir * 54, gy - 10, 2, '#f8fafc', 90, false);
      }

      se.ploughBankTimer -= dt;
      if (se.ploughBankTimer <= 0 && se.snowbanks.length < 9) {
        se.ploughBankTimer = 0.65;
        const bankX = p.x - p.dir * 58 - 35;
        if (se.snowbanks.every(b => Math.abs(b.x - bankX) > 40)) {
          se.snowbanks.push({ x: bankX, w: 70 });
        }
      }

      if (se.ploughShoveCooldown > 0) {
        se.ploughShoveCooldown = Math.max(0, se.ploughShoveCooldown - dt);
      }
      if (se.ploughShoveCooldown <= 0 && rectsOverlap(player.x + 8, player.y + 6, player.w - 16, player.h - 6, p.x - p.w * 0.5, gy - p.h, p.w, p.h)) {
        se.ploughShoveCooldown = 1.4;
        player.vx = p.dir * 330;
        player.vy = -230;
        player.onGround = false;
        spawnFloatingText(player.x + player.w * 0.5, player.y - 26, tr('float.plough'), '#fde047');
      }
    }

    function updateActiveStreetEvent(dt) {
      const se = streetEvents;
      const gy = getGroundY();
      const pCenter = player.x + player.w * 0.5;

      switch (se.active.id) {
        case 'santa': updateSantaEvent(dt, gy, pCenter); break;
        case 'dogwalker': updateDogWalkerEvent(dt, gy, pCenter); break;
        case 'carolers': updateCarolersEvent(dt, pCenter); break;
        case 'snowfall': updateSnowfallEvent(dt, gy, pCenter); break;
        case 'sledge': updateSledgeEvent(dt, gy, pCenter); break;
        case 'delivery': updateDeliveryEvent(dt, gy, pCenter); break;
        case 'reindeer': updateReindeerEvent(dt, gy, pCenter); break;
        case 'snowplough': updateSnowploughEvent(dt, gy, pCenter); break;
        default:
          // 'blizzard' and 'lights' are handled by the shared rules below.
          break;
      }
    }

    function updateStreetEvents(dt) {
      const se = streetEvents;
      if (!se.rng) return;
      const pCenter = player.x + player.w * 0.5;

      // --- Scheduler: idle countdown -> warning -> active -> idle ---
      se.nextIn -= dt;
      if (se.phase === 'idle') {
        if (se.nextIn <= 0) beginStreetEventWarning();
      } else if (se.phase === 'warning') {
        se.warningTimer -= dt;
        if (se.warningTimer <= 0) activateStreetEvent();
      }

      if (se.phase === 'active') {
        se.activeTimer -= dt;
        updateActiveStreetEvent(dt);
        if (se.activeTimer <= 0) endStreetEvent();
      }

      // --- Blizzard & Frostbite gusts push the carriers along after movement physics ---
      const pushWind = se.wind + biomeWind.strength;
      if (pushWind !== 0 && !player.isResting) {
        const maxWind = 420;
        player.vx = Math.max(-maxWind, Math.min(maxWind, player.vx + pushWind * dt));
      }

      // --- Snowbanks & snowdrifts slow footsteps ---
      player.inSnowbank = se.snowbanks.some(bank => pCenter > bank.x + 4 && pCenter < bank.x + bank.w - 4) ||
        snowdrifts.some(drift => pCenter > drift.x + 4 && pCenter < drift.x + drift.w - 4);

      // --- Reindeer-scattered baubles slide and settle ---
      for (const b of baubles) {
        if (b.scatterVx) {
          b.x += b.scatterVx * dt;
          b.scatterVx *= Math.max(0, 1 - 1.7 * dt);
          if (Math.abs(b.scatterVx) < 4) b.scatterVx = 0;
          b.x = Math.max(70, Math.min(HOME_X + 300, b.x));
        }
      }
    }

    // ----------------------------------------------------------------------------

// 6C. RANDOM STREET EVENT ART
    // ----------------------------------------------------------------------------
    function drawSantaSleigh(c, sleigh) {
      const bob = Math.sin(globalTime * 5) * 4;
      c.save();
      c.translate(sleigh.x, sleigh.y + bob);

      // Golden runners
      c.strokeStyle = '#fde047';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(-46, 26);
      c.quadraticCurveTo(0, 34, 52, 22);
      c.stroke();

      // Sleigh body & gift sack
      c.fillStyle = '#b91c1c';
      c.beginPath();
      c.roundRect(-44, -6, 92, 30, 8);
      c.fill();
      c.fillStyle = '#dc2626';
      c.beginPath();
      c.roundRect(-40, -2, 58, 18, 6);
      c.fill();
      c.fillStyle = '#7c2d12';
      c.beginPath();
      c.arc(-26, -14, 16, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#f8fafc';
      c.fillRect(-34, -27, 16, 6);

      // Santa himself
      c.fillStyle = '#ef4444';
      c.beginPath();
      c.roundRect(22, -34, 24, 30, 7);
      c.fill();
      c.fillStyle = '#fed7aa';
      c.beginPath();
      c.arc(34, -40, 9, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#f8fafc';
      c.beginPath();
      c.arc(34, -36, 7, 0, Math.PI);
      c.fill();
      c.fillStyle = '#dc2626';
      c.beginPath();
      c.arc(34, -46, 8, Math.PI, 0);
      c.fill();
      c.fillStyle = '#f8fafc';
      c.fillRect(26, -50, 16, 4);
      c.beginPath();
      c.arc(45, -52, 3.5, 0, Math.PI * 2);
      c.fill();

      // Sparkle trail
      c.fillStyle = '#fef9c3';
      c.font = '900 12px sans-serif';
      c.textAlign = 'center';
      for (let i = 0; i < 4; i++) {
        const twinkle = (globalTime * 3 + i * 0.25) % 1;
        c.globalAlpha = Math.max(0, 1 - twinkle);
        c.fillText('✦', -58 - i * 26, Math.sin(i * 2.1) * 16);
      }
      c.restore();
    }

    function drawRunawaySledge(c, s) {
      c.save();
      c.translate(s.x, getGroundY());
      c.scale(s.dir, 1);

      // Speed lines
      c.strokeStyle = 'rgba(248, 250, 252, 0.7)';
      c.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const off = (globalTime * 260 + i * 22) % 66;
        c.beginPath();
        c.moveTo(-46 - off, -16 + i * 7);
        c.lineTo(-62 - off, -16 + i * 7);
        c.stroke();
      }

      // Runners & deck
      c.strokeStyle = '#94a3b8';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(-34, -4);
      c.lineTo(30, -4);
      c.quadraticCurveTo(40, -4, 40, -14);
      c.stroke();
      c.fillStyle = '#dc2626';
      c.beginPath();
      c.roundRect(-36, -22, 72, 16, 5);
      c.fill();

      // Grinning child
      c.fillStyle = '#2563eb';
      c.beginPath();
      c.roundRect(-14, -44, 24, 24, 6);
      c.fill();
      c.fillStyle = '#fed7aa';
      c.beginPath();
      c.arc(-2, -50, 8, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#f59e0b';
      c.beginPath();
      c.arc(-2, -56, 8, Math.PI, 0);
      c.fill();
      c.fillStyle = '#f8fafc';
      c.fillRect(-10, -60, 16, 4);
      c.restore();
    }

    function drawEventReindeer(c, r) {
      const leg = Math.sin(globalTime * 18) * 5;
      c.save();
      c.translate(r.x, getGroundY());
      c.scale(r.dir, 1);

      // Legs
      c.fillStyle = '#92400e';
      c.fillRect(-26, -22, 6, 22 + leg);
      c.fillRect(-10, -22, 6, 22 - leg);
      c.fillRect(10, -22, 6, 22 + leg * 0.7);
      c.fillRect(24, -22, 6, 22 - leg * 0.7);

      // Body & head
      c.fillStyle = '#b45309';
      c.beginPath();
      c.ellipse(0, -34, 34, 16, 0, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.arc(34, -46, 11, 0, Math.PI * 2);
      c.fill();

      // Snout & famous red nose
      c.fillStyle = '#92400e';
      c.beginPath();
      c.arc(44, -43, 6, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ef4444';
      c.beginPath();
      c.arc(47, -44, 3.4, 0, Math.PI * 2);
      c.fill();

      // Antlers
      c.strokeStyle = '#78350f';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(30, -54);
      c.lineTo(24, -68);
      c.moveTo(24, -68);
      c.lineTo(16, -74);
      c.moveTo(24, -68);
      c.lineTo(30, -78);
      c.moveTo(38, -55);
      c.lineTo(42, -70);
      c.moveTo(42, -70);
      c.lineTo(50, -76);
      c.stroke();

      // Eye & festive collar
      c.fillStyle = '#0f172a';
      c.beginPath();
      c.arc(38, -50, 2, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#ef4444';
      c.lineWidth = 4;
      c.beginPath();
      c.arc(30, -42, 9, Math.PI * 0.2, Math.PI * 0.9);
      c.stroke();
      c.restore();
    }

    function drawSnowplough(c, p) {
      c.save();
      c.translate(p.x, getGroundY());
      c.scale(p.dir, 1);

      // Wheels
      c.fillStyle = '#0f172a';
      c.beginPath();
      c.arc(-30, -14, 13, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.arc(16, -14, 13, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#64748b';
      c.beginPath();
      c.arc(-30, -14, 5, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.arc(16, -14, 5, 0, Math.PI * 2);
      c.fill();

      // Cab & driver
      c.fillStyle = '#f59e0b';
      c.beginPath();
      c.roundRect(-46, -62, 74, 38, 7);
      c.fill();
      c.fillStyle = '#fbbf25';
      c.fillRect(-40, -56, 28, 16);
      c.fillStyle = '#0f172a';
      c.fillRect(-8, -56, 26, 16);
      c.fillStyle = '#fef08a';
      c.beginPath();
      c.arc(-24, -68, 8, 0, Math.PI * 2);
      c.fill();

      // Warning beacon
      const blink = Math.sin(globalTime * 9) > 0;
      c.fillStyle = blink ? '#ef4444' : '#7f1d1d';
      c.beginPath();
      c.arc(-36, -68, 4, 0, Math.PI * 2);
      c.fill();

      // Plough blade
      c.fillStyle = '#94a3b8';
      c.beginPath();
      c.moveTo(30, -48);
      c.lineTo(58, -6);
      c.lineTo(30, -6);
      c.closePath();
      c.fill();
      c.strokeStyle = '#475569';
      c.lineWidth = 2;
      c.stroke();
      c.restore();
    }

    function drawPresentBox(c, box) {
      const tilt = box.state === 'falling' ? Math.sin(globalTime * 8 + box.x) * 0.18 : 0;
      c.save();
      c.translate(box.x, box.y + box.h * 0.5);
      c.rotate(tilt);
      c.fillStyle = box.color.main;
      c.beginPath();
      c.roundRect(-box.w * 0.5, -box.h * 0.5, box.w, box.h, 5);
      c.fill();
      c.fillStyle = box.color.light;
      c.fillRect(-3, -box.h * 0.5, 6, box.h);
      c.fillRect(-box.w * 0.5, -3, box.w, 6);
      c.fillStyle = '#fde047';
      c.beginPath();
      c.arc(0, -box.h * 0.5, 6, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = box.color.dark;
      c.beginPath();
      c.arc(0, -box.h * 0.5, 2.5, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    function drawStreetEvents(c, gy) {
      const se = streetEvents;

      // Snowbanks (snowplough trail & rooftop snow piles)
      for (const bank of se.snowbanks) {
        if (bank.x + bank.w < cameraX - 80 || bank.x > cameraX + viewWidth + 80) continue;
        c.fillStyle = '#e2e8f0';
        c.beginPath();
        c.moveTo(bank.x, gy);
        c.quadraticCurveTo(bank.x + bank.w * 0.5, gy - 34, bank.x + bank.w, gy);
        c.closePath();
        c.fill();
        c.strokeStyle = '#f8fafc';
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(bank.x + 10, gy - 8);
        c.quadraticCurveTo(bank.x + bank.w * 0.5, gy - 27, bank.x + bank.w - 14, gy - 10);
        c.stroke();
      }

      // Santa's sleigh & the golden baubles it drops
      if (se.sleigh) drawSantaSleigh(c, se.sleigh);
      for (const gb of se.eventBaubles) {
        drawBauble(c, gb.x, gb.y, gb.r, BAUBLE_COLORS[1]);
        const twinkle = 0.6 + Math.sin(globalTime * 6 + gb.x * 0.05) * 0.4;
        c.save();
        c.globalAlpha = Math.max(0, twinkle);
        c.fillStyle = '#fef9c3';
        c.font = '900 10px sans-serif';
        c.textAlign = 'center';
        c.fillText('✦', gb.x + 14, gb.y - 10);
        c.restore();
      }

      // Dog walker with three tangled leads
      if (se.dogWalker) {
        const walker = se.dogWalker;
        c.strokeStyle = '#f1f5f9';
        c.lineWidth = 1.6;
        for (const dog of walker.dogs) {
          c.beginPath();
          c.moveTo(walker.x, gy - 40);
          c.quadraticCurveTo((walker.x + dog.x + dog.w * 0.5) * 0.5, gy - 26, dog.x + dog.w * 0.5, gy - dog.h + 6);
          c.stroke();
        }
        for (const dog of walker.dogs) drawDog(c, dog, gy);
        drawCarrierCharacter(c, walker.x, gy, '#be123c', '#f8fafc', walker.step, false);
        c.fillStyle = 'rgba(15, 23, 42, 0.85)';
        c.beginPath();
        c.roundRect(walker.x - 46, gy - 98, 96, 17, 7);
        c.fill();
        c.fillStyle = '#fde047';
        c.font = '900 9.5px sans-serif';
        c.textAlign = 'center';
        c.fillText(tr('street.threeDogs'), walker.x + 2, gy - 86);
      }

      // Christmas carollers & drifting music notes
      if (se.carolers.length > 0) {
        const coats = ['#dc2626', '#16a34a', '#2563eb'];
        const trims = ['#f8fafc', '#fde047', '#f8fafc'];
        se.carolers.forEach((caroler, i) => {
          drawCarrierCharacter(c, caroler.x, gy, coats[i % 3], trims[i % 3], 0, false);
          c.fillStyle = '#fef08a';
          c.fillRect(caroler.x + 6, gy - 34, 9, 7);
        });
        for (let i = 0; i < 4; i++) {
          const singer = se.carolers[i % se.carolers.length];
          const phase = (globalTime * 0.45 + i * 0.25 + singer.phase * 0.1) % 1;
          c.save();
          c.globalAlpha = Math.max(0, 1 - phase);
          c.fillStyle = '#fde047';
          c.font = '900 14px sans-serif';
          c.textAlign = 'center';
          c.fillText(i % 2 ? '♪' : '♫', singer.x + 14 + Math.sin(globalTime * 2 + i) * 10, gy - 78 - phase * 46);
          c.restore();
        }
        const groupX = se.carolers.reduce((sum, x) => sum + x.x, 0) / se.carolers.length + 18;
        if (player.isResting && Math.abs(player.x + player.w * 0.5 - groupX) < 215) {
          c.save();
          c.globalAlpha = 0.3 + Math.sin(globalTime * 5) * 0.12;
          c.fillStyle = '#4ade80';
          c.beginPath();
          c.ellipse(groupX, gy - 30, 110, 46, 0, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }
      }

      // Rooftop snowfall: the drift shivers on a background rooftop, then drops.
      // The rooftop itself is drawn by the skyline pass (which applies the same
      // shake through snowfallRoofShake), so nothing is ever hanging in mid-air.
      if (se.snowfall) {
        const sf = se.snowfall;
        const roof = snowfallRoofAnchor();

        if (sf.state === 'shake') {
          const shake = snowfallRoofShake(sf.building) || { x: 0, y: 0 };
          if (roof) drawSnowPile(c, roof.x + shake.x, roof.y + shake.y, sf.pile.w, sf.pile.h);
        } else {
          const pile = sf.pile;
          drawSnowPile(c, pile.x, pile.y, pile.w, pile.h);
        }
      }

      if (se.sledge) drawRunawaySledge(c, se.sledge);

      // Delivery driver & scattered presents
      if (se.delivery) {
        drawCarrierCharacter(c, se.delivery.x, gy, '#f59e0b', '#f8fafc', se.delivery.step, false);
        c.fillStyle = 'rgba(15, 23, 42, 0.85)';
        c.beginPath();
        c.roundRect(se.delivery.x - 50, gy - 98, 104, 17, 7);
        c.fill();
        c.fillStyle = '#fde047';
        c.font = '900 9.5px sans-serif';
        c.textAlign = 'center';
        c.fillText(tr('street.dropping'), se.delivery.x + 2, gy - 86);
      }
      for (const box of se.presentBoxes) drawPresentBox(c, box);

      if (se.reindeer) drawEventReindeer(c, se.reindeer);
      if (se.plough) drawSnowplough(c, se.plough);
    }

    // ----------------------------------------------------------------------------
