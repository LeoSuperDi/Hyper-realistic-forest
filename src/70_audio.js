// ============================================================================
//  Procedural soundscape: wind in the canopy, birdsong, woodpecker, owl,
//  footsteps on leaves/soil/water, animals bolting, page turns.
// ============================================================================
const Audio_ = {
  ctx: null, master: null, muted: false, noise: null,
  start() {
    if (this.ctx) return;
    const ctx = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = ctx.createGain(); this.master.gain.value = 0.8; this.master.connect(ctx.destination);
    const len = ctx.sampleRate * 4, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let b = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b = (b + 0.02 * w) / 1.02; d[i] = b * 3.5; }
    this.brown = buf;
    const wb = ctx.createBuffer(1, len, ctx.sampleRate), wd = wb.getChannelData(0); for (let i = 0; i < len; i++) wd[i] = Math.random() * 2 - 1;
    this.white = wb;
    // wind bed + leaf rustle
    this.wind = this.loop(this.brown, 'lowpass', 380, 0.35);
    this.leaves = this.loop(this.white, 'bandpass', 2600, 0.02);
    this.gust();
    this.birds();
  },
  loop(buf, type, f, g) {
    const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = true;
    const fl = this.ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = 0.6;
    const gn = this.ctx.createGain(); gn.gain.value = g;
    s.connect(fl).connect(gn).connect(this.master); s.start();
    return { gain: gn, filter: fl };
  },
  gust() {
    const t = this.ctx.currentTime, d = 3 + Math.random() * 6, k = Math.random();
    this.wind.gain.gain.linearRampToValueAtTime(0.18 + k * 0.4, t + d);
    this.wind.filter.frequency.linearRampToValueAtTime(260 + k * 400, t + d);
    this.leaves.gain.gain.linearRampToValueAtTime(0.008 + k * k * 0.05, t + d);
    setTimeout(() => this.gust(), d * 1000);
  },
  panner(pos) {
    const p = this.ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 4; p.rolloffFactor = 1.1;
    p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z;
    p.connect(this.master); return p;
  },
  randomAround(r0, r1) { const a = Math.random() * TAU, d = r0 + Math.random() * (r1 - r0); return new V3(camera.position.x + Math.cos(a) * d, camera.position.y + 4 + Math.random() * 12, camera.position.z + Math.sin(a) * d); },
  tone(out, t, f0, f1, dur, vol, type = 'sine') {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02);
  },
  birds() {
    const ctx = this.ctx, t = ctx.currentTime + 0.05, r = Math.random();
    const out = this.panner(this.randomAround(15, 70));
    if (r < 0.45) { // warbler-like trill phrase
      const base = 2600 + Math.random() * 2400, n = 4 + Math.floor(Math.random() * 10);
      for (let i = 0; i < n; i++) { const f = base * (1 + 0.25 * Math.sin(i * 1.7)); this.tone(out, t + i * 0.085, f, f * (0.75 + Math.random() * 0.5), 0.07, 0.22); }
    } else if (r < 0.7) { // robin-ish melodic phrase
      let tt = t; for (let i = 0; i < 6; i++) { const f = 2000 + Math.random() * 3500, d = 0.08 + Math.random() * 0.18; this.tone(out, tt, f, f * (0.7 + Math.random() * 0.7), d, 0.18); tt += d + 0.03; }
    } else if (r < 0.82) { // wood pigeon coo
      for (const [dt, f] of [[0, 420], [0.5, 470], [0.75, 420], [1.3, 440], [1.6, 400]]) this.tone(out, t + dt, f, f * 0.92, 0.35, 0.16, 'triangle');
    } else if (r < 0.9) { // woodpecker drum
      for (let i = 0; i < 18; i++) this.click(out, t + i * 0.045 * (1 + i * 0.012), 0.5);
    } else if (r < 0.96) { // cuckoo
      this.tone(out, t, 760, 720, 0.28, 0.2, 'triangle'); this.tone(out, t + 0.38, 620, 590, 0.38, 0.2, 'triangle');
    } else { // tawny owl hoot
      this.tone(out, t, 520, 480, 0.6, 0.18, 'triangle'); for (let i = 0; i < 4; i++) this.tone(out, t + 1.0 + i * 0.12, 540, 500, 0.12, 0.12, 'triangle');
    }
    setTimeout(() => this.birds(), 900 + Math.random() * 3500);
  },
  click(out, t, vol) {
    const s = this.ctx.createBufferSource(); s.buffer = this.white;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 3;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
    s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 3, 0.05);
  },
  burst(out, freq, q, dur, vol, type = 'bandpass', buf = this.white) {
    const t = this.ctx.currentTime;
    const s = this.ctx.createBufferSource(); s.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.1); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 3, dur + 0.05);
  },
  step(vol, water, soil) {
    if (!this.ctx) return;
    if (water) { this.burst(this.master, 900, 0.8, 0.35, 0.35 * vol, 'lowpass'); return; }
    if (soil) { this.burst(this.master, 500, 1.2, 0.12, 0.3 * vol); return; }
    this.burst(this.master, 2800 + Math.random() * 1500, 0.7, 0.16, 0.22 * vol);
    this.burst(this.master, 700, 1, 0.1, 0.18 * vol);
  },
  rustle(pos, size) { if (!this.ctx) return; const p = this.panner(pos); for (let i = 0; i < 4; i++) setTimeout(() => this.burst(p, 1500 + Math.random() * 2000, 0.8, 0.2, 0.5 + size * 0.4), i * 110); },
  flutter(pos) { if (!this.ctx) return; const p = this.panner(pos); for (let i = 0; i < 8; i++) setTimeout(() => this.burst(p, 600, 1, 0.08, 0.5), i * 70); },
  page() { if (!this.ctx) return; this.burst(this.master, 3000, 0.5, 0.25, 0.25, 'highpass'); },
  scribble() { if (!this.ctx) return; for (let i = 0; i < 6; i++) setTimeout(() => this.burst(this.master, 4000 + Math.random() * 2000, 2, 0.09, 0.15), i * 90); },
  bark(pos) {
    if (!this.ctx) return;
    const out = this.panner(pos.clone().add(new V3(0, 0.4, 0))), t = this.ctx.currentTime;
    this.tone(out, t, 720, 420, 0.13, 0.7, 'sawtooth'); this.burst(out, 900, 1.2, 0.12, 0.6);
  },
  boop() { if (!this.ctx) return; const t = this.ctx.currentTime; this.tone(this.master, t, 330, 330, 0.25, 0.2, 'sine'); this.tone(this.master, t + 0.12, 495, 495, 0.4, 0.15, 'sine'); },
  chord() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const [f, d] of [[220, 0], [277.2, 0.15], [329.6, 0.3], [440, 0.6], [554.4, 1.0]]) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(0.07, t + d + 1.2); g.gain.linearRampToValueAtTime(0.0001, t + 7.5);
      o.connect(g).connect(this.master); o.start(t + d); o.stop(t + 8);
    }
  },
  call(key, pos) {
    if (!this.ctx) return;
    const out = this.panner(pos), t = this.ctx.currentTime;
    switch (key) {
      case 'fox': for (let i = 0; i < 3; i++) this.tone(out, t + i * 0.5, 900, 520, 0.22, 0.5, 'sawtooth'); break;
      case 'deer': this.tone(out, t, 140, 95, 2.2, 0.6, 'sawtooth'); this.tone(out, t + 0.05, 280, 190, 2.0, 0.2, 'triangle'); break;
      case 'wolf': { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'triangle';
        o.frequency.setValueAtTime(380, t); o.frequency.linearRampToValueAtTime(620, t + 1.2); o.frequency.linearRampToValueAtTime(600, t + 3); o.frequency.linearRampToValueAtTime(420, t + 4.2);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.45, t + 0.8); g.gain.linearRampToValueAtTime(0.0001, t + 4.4); o.connect(g).connect(out); o.start(t); o.stop(t + 4.5); break; }
      case 'owl': this.tone(out, t, 520, 480, 0.7, 0.5, 'triangle'); for (let i = 0; i < 4; i++) this.tone(out, t + 1.1 + i * 0.13, 540, 500, 0.12, 0.35, 'triangle'); break;
      case 'boar': for (let i = 0; i < 4; i++) setTimeout(() => this.burst(out, 160, 2, 0.25, 1.2, 'bandpass', this.brown), i * 320); break;
      case 'bear': this.burst(out, 90, 1.5, 1.6, 1.6, 'bandpass', this.brown); break;
      case 'squirrel': for (let i = 0; i < 14; i++) this.click(out, t + i * 0.06, 0.6); break;
      case 'badger': for (let i = 0; i < 6; i++) this.tone(out, t + i * 0.09, 1800, 1300, 0.06, 0.25, 'square'); break;
      case 'rabbit': for (let i = 0; i < 2; i++) setTimeout(() => this.burst(out, 120, 1, 0.12, 1.4, 'lowpass', this.brown), i * 180); break;
      case 'hedgehog': for (let i = 0; i < 8; i++) setTimeout(() => this.burst(out, 2200, 1.5, 0.08, 0.8), i * 140); break;
    }
  },
  toggleMute() { if (!this.ctx) return; this.muted = !this.muted; this.master.gain.value = this.muted ? 0 : 0.8; toast(this.muted ? 'Sound off (M)' : 'Sound on (M)', 1200); },
  update() {
    if (!this.ctx) return;
    const l = this.ctx.listener, p = camera.position, f = (this._lf || (this._lf = new V3())).set(0, 0, -1).applyQuaternion(camera.quaternion);
    if (l.positionX) {
      // AudioParam writes cross to the audio thread: only send what moved
      const c = this._lc || (this._lc = [NaN, NaN, NaN, NaN, NaN, NaN]);
      if (Math.abs(p.x - c[0]) > 1e-3 || Math.abs(p.y - c[1]) > 1e-3 || Math.abs(p.z - c[2]) > 1e-3) { c[0] = p.x; c[1] = p.y; c[2] = p.z; l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; }
      if (Math.abs(f.x - c[3]) > 1e-3 || Math.abs(f.y - c[4]) > 1e-3 || Math.abs(f.z - c[5]) > 1e-3) { c[3] = f.x; c[4] = f.y; c[5] = f.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; }
      if (!this._lu) { this._lu = 1; l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0; }
    }
  },
};
