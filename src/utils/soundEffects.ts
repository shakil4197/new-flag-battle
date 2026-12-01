// C-major pentatonic frequencies for musical ball bounces harmonized with the soft background track
const BOUNCE_NOTES = [
  261.63, // C4
  293.66, // D4
  329.63, // E4
  392.0,  // G4
  440.0,  // A4
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
];

// Soft warm chord progression (Cmaj9 -> Am9 -> Fmaj9 -> G6)
const MUSIC_CHORDS: Array<{ bass: number; pad: number[]; arp: number[] }> = [
  { bass: 130.81, pad: [261.63, 329.63, 392.0, 493.88], arp: [523.25, 659.25, 783.99, 659.25] },
  { bass: 110.0,  pad: [220.0, 261.63, 329.63, 392.0],  arp: [440.0, 523.25, 659.25, 523.25] },
  { bass: 87.31,  pad: [174.61, 220.0, 261.63, 329.63], arp: [349.23, 440.0, 523.25, 659.25] },
  { bass: 98.0,   pad: [196.0, 246.94, 293.66, 392.0],  arp: [392.0, 493.88, 587.33, 493.88] },
];

class SoundEffectsEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private muted: boolean = false;
  private musicRunning: boolean = false;
  private musicTimer: number | null = null;
  private musicStep: number = 0;

  private lastClashTime: number = 0;
  private lastBounceTime: number = 0;
  private lastKoTime: number = 0;
  private lastRingPassTime: number = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Soft dynamics compressor prevents distortion when music + many ball sounds mix
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-14, ctx.currentTime);
      compressor.knee.setValueAtTime(18, ctx.currentTime);
      compressor.ratio.setValueAtTime(4, ctx.currentTime);
      compressor.attack.setValueAtTime(0.005, ctx.currentTime);
      compressor.release.setValueAtTime(0.15, ctx.currentTime);
      compressor.connect(ctx.destination);

      this.masterGain = ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.92, ctx.currentTime);
      this.masterGain.connect(compressor);

      // Background music bus — warm and clearly audible
      this.musicGain = ctx.createGain();
      this.musicGain.gain.setValueAtTime(0.32, ctx.currentTime);
      this.musicGain.connect(this.masterGain);

      // Ball & game SFX bus
      this.sfxGain = ctx.createGain();
      this.sfxGain.gain.setValueAtTime(0.72, ctx.currentTime);
      this.sfxGain.connect(this.masterGain);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public startMusic(): void {
    const ctx = this.ensureContext();
    if (!ctx || this.musicRunning) return;
    this.musicRunning = true;

    const beatMs = 540; // ~111 BPM warm chilled arcade pulse
    const scheduleStep = () => {
      if (!this.musicRunning || !this.ctx || !this.musicGain) return;
      if (this.ctx.state !== 'running' || this.muted) return;

      const now = this.ctx.currentTime;
      const chordIdx = Math.floor(this.musicStep / 4) % MUSIC_CHORDS.length;
      const beatInBar = this.musicStep % 4;
      const chord = MUSIC_CHORDS[chordIdx];

      // 1. Warm filtered chord pad on beat 0 of every bar
      if (beatInBar === 0) {
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1150, now);
        filter.Q.setValueAtTime(0.7, now);
        filter.connect(this.musicGain);

        const barDur = (beatMs * 4) / 1000;
        chord.pad.forEach((freq) => {
          if (!this.ctx) return;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now);

          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.linearRampToValueAtTime(0.14, now + 0.25);
          gain.gain.setValueAtTime(0.12, now + barDur - 0.35);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + barDur + 0.08);

          osc.connect(gain);
          gain.connect(filter);
          osc.start(now);
          osc.stop(now + barDur + 0.12);
        });

        // Soft warm sub-bass note
        const bassOsc = this.ctx.createOscillator();
        const bassGain = this.ctx.createGain();
        bassOsc.type = 'sine';
        bassOsc.frequency.setValueAtTime(chord.bass, now);
        bassGain.gain.setValueAtTime(0.0001, now);
        bassGain.gain.linearRampToValueAtTime(0.28, now + 0.08);
        bassGain.gain.exponentialRampToValueAtTime(0.0001, now + barDur);
        bassOsc.connect(bassGain);
        bassGain.connect(this.musicGain);
        bassOsc.start(now);
        bassOsc.stop(now + barDur + 0.05);
      }

      // 2. Soft melodic electric-kalimba pluck on each beat
      const arpFreq = chord.arp[beatInBar];
      const pluckOsc = this.ctx.createOscillator();
      const pluckGain = this.ctx.createGain();
      pluckOsc.type = 'sine';
      pluckOsc.frequency.setValueAtTime(arpFreq, now);
      pluckGain.gain.setValueAtTime(0.0001, now);
      pluckGain.gain.linearRampToValueAtTime(0.16, now + 0.018);
      pluckGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      pluckOsc.connect(pluckGain);
      pluckGain.connect(this.musicGain);
      pluckOsc.start(now);
      pluckOsc.stop(now + 0.45);

      // Gentle soft kick pulse on beats 0 and 2
      if (beatInBar === 0 || beatInBar === 2) {
        const kickOsc = this.ctx.createOscillator();
        const kickGain = this.ctx.createGain();
        kickOsc.type = 'sine';
        kickOsc.frequency.setValueAtTime(118, now);
        kickOsc.frequency.exponentialRampToValueAtTime(46, now + 0.11);
        kickGain.gain.setValueAtTime(0.22, now);
        kickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        kickOsc.connect(kickGain);
        kickGain.connect(this.musicGain);
        kickOsc.start(now);
        kickOsc.stop(now + 0.16);
      }

      this.musicStep += 1;
    };

    scheduleStep();
    this.musicTimer = window.setInterval(scheduleStep, beatMs);
  }

  public stopMusic(): void {
    this.musicRunning = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.92, this.ctx.currentTime, 0.03);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  // Crisp musical ball-on-border bounce sound harmonized with the soft background music
  public playBorderBounce(intensity: number = 0.6, isOuterRing: boolean = false): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    if (now - this.lastBounceTime < 0.055) return;
    this.lastBounceTime = now;

    const notePool = isOuterRing ? BOUNCE_NOTES.slice(3) : BOUNCE_NOTES.slice(0, 7);
    const freq = notePool[Math.floor(Math.random() * notePool.length)];

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.04, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.96, now + 0.085);

    const vol = Math.min(0.18, 0.065 + intensity * 0.11);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playClash(intensity: number = 0.5): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    if (now - this.lastClashTime < 0.065) return;
    this.lastClashTime = now;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = BOUNCE_NOTES[Math.floor(Math.random() * BOUNCE_NOTES.length)];
    osc.frequency.setValueAtTime(baseFreq * 1.2, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.72, now + 0.055);

    const vol = Math.min(0.11, 0.035 + intensity * 0.07);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  // Subtle shimmer when a ball passes through the inner ring into the outer ring zone
  public playRingPass(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    if (now - this.lastRingPassTime < 0.08) return;
    this.lastRingPassTime = now;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, now);
    osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.09);

    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playKnockout(remainingCount: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const minInterval = remainingCount > 40 ? 0.07 : 0.035;
    if (now - this.lastKoTime < minInterval) return;
    this.lastKoTime = now;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = remainingCount <= 16 ? 'sine' : 'triangle';

    const progress = 1 - Math.min(250, Math.max(1, remainingCount)) / 250;
    const startFreq = 350 + progress * 440;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(startFreq * 0.45, now + 0.13);

    const vol = remainingCount <= 16 ? 0.22 : 0.12;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playStageAlert(isFinalTwo: boolean): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const notes = isFinalTwo ? [523.25, 659.25, 783.99] : [440, 587.33];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.09;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.32);
    });
  }

  public playChampionFanfare(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const notes = [
      { freq: 523.25, delay: 0, dur: 0.24 },
      { freq: 659.25, delay: 0.11, dur: 0.24 },
      { freq: 783.99, delay: 0.22, dur: 0.28 },
      { freq: 1046.5, delay: 0.36, dur: 0.7 },
    ];

    notes.forEach(({ freq, delay, dur }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + delay;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.24, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    });
  }

  public playCountdownTick(isGo: boolean = false): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isGo ? 880 : 523.25, now);
    gain.gain.setValueAtTime(isGo ? 0.18 : 0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (isGo ? 0.24 : 0.1));
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + (isGo ? 0.26 : 0.11));
  }
}

export const soundFX = new SoundEffectsEngine();
