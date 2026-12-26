// Procedural Web Audio API Wuxia & Steel-Clash SFX Engine (zero external files)

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.rainNode = null;
    this.rainGain = null;
    this.noiseBuffer = null;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();

    // Shared 2-second white noise buffer
    const len = this.ctx.sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    this._startRain();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.rainGain && this.ctx) {
      this.rainGain.gain.setTargetAtTime(muted ? 0 : 0.045, this.ctx.currentTime, 0.12);
    }
  }

  _startRain() {
    if (!this.ctx || !this.noiseBuffer || this.rainNode) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1150;
    filter.Q.value = 0.65;

    const gain = this.ctx.createGain();
    gain.gain.value = this.muted ? 0 : 0.045;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();
    this.rainNode = src;
    this.rainGain = gain;
  }

  _playNoise(duration, freqStart, freqEnd, q, peakGain, type = 'bandpass') {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freqStart, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  _playTone(freqStart, freqEnd, duration, type, peakGain, delay = 0) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  // Grounded wet-stone armored boot footstep tap
  playFootstep(isLeft = true) {
    this._playNoise(0.055, isLeft ? 1150 : 1320, 340, 1.4, 0.085);
    this._playTone(isLeft ? 105 : 118, 48, 0.055, 'triangle', 0.055);
  }

  // Hero sword slash whoosh
  playSlash(heavy = false) {
    this._playNoise(heavy ? 0.24 : 0.16, heavy ? 900 : 1900, heavy ? 220 : 480, 1.8, heavy ? 0.26 : 0.18);
    this._playTone(heavy ? 240 : 420, heavy ? 85 : 150, 0.14, 'triangle', 0.08);
  }

  // Boss giant weapon heavy swing
  playBossSwing() {
    this._playNoise(0.32, 620, 140, 1.2, 0.32);
    this._playTone(135, 48, 0.26, 'sawtooth', 0.1);
  }

  // Sekiro-grade perfect metallic parry CLANG!
  playPerfectParry() {
    this._playNoise(0.11, 5200, 1800, 1.1, 0.35, 'highpass');
    // Inharmonic bell/blade partials
    const partials = [
      [1480, 1420, 0.55, 0.24],
      [2340, 2290, 0.48, 0.18],
      [3710, 3620, 0.36, 0.14],
      [5120, 4980, 0.25, 0.09],
    ];
    for (const [f1, f2, dur, vol] of partials) {
      this._playTone(f1, f2, dur, 'sine', vol);
    }
    this._playTone(210, 90, 0.14, 'triangle', 0.18);
  }

  // Standard block (duller clank)
  playBlock() {
    this._playNoise(0.09, 2600, 900, 1.5, 0.24);
    this._playTone(760, 520, 0.22, 'triangle', 0.16);
    this._playTone(1190, 980, 0.18, 'sine', 0.11);
  }

  // Shield clunk (attacking Boss shield)
  playShieldDeflect() {
    this._playNoise(0.12, 1200, 320, 2.0, 0.25);
    this._playTone(320, 180, 0.22, 'square', 0.1);
    this._playTone(540, 440, 0.18, 'sine', 0.1);
  }

  // Sword cuts Boss / Hero
  playHit(isCrit = false) {
    this._playNoise(0.16, 1600, 260, 0.9, isCrit ? 0.38 : 0.28);
    this._playTone(isCrit ? 170 : 125, 36, 0.22, 'sine', isCrit ? 0.34 : 0.24);
    if (isCrit) {
      this._playTone(1920, 1280, 0.28, 'sine', 0.14);
    }
  }

  // Hero takes damage
  playHeroHurt() {
    this._playNoise(0.24, 900, 120, 0.8, 0.38);
    this._playTone(95, 32, 0.32, 'sawtooth', 0.24);
  }

  // Perilous "危" attack warning chime
  playPeril() {
    this._playTone(987, 940, 0.42, 'sawtooth', 0.12);
    this._playTone(1396, 1360, 0.46, 'sine', 0.15, 0.03);
    this._playNoise(0.18, 3200, 1400, 3.0, 0.12);
  }

  // Dash / Qinggong step
  playDash() {
    this._playNoise(0.15, 2400, 620, 2.2, 0.16);
  }

  // Posture broken / execution window!
  playPostureBreak() {
    this._playTone(880, 440, 0.5, 'sine', 0.2);
    this._playTone(1320, 1760, 0.4, 'triangle', 0.14, 0.04);
    this._playTone(110, 42, 0.45, 'sine', 0.32);
  }

  // Defeat heavy calligraphy slam drum
  playDefeat() {
    this._playTone(108, 34, 0.95, 'sine', 0.42);
    this._playTone(162, 52, 0.72, 'triangle', 0.18);
    this._playNoise(0.28, 520, 80, 0.9, 0.3);
  }

  // Victory temple bronze bell
  playVictory() {
    const notes = [330, 495, 660, 990];
    notes.forEach((n, idx) => {
      this._playTone(n, n * 0.992, 1.4, 'sine', 0.14 / (idx * 0.45 + 1), idx * 0.07);
    });
    this._playTone(165, 162, 1.5, 'triangle', 0.16);
  }
}
