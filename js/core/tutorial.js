// 14. FIRST-RUN HINTS — short, in-play coaching for the first campaign run.
    // ----------------------------------------------------------------------------
    // Each hint appears when its rule first matters and clears once the player has
    // dealt with it. Hints never pause the game or touch the simulation: this file
    // only reads game state and writes one DOM line (#tutorialHint).
    //
    // They show in exactly one campaign run per device: the first one started since
    // this feature shipped, so existing players get them once too. Restarting that
    // run counts as a new run. Seeded levels, the daily challenge and custom
    // challenges never show hints and never use up the campaign's one-time showing.
    const TUTORIAL_STORAGE_KEY = 'ttTutorialV1';
    const TUTORIAL_LOOKAHEAD = 420;       // px before a pit or crossing: ~1.4s of walking
    const TUTORIAL_REST_LEAD = 3;         // seconds, in step with the countdown ticks
    const TUTORIAL_MOVED_DISTANCE = 60;
    const TUTORIAL_MIN_RETURN = 2;        // don't bring a timed hint back for less than this
    let tutorialMemorySeen = false;

    const tutorial = {
      active: false,
      finished: new Set(),
      shownFor: {},
      currentId: '',
      startX: 0,
      trench: null,
      crossing: null
    };

    function hasSeenTutorial() {
      if (tutorialMemorySeen) return true;
      try {
        return window.localStorage.getItem(TUTORIAL_STORAGE_KEY) === 'seen';
      } catch (error) {
        return false; // Storage blocked: fall back to once per session.
      }
    }

    function markTutorialSeen() {
      tutorialMemorySeen = true;
      try {
        window.localStorage.setItem(TUTORIAL_STORAGE_KEY, 'seen');
      } catch (error) {
        // The in-memory flag still keeps hints to one run this session.
      }
    }

    // True when the on-screen buttons are the way to play, matching the CSS rules
    // that reveal them, so a touchscreen laptop is still told about its keyboard.
    function tutorialUsesTouch() {
      if (document.getElementById('touchControls').classList.contains('force-touch')) return true;
      if (typeof window.matchMedia === 'function') {
        return window.matchMedia('(hover: none), (pointer: coarse)').matches;
      }
      return isTouchDevice;
    }

    function tutorialObstacleAhead(obstacle) {
      return Boolean(obstacle)
        && obstacle.x - (player.x + player.w) < TUTORIAL_LOOKAHEAD
        && !tutorialObstaclePassed(obstacle);
    }

    function tutorialObstaclePassed(obstacle) {
      return Boolean(obstacle) && player.x > obstacle.x + obstacle.w;
    }

    // Most urgent first: only one hint shows at a time, and a more urgent one takes
    // over. An interrupted hint comes back if it still applies. `showFor` caps the
    // seconds on screen for hints that no single action completes.
    const TUTORIAL_HINTS = Object.freeze([
      {
        id: 'rest',
        applies: () => !player.isResting && REST_INTERVAL - player.workTimer <= TUTORIAL_REST_LEAD,
        done: () => player.isResting
      },
      {
        id: 'jump',
        touchText: true,
        applies: () => tutorialObstacleAhead(tutorial.trench),
        done: () => tutorialObstaclePassed(tutorial.trench)
      },
      {
        id: 'crossing',
        applies: () => tutorialObstacleAhead(tutorial.crossing),
        done: () => tutorialObstaclePassed(tutorial.crossing)
      },
      {
        id: 'hit',
        showFor: 5,
        applies: () => player.treeFullness < 100,
        done: () => false
      },
      {
        id: 'cane',
        showFor: 5,
        applies: () => player.candyCaneCharges > 0,
        done: () => player.candyCaneFlickTimer > 0 // set by the mid-air jump itself
      },
      {
        id: 'move',
        touchText: true,
        applies: () => true,
        done: () => Math.abs(player.x - tutorial.startX) > TUTORIAL_MOVED_DISTANCE
      }
    ]);

    function showTutorialHint(hint) {
      const el = document.getElementById('tutorialHint');
      if (!el) return;
      if (hint) {
        const variant = hint.touchText && tutorialUsesTouch() ? '.touch' : '';
        // Midnight has no cocoa to recommend.
        const id = hint.id === 'hit' && isHelplessRun() ? 'hit.helpless' : hint.id;
        const text = tr(`tutorial.${id}${variant}`);
        // Only write on a change, so screen readers announce each hint once.
        if (el.textContent !== text) el.textContent = text;
      }
      // The text stays put while the pill fades out.
      el.classList.toggle('is-visible', Boolean(hint));
    }

    // Called for every new run, whatever its mode, once the world is built.
    function startTutorialForRun() {
      tutorial.active = runMode === 'campaign' && !activeCustom && !hasSeenTutorial();
      tutorial.finished = new Set();
      tutorial.shownFor = {};
      tutorial.currentId = '';
      showTutorialHint(null);
      if (!tutorial.active) return;
      markTutorialSeen();
      const firstByX = list => list.reduce((first, item) => (!first || item.x < first.x ? item : first), null);
      tutorial.startX = player.x;
      tutorial.trench = firstByX(trenches);
      tutorial.crossing = firstByX(trafficCrossings);
    }

    function updateTutorial(dt) {
      if (!tutorial.active) return;
      if (gameState !== 'PLAYING') {
        // Hidden behind menus; a paused run picks its hint up again on resume.
        showTutorialHint(null);
        return;
      }

      if (tutorial.currentId) {
        tutorial.shownFor[tutorial.currentId] = (tutorial.shownFor[tutorial.currentId] || 0) + dt;
      }
      let next = null;
      for (const hint of TUTORIAL_HINTS) {
        if (tutorial.finished.has(hint.id)) continue;
        if (hint.done() || (hint.showFor && (tutorial.shownFor[hint.id] || 0) >= hint.showFor)) {
          tutorial.finished.add(hint.id);
          continue;
        }
        if (!next && hint.applies()) next = hint;
      }
      const previous = TUTORIAL_HINTS.find(hint => hint.id === tutorial.currentId);
      if (previous && previous !== next && previous.showFor
        && previous.showFor - tutorial.shownFor[previous.id] < TUTORIAL_MIN_RETURN) {
        tutorial.finished.add(previous.id);
      }
      tutorial.currentId = next ? next.id : '';
      showTutorialHint(next);
      if (tutorial.finished.size === TUTORIAL_HINTS.length) tutorial.active = false;
    }
