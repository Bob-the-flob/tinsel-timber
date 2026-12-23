// 12B. ADAPTIVE MUSIC — procedural Web Audio soundtracks (no external files)
//      Eight tracks: title, score and homecoming-finale themes plus one per biome.
//      The director below picks what should play from the game state and the
//      carrier's position. Inside a biome border's blend zone (see biomeMixAt in
//      js/world/biomes.js) the outgoing track fades out while the incoming one
//      fades in, so the change is gradual as the carrier approaches the next biome.
//      Music shares the sound-effects AudioContext and follows the M mute toggle.
//      Nightmare and Helpless play their own version of all eight tracks: see
//      MUSIC_VARIANTS. Easy, Normal and Hard play the tracks as written.
// ----------------------------------------------------------------------------
const biomeMusic = (() => {
  // Playback levels and timing. Fades are exponential approaches (time constants
  // in seconds), so a crossfade starts gently and settles smoothly.
  const MUSIC_LEVEL = 0.45;        // master level, matching the lab's default volume
  const MUSIC_DUCK = 0.35;         // share of the level kept while the run is paused
  const MUSIC_TRACK_FADE = 1.6;    // layer crossfade time constant
  const MUSIC_BUS_FADE = 0.25;     // duck / mute time constant
  const MUSIC_RETIRE_LEVEL = 0.004; // a faded-out layer is stopped below this gain
  const MUSIC_LOOKAHEAD = 0.12;    // seconds of notes scheduled ahead of the audio clock
  const MUSIC_SCHEDULE_MS = 25;    // how often the scheduler looks ahead

  // Which soundtrack belongs to each biome id.
  const MUSIC_BIOME_TRACKS = Object.freeze({
    market: 'market',
    oldtown: 'oldtown',
    metro: 'metro',
    frostbite: 'frostbite',
    home: 'homestretch'
  });

  // Difficulty versions of the soundtracks: faster or slower, lower, with the
  // major intervals bent darker, plus an extra layer on top (playVariantLayer).
  const MUSIC_VARIANTS = Object.freeze({
    // ~28% faster and a half-step down; E, A and B are flattened.
    nightmare: Object.freeze({ tempoMult: 0.78, pitchShift: -1, flatten: Object.freeze([4, 9, 11]), wobble: 0 }),
    // Dragging and four semitones down; G is flattened too, with a ghostly detune.
    helpless: Object.freeze({ tempoMult: 2.15, pitchShift: -4, flatten: Object.freeze([4, 7, 9, 11]), wobble: 0.22 })
  });
  const MUSIC_MIN_STEP_MS = 75;

  let noteTransform = null; // set only while a variant's base track is scheduled

  function plainMidiToFreq(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  function midiToFreq(m) {
    return plainMidiToFreq(noteTransform ? noteTransform(m) : m);
  }

  function variantMidi(m, variant, step) {
    const pitchClass = ((Math.round(m) % 12) + 12) % 12;
    const flat = variant.flatten.includes(pitchClass) ? 1 : 0;
    return m - flat + variant.pitchShift + Math.sin((step + 1) * 0.7) * variant.wobble;
  }

  let musicCtx = null;     // shared AudioContext (created by sfx.unlock on the first gesture)
  let musicBus = null;     // master gain for all music, ducked on pause and muted with sfx
  let musicOut = null;     // destination for the instrument currently being scheduled
  const layers = new Map(); // track key -> { key, track, gain, current, step, nextTime, timer }

  function musicEnsureContext() {
    if (musicCtx) return true;
    if (!sfx.ctx) return false;
    musicCtx = sfx.ctx;
    musicBus = musicCtx.createGain();
    musicBus.gain.value = 0;
    musicBus.connect(sfx.masterGain || musicCtx.destination);
    return true;
  }

    // ---- Instruments ----
    function playBell(freq, time, duration = 0.35, gainVal = 0.14) {
      const osc = musicCtx.createOscillator();
      const overtone = musicCtx.createOscillator();
      const g = musicCtx.createGain();

      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, time);
      overtone.type = "sine";
      overtone.frequency.setValueAtTime(freq * 2.005, time);

      g.gain.setValueAtTime(0.0001, time);
      g.gain.exponentialRampToValueAtTime(gainVal, time + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, time + duration);

      osc.connect(g);
      overtone.connect(g);
      g.connect(musicOut);

      osc.start(time);
      overtone.start(time);
      osc.stop(time + duration + 0.03);
      overtone.stop(time + duration + 0.03);
    }

    function playChime(freq, time, duration = 0.55, gainVal = 0.09) {
      const osc = musicCtx.createOscillator();
      const g = musicCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, time);

      g.gain.setValueAtTime(0.0001, time);
      g.gain.exponentialRampToValueAtTime(gainVal, time + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, time + duration);

      osc.connect(g);
      g.connect(musicOut);
      osc.start(time);
      osc.stop(time + duration + 0.03);
    }

    function playBass(freq, time, duration = 0.25, gainVal = 0.16) {
      const osc = musicCtx.createOscillator();
      const filter = musicCtx.createBiquadFilter();
      const g = musicCtx.createGain();

      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq, time);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(340, time);

      g.gain.setValueAtTime(0.0001, time);
      g.gain.exponentialRampToValueAtTime(gainVal, time + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, time + duration);

      osc.connect(filter);
      filter.connect(g);
      g.connect(musicOut);
      osc.start(time);
      osc.stop(time + duration + 0.03);
    }

    function playPadChord(midiNotes, time, duration = 1.4, gainVal = 0.055) {
      midiNotes.forEach((m) => {
        const osc = musicCtx.createOscillator();
        const filter = musicCtx.createBiquadFilter();
        const g = musicCtx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(midiToFreq(m), time);
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(850, time);

        g.gain.setValueAtTime(0.0001, time);
        g.gain.linearRampToValueAtTime(gainVal, time + 0.16);
        g.gain.exponentialRampToValueAtTime(0.0001, time + duration);

        osc.connect(filter);
        filter.connect(g);
        g.connect(musicOut);
        osc.start(time);
        osc.stop(time + duration + 0.05);
      });
    }

    function playSleighShake(time, gainVal = 0.06) {
      const bufferSize = Math.floor(musicCtx.sampleRate * 0.055);
      const buffer = musicCtx.createBuffer(1, bufferSize, musicCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

      const noise = musicCtx.createBufferSource();
      noise.buffer = buffer;

      const bp = musicCtx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(7600, time);
      bp.Q.value = 3.2;

      const g = musicCtx.createGain();
      g.gain.setValueAtTime(gainVal, time);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.055);

      noise.connect(bp);
      bp.connect(g);
      g.connect(musicOut);
      noise.start(time);
    }

    function playWoodblock(time, freq = 620, gainVal = 0.11) {
      const osc = musicCtx.createOscillator();
      const g = musicCtx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, time);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.65, time + 0.045);

      g.gain.setValueAtTime(gainVal, time);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.055);

      osc.connect(g);
      g.connect(musicOut);
      osc.start(time);
      osc.stop(time + 0.06);
    }

    function playMetallicClank(time, gainVal = 0.09) {
      const osc = musicCtx.createOscillator();
      const osc2 = musicCtx.createOscillator();
      const g = musicCtx.createGain();
      osc.type = "square";
      osc2.type = "sawtooth";
      osc.frequency.setValueAtTime(290, time);
      osc2.frequency.setValueAtTime(417, time);
      g.gain.setValueAtTime(gainVal, time);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.09);

      const bp = musicCtx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(1200, time);
      bp.Q.value = 2.0;

      osc.connect(bp);
      osc2.connect(bp);
      bp.connect(g);
      g.connect(musicOut);
      osc.start(time);
      osc2.start(time);
      osc.stop(time + 0.1);
      osc2.stop(time + 0.1);
    }

    function playWindGust(time, duration = 0.9, gainVal = 0.055) {
      const bufferSize = Math.floor(musicCtx.sampleRate * duration);
      const buffer = musicCtx.createBuffer(1, bufferSize, musicCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

      const noise = musicCtx.createBufferSource();
      noise.buffer = buffer;

      const bp = musicCtx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(450, time);
      bp.frequency.exponentialRampToValueAtTime(1300, time + duration * 0.5);
      bp.frequency.exponentialRampToValueAtTime(380, time + duration);
      bp.Q.value = 3.5;

      const g = musicCtx.createGain();
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(gainVal, time + duration * 0.35);
      g.gain.exponentialRampToValueAtTime(0.0001, time + duration);

      noise.connect(bp);
      bp.connect(g);
      g.connect(musicOut);
      noise.start(time);
    }

    // ---- 8 Soundtracks (UI + 5 Biomes) ----
    const MUSIC_TRACKS = {
      title: {
        name: "Title Screen — Snowglobe Welcome",
        stepMs: 280,
        totalSteps: 32,
        stepsPerBar: 8,
        sections: ["Snowfall Intro", "Music Box Theme", "Warm Glow", "Looping Fade"],
        melody: [
          72, null, 76, 79, 84, null, 79, 76,
          81, null, 79, 77, 76, null, null, null,
          74, null, 77, 81, 83, null, 81, 79,
          84, null, 79, 76, 72, null, null, null
        ],
        chords: [
          [60, 64, 67, 71], [57, 60, 64, 67],
          [53, 57, 60, 64], [55, 59, 62, 65]
        ],
        tick(step, t) {
          const i = step % this.totalSteps;
          if (this.melody[i]) playChime(midiToFreq(this.melody[i]), t, 0.7, 0.11);
          if (i % 8 === 0) playPadChord(this.chords[Math.floor(i / 8)], t, 2.1, 0.05);
          if (i % 4 === 2) playBell(midiToFreq(96), t, 0.25, 0.03);
        }
      },

      score: {
        name: "Score Screen — Ornament Tally",
        stepMs: 170,
        totalSteps: 32,
        stepsPerBar: 8,
        sections: ["Tally Start", "Bonus Roll", "Star Check", "Repeat"],
        melody: [
          76, 79, 84, null, 83, 79, 76, null,
          77, 81, 86, null, 84, 81, 79, null,
          79, 83, 86, 88, 84, null, 81, null,
          79, 76, 79, 83, 84, null, null, null
        ],
        bass: [
          48, null, 55, null, 52, null, 55, null,
          53, null, 57, null, 50, null, 55, null,
          55, null, 59, null, 57, null, 53, null,
          50, null, 55, null, 48, null, null, null
        ],
        tick(step, t) {
          const i = step % this.totalSteps;
          if (this.melody[i]) playBell(midiToFreq(this.melody[i]), t, 0.24, 0.13);
          if (this.bass[i]) playBass(midiToFreq(this.bass[i]), t, 0.22, 0.12);
          if (i % 2 === 0) playSleighShake(t, 0.045);
        }
      },

      ending: {
        name: "End Sequence — Lights On the Tree",
        stepMs: 360,
        totalSteps: 32,
        stepsPerBar: 8,
        sections: ["Standing the Tree", "Stringing Lights", "Placing the Star", "Cozy Credits"],
        melody: [
          72, null, 76, null, 79, null, 84, null,
          83, null, 81, null, 79, null, null, null,
          77, null, 81, null, 84, null, 86, null,
          88, null, 84, null, 79, null, 84, null
        ],
        chords: [
          [60, 64, 67, 71], [55, 59, 62, 67],
          [53, 57, 60, 64], [60, 64, 67, 74]
        ],
        tick(step, t) {
          const i = step % this.totalSteps;
          if (this.melody[i]) {
            playBell(midiToFreq(this.melody[i]), t, 0.65, 0.11);
            playChime(midiToFreq(this.melody[i] + 12), t + 0.08, 0.75, 0.05);
          }
          if (i % 8 === 0) {
            const c = this.chords[Math.floor(i / 8)];
            playPadChord(c, t, 2.7, 0.065);
            playBass(midiToFreq(c[0] - 12), t, 0.9, 0.1);
          }
        }
      },

      market: {
        name: "Biome 1: Market Mile",
        stepMs: 185,
        totalSteps: 64,
        stepsPerBar: 8,
        sections: ["A — Awning Hop", "B — Bustling Crowds", "C — Hot Cider Stand", "D — Gift Shoppers"],
        melody: [
          72, null, 76, 79, 84, null, 79, 76,
          77, null, 79, 81, 79, null, null, null,
          74, null, 77, 81, 83, null, 81, 79,
          76, null, 79, 76, 72, null, 74, null,
          84, 83, 81, 79, 77, null, 76, 74,
          76, 79, 81, 83, 84, null, null, null,
          81, null, 79, 77, 76, null, 74, 72,
          74, null, 79, 74, 72, null, null, null
        ],
        bass: [
          48, null, 55, null, 48, null, 52, null,
          53, null, 48, null, 55, null, 52, null,
          50, null, 55, null, 50, null, 53, null,
          52, null, 55, null, 48, null, 55, null,
          57, null, 53, null, 50, null, 55, null,
          52, null, 55, null, 48, null, 52, null,
          53, null, 50, null, 52, null, 48, null,
          50, null, 55, null, 48, null, null, null
        ],
        tick(step, t) {
          const i = step % this.totalSteps;
          if (this.melody[i]) playBell(midiToFreq(this.melody[i]), t, 0.3, 0.13);
          if (this.bass[i]) playBass(midiToFreq(this.bass[i]), t, 0.25, 0.14);
          if (i % 2 === 0) playSleighShake(t, i % 4 === 0 ? 0.07 : 0.035);
          if (i % 8 === 0) playPadChord([60, 64, 67], t, 1.1, 0.028);
        }
      },

      oldtown: {
        name: "Biome 2: Old Town Crossings (3/4)",
        stepMs: 240,
        totalSteps: 48,
        stepsPerBar: 6,
        sections: ["A — Cobblestones", "B — Tram Ding!", "C — Narrow Alley", "D — Square Clock"],
        melody: [
          79, null, 76, 72, null, 76,
          81, null, 77, 74, null, 77,
          83, null, 79, 74, null, 79,
          84, null, 79, 76, null, null,
          86, null, 83, 79, null, 81,
          84, null, 81, 77, null, 79,
          83, null, 79, 74, null, 77,
          76, null, 74, 72, null, null
        ],
        chords: [
          [60, 64, 67], [65, 69, 72], [62, 67, 71], [60, 64, 67],
          [62, 67, 71], [65, 69, 72], [67, 71, 74], [60, 64, 67]
        ],
        tick(step, t) {
          const i = step % this.totalSteps;
          if (this.melody[i]) playChime(midiToFreq(this.melody[i]), t, 0.6, 0.11);
          if (i % 6 === 0) {
            const c = this.chords[Math.floor(i / 6)];
            playPadChord(c, t, 1.35, 0.048);
            playBass(midiToFreq(c[0] - 12), t, 0.4, 0.11);
          }
          if (i % 6 === 2 || i % 6 === 4) playSleighShake(t, 0.028);
          if (i === 12 || i === 36) playBell(midiToFreq(91), t, 0.45, 0.1);
        }
      },

      metro: {
        name: "Biome 3: Metro Dig",
        stepMs: 145,
        totalSteps: 48,
        stepsPerBar: 8,
        sections: ["A — Jackhammer Beat", "B — Moving Platforms", "C — Timed Barriers", "D — Rush Hour"],
        melody: [
          69, null, 72, 74, 76, null, 74, 72,
          75, null, 74, 72, 69, null, null, null,
          69, null, 72, 76, 79, null, 76, 75,
          74, null, 72, 69, 67, null, null, null,
          76, 76, null, 79, 81, null, 79, 76,
          74, 74, null, 72, 69, null, 72, null
        ],
        bass: [
          45, 45, null, 45, 48, null, 45, null,
          45, 45, null, 48, 50, null, 47, null,
          45, 45, null, 45, 52, null, 50, null,
          48, null, 45, null, 43, null, 47, null,
          45, null, 48, null, 50, null, 52, null,
          48, null, 47, null, 45, null, 43, null
        ],
        tick(step, t) {
          const i = step % this.totalSteps;
          if (this.melody[i]) playBell(midiToFreq(this.melody[i]), t, 0.18, 0.12);
          if (this.bass[i]) playBass(midiToFreq(this.bass[i]), t, 0.17, 0.19);
          if (i % 4 === 2) playMetallicClank(t, 0.08);
          if (i % 2 === 0) playWoodblock(t, i % 4 === 0 ? 520 : 680, 0.08);
        }
      },

      frostbite: {
        name: "Biome 4: Frostbite Boulevard",
        stepMs: 225,
        totalSteps: 48,
        stepsPerBar: 8,
        sections: ["A — Slippery Ice", "B — Gust of Wind", "C — Deep Snowdrift", "D — Blizzard Push"],
        melody: [
          76, null, 79, null, 83, null, 81, 79,
          78, null, 76, null, 74, null, null, null,
          79, null, 83, null, 86, null, 84, 83,
          81, null, 79, null, 76, null, null, null,
          88, null, 84, null, 83, null, 79, null,
          78, null, 74, null, 76, null, null, null
        ],
        chords: [
          [52, 55, 59], [50, 54, 57], [48, 52, 55], [47, 51, 54],
          [52, 55, 59], [48, 52, 55]
        ],
        tick(step, t) {
          const i = step % this.totalSteps;
          if (this.melody[i]) playChime(midiToFreq(this.melody[i]), t, 0.55, 0.1);
          if (i % 8 === 0) {
            const c = this.chords[Math.floor(i / 8)];
            playPadChord(c, t, 1.7, 0.05);
            playBass(midiToFreq(c[0] - 12), t, 0.5, 0.11);
          }
          if (i === 0 || i === 16 || i === 32) playWindGust(t, 1.2, 0.06);
          if (i % 4 === 2) playSleighShake(t, 0.025);
        }
      },

      homestretch: {
        name: "Biome 5: Home Stretch (Finale)",
        stepMs: 155,
        totalSteps: 48,
        stepsPerBar: 8,
        sections: ["Neighbours Cheer", "Up the Final Hill", "Street Lights!", "Grand Arrival"],
        melody: [
          72, 76, 79, 84, 83, 84, 88, null,
          86, 84, 81, 77, 79, 81, 83, null,
          84, 88, 91, 88, 86, 84, 81, 79,
          77, 81, 84, 86, 84, null, null, null,
          79, 83, 86, 88, 84, 81, 79, 76,
          77, 79, 81, 83, 84, null, null, null
        ],
        bass: [
          48, null, 52, null, 55, null, 60, null,
          53, null, 57, null, 55, null, 59, null,
          48, null, 55, null, 57, null, 53, null,
          50, null, 55, null, 48, null, null, null,
          55, null, 59, null, 60, null, 57, null,
          53, null, 55, null, 48, null, null, null
        ],
        tick(step, t) {
          const i = step % this.totalSteps;
          if (this.melody[i]) {
            playBell(midiToFreq(this.melody[i]), t, 0.36, 0.14);
            playChime(midiToFreq(this.melody[i] + 12), t, 0.45, 0.045);
          }
          if (this.bass[i]) playBass(midiToFreq(this.bass[i]), t, 0.25, 0.13);
          if (i % 2 === 0) playSleighShake(t, 0.068);
          if (i % 8 === 0) playPadChord([60, 64, 67, 72], t, 1.1, 0.032);
        }
      }
    };


  // ---- Difficulty variants ----
  // The extra layer each harder mode plays over every track, at its own pitch.
  function playVariantLayer(mood, i, t) {
    if (mood === 'nightmare') {
      if (i % 2 === 0) playWoodblock(t, i % 4 === 0 ? 440 : 580, 0.09);
      if (i % 4 === 0) {
        const root = i % 16 === 0 ? 36 : i % 8 === 0 ? 37 : 42; // dark Phrygian/tritone pulse
        playBass(plainMidiToFreq(root), t, 0.2, 0.16);
      }
      if (i % 16 === 0) playMetallicClank(t, 0.085);
    } else if (mood === 'helpless') {
      if (i % 8 === 0) {
        playPadChord([36, 42, 43], t, 2.8, 0.065); // minor-second / tritone drone
        playWindGust(t, 2.1, 0.065);
      }
      if (i % 12 === 0) playMetallicClank(t + 0.12, 0.055); // sparse hollow echo
      if (i % 4 === 2) playWoodblock(t, 240, 0.045);
      if (i % 16 === 4) playChime(plainMidiToFreq(85.35), t, 1.3, 0.055); // detuned music box
    }
  }

  function playStep(track, mood, step, t) {
    const variant = MUSIC_VARIANTS[mood];
    if (!variant) {
      track.tick(step, t);
      return;
    }
    noteTransform = m => variantMidi(m, variant, step);
    try {
      track.tick(step, t);
    } finally {
      noteTransform = null;
    }
    playVariantLayer(mood, step % track.totalSteps, t);
  }

  function stepSecondsFor(track, mood) {
    const variant = MUSIC_VARIANTS[mood];
    if (!variant) return track.stepMs / 1000;
    return Math.max(MUSIC_MIN_STEP_MS, Math.round(track.stepMs * variant.tempoMult)) / 1000;
  }

  // A layer is one track in one version, so changing the difficulty crossfades.
  function layerKeyFor(trackKey, mood) {
    return MUSIC_VARIANTS[mood] ? `${trackKey}:${mood}` : trackKey;
  }

  // ---- Layer scheduling ----
  // Each active track plays on its own gain node, so crossfades are simply two
  // gains moving in opposite directions. Notes are scheduled slightly ahead of the
  // audio clock, which keeps the rhythm steady even when the frame rate drops.
  function scheduleLayer(layer) {
    const now = musicCtx.currentTime;
    const stepSeconds = stepSecondsFor(layer.track, layer.mood);
    if (layer.nextTime < now) layer.nextTime = now + 0.02; // resync after a stall or suspension
    const horizon = now + MUSIC_LOOKAHEAD;
    let guard = 0;
    while (layer.nextTime < horizon && guard++ < 64) {
      const previousOut = musicOut;
      musicOut = layer.gain;
      try {
        playStep(layer.track, layer.mood, layer.step, layer.nextTime);
      } finally {
        musicOut = previousOut;
      }
      layer.step += 1;
      layer.nextTime += stepSeconds;
    }
  }

  function startLayer(key) {
    const [trackKey, mood = 'normal'] = key.split(':');
    const gain = musicCtx.createGain();
    gain.gain.value = 0;
    gain.connect(musicBus);
    const layer = {
      key,
      track: MUSIC_TRACKS[trackKey],
      mood,
      gain,
      current: 0,
      step: 0,
      nextTime: musicCtx.currentTime + 0.05,
      timer: null
    };
    layers.set(key, layer);
    scheduleLayer(layer);
    layer.timer = setInterval(() => scheduleLayer(layer), MUSIC_SCHEDULE_MS);
    return layer;
  }

  function stopLayer(layer) {
    clearInterval(layer.timer);
    layer.gain.disconnect();
    layers.delete(layer.key);
  }

  // ---- Director ----
  // Target track weights (0..1 each) for the current game state.
  function musicWeightsForState() {
    if (gameState === 'START') return { title: 1 };
    if (gameState === 'PLAYING' || gameState === 'PAUSED' || gameState === 'LEVEL_COMPLETE') {
      const weights = {};
      const carrierX = player.x + player.w * 0.5;
      for (const entry of biomeMixAt(carrierX)) {
        const key = MUSIC_BIOME_TRACKS[entry.biome.id];
        if (key) weights[key] = (weights[key] || 0) + entry.w;
      }
      return weights;
    }
    if (gameState === 'VICTORY') {
      const homecoming = typeof victorySequence !== 'undefined' && victorySequence && !victorySequence.resultsShown;
      return homecoming ? { ending: 1 } : { score: 1 };
    }
    return {}; // game over: everything fades out
  }

  // Equal-power crossfade curve: the squared gains of two overlapping tracks sum to 1.
  function musicGainForWeight(weight) {
    return Math.sin(Math.max(0, Math.min(1, weight)) * Math.PI / 2);
  }

  // Called once per frame from the game loop.
  function updateBiomeMusic(dt) {
    if (!musicEnsureContext()) return; // no audio context until the first user gesture
    const step = Math.max(0, dt);
    const mood = difficultyMood();
    const weights = {};
    for (const [trackKey, weight] of Object.entries(musicWeightsForState())) {
      weights[layerKeyFor(trackKey, mood)] = weight;
    }

    for (const key of Object.keys(weights)) {
      if (weights[key] > 0 && !layers.has(key)) startLayer(key);
    }

    const trackBlend = 1 - Math.exp(-step / MUSIC_TRACK_FADE);
    for (const layer of Array.from(layers.values())) {
      const target = musicGainForWeight(weights[layer.key] || 0);
      layer.current += (target - layer.current) * trackBlend;
      layer.gain.gain.value = layer.current;
      scheduleLayer(layer);
      if (target === 0 && layer.current < MUSIC_RETIRE_LEVEL) stopLayer(layer);
    }

    const duck = gameState === 'PAUSED' ? MUSIC_DUCK : 1;
    // Main volume already scales everything through the shared master gain, and
    // the music slider scales this bus on top of it (default 1 = MUSIC_LEVEL).
    const musicVolume = typeof sfx.musicVolume === 'number' && Number.isFinite(sfx.musicVolume) ? sfx.musicVolume : 1;
    const busTarget = sfx.muted ? 0 : MUSIC_LEVEL * musicVolume * duck;
    musicBus.gain.value += (busTarget - musicBus.gain.value) * (1 - Math.exp(-step / MUSIC_BUS_FADE));
  }

  return Object.freeze({
    tracks: MUSIC_TRACKS,
    biomeTracks: MUSIC_BIOME_TRACKS,
    variants: MUSIC_VARIANTS,
    weightsForState: musicWeightsForState,
    gainForWeight: musicGainForWeight,
    update: updateBiomeMusic,
    activeLayerKeys: () => Array.from(layers.keys()),
    busGain: () => (musicBus ? musicBus.gain.value : null)
  });
})();
