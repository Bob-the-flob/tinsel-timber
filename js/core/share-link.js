// 1E. SHARED RUN LINKS — one tap from a shared score to the same run.
    // ----------------------------------------------------------------------------
    // A link names the run in its query string:
    //   ?campaign=1                 the five-level campaign
    //   ?remix=winter-route-42      a remix campaign over that seed
    //   ?seed=winter-route-42       a seeded level
    //   ?daily=2026-12-20           that UTC day's daily challenge
    // plus the sharer's `difficulty` and `score`. `effects=dogs.wind` on a campaign
    // or seeded link makes it a custom challenge (effects.js lists the ids). Opening one shows a challenge
    // screen whose Play button starts the run (browsers need a tap for sound).
    const SHARE_LINK_PARAMS = ['campaign', 'remix', 'seed', 'daily', 'effects', 'difficulty', 'score'];
    const SHARE_SEED_MAX_LENGTH = 32; // same limit as the seed box

    let sharedRun = null;               // the run offered on the challenge screen
    let difficultyBeforeChallenge = ''; // put back if the player declines

    // Dates travel as YYYY-MM-DD; the daily seed itself is DD/MM/YYYY.
    function dailySeedFromIsoDate(value) {
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
      if (!match) return '';
      const time = Date.parse(`${value}T00:00:00Z`);
      if (!Number.isFinite(time) || time > Date.now()) return '';
      const seed = `${match[3]}/${match[2]}/${match[1]}`;
      return getDailyChallengeSeed(new Date(time)) === seed ? seed : ''; // rejects 31 February
    }

    // The current page's address with any previous challenge removed.
    function cleanGameUrl() {
      const url = new URL(window.location.href);
      url.hash = '';
      for (const name of SHARE_LINK_PARAMS) url.searchParams.delete(name);
      return url;
    }

    // The link to a run described the way parseRunShareUrl() returns it.
    function buildRunUrl({ mode, seed, effects, difficulty, score }) {
      try {
        const url = cleanGameUrl();
        if (mode === 'campaign') url.searchParams.set('campaign', '1');
        else if (mode === 'remix') url.searchParams.set('remix', seed);
        else if (mode === 'daily') url.searchParams.set('daily', dailyIsoDate(seed));
        else url.searchParams.set('seed', seed);
        if (effects.length) url.searchParams.set('effects', effects.join('.'));
        url.searchParams.set('difficulty', difficulty);
        if (score) url.searchParams.set('score', String(score));
        return url.toString();
      } catch (error) {
        return window.location ? window.location.href : '';
      }
    }

    function buildRunShareUrl(score) {
      return buildRunUrl({
        mode: activeDailyDate ? 'daily' : isRemixRun() ? 'remix' : runMode,
        seed: activeSeed,
        effects: activeCustom ? activeEffects : [], // a daily's effect comes with its date
        difficulty: currentDifficulty.name.toLowerCase(),
        score
      });
    }

    // Links are untrusted input: anything malformed yields null (title screen).
    function parseRunShareUrl(href) {
      let params;
      try {
        params = new URL(href).searchParams;
      } catch (error) {
        return null;
      }
      const run = { mode: '', seed: '', effects: [], difficulty: '', score: 0 };
      if (params.has('daily')) {
        run.mode = 'daily';
        run.seed = dailySeedFromIsoDate(params.get('daily'));
      } else if (params.has('remix')) {
        run.mode = 'remix';
        run.seed = params.get('remix').trim();
      } else if (params.has('seed')) {
        run.mode = 'seeded';
        run.seed = params.get('seed').trim();
      } else if (params.get('campaign') === '1') {
        run.mode = 'campaign';
      } else {
        return null;
      }
      if (run.mode !== 'campaign' && (!run.seed || run.seed.length > SHARE_SEED_MAX_LENGTH)) return null;
      if (params.has('effects') && run.mode !== 'daily') {
        run.effects = parseEffectList(params.get('effects'));
        if (!run.effects) return null;
      }

      const difficulty = params.get('difficulty') || '';
      if (gameLogic.getDifficulty(difficulty).name.toLowerCase() === difficulty) run.difficulty = difficulty;
      const score = params.get('score') || '';
      if (/^\d{1,9}$/.test(score)) run.score = Number(score);
      return run;
    }

    // Once the player is done with a challenge, reloading should not reopen it.
    function clearSharedRunFromAddress() {
      try {
        if (!parseRunShareUrl(window.location.href)) return;
        window.history.replaceState(null, '', cleanGameUrl().toString());
      } catch (error) {
        // Without history support the link simply stays in the address bar.
      }
    }

    // The one difficulty picker moves between the title screen and the challenge,
    // calendar and custom challenge screens.
    function moveDifficultyPickerAfter(anchorId) {
      const anchor = document.getElementById(anchorId);
      if (typeof anchor.after === 'function') anchor.after(document.getElementById('difficultyPicker'));
    }

    // The calendar and custom challenge screens take the title screen's place.
    function showMenuScreen(overlayId, pickerAnchorId, titleId) {
      sfx.unlock();
      moveDifficultyPickerAfter(pickerAnchorId);
      document.getElementById('startOverlay').classList.add('hidden');
      document.getElementById(overlayId).classList.remove('hidden');
      document.getElementById(titleId).focus();
    }

    // Back to the title screen; `openerId` is the button that led away from it.
    function hideMenuScreen(overlayId, openerId) {
      document.getElementById(overlayId).classList.add('hidden');
      moveDifficultyPickerAfter('startSubtitle');
      document.getElementById('startOverlay').classList.remove('hidden');
      document.getElementById(openerId).focus();
    }

    // What the offered run changes. Midnight can cancel a daily's effect, so this is
    // refreshed when the player picks another difficulty.
    function renderSharedRunEffects() {
      if (!sharedRun) return;
      const { mode, seed, effects } = sharedRun;
      if (mode === 'daily') renderEffectList('challengeEffects', [dailyEffectId(seed)].filter(Boolean), false);
      else renderEffectList('challengeEffects', effects, true);
    }

    function openSharedRun() {
      sharedRun = window.location ? parseRunShareUrl(window.location.href) : null;
      if (!sharedRun) return;
      const { mode, seed, effects, difficulty, score } = sharedRun;
      const isCustom = effects.length > 0;
      const isPastDaily = mode === 'daily' && seed !== getDailyChallengeSeed();
      const runKey = isPastDaily ? 'challenge.pastDaily'
        : isCustom ? (mode === 'seeded' ? 'challenge.customSeeded'
          : mode === 'remix' ? 'challenge.customRemix'
            : 'challenge.customCampaign')
          : `challenge.${mode}`;
      document.getElementById('challengeRun').textContent = tr(runKey, { seed });

      const scoreLine = document.getElementById('challengeScore');
      scoreLine.classList.toggle('hidden', score <= 0);
      scoreLine.textContent = difficulty
        ? tr('challenge.scoreOn', { score: formatScore(score), difficulty: getDifficultyName(gameLogic.getDifficulty(difficulty)) })
        : tr('challenge.score', { score: formatScore(score) });
      const hint = document.getElementById('challengeHint');
      hint.classList.toggle('hidden', !isPastDaily && !isCustom);
      hint.textContent = tr(isCustom ? 'custom.noRecords' : 'challenge.pastHint');

      const select = document.getElementById('difficultySelect');
      difficultyBeforeChallenge = select.value;
      if (difficulty) select.value = difficulty;
      moveDifficultyPickerAfter('challengeHint');
      renderSharedRunEffects();
      refreshDifficultyTheme();
      document.getElementById('startOverlay').classList.add('hidden');
      document.getElementById('challengeOverlay').classList.remove('hidden');
      document.getElementById('challengePlayBtn').focus();
    }

    function closeSharedRun() {
      document.getElementById('challengeOverlay').classList.add('hidden');
      moveDifficultyPickerAfter('startSubtitle');
      sharedRun = null;
    }

    // The link stays in the address bar during the run, so a phone that reloads
    // the page in the background comes back to the challenge.
    function playSharedRun() {
      if (!sharedRun) return;
      const { mode, seed, effects } = sharedRun;
      closeSharedRun();
      startRun({ mode: mode === 'campaign' || mode === 'remix' ? 'campaign' : 'seeded', seed, daily: mode === 'daily', effects });
    }

    function declineSharedRun() {
      if (!sharedRun) return;
      sfx.unlock();
      closeSharedRun();
      clearSharedRunFromAddress();
      document.getElementById('difficultySelect').value = difficultyBeforeChallenge;
      refreshDifficultyTheme();
      document.getElementById('startOverlay').classList.remove('hidden');
      document.getElementById('startTitle').focus();
    }

    document.getElementById('challengePlayBtn').addEventListener('click', playSharedRun);
    document.getElementById('challengeMenuBtn').addEventListener('click', declineSharedRun);
