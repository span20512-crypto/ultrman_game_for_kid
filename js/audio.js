// 轻量音频：全部用 WebAudio 合成，柔和、无素材依赖（PRD 第 8 章）
const Sound = {
  ctx: null,
  sfxOn: true,
  bgmOn: true,
  _bgmTimer: null,

  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) { this.ctx = null; }
  },
  _tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || !this.sfxOn) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  },
  click() { this._tone(660, 0.08, 'triangle', 0.1); },
  hit() { this._tone(320, 0.12, 'sine', 0.14, 160); },
  heavy() { this._tone(220, 0.2, 'sine', 0.16, 90); },
  jump() { this._tone(380, 0.14, 'triangle', 0.08, 620); },
  beam() { this._tone(500, 0.4, 'sawtooth', 0.09, 1200); },
  full() { this._tone(880, 0.12, 'triangle', 0.1); setTimeout(() => this._tone(1174, 0.18, 'triangle', 0.1), 110); },
  tick() { this._tone(740, 0.09, 'square', 0.05); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this._tone(f, 0.22, 'triangle', 0.1), i * 140)); },
  soft() { this._tone(440, 0.15, 'sine', 0.07); },

  // 轻快的背景琶音循环，音量低于音效
  startBgm() {
    if (!this.ctx || !this.bgmOn || this._bgmTimer) return;
    const notes = [392, 494, 587, 494, 440, 523, 659, 523];
    let i = 0;
    this._bgmTimer = setInterval(() => {
      if (!this.bgmOn) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = notes[i % notes.length];
      g.gain.setValueAtTime(0.035, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t); osc.stop(t + 0.32);
      i++;
    }, 340);
  },
  stopBgm() {
    if (this._bgmTimer) { clearInterval(this._bgmTimer); this._bgmTimer = null; }
  },
};
