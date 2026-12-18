// 1. WEB AUDIO API RETRO SOUND SYNTHESIZER
    // ----------------------------------------------------------------------------
    class SoundEngine {
      constructor() {
        this.ctx = null;
        this.muted = false;
      }

      unlock() {
        if (!this.ctx) {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (AudioCtx) {
            this.ctx = new AudioCtx();
          }
        }
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume();
        }
      }

      toggleMute() {
        this.muted = !this.muted;
        return this.muted;
      }

      playTone(freq, type, duration, vol = 0.14, slideTo = null, delay = 0) {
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
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + duration + 0.02);
      }

      playNoise(duration, vol = 0.15, filterFreq = 900, delay = 0) {
        if (this.muted || !this.ctx) return;
        const now = this.ctx.currentTime + delay;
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
        gain.connect(this.ctx.destination);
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

      sfxHomecomingDoor() {
        this.playTone(170, 'sawtooth', 0.42, 0.045, 85);
        this.playNoise(0.16, 0.035, 520);
        this.playTone(120, 'triangle', 0.12, 0.08, 75, 0.38);
      }

      sfxHomecomingStruggle() {
        [0, 0.42, 0.96].forEach((delay, i) => {
          this.playTone(105 + i * 18, 'square', 0.11, 0.07, 70, delay);
          this.playNoise(0.09, 0.045, 380, delay);
        });
        this.playTone(240, 'triangle', 0.2, 0.05, 180, 1.28);
        this.playTone(190, 'triangle', 0.24, 0.05, 140, 1.52);
      }

      sfxHomecomingFlourish(quality = 1, hasGoldenStar = false) {
        if (quality < 0.34) {
          // A gentle comic descent for a spectacularly unsuccessful tree.
          const comicNotes = [392, 370, 349, 330, 294];
          comicNotes.forEach((freq, i) => {
            this.playTone(freq, 'triangle', 0.18, 0.11, freq * 0.94, i * 0.18);
            this.playTone(freq * 0.5, 'sine', 0.2, 0.05, null, i * 0.18);
          });
          this.playTone(220, 'sawtooth', 0.5, 0.055, 165, 0.98);
          return;
        }

        const notes = [
          [523, 0.16, 0.00],
          [659, 0.16, 0.16],
          [784, 0.18, 0.32],
          [1047, 0.28, 0.50],
          [784, 0.14, 0.76],
          [1047, 0.22, 0.92]
        ];
        notes.forEach(([freq, duration, delay]) => {
          this.playTone(freq, 'triangle', duration, 0.12, null, delay);
          this.playTone(freq * 0.5, 'sine', duration, 0.045, null, delay);
        });
        const chord = hasGoldenStar ? [523, 659, 784, 1047, 1319] : [523, 659, 784, 1047];
        chord.forEach((freq, i) => {
          this.playTone(freq, 'triangle', 0.62, 0.075, null, 1.16 + i * 0.025);
        });
        if (quality >= 0.85) {
          this.playTone(1568, 'sine', 0.42, 0.07, null, 1.28);
          this.playTone(2093, 'sine', 0.36, 0.045, null, 1.40);
        }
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
    }

    const sfx = new SoundEngine();
    // Keep the game playable when opened as a standalone HTML file without its helper script.
    const fallbackDifficulties = {
      easy: { name: 'Easy', damageMultiplier: 0.7 },
      normal: { name: 'Normal', damageMultiplier: 1 },
      hard: { name: 'Hard', damageMultiplier: 1.35 }
    };
    const fallbackGameLogic = {
      canEndRun: state => state === 'PLAYING',
      getDifficulty: key => fallbackDifficulties[key] || fallbackDifficulties.normal,
      scaleDamage: (amount, difficulty) => Math.max(1, Math.round(amount * (difficulty && difficulty.damageMultiplier || 1))),
      registerBaubleCombo: (combo, remainingTime, comboWindow = 5) => {
        const nextCombo = remainingTime > 0 ? combo + 1 : 1;
        return { combo: nextCombo, timer: comboWindow, points: nextCombo > 1 ? nextCombo * 50 : 0 };
      },
      absorbShield: charges => charges > 0
        ? { absorbed: true, remainingCharges: charges - 1 }
        : { absorbed: false, remainingCharges: 0 },
      calculateScore: ({ treeFullness, collectedBaubleCount, totalBaubleCount, timeBonus, bonusPoints, comboPoints = 0 }) => {
        const fullnessPoints = treeFullness * 20;
        const baublePoints = collectedBaubleCount * 150;
        const timePoints = Math.max(0, Math.round(timeBonus));
        const isPerfect = treeFullness >= 100 && collectedBaubleCount === totalBaubleCount;
        const starPoints = isPerfect ? 1500 : 0;
        return {
          fullnessPoints,
          baublePoints,
          timePoints,
          starPoints,
          extraPoints: bonusPoints,
          comboPoints,
          isPerfect,
          total: fullnessPoints + baublePoints + timePoints + starPoints + bonusPoints + comboPoints
        };
      }
    };
    const loadedGameLogic = window.GameLogic || {};
    const gameLogic = Object.assign({}, fallbackGameLogic, loadedGameLogic);
    if (typeof loadedGameLogic.registerBaubleCombo !== 'function' || typeof loadedGameLogic.absorbShield !== 'function') {
      // A cached older helper may not know about the newest pickups or score fields.
      gameLogic.calculateScore = fallbackGameLogic.calculateScore;
    }
    let currentDifficulty = gameLogic.getDifficulty('normal');
    let bestScore = 0;
    try {
      const storedBest = Number(window.localStorage.getItem('firHomeBestScore'));
      if (Number.isFinite(storedBest) && storedBest > 0) bestScore = storedBest;
    } catch (error) {
      // Storage can be unavailable in private or restricted browsing contexts.
    }
    document.getElementById('startBestScore').textContent = `Personal best: ${bestScore.toLocaleString()}`;

    // ----------------------------------------------------------------------------
