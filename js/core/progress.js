// 1C. PROGRESS & PREFERENCES — best scores, campaign progress and menu options.
    // ----------------------------------------------------------------------------
    // Everything here is saved on this device. If storage is blocked, the values
    // simply last for the session.
    function readSaved(key) {
      try {
        return window.localStorage.getItem(key);
      } catch (error) {
        return null;
      }
    }

    function writeSaved(key, value) {
      try {
        window.localStorage.setItem(key, String(value));
      } catch (error) {
        // The in-memory value still applies until the page closes.
      }
    }

    // --- Best scores: one per way to play, because the routes are not comparable ---
    const BEST_SCORE_KEYS = Object.freeze({
      campaign: 'ttBestCampaignV1',
      daily: 'ttBestDailyV1',
      seeded: 'ttBestSeededV1',
      remix: 'ttBestRemixV1'
    });
    // Earlier versions kept a single best for every mode. Which mode set it was not
    // recorded, so it carries over as the campaign best rather than being lost.
    const LEGACY_BEST_SCORE_KEY = 'firHomeBestScore';

    function readSavedCount(key) {
      const value = Math.floor(Number(readSaved(key)));
      return Number.isFinite(value) && value > 0 ? value : 0;
    }

    const bestScores = {};
    for (const mode of Object.keys(BEST_SCORE_KEYS)) bestScores[mode] = readSavedCount(BEST_SCORE_KEYS[mode]);
    if (!bestScores.campaign) bestScores.campaign = readSavedCount(LEGACY_BEST_SCORE_KEY);

    // Which best score the current run can set: none for a custom challenge, or for
    // a daily challenge whose day is over.
    function currentScoreMode() {
      if (activeCustom || activeDailyPast) return '';
      if (isRemixRun()) return 'remix';
      if (runMode !== 'seeded') return 'campaign';
      return activeDailyDate ? 'daily' : 'seeded';
    }

    // Returns true when the score is a new best for that mode.
    function recordScore(mode, score) {
      if (!mode || !(score > bestScores[mode])) return false;
      bestScores[mode] = score;
      writeSaved(BEST_SCORE_KEYS[mode], score);
      return true;
    }

    // --- The best score of each day's daily challenge, for the calendar ---
    const DAILY_SCORES_KEY = 'ttDailyScoresV1';
    const dailyScores = readDailyScores(); // { '2026-12-24': { score, difficulty } }

    function readDailyScores() {
      try {
        const saved = JSON.parse(readSaved(DAILY_SCORES_KEY));
        return saved && typeof saved === 'object' ? saved : {};
      } catch (error) {
        return {};
      }
    }

    // `seed` is the daily seed, DD/MM/YYYY. Returns null when there is no score.
    function getDailyBest(seed) {
      const best = dailyScores[dailyIsoDate(seed)];
      return best && best.score > 0 ? best : null;
    }

    function recordDailyBest(seed, score) {
      const best = getDailyBest(seed);
      if (best && best.score >= score) return;
      dailyScores[dailyIsoDate(seed)] = { score, difficulty: currentDifficulty.name.toLowerCase() };
      writeSaved(DAILY_SCORES_KEY, JSON.stringify(dailyScores));
    }

    function renderBestScores() {
      const modes = Object.keys(BEST_SCORE_KEYS)
        .filter(mode => bestScores[mode] > 0 && !(mode === 'campaign' && preferences.hideCampaign));
      document.getElementById('startBestScore').textContent = modes.length
        ? tr('start.bestScores', {
          list: modes.map(mode => tr(`start.best.${mode}`, { score: formatScore(bestScores[mode]) })).join(' · ')
        })
        : tr('start.bestNone');
    }

    // --- How far the campaign has ever been taken: levels cleared, 0 to 5 ---
    const CAMPAIGN_PROGRESS_KEY = 'ttCampaignClearedV1';
    let campaignLevelsCleared = Math.min(5, readSavedCount(CAMPAIGN_PROGRESS_KEY));

    function recordCampaignLevelCleared(count) {
      // A remix clears its own shuffled levels; the roadmap ticks only for the
      // classic campaign route it describes.
      if (runMode !== 'campaign' || activeCustom || activeRemix || count <= campaignLevelsCleared) return;
      campaignLevelsCleared = count;
      writeSaved(CAMPAIGN_PROGRESS_KEY, count);
      renderRoadmapProgress();
    }

    function renderRoadmapProgress() {
      for (let level = 1; level <= 5; level++) {
        const cleared = level <= campaignLevelsCleared;
        const furthest = campaignLevelsCleared > 0 && level === campaignLevelsCleared + 1;
        const item = document.getElementById(`roadmapItem${level}`);
        item.classList.toggle('is-cleared', cleared);
        item.classList.toggle('is-furthest', furthest);
        const key = cleared ? 'roadmap.levelCleared' : furthest ? 'roadmap.levelFurthest' : 'roadmap.level';
        document.getElementById(`roadmapLevel${level}`).textContent = tr(key, { n: level });
      }
    }

    // --- Preferences from the Settings panel ---
    const PREFERENCE_KEYS = Object.freeze({
      hideCampaign: 'ttHideCampaignV1',
      reduceShake: 'ttReduceShakeV1'
    });
    const REDUCED_SHAKE = 0.25;

    function prefersReducedMotion() {
      return typeof window.matchMedia === 'function'
        && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    const preferences = {
      hideCampaign: readSaved(PREFERENCE_KEYS.hideCampaign) === 'on',
      // Follows the system's reduced-motion setting until the player chooses.
      reduceShake: readSaved(PREFERENCE_KEYS.reduceShake) === null
        ? prefersReducedMotion()
        : readSaved(PREFERENCE_KEYS.reduceShake) === 'on'
    };

    function setPreference(name, enabled) {
      preferences[name] = Boolean(enabled);
      writeSaved(PREFERENCE_KEYS[name], enabled ? 'on' : 'off');
      if (name === 'hideCampaign') renderTitleLayout();
    }

    function screenShakeScale() {
      return preferences.reduceShake ? REDUCED_SHAKE : 1;
    }

    // With the campaign hidden, the seeded level box takes its place at the top.
    // The box is moved in the page, not just visually, so Tab order follows.
    function renderTitleLayout() {
      const hide = preferences.hideCampaign;
      document.getElementById('startBtn').classList.toggle('hidden', hide);
      document.getElementById('remixBtn').classList.toggle('hidden', hide);
      document.getElementById('levelRoadmap').classList.toggle('hidden', hide);
      const picker = document.getElementById('seededLevelPicker');
      const anchor = document.getElementById(hide ? 'difficultyPicker' : 'dailyChallengeHint');
      if (typeof anchor.after === 'function') anchor.after(picker);
      picker.classList.toggle('is-featured', hide);
      document.getElementById('generateLevelBtn').classList.toggle('btn-green', hide);
      document.getElementById('seededLabel').textContent = tr(hide ? 'start.seededLabelFeatured' : 'start.seededLabel');
      document.getElementById('startSubtitle').textContent = tr(hide ? 'start.subtitleNoCampaign' : 'start.subtitle');
      renderBestScores();
    }

    // Called on boot and on every language switch.
    function refreshTitleScreen() {
      renderTitleLayout();
      renderRoadmapProgress();
    }

    refreshTitleScreen();
