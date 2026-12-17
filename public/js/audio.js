// مؤثرات وموسيقى مولّدة بـ WebAudio — بدون أي ملفات خارجية
export class GameAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.volume = 0.7;
    this.muted = false;
    this.musicOn = true;
    this.musicTimer = null;
    this.step = 0;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return true; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      this.master.connect(this.ctx.destination);
      this.startMusic();
      return true;
    } catch { return false; }
  }

  applyConfig(cfg) {
    this.volume = cfg.volume ?? 0.7;
    this.muted = !!cfg.muted;
    this.musicOn = cfg.music !== false;
    if (this.master) this.master.gain.value = this.muted ? 0 : this.volume;
    if (this.ctx && this.musicOn && !this.musicTimer) this.startMusic();
    if (!this.musicOn && this.musicTimer) { clearInterval(this.musicTimer); this.musicTimer = null; }
  }

  tone(freq, dur = 0.15, type = 'sine', vol = 0.25, slideTo = null, delay = 0) {
    if (!this.ensure()) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  noise(dur = 0.3, vol = 0.2, freq = 1200, delay = 0) {
    if (!this.ensure()) return;
    const t0 = this.ctx.currentTime + delay;
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * dur, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = this.ctx.createBufferSource(); src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
    const gain = this.ctx.createGain(); gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }

  // موسيقى مرحة: أربيجو خفيف على سلم ماجور
  startMusic() {
    if (!this.ctx || this.musicTimer || !this.musicOn) return;
    const notes = [523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 440];
    const bass = [130.81, 196, 164.81, 196];
    this.musicTimer = setInterval(() => {
      if (this.muted || !this.musicOn) return;
      const i = this.step++;
      this.tone(notes[i % notes.length], 0.22, 'triangle', 0.055);
      if (i % 4 === 0) this.tone(bass[(i / 4) % bass.length], 0.5, 'sine', 0.09);
    }, 280);
  }

  play(kind) {
    switch (kind) {
      case 'dance': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.18, 'square', 0.12, null, i * 0.11)); break;
      case 'heart': this.tone(880, 0.25, 'sine', 0.2, 1320); this.tone(1320, 0.3, 'sine', 0.15, null, 0.12); break;
      case 'celebrate': case 'cinematic': case 'king':
        [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.35, 'triangle', 0.2, null, i * 0.1));
        this.noise(0.5, 0.08, 4000, 0.2); break;
      case 'jump': this.tone(300, 0.2, 'sine', 0.18, 700); break;
      case 'banana': this.tone(900, 0.4, 'sawtooth', 0.1, 200); break;
      case 'hammer': this.noise(0.25, 0.35, 300); this.tone(90, 0.3, 'sine', 0.4, 50); break;
      case 'water': this.noise(0.7, 0.25, 900); this.tone(600, 0.4, 'sine', 0.1, 300, 0.1); break;
      case 'rocket': this.noise(0.8, 0.15, 2000); this.tone(200, 0.8, 'sawtooth', 0.06, 1200); this.noise(0.4, 0.25, 500, 0.85); break;
      case 'surprise': this.tone(700, 0.15, 'square', 0.15, 1400); this.tone(1400, 0.25, 'square', 0.12, null, 0.15); break;
      case 'portal': case 'rescue': this.tone(400, 0.5, 'sine', 0.18, 1600); break;
      case 'energy_blast': this.tone(150, 0.5, 'sawtooth', 0.2, 900); this.noise(0.5, 0.2, 1500); break;
      case 'boss_spawn': this.tone(110, 0.8, 'sawtooth', 0.25, 55); this.tone(165, 0.8, 'square', 0.12, 82, 0.1); break;
      case 'boss_hit': this.noise(0.15, 0.25, 600); this.tone(180, 0.15, 'square', 0.15, 90); break;
      case 'boss_defeat': [784, 659, 523, 392].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.2, null, i * 0.18)); this.noise(0.8, 0.2, 400, 0.3); break;
      case 'boss_win': [392, 392, 523, 659].forEach((f, i) => this.tone(f, 0.3, 'square', 0.14, null, i * 0.16)); break;
      case 'move_left': case 'move_right': this.tone(500, 0.12, 'sine', 0.1, 650); break;
      default: this.tone(660, 0.15, 'sine', 0.12);
    }
  }
}
