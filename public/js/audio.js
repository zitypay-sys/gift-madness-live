// GIFT DISCO LIVE — مؤثرات WebAudio + موسيقى disco-music.mp3 (أصلية)
// الموسيقى لا تبدأ إلا بتفاعل المستخدم أو في وضع OBS (سياسة autoplay).
export class DiscoAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.volume = 0.7;
    this.muted = false;
    this.musicOn = true;
    this.unlocked = false;
    this.music = new Audio('/disco-music.mp3');
    this.music.loop = true;
    this.music.preload = 'auto';
    this.music.volume = 0;
  }

  // force=true في وضع OBS حيث يسمح المتصفح بالتشغيل التلقائي
  ensure(force = false) {
    if (!force && !this.unlocked) {
      // أول تفاعل حقيقي يفتح الصوت
      this.unlocked = true;
    }
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : this.volume;
        this.master.connect(this.ctx.destination);
      } catch { /* الصوت اختياري */ }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    this.syncMusic();
    return !!this.ctx;
  }

  applyConfig(cfg = {}) {
    if (cfg.volume != null) this.volume = Math.min(1, Math.max(0, cfg.volume));
    if (cfg.muted != null) this.muted = !!cfg.muted;
    if (cfg.music != null) this.musicOn = cfg.music !== false;
    if (this.master) this.master.gain.value = this.muted ? 0 : this.volume;
    this.syncMusic();
  }

  syncMusic() {
    this.music.volume = this.muted ? 0 : Math.min(1, this.volume * 0.85);
    const shouldPlay = this.musicOn && (this.unlocked || this.forceObs);
    if (shouldPlay && this.music.paused) this.music.play().catch(() => {});
    if (!this.musicOn && !this.music.paused) this.music.pause();
  }

  tone(freq, dur = 0.15, type = 'sine', vol = 0.22, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.03);
  }

  noise(dur = 0.4, vol = 0.15, freq = 1600, delay = 0, type = 'bandpass') {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const buffer = this.ctx.createBuffer(1, Math.max(1, this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = this.ctx.createBufferSource(); src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter(); filter.type = type; filter.frequency.value = freq;
    const gain = this.ctx.createGain(); gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }

  // هتاف جمهور: ضوضاء متصاعدة مع صفارات خفيفة
  cheer(big = false) {
    this.noise(big ? 1.4 : 0.8, big ? 0.22 : 0.13, 1100, 0, 'bandpass');
    this.noise(big ? 1.1 : 0.6, 0.08, 2600, 0.08, 'highpass');
    [1568, 2093, 2637].forEach((f, i) => this.tone(f, 0.28, 'sine', 0.045, f * 1.25, 0.1 + i * 0.14));
  }

  play(kind) {
    if (!this.ctx) return;
    switch (kind) {
      case 'gift': // عملات + أربيجو لامع
        [1319, 1568, 2093].forEach((f, i) => this.tone(f, 0.16, 'square', 0.09, null, i * 0.07));
        this.tone(2637, 0.35, 'triangle', 0.14, null, 0.22);
        break;
      case 'levelup':
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.24, 'triangle', 0.18, null, i * 0.1));
        this.noise(0.5, 0.07, 4200, 0.35, 'highpass');
        break;
      case 'cheer': case 'welcome': this.cheer(false); break;
      case 'victory': case 'battle_end': case 'mic': case 'stage':
        [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.2, null, i * 0.14));
        this.cheer(true);
        break;
      case 'celebrate': case 'combo': case 'spotlight':
        [659, 784, 988, 1319, 1568].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.16, null, i * 0.08));
        this.noise(0.45, 0.08, 3800, 0.15, 'highpass');
        break;
      case 'battle_start': // طبول مواجهة
        [0, 0.22, 0.44].forEach(d => { this.tone(98, 0.3, 'sine', 0.35, 55, d); this.noise(0.12, 0.12, 500, d); });
        this.tone(392, 0.5, 'sawtooth', 0.1, 587, 0.66);
        break;
      case 'vote_start': case 'vote_end':
        this.tone(880, 0.14, 'square', 0.1); this.tone(1175, 0.22, 'square', 0.1, null, 0.13);
        break;
      case 'dance': case 'command':
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.16, 'square', 0.1, null, i * 0.09));
        break;
      case 'jump': this.tone(320, 0.2, 'sine', 0.16, 720); break;
      case 'exit': this.tone(660, 0.35, 'sine', 0.1, 330); break;
      case 'click': this.tone(1200, 0.06, 'square', 0.07); break;
      case 'toast': this.tone(988, 0.14, 'sine', 0.1, 1319); break;
      case 'camera': case 'lighting': case 'move':
        this.tone(740, 0.12, 'sine', 0.08, 990); break;
      default: this.tone(660, 0.14, 'sine', 0.1);
    }
  }
}
