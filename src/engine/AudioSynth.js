// Лёгкий процедурный звук на Web Audio API: без внешних файлов, игра работает офлайн сразу.

export class AudioSynth {
  constructor(enabled = true) {
    this.enabled = enabled;
    this.ctx = null;
    this.master = null;
    this.noiseBuf = null;
    this.lastPlay = {};
    this.drillNodes = null;
    this.paused = false;
  }

  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.enabled ? 0.38 : 0;
        this.master.connect(this.ctx.destination);
        const len = this.ctx.sampleRate;
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    } catch (_) { /* Web Audio недоступен */ }
  }

  setEnabled(v) {
    this.enabled = !!v;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.enabled && !this.paused ? 0.38 : 0, this.ctx.currentTime, 0.04);
    }
  }

  setPaused(v) {
    this.paused = !!v;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.enabled && !this.paused ? 0.38 : 0, this.ctx.currentTime, 0.05);
    }
  }

  _tone(freqStart, freqEnd, dur, type = 'sine', volume = 0.5, delay = 0) {
    if (!this.ctx || !this.enabled || this.paused) return;
    try {
      const t0 = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freqStart), t0);
      if (freqEnd !== freqStart) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(volume, t0 + Math.min(0.012, dur * 0.2));
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
      osc.connect(g); g.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.03);
    } catch (_) { /* ignore */ }
  }

  _noise(dur, filterFreq = 1500, filterType = 'bandpass', volume = 0.4, freqEnd = null, delay = 0) {
    if (!this.ctx || !this.enabled || this.paused || !this.noiseBuf) return;
    try {
      const t0 = this.ctx.currentTime + delay;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const flt = this.ctx.createBiquadFilter();
      flt.type = filterType;
      flt.frequency.setValueAtTime(filterFreq, t0);
      if (freqEnd) flt.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t0 + dur);
      flt.Q.value = 1.4;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(volume, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(flt); flt.connect(g); g.connect(this.master);
      src.start(t0, (t0 * 0.37) % 0.8);
      src.stop(t0 + dur + 0.02);
    } catch (_) { /* ignore */ }
  }

  play(name, intensity = 1) {
    if (!this.ctx || !this.enabled || this.paused) return;
    const now = performance.now();
    const minGap = name === 'click' ? 40 : (name === 'drum' ? 35 : 65);
    if (this.lastPlay[name] && now - this.lastPlay[name] < minGap) return;
    this.lastPlay[name] = now;
    const v = Math.max(0.2, Math.min(1.6, intensity));

    switch (name) {
      case 'click': this._tone(620, 880, 0.06, 'triangle', 0.28 * v); break;
      case 'squeak':
        this._tone(950, 1650, 0.1, 'square', 0.11 * v);
        this._tone(1650, 820, 0.13, 'square', 0.1 * v, 0.08);
        break;
      case 'bass':
        this._tone(120, 32, 0.38, 'sine', 0.85 * v);
        this._noise(0.22, 380, 'lowpass', 0.4 * v);
        break;
      case 'slip':
        this._tone(1300, 240, 0.45, 'sine', 0.42 * v);
        break;
      case 'boing':
        this._tone(140, 780, 0.28, 'triangle', 0.55 * v);
        this._tone(520, 1100, 0.2, 'sine', 0.25 * v, 0.06);
        break;
      case 'splash':
        this._noise(0.42, 2600, 'bandpass', 0.65 * v, 400);
        this._tone(280, 90, 0.2, 'sine', 0.3 * v);
        break;
      case 'cluck':
        for (let i = 0; i < 3; i++) this._tone(720 + (i % 2) * 140, 380, 0.08, 'sawtooth', 0.14 * v, i * 0.095);
        break;
      case 'meow':
        this._tone(560, 920, 0.16, 'sawtooth', 0.11 * v);
        this._tone(920, 480, 0.26, 'sawtooth', 0.1 * v, 0.15);
        break;
      case 'pop':
        this._tone(420, 130, 0.11, 'triangle', 0.5 * v);
        this._noise(0.08, 1200, 'highpass', 0.2 * v);
        break;
      case 'confetti':
        this._noise(0.38, 1800, 'bandpass', 0.5 * v, 3800);
        for (let i = 0; i < 5; i++) this._tone(700 + i * 180, 1200 + i * 200, 0.09, 'sine', 0.14 * v, i * 0.04);
        break;
      case 'zap':
        this._tone(1400, 90, 0.24, 'sawtooth', 0.25 * v);
        this._noise(0.28, 3400, 'highpass', 0.4 * v);
        break;
      case 'siren':
        for (let i = 0; i < 4; i++) this._tone(i % 2 ? 620 : 880, i % 2 ? 880 : 620, 0.24, 'square', 0.09 * v, i * 0.24);
        break;
      case 'coin':
        this._tone(988, 988, 0.08, 'square', 0.12 * v);
        this._tone(1318, 1318, 0.2, 'square', 0.12 * v, 0.08);
        break;
      case 'win':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this._tone(f, f, 0.24, 'triangle', 0.32 * v, i * 0.11));
        this._noise(0.5, 3000, 'bandpass', 0.2 * v, 5000, 0.4);
        break;
      case 'lose':
        [392, 349, 311, 262].forEach((f, i) => this._tone(f, f * 0.92, 0.26, 'sawtooth', 0.12 * v, i * 0.16));
        break;
      case 'drum':
        this._tone(170, 48, 0.22, 'sine', 0.85 * v);
        this._noise(0.1, 700, 'lowpass', 0.35 * v);
        break;
      case 'cymbal':
        this._noise(0.75, 5200, 'highpass', 0.35 * v, 7000);
        break;
      case 'magnet':
        this._tone(180, 480, 0.55, 'sawtooth', 0.12 * v);
        break;
      case 'gravity':
        this._tone(90, 660, 0.6, 'sine', 0.4 * v);
        this._tone(660, 120, 0.5, 'sine', 0.35 * v, 0.62);
        break;
      case 'ufo':
        this._tone(440, 620, 0.25, 'sine', 0.22 * v);
        this._tone(620, 380, 0.35, 'sine', 0.22 * v, 0.25);
        break;
      case 'hole':
        this._tone(300, 38, 1.1, 'sawtooth', 0.2 * v);
        this._noise(1.1, 1200, 'lowpass', 0.35 * v, 120);
        break;
      case 'champagne':
        this._tone(320, 110, 0.08, 'triangle', 0.6 * v);
        this._noise(0.35, 4200, 'highpass', 0.25 * v, 7000, 0.05);
        break;
      case 'glass':
        [1800, 2350, 3100].forEach((f, i) => this._tone(f, f * 0.98, 0.16, 'sine', 0.13 * v, i * 0.03));
        break;
      case 'knock':
        this._noise(0.09, 650, 'lowpass', 0.45 * v);
        this._tone(160, 70, 0.1, 'triangle', 0.4 * v);
        break;
      case 'whoosh':
        this._noise(0.3, 500, 'bandpass', 0.3 * v, 1900);
        break;
      case 'drillFall':
        this._tone(340, 45, 0.7, 'sawtooth', 0.18 * v);
        this._noise(0.3, 2400, 'bandpass', 0.4 * v, 600, 0.35);
        break;
      default:
        this._tone(440, 660, 0.1, 'sine', 0.2 * v);
    }
  }

  setDrillActive(active) {
    if (!active || !this.ctx || !this.enabled || this.paused) {
      if (this.drillNodes) {
        const dn = this.drillNodes;
        this.drillNodes = null;
        try {
          dn.gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.06);
          setTimeout(() => { try { dn.osc.stop(); dn.osc2.stop(); } catch (_) {} }, 240);
        } catch (_) { /* already stopped */ }
      }
      return;
    }
    if (this.drillNodes) return;
    try {
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const flt = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth'; osc.frequency.value = 92;
      osc2.type = 'square'; osc2.frequency.value = 184;
      flt.type = 'lowpass'; flt.frequency.value = 620;
      gain.gain.value = 0.0001;
      gain.gain.setTargetAtTime(0.055, this.ctx.currentTime, 0.15);
      osc.connect(flt); osc2.connect(flt); flt.connect(gain); gain.connect(this.master);
      osc.start(); osc2.start();
      this.drillNodes = { osc, osc2, gain };
    } catch (_) { this.drillNodes = null; }
  }
}
