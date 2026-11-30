// Procedural Web Audio Synthesizer — zero external asset files needed!
class SoundManager {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem('asherfun_muted') === 'true';
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    localStorage.setItem('asherfun_muted', String(this.muted));
    if (!this.muted) this.pop(520);
    return this.muted;
  }

  tone(freq = 440, duration = 0.12, type = 'sine', gainVal = 0.14, slideTo = null) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  pop(freq = 480) {
    this.tone(freq, 0.08, 'triangle', 0.16, freq * 1.35);
  }

  click() {
    this.tone(660, 0.045, 'sine', 0.1, 420);
  }

  launch() {
    this.tone(140, 0.35, 'sawtooth', 0.16, 520);
  }

  laser() {
    this.tone(980, 0.18, 'sawtooth', 0.1, 260);
  }

  boom(intensity = 1) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const dur = Math.min(0.65, 0.28 + intensity * 0.2);
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.8);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(65, ctx.currentTime + dur);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.28 * Math.min(1.4, intensity), ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
  }

  snap() {
    this.tone(240, 0.16, 'square', 0.16, 55);
  }

  win() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => this.tone(n, 0.22, 'triangle', 0.18), idx * 85);
    });
  }
}

export const sound = new SoundManager();
