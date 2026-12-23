// Procedural sound only: a little engine, drift hiss, item chimes and a
// bouncy marimba loop, all synthesised with WebAudio. No audio files.
export class GameAudio {
  constructor() { this.ctx = null; this.muted = false; this.musicTimer = 0; this.step = 0; }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = 0.5; this.master.connect(this.ctx.destination);
    this.engineOsc = this.ctx.createOscillator(); this.engineOsc.type = 'sawtooth';
    this.engineFilter = this.ctx.createBiquadFilter(); this.engineFilter.type = 'lowpass'; this.engineFilter.frequency.value = 700;
    this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter).connect(this.engineGain).connect(this.master);
    this.engineOsc.start();
    const noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.noise = this.ctx.createBufferSource(); this.noise.buffer = noise; this.noise.loop = true;
    this.noiseFilter = this.ctx.createBiquadFilter(); this.noiseFilter.type = 'bandpass'; this.noiseFilter.frequency.value = 900;
    this.noiseGain = this.ctx.createGain(); this.noiseGain.gain.value = 0;
    this.noise.connect(this.noiseFilter).connect(this.noiseGain).connect(this.master);
    this.noise.start();
  }
  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }
  tone(freq, dur = 0.16, type = 'sine', vol = 0.22, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(this.master); osc.start(t); osc.stop(t + dur + 0.02);
  }
  update(dt, speedRatio, drifting, racing) {
    if (!this.ctx) return;
    const target = racing && !this.muted ? 0.028 + speedRatio * 0.05 : 0;
    this.engineGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    this.engineOsc.frequency.setTargetAtTime(62 + speedRatio * 210 + (drifting ? 26 : 0), this.ctx.currentTime, 0.05);
    this.engineFilter.frequency.setTargetAtTime(500 + speedRatio * 1600, this.ctx.currentTime, 0.1);
    this.noiseGain.gain.setTargetAtTime(drifting && racing && !this.muted ? 0.055 : 0, this.ctx.currentTime, 0.06);
    if (racing && !this.muted) {
      this.musicTimer -= dt;
      if (this.musicTimer <= 0) {
        this.musicTimer = 0.235;
        const bass = [131, 0, 165, 0, 196, 0, 165, 0, 147, 0, 175, 0, 220, 0, 175, 0];
        const lead = [523, 0, 659, 784, 0, 659, 587, 0, 523, 0, 587, 659, 784, 0, 880, 784];
        const b = bass[this.step % 16], l = lead[this.step % 16];
        if (b) this.tone(b, 0.2, 'triangle', 0.11);
        if (l) this.tone(l, 0.17, 'sine', 0.055);
        if (this.step % 4 === 2) this.tone(6200, 0.03, 'square', 0.012);
        this.step++;
      }
    }
  }
  countBeep(final) { this.tone(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.16); }
  pickup() { [660, 880, 1175].forEach((f, i) => this.tone(f, 0.13, 'sine', 0.18, null, i * 0.06)); }
  pearl() { this.tone(1568, 0.09, 'sine', 0.1, 2093); }
  boost() { this.tone(220, 0.55, 'sawtooth', 0.12, 880); this.tone(440, 0.5, 'sine', 0.14, 1320); }
  driftBoost(tier) { this.tone(330 + tier * 160, 0.4, 'square', 0.1, 990 + tier * 220); }
  spin() { this.tone(720, 0.6, 'square', 0.13, 140); }
  bump() { this.tone(120, 0.16, 'sine', 0.28, 60); }
  shield() { this.tone(988, 0.3, 'sine', 0.16, 1480); }
  surge() { this.tone(196, 0.9, 'sine', 0.22, 587); this.tone(98, 0.9, 'triangle', 0.2, 294); }
  lap() { [784, 988, 1175].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.17, null, i * 0.09)); }
  finish(win) {
    const notes = win ? [523, 659, 784, 1047, 784, 1047] : [392, 440, 523, 659];
    notes.forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.19, null, i * 0.16));
  }
}
