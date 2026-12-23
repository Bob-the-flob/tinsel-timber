// 1E. SHARED RUN LINKS — one tap from a shared score to the same run.
    // ----------------------------------------------------------------------------
    // A link names the run in its query string:
    //   ?campaign=1                 the five-level campaign
    //   ?seed=winter-route-42       a seeded level
    //   ?daily=2026-12-20           that UTC day's daily challenge
    // plus the sharer's `difficulty` and `score`. Opening one shows a challenge
    // screen whose Play button starts the run (browsers need a tap for sound).
    const SHARE_LINK_PARAMS = ['campaign', 'seed', 'daily', 'difficulty', 'score'];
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

    function buildRunShareUrl(score) {
      try {
        const url = cleanGameUrl();
        if (runMode !== 'seeded') url.searchParams.set('campaign', '1');
        else if (activeDailyDate) url.searchParams.set('daily', activeDailyDate.split('/').reverse().join('-'));
        else url.searchParams.set('seed', activeSeed);
        url.searchParams.set('difficulty', currentDifficulty.name.toLowerCase());
        url.searchParams.set('score', String(score));
        return url.toString();
      } catch (error) {
        return window.location ? window.location.href : '';
      }
    }

    // Links are untrusted input: anything malformed yields null (title screen).
    function parseRunShareUrl(href) {
      let params;
      try {
        params = new URL(href).searchParams;
      } catch (error) {
        return null;
      }
      const run = { mode: '', seed: '', difficulty: '', score: 0 };
      if (params.has('daily')) {
        run.mode = 'daily';
        run.seed = dailySeedFromIsoDate(params.get('daily'));
      } else if (params.has('seed')) {
        run.mode = 'seeded';
        run.seed = params.get('seed').trim();
      } else if (params.get('campaign') === '1') {
        run.mode = 'campaign';
      } else {
        return null;
      }
      if (run.mode !== 'campaign' && (!run.seed || run.seed.length > SHARE_SEED_MAX_LENGTH)) return null;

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

    // The one difficulty picker moves between the title and challenge screens.
    function moveDifficultyPickerAfter(anchorId) {
      const anchor = document.getElementById(anchorId);
      if (typeof anchor.after === 'function') anchor.after(document.getElementById('difficultyPicker'));
    }

    function openSharedRun() {
      sharedRun = window.location ? parseRunShareUrl(window.location.href) : null;
      if (!sharedRun) return;
      const { mode, seed, difficulty, score } = sharedRun;
      const isPastDaily = mode === 'daily' && seed !== getDailyChallengeSeed();
      const runKey = isPastDaily ? 'challenge.pastDaily' : `challenge.${mode}`;
      document.getElementById('challengeRun').textContent = tr(runKey, { seed });

      const scoreLine = document.getElementById('challengeScore');
      scoreLine.classList.toggle('hidden', score <= 0);
      scoreLine.textContent = difficulty
        ? tr('challenge.scoreOn', { score: formatScore(score), difficulty: getDifficultyName(gameLogic.getDifficulty(difficulty)) })
        : tr('challenge.score', { score: formatScore(score) });
      document.getElementById('challengePastHint').classList.toggle('hidden', !isPastDaily);

      const select = document.getElementById('difficultySelect');
      difficultyBeforeChallenge = select.value;
      if (difficulty) select.value = difficulty;
      moveDifficultyPickerAfter('challengePastHint');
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
      const { mode, seed } = sharedRun;
      closeSharedRun();
      if (mode === 'campaign') startNewRun();
      else startSeededRun(seed, mode === 'daily' ? { daily: true, past: seed !== getDailyChallengeSeed() } : undefined);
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
