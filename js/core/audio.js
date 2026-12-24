// 1. WEB AUDIO API RETRO SOUND SYNTHESIZER
    // ----------------------------------------------------------------------------
    class SoundEngine {
      constructor() {
        this.ctx = null;
        this.muted = localStorage.getItem('tinsel-muted') === 'on';
        this.volume = Number(localStorage.getItem('tinsel-volume') ?? 0.7);
        this.sfxVolume = Number(localStorage.getItem('tinsel-sfx-volume') ?? 0.8);
        this.musicVolume = Number(localStorage.getItem('tinsel-music-volume') ?? 1);
        this.masterGain = null;
        this.sfxGain = null;
        this.gameOverBus = null;
      }

      unlock() {
        if (!this.ctx) {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (AudioCtx) {
            this.ctx = new AudioCtx();
            this.masterGain = this.ctx.createGain();
            this.sfxGain = this.ctx.createGain();
            this.sfxGain.gain.value = this.sfxVolume;
            this.masterGain.gain.value = this.volume;
            this.sfxGain.connect(this.masterGain);
            this.masterGain.connect(this.ctx.destination);
          }
        }
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume();
        }
      }

      setVolume(value) {
        this.volume = Math.max(0, Math.min(1, Number(value)));
        localStorage.setItem('tinsel-volume', String(this.volume));
        if (this.masterGain) this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
      }

      setSfxVolume(value) {
        this.sfxVolume = Math.max(0, Math.min(1, Number(value)));
        localStorage.setItem('tinsel-sfx-volume', String(this.sfxVolume));
        if (this.sfxGain) this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.03);
      }

      // Music runs on its own bus (see js/core/music.js), which reads this
      // value on the next frame — no audio graph work needed here.
      setMusicVolume(value) {
        this.musicVolume = Math.max(0, Math.min(1, Number(value)));
        localStorage.setItem('tinsel-music-volume', String(this.musicVolume));
      }

      toggleMute() {
        this.muted = !this.muted;
        localStorage.setItem('tinsel-muted', this.muted ? 'on' : 'off');
        if (this.muted) this.stopGameOver();
        return this.muted;
      }

      playTone(freq, type, duration, vol = 0.14, slideTo = null, delay = 0, output = null) {
        if (this.muted || !this.ctx) return;
        const now = this.ctx.currentTime + delay;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (slideTo) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
        }
        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
        osc.connect(gain);
        gain.connect(output || this.sfxGain || this.ctx.destination);
        osc.start(now);
        osc.stop(now + duration + 0.02);
      }

      playNoise(duration, vol = 0.15, filterFreq = 900) {
        if (this.muted || !this.ctx) return;
        const now = this.ctx.currentTime;
        const bufferSize = Math.floor(this.ctx.sampleRate * duration);
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(filterFreq, now);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxGain || this.ctx.destination);
        noise.start(now);
      }

      sfxJump() {
        this.playTone(190, 'square', 0.16, 0.11, 460);
      }

      sfxLand() {
        this.playTone(110, 'triangle', 0.09, 0.12, 55);
      }

      sfxBauble() {
        this.playTone(660, 'sine', 0.11, 0.14, null, 0);
        this.playTone(880, 'sine', 0.11, 0.14, null, 0.06);
        this.playTone(1320, 'triangle', 0.22, 0.16, null, 0.12);
      }

      sfxRestStart() {
        this.playNoise(0.18, 0.12, 600);
        this.playTone(280, 'triangle', 0.15, 0.12, 160);
      }

      sfxRestEnd() {
        this.playTone(220, 'square', 0.12, 0.10, 390);
      }

      sfxTickWarning() {
        this.playTone(780, 'sine', 0.05, 0.08);
      }

      sfxDamage() {
        this.playNoise(0.28, 0.22, 420);
        this.playTone(180, 'sawtooth', 0.25, 0.16, 55);
      }

      sfxDogBark() {
        this.playTone(260, 'sawtooth', 0.08, 0.11, 140, 0);
        this.playTone(310, 'sawtooth', 0.10, 0.11, 130, 0.10);
      }

      sfxCarHonk() {
        this.playTone(340, 'sawtooth', 0.14, 0.09, 315, 0);
        this.playTone(420, 'sawtooth', 0.24, 0.09, 385, 0.16);
      }

      sfxWhistle() {
        for (let i = 0; i < 6; i++) {
          this.playTone(2750, 'sine', 0.055, 0.13, 2950, i * 0.065);
          this.playTone(2450, 'triangle', 0.055, 0.08, 2600, i * 0.065);
        }
      }

      sfxCocoaHeal() {
        this.playTone(523, 'sine', 0.12, 0.13, null, 0);
        this.playTone(659, 'sine', 0.12, 0.13, null, 0.08);
        this.playTone(784, 'sine', 0.14, 0.13, null, 0.16);
        this.playTone(1046, 'triangle', 0.26, 0.15, null, 0.24);
      }

      sfxShield() {
        this.playTone(740, 'sine', 0.12, 0.12, 980, 0);
        this.playTone(1110, 'triangle', 0.18, 0.10, 1480, 0.08);
      }

      // --- Random street event cues ---
      sfxEventWarning() {
        this.playTone(622, 'square', 0.12, 0.12, null, 0);
        this.playTone(622, 'square', 0.12, 0.12, null, 0.16);
        this.playTone(830, 'square', 0.3, 0.14, null, 0.32);
      }

      sfxEventStart() {
        this.playTone(523, 'triangle', 0.1, 0.13, null, 0);
        this.playTone(659, 'triangle', 0.1, 0.13, null, 0.09);
        this.playTone(784, 'triangle', 0.1, 0.13, null, 0.18);
        this.playTone(1047, 'triangle', 0.24, 0.15, null, 0.27);
      }

      sfxSleighBells() {
        for (let i = 0; i < 7; i++) {
          this.playTone(1568 + (i % 2) * 210, 'sine', 0.07, 0.1, null, i * 0.11);
        }
      }

      sfxWindGust() {
        this.playNoise(1.6, 0.2, 500);
        this.playTone(180, 'sine', 1.4, 0.07, 90, 0);
      }

      sfxSnowCrash() {
        this.playNoise(0.5, 0.24, 300);
        this.playTone(90, 'triangle', 0.35, 0.16, 45, 0);
      }

      sfxSledgeWhoosh() {
        this.playTone(340, 'sawtooth', 0.4, 0.1, 120, 0);
      }

      sfxReindeerCharge() {
        this.playTone(150, 'square', 0.1, 0.11, 110, 0);
        this.playTone(150, 'square', 0.1, 0.11, 110, 0.18);
        this.playTone(220, 'sawtooth', 0.3, 0.12, 160, 0.36);
      }

      sfxPloughRumble() {
        this.playNoise(1.2, 0.18, 220);
        this.playTone(70, 'sawtooth', 1.1, 0.1, 55, 0);
      }

      sfxLightsChime() {
        [523, 659, 784, 1047, 1319].forEach((freq, i) => {
          this.playTone(freq, 'sine', 0.2, 0.12, null, i * 0.1);
        });
      }

      sfxCarolersSing() {
        [659, 587, 523, 659, 784].forEach((freq, i) => {
          this.playTone(freq, 'triangle', 0.16, 0.1, null, i * 0.17);
        });
      }

      sfxPresentsDrop() {
        this.playTone(240, 'square', 0.12, 0.1, 130, 0);
        this.playNoise(0.2, 0.14, 700);
      }

      // --- Subtle resting-animation cues ---
      sfxRestPop() {
        this.playTone(340, 'triangle', 0.045, 0.07, 150);
      }

      sfxRestBranchSlap() {
        this.playNoise(0.09, 0.08, 1200);
        this.playTone(170, 'triangle', 0.06, 0.06, 95);
      }

      sfxRestSlip() {
        this.playTone(320, 'sine', 0.14, 0.07, 680);
        this.playNoise(0.12, 0.05, 2200);
      }

      sfxRestBird() {
        this.playTone(880, 'triangle', 0.07, 0.05, 620);
      }

      sfxRestRpsShoot() {
        this.playTone(440, 'sine', 0.05, 0.06);
        this.playTone(587, 'sine', 0.07, 0.07, null, 0.05);
      }

      sfxRestWatch() {
        this.playTone(1320, 'sine', 0.04, 0.04);
      }

      sfxRestPuff() {
        this.playNoise(0.10, 0.04, 1600);
      }

      sfxVictory() {
        const notes = [
          [392, 0.18, 0.00],
          [523, 0.18, 0.20],
          [523, 0.10, 0.40],
          [587, 0.10, 0.52],
          [523, 0.10, 0.64],
          [494, 0.10, 0.76],
          [440, 0.18, 0.88],
          [440, 0.18, 1.08],
          [587, 0.18, 1.28],
          [659, 0.10, 1.48],
          [587, 0.10, 1.60],
          [523, 0.10, 1.72],
          [494, 0.18, 1.84],
          [392, 0.18, 2.04],
          [659, 0.35, 2.24],
          [523, 0.45, 2.62]
        ];
        notes.forEach(([f, d, t]) => {
          this.playTone(f, 'triangle', d, 0.15, null, t);
          this.playTone(f * 0.5, 'sine', d, 0.08, null, t);
        });
      }

      // "Jingle bells" gone wrong: the opening in a minor key, sagging at the end.
      // It waits a moment so the hit that ended the run is heard first, and plays on
      // its own bus so that leaving the screen early can cut the remaining notes.
      sfxGameOver() {
        if (this.muted || !this.ctx) return;
        this.stopGameOver();
        this.gameOverBus = this.ctx.createGain();
        this.gameOverBus.connect(this.sfxGain || this.ctx.destination);
        const notes = [
          [311, 0.18, 0.35],
          [311, 0.18, 0.57],
          [311, 0.34, 0.79],
          [311, 0.18, 1.25],
          [392, 0.18, 1.47],
          [262, 0.22, 1.69],
          [294, 0.18, 1.95],
          [311, 0.95, 2.17, 208]
        ];
        notes.forEach(([frequency, duration, delay, slideTo]) => {
          this.playTone(frequency, 'triangle', duration, 0.14, slideTo, delay, this.gameOverBus);
          this.playTone(frequency * 0.5, 'sine', duration, 0.08, slideTo ? slideTo * 0.5 : null, delay, this.gameOverBus);
        });
      }

      stopGameOver() {
        if (!this.gameOverBus) return;
        const now = this.ctx.currentTime;
        this.gameOverBus.gain.setValueAtTime(1, now);
        this.gameOverBus.gain.linearRampToValueAtTime(0, now + 0.05);
        this.gameOverBus = null;
      }

      sfxFinaleFlourish() {
        const notes = [
          [523, 0.16, 0.00],
          [659, 0.16, 0.12],
          [784, 0.19, 0.24],
          [1047, 0.2, 0.39],
          [1319, 0.24, 0.56],
          [1047, 0.18, 0.76],
          [1568, 0.38, 0.92]
        ];
        notes.forEach(([frequency, duration, delay]) => {
          this.playTone(frequency, 'sine', duration, 0.12, null, delay);
          this.playTone(frequency * 0.5, 'triangle', duration, 0.055, null, delay);
        });
      }
    }

    const sfx = new SoundEngine();
    // Keep the game playable when opened as a standalone HTML file without its helper script.
    const fallbackDifficulties = {
      easy: { name: 'Easy', damageMultiplier: 0.7, cocoaStandsPerSegment: 4, shieldStarsPerSegment: 6 },
      normal: { name: 'Normal', damageMultiplier: 1, cocoaStandsPerSegment: 4, shieldStarsPerSegment: 6 },
      hard: { name: 'Hard', damageMultiplier: 1.35, cocoaStandsPerSegment: 4, shieldStarsPerSegment: 6 },
      nightmare: { name: 'Nightmare', damageMultiplier: 1.6, cocoaStandsPerSegment: 2, shieldStarsPerSegment: 3 },
      helpless: { name: 'Helpless', damageMultiplier: 1.35, cocoaStandsPerSegment: 0, shieldStarsPerSegment: 0, helpless: true, finishMultiplier: 2 }
    };
    const fallbackGameLogic = {
      canEndRun: state => state === 'PLAYING',
      getDifficulty: key => fallbackDifficulties[key] || fallbackDifficulties.normal,
      scaleDamage: (amount, difficulty) => Math.max(1, Math.round(amount * (difficulty && difficulty.damageMultiplier || 1))),
      getRecoveryCounts: difficulty => (difficulty && difficulty.helpless ? { cocoaStandsPerSegment: 0, shieldStarsPerSegment: 0 } : {
        cocoaStandsPerSegment: Math.max(1, Math.min(4, difficulty && Number.isFinite(difficulty.cocoaStandsPerSegment) ? Math.round(difficulty.cocoaStandsPerSegment) : 4)),
        shieldStarsPerSegment: Math.max(1, Math.min(6, difficulty && Number.isFinite(difficulty.shieldStarsPerSegment) ? Math.round(difficulty.shieldStarsPerSegment) : 6))
      }),
      registerBaubleCombo: (combo, remainingTime, comboWindow = 5) => {
        const nextCombo = remainingTime > 0 ? combo + 1 : 1;
        return { combo: nextCombo, timer: comboWindow, points: nextCombo > 1 ? nextCombo * 50 : 0 };
      },
      absorbShield: charges => charges > 0
        ? { absorbed: true, remainingCharges: charges - 1 }
        : { absorbed: false, remainingCharges: 0 },
      calculateEndlessScore: ({ collectedBaubleCount, bonusPoints = 0, comboPoints = 0 }) => {
        const baublePoints = collectedBaubleCount * 150;
        return { baublePoints, extraPoints: bonusPoints, comboPoints, total: baublePoints + bonusPoints + comboPoints };
      },
      calculateScore: ({ treeFullness, collectedBaubleCount, totalBaubleCount, timeBonus, bonusPoints, comboPoints = 0, finishMultiplier = 1 }) => {
        const fullnessPoints = treeFullness * 20;
        const baublePoints = collectedBaubleCount * 150;
        const timePoints = Math.max(0, Math.round(timeBonus));
        const isPerfect = treeFullness >= 100 && collectedBaubleCount === totalBaubleCount;
        const starPoints = isPerfect ? 1500 : 0;
        const subtotal = fullnessPoints + baublePoints + timePoints + starPoints + bonusPoints + comboPoints;
        const finishBonus = subtotal * (finishMultiplier - 1);
        return {
          fullnessPoints,
          baublePoints,
          timePoints,
          starPoints,
          extraPoints: bonusPoints,
          comboPoints,
          finishBonus,
          isPerfect,
          total: subtotal + finishBonus
        };
      }
    };
    const loadedGameLogic = window.GameLogic || {};
    const gameLogic = Object.assign({}, fallbackGameLogic, loadedGameLogic);
    if (typeof loadedGameLogic.registerBaubleCombo !== 'function' || typeof loadedGameLogic.absorbShield !== 'function') {
      // A cached older helper may not know about the newest pickups or score fields.
      gameLogic.calculateScore = fallbackGameLogic.calculateScore;
    }
    if (typeof loadedGameLogic.calculateEndlessScore !== 'function') {
      // Nor about the endless mode's score (Object.assign would keep the
      // fallback anyway, but say so explicitly for clarity).
      gameLogic.calculateEndlessScore = fallbackGameLogic.calculateEndlessScore;
    }
    let currentDifficulty = gameLogic.getDifficulty('normal');

    // Midnight (internal key 'helpless'): no pickups, nothing restores the tree.
    function isHelplessRun() {
      return Boolean(currentDifficulty.helpless);
    }

    // What a completed run multiplies its score and banked baubles by.
    function getFinishMultiplier() {
      return currentDifficulty.finishMultiplier || 1;
    }

    // Every heal goes through here. Returns how much was actually restored.
    // `evenAtMidnight` is for heals a custom challenge asked for.
    function restoreTree(amount, evenAtMidnight = false) {
      if (isHelplessRun() && !evenAtMidnight) return 0;
      const before = player.treeFullness;
      player.treeFullness = Math.min(100, before + amount);
      return player.treeFullness - before;
    }

    // ----------------------------------------------------------------------------
