// 2. LEVEL & GAME CONSTANTS
    // ----------------------------------------------------------------------------
    // The total world width is computed from the generated biome route (buildWorld).
    let worldWidth = 7900;
    const BASE_GROUND_OFFSET = 110;
    const GRAVITY = 1520;
    const MOVE_SPEED = 295;
    const JUMP_VELOCITY = -690;

    const REST_INTERVAL = 10.0;
    const REST_DURATION = 1.5;

    const BAUBLE_COLORS = [
      { name: 'Ruby',     main: '#ef4444', light: '#fca5a5', dark: '#991b1b' },
      { name: 'Gold',     main: '#eab308', light: '#fef08a', dark: '#854d0e' },
      { name: 'Sapphire', main: '#3b82f6', light: '#93c5fd', dark: '#1e40af' },
      { name: 'Amethyst', main: '#a855f7', light: '#e9d5ff', dark: '#6b21a8' },
      { name: 'Emerald',  main: '#10b981', light: '#6ee7b7', dark: '#065f46' }
    ];

    // ----------------------------------------------------------------------------
    // 3. CANVAS & INPUT SETUP
    // ----------------------------------------------------------------------------
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');

    let viewWidth = window.innerWidth;
    let viewHeight = window.innerHeight;
    // viewWidth/viewHeight are logical (game) units; resizeCanvas() sets them.
    let isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);

    // The size the carriers are drawn at. Only the Giant tree effect changes the
    // player's own w and h, which are what everything collides with.
    const PLAYER_WIDTH = 96;
    const PLAYER_HEIGHT = 52;

    const player = {
      x: 150,
      y: 0,
      w: PLAYER_WIDTH,
      h: PLAYER_HEIGHT,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: true,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      walkCycle: 0,

      treeFullness: 100,
      invulnTimer: 0,
      collectedBaubles: [],
      baubleCombo: 0,
      baubleComboTimer: 0,
      baubleComboPoints: 0,
      maxBaubleCombo: 0, // best streak this run (feats)
      hitsTaken: 0,      // unshielded hits this run (feats)
      shieldCharges: 0,
      candyCaneCharges: 0,
      candyCaneFlickTimer: 0,
      springReady: false, // Spring boots: one free mid-air jump until the next landing
      needleTimer: 0,     // Dropping needles / Evergreen
      onIce: false,
      inSnowbank: false,
      ridePlat: null,

      workTimer: 0,
      isResting: false,
      restTimer: 0,
      lastWarningSec: 4,

      timeBonus: 27500,
      bonusPoints: 0,
      elapsedTime: 0
    };

    // Screen-only follower pose: not in the entity or collision lists. Its skin
    // is read from cosmeticsStore when painted, never used by the simulation.
    const companion = {
      x: 120,
      y: 0,
      dir: 1,
      step: 0,
      time: 0,
      moving: false
    };

    // Portrait screens are narrow, so the side-scrolling level would show only a
    // sliver of each stretch. In portrait the game is drawn at a minimum logical
    // width and scaled down to fit, so the layout stays playable. Landscape is
    // unchanged (scale 1).
    const PORTRAIT_MIN_LOGICAL_WIDTH = 600;
    let viewScale = 1;

    function resizeCanvas() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const prevGroundY = viewHeight - (viewHeight < 460 ? 78 : BASE_GROUND_OFFSET);
      const screenW = window.innerWidth;
      const screenH = window.innerHeight;
      viewScale = screenH > screenW ? Math.min(1, screenW / PORTRAIT_MIN_LOGICAL_WIDTH) : 1;
      viewWidth = screenW / viewScale;
      viewHeight = screenH / viewScale;
      canvas.width = Math.floor(screenW * dpr);
      canvas.height = Math.floor(screenH * dpr);
      ctx.setTransform(dpr * viewScale, 0, 0, dpr * viewScale, 0, 0);

      // Keep grounded player anchored cleanly to sidewalk on orientation change
      if (player.onGround) {
        const newGroundY = viewHeight - (viewHeight < 460 ? 78 : BASE_GROUND_OFFSET);
        if (Math.abs((player.y + player.h) - prevGroundY) < 20) {
          player.y = newGroundY - player.h;
          companion.y += newGroundY - prevGroundY;
        }
      }
    }
    window.addEventListener('resize', resizeCanvas);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', resizeCanvas);
    }
    resizeCanvas();

    const keys = {
      left: false,
      right: false,
      up: false,
      jumpJustPressed: false
    };

    window.addEventListener('keydown', (e) => {
      if (e.target && ['levelSeedInput', 'customSeedInput'].includes(e.target.id)) return;
      // The How to Play panel scrolls, so leave the arrow keys and Space to the
      // browser while it is open. Escape and P close it; M still toggles sound.
      if (isHowToPlayOpen() && e.code !== 'KeyM') {
        if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) closeHowToPlay();
        return;
      }
      // Menus keep the browser's own keys: arrows move a slider or scroll a panel,
      // and Space presses the focused button or switch.
      if (e.key === 'Escape' || (gameState === 'PLAYING'
        && (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', ' '].includes(e.key) || ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space'].includes(e.code)))) {
        e.preventDefault();
      }
      sfx.unlock();

      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (isRunExitPromptOpen()) {
          if (!e.repeat) closeRunExitPrompt();
          return;
        }
        // Escape first backs out of the settings panel, which can sit on top
        // of either the main menu or the pause screen.
        if (!document.getElementById('settingsOverlay').classList.contains('hidden')) {
          if (!e.repeat) closeSettings();
          return;
        }
        if (isCalendarOpen()) {
          if (!e.repeat) closeCalendar();
          return;
        }
        if (isFeatsOpen()) {
          if (!e.repeat) closeFeatsScreen();
          return;
        }
        if (isCustomScreenOpen()) {
          if (!e.repeat) closeCustomScreen();
          return;
        }
        if (!e.repeat && gameState === 'PLAYING') pauseGame();
        else if (!e.repeat && gameState === 'PAUSED') resumeGame();
        return;
      }
      if (e.code === 'KeyM') {
        sfx.toggleMute();
        refreshMuteUi();
      }
      if (gameState !== 'PLAYING') return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
      if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
        if (!keys.up) {
          keys.jumpJustPressed = true;
        }
        keys.up = true;
      }
    }, { passive: false });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
      if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
        keys.up = false;
      }
    });

    // Multi-touch D-pad with smooth thumb-sliding between Left & Right
    const touchControlsEl = document.getElementById('touchControls');
    const dpadGroup = document.getElementById('dpadGroup');
    const btnLeft = document.getElementById('btnLeft');
    const btnRight = document.getElementById('btnRight');
    const btnJump = document.getElementById('btnJump');

    function enableTouchUI() {
      isTouchDevice = true;
      touchControlsEl.classList.add('force-touch');
    }

    function updateDpadFromTouches(touchList) {
      let leftActive = false;
      let rightActive = false;
      const leftRect = btnLeft.getBoundingClientRect();
      const rightRect = btnRight.getBoundingClientRect();

      for (let i = 0; i < touchList.length; i++) {
        const t = touchList[i];
        const x = t.clientX;
        const y = t.clientY;
        const inVerticalRange = y >= Math.min(leftRect.top, rightRect.top) - 28 && y <= Math.max(leftRect.bottom, rightRect.bottom) + 28;
        if (!inVerticalRange) continue;

        if (x >= leftRect.left - 24 && x <= leftRect.right + 8) {
          leftActive = true;
        } else if (x >= rightRect.left - 8 && x <= rightRect.right + 24) {
          rightActive = true;
        }
      }

      keys.left = leftActive;
      keys.right = rightActive;
      btnLeft.classList.toggle('pressed', leftActive);
      btnRight.classList.toggle('pressed', rightActive);
    }

    if (dpadGroup) {
      ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach((evtName) => {
        dpadGroup.addEventListener(evtName, (e) => {
          e.preventDefault();
          sfx.unlock();
          enableTouchUI();
          updateDpadFromTouches(e.touches);
        }, { passive: false });
      });
    }

    if (btnJump) {
      btnJump.addEventListener('touchstart', (e) => {
        e.preventDefault();
        sfx.unlock();
        enableTouchUI();
        if (!keys.up) {
          keys.jumpJustPressed = true;
        }
        keys.up = true;
        btnJump.classList.add('pressed');
      }, { passive: false });

      ['touchend', 'touchcancel'].forEach((evtName) => {
        btnJump.addEventListener(evtName, (e) => {
          e.preventDefault();
          keys.up = false;
          btnJump.classList.remove('pressed');
        }, { passive: false });
      });
    }

    // Swipe-up anywhere on the game canvas to jump
    let swipeStartY = null;
    canvas.addEventListener('touchstart', (e) => {
      sfx.unlock();
      enableTouchUI();
      if (e.touches.length > 0) {
        swipeStartY = e.touches[0].clientY;
      }
    }, { passive: true });

    canvas.addEventListener('touchmove', (e) => {
      if (swipeStartY !== null && e.touches.length > 0) {
        const dy = swipeStartY - e.touches[0].clientY;
        if (dy > 28) {
          keys.jumpJustPressed = true;
          swipeStartY = null;
        }
      }
    }, { passive: true });

    canvas.addEventListener('touchend', () => {
      swipeStartY = null;
    }, { passive: true });

    function clearInputState() {
      keys.left = false;
      keys.right = false;
      keys.up = false;
      keys.jumpJustPressed = false;
      swipeStartY = null;
      btnLeft.classList.remove('pressed');
      btnRight.classList.remove('pressed');
      btnJump.classList.remove('pressed');
    }

    window.addEventListener('blur', () => {
      clearInputState();
      if (gameState === 'PLAYING') pauseGame();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        clearInputState();
        if (gameState === 'PLAYING') pauseGame();
      }
    });

    const mainVolumeSlider = document.getElementById('mainVolumeSlider');
    const sfxVolumeSlider = document.getElementById('sfxVolumeSlider');
    const musicVolumeSlider = document.getElementById('musicVolumeSlider');
    const settingsOverlay = document.getElementById('settingsOverlay');

    const muteToggle = document.getElementById('muteToggle');
    const reduceShakeToggle = document.getElementById('reduceShakeToggle');
    const hideCampaignToggle = document.getElementById('hideCampaignToggle');

    // The corner button, the M key and the Settings switch all show one state.
    function refreshMuteUi() {
      document.getElementById('muteBtn').textContent = sfx.muted ? tr('mute.off') : tr('mute.on');
      muteToggle.checked = sfx.muted;
    }

    function syncSettingsControls() {
      refreshMuteUi();
      reduceShakeToggle.checked = preferences.reduceShake;
      hideCampaignToggle.checked = preferences.hideCampaign;
      mainVolumeSlider.value = sfx.volume;
      sfxVolumeSlider.value = sfx.sfxVolume;
      musicVolumeSlider.value = sfx.musicVolume;
    }

    mainVolumeSlider.addEventListener('input', () => sfx.setVolume(mainVolumeSlider.value));
    sfxVolumeSlider.addEventListener('input', () => sfx.setSfxVolume(sfxVolumeSlider.value));
    musicVolumeSlider.addEventListener('input', () => sfx.setMusicVolume(musicVolumeSlider.value));

    muteToggle.addEventListener('change', () => {
      if (muteToggle.checked !== sfx.muted) sfx.toggleMute();
      refreshMuteUi();
    });
    reduceShakeToggle.addEventListener('change', () => setPreference('reduceShake', reduceShakeToggle.checked));
    hideCampaignToggle.addEventListener('change', () => setPreference('hideCampaign', hideCampaignToggle.checked));

    // The settings panel opens over whichever menu launched it (main menu or
    // pause screen) and simply returns there when it closes.
    function openSettings() {
      sfx.unlock();
      syncSettingsControls();
      settingsOverlay.classList.remove('hidden');
      document.getElementById('settingsTitle').focus();
    }

    function closeSettings() {
      settingsOverlay.classList.add('hidden');
      if (!document.getElementById('pauseOverlay').classList.contains('hidden')) {
        document.getElementById('resumeBtn').focus();
      } else if (!document.getElementById('startOverlay').classList.contains('hidden')) {
        document.getElementById('startTitle').focus();
      }
    }

    document.getElementById('settingsBtn').addEventListener('click', openSettings);
    document.getElementById('pauseSettingsBtn').addEventListener('click', openSettings);
    document.getElementById('settingsCloseBtn').addEventListener('click', closeSettings);

    document.getElementById('muteBtn').addEventListener('click', () => {
      sfx.unlock();
      sfx.toggleMute();
      refreshMuteUi();
    });
    refreshMuteUi();

    // ----------------------------------------------------------------------------
    // 4. GAME STATE & ENTITIES
    // ----------------------------------------------------------------------------
    let gameState = 'START';

    // 'nightmare' (Nightfall) or 'helpless' (Midnight) while that mode sets
    // the mood (music and menu colours), otherwise 'normal'. On the title
    // screen it follows the picker; afterwards it follows the run.
    function difficultyMood() {
      const picked = gameState === 'START'
        ? document.getElementById('difficultySelect').value
        : currentDifficulty.name.toLowerCase();
      return picked === 'nightmare' || picked === 'helpless' ? picked : 'normal';
    }
    let levelIndex = 0;
    let lastTimestamp = 0;
    let globalTime = 0;
    let cameraX = 0;
    let shakeTime = 0;
    let shakeIntensity = 0;

    let groundSegments = [];
    let trenches = [];
    let platforms = [];
    let icePatches = [];
    let cocoaStands = [];
    let trafficCrossings = [];
    let cars = [];
    let wardens = [];
    let dogs = [];
    let pedestrians = [];
    let fallingHazards = [];
    let baubles = [];
    let shieldPickups = [];
    let candyCanePickups = [];
    let buildings = [];
    let lampPosts = [];
    let snowflakes = [];
    let particles = [];
    let floatingTexts = [];

    // --- Biome stretch content (filled by buildWorld) ---
    let biomeSegments = [];      // [{ biome, biomeId, startX, endX }]
    let marketStalls = [];       // Market Mile festive booths
    let archways = [];           // Old Town narrow passages (walk-through arches)
    let trams = [];              // Old Town trams gliding along the street
    let pistons = [];            // Metro Dig timed press machines
    let barrierCarts = [];       // Metro Dig rolling temporary barriers
    let snowdrifts = [];         // Frostbite Boulevard slow-down drifts
    let helpers = [];            // Home Stretch cheering neighbours
    let bunting = [];            // Home Stretch celebration garlands
    let windowStories = [];      // Warm lit apartment windows with background vignettes (visual only)
    const biomeWind = { rng: Math.random, timer: 6, gustTimer: 0, strength: 0 };
    let lastBiomeId = '';

    let HOME_X = 7550;

    // ----------------------------------------------------------------------------
