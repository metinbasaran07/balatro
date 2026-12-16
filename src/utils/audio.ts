class BalatroAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  public enabled = true;
  public musicEnabled = true;
  public volume = 0.45;

  private ensureCtx(): { ctx: AudioContext; out: AudioNode } | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.85;
        this.masterGain.connect(this.ctx.destination);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.ctx || !this.masterGain) return null;
    return { ctx: this.ctx, out: this.masterGain };
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.16,
    freqEnd?: number,
    delay = 0,
    lowpassHz?: number
  ) {
    const audioEnv = this.ensureCtx();
    if (!audioEnv) return;
    const { ctx, out } = audioEnv;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);
    }

    const vol = Math.max(0.0001, gainPeak * this.volume);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    if (lowpassHz) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(lowpassHz, now);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(out);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  public syncMusic() {
    if (!this.enabled || !this.musicEnabled) {
      this.stopMusic();
      return;
    }
    if (this.musicTimer !== null) return;

    // Lush Balatro-inspired 7/4 hypnotic synth lounge progression (Am9 - Fmaj9 - Dm9 - E7sus4/E7)
    const chords = [
      { bass: 110.0, pad: [220.0, 261.63, 329.63, 493.88] },
      { bass: 87.31, pad: [174.61, 220.0, 261.63, 392.0] },
      { bass: 73.42, pad: [146.83, 174.61, 220.0, 329.63] },
      { bass: 82.41, pad: [164.81, 207.65, 246.94, 349.23] },
    ];
    const melody = [523.25, 493.88, 440.0, 392.0, 440.0, 523.25, 659.25];

    this.musicTimer = window.setInterval(() => {
      if (!this.enabled || !this.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const chordIdx = Math.floor(this.musicStep / 7) % chords.length;
      const beatInBar = this.musicStep % 7;
      const { bass, pad } = chords[chordIdx];

      if (beatInBar === 0) {
        this.playTone(bass, 2.1, 'triangle', 0.055, undefined, 0, 420);
        pad.forEach((f, idx) => {
          this.playTone(f, 2.25, 'sine', 0.024, undefined, idx * 0.04, 1400);
        });
      }
      if (beatInBar === 3) {
        this.playTone(bass * 1.5, 0.9, 'sine', 0.036, undefined, 0, 520);
      }
      if (beatInBar === 2 || beatInBar === 4 || beatInBar === 6) {
        const mNote = melody[(this.musicStep + chordIdx) % melody.length];
        this.playTone(mNote, 0.52, 'triangle', 0.02, undefined, 0, 1600);
      }
      this.musicStep += 1;
    }, 365);
  }

  public stopMusic() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  cardSelect(selectedCount = 1) {
    this.syncMusic();
    const pitch = 340 + selectedCount * 48;
    this.playTone(pitch, 0.065, 'triangle', 0.19, pitch * 1.24, 0, 2600);
  }

  cardDeselect() {
    this.playTone(280, 0.055, 'sine', 0.13, 185);
  }

  cardDeal() {
    this.syncMusic();
    this.playTone(170, 0.048, 'triangle', 0.11, 320, 0, 1800);
  }

  buttonClick() {
    this.syncMusic();
    this.playTone(460, 0.045, 'triangle', 0.11, 350, 0, 2200);
  }

  reroll() {
    this.playTone(320, 0.055, 'triangle', 0.15, 560);
    this.playTone(490, 0.075, 'sine', 0.13, 740, 0.045);
  }

  nope() {
    this.playTone(310, 0.11, 'sawtooth', 0.12, 195, 0, 1200);
    this.playTone(195, 0.18, 'triangle', 0.14, 125, 0.08);
  }

  bossGong() {
    this.playTone(98, 0.65, 'triangle', 0.22, 72, 0, 900);
    this.playTone(146.83, 0.55, 'sine', 0.15, 130.81, 0.03);
  }

  scoreSlam() {
    this.playTone(145, 0.18, 'triangle', 0.24, 78, 0, 1100);
    this.playTone(523.25, 0.22, 'sine', 0.17, 783.99, 0.025);
    this.playTone(1046.5, 0.18, 'triangle', 0.11, undefined, 0.04);
  }

  chipScore(stepIndex = 0) {
    const base = 440 * Math.pow(1.059463, Math.min(stepIndex, 22));
    this.playTone(base, 0.095, 'sine', 0.19, base * 1.15);
    this.playTone(base * 2, 0.05, 'triangle', 0.06);
  }

  multScore(stepIndex = 0) {
    const base = 320 * Math.pow(1.059463, Math.min(stepIndex, 20));
    this.playTone(base, 0.11, 'sawtooth', 0.11, base * 1.25, 0, 2000);
    this.playTone(base * 1.5, 0.08, 'triangle', 0.08);
  }

  xMultScore(stepIndex = 0) {
    const base = 523.25 * Math.pow(1.06, Math.min(stepIndex, 16));
    this.playTone(base, 0.17, 'triangle', 0.21, base * 1.48, 0, 2800);
    this.playTone(base * 1.5, 0.15, 'sine', 0.15, base * 2, 0.025);
  }

  coin() {
    this.syncMusic();
    this.playTone(987.77, 0.065, 'sine', 0.16);
    this.playTone(1318.51, 0.16, 'sine', 0.18, undefined, 0.055);
  }

  shatter() {
    this.playTone(760, 0.09, 'sawtooth', 0.14, 170, 0, 2200);
    this.playTone(480, 0.13, 'square', 0.1, 85, 0.04, 1400);
  }

  packOpen() {
    this.syncMusic();
    this.playTone(260, 0.12, 'triangle', 0.16, 520);
    this.playTone(520, 0.18, 'sine', 0.16, 780, 0.07);
  }

  packTear() {
    this.syncMusic();
    this.playTone(190, 0.14, 'sawtooth', 0.14, 640, 0, 1900);
    this.playTone(440, 0.16, 'triangle', 0.18, 880, 0.05);
    this.playTone(659.25, 0.22, 'sine', 0.16, 1046.5, 0.11);
  }

  tarotUse() {
    this.syncMusic();
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.2, 'sine', 0.15, n * 1.04, idx * 0.045);
    });
  }

  planetLevelUp() {
    this.syncMusic();
    const notes = [440.0, 554.37, 659.25, 880.0, 1108.73];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.24, 'triangle', 0.14, undefined, idx * 0.05, 2800);
    });
  }

  scoreTick(step = 0) {
    const f = 560 + (step % 6) * 55;
    this.playTone(f, 0.045, 'sine', 0.09, f * 1.12);
  }

  roundWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.22, 'triangle', 0.16, undefined, idx * 0.07);
    });
  }

  gameOver() {
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.28, 'sawtooth', 0.11, undefined, idx * 0.12, 1100);
    });
  }
}

export const audio = new BalatroAudio();
