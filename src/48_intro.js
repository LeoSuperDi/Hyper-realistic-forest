// ============================================================================
//  Waking up: black, muffled sound, heavy blinks up into sunlight through the
//  canopy, sitting up, looking around, standing. Space / click skips it.
// ============================================================================
const Intro = {
  active: false, t: 0, dur: 13.5, said: false,
  start() {
    this.active = true; this.t = 0; this.said = false;
    this.yaw0 = player.yaw;
    document.body.classList.add('waking');
    if (Audio_.ctx) { const g = Audio_.master.gain, now = Audio_.ctx.currentTime; g.cancelScheduledValues(now); g.setValueAtTime(0.0, now); g.linearRampToValueAtTime(0.8, now + 7); }
  },
  skip() { if (this.active && this.t < this.dur - 1.6) this.t = this.dur - 1.6; },
  // eyelids: closed, a few heavy blinks, then open
  lids(t) {
    const k = [[0, 0], [2.2, 0], [3.0, 0.32], [3.35, 0.04], [4.4, 0.62], [4.75, 0.18], [5.9, 1]];
    for (let i = 0; i < k.length - 1; i++) if (t < k[i + 1][0]) { const u = (t - k[i][0]) / (k[i + 1][0] - k[i][0]); const e = u * u * (3 - 2 * u); return lerp(k[i][1], k[i + 1][1], e); }
    return 1;
  },
  update(dt) {
    this.t += dt;
    const t = this.t, ease = (a, b) => { const u = clamp((t - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
    const l = this.lids(t);
    const lid = (1 - l) * 52;
    $('lidT').style.height = lid + 'vh'; $('lidB').style.height = lid + 'vh';
    renderer.domElement.style.filter = `blur(${(lerp(9, 0, ease(2.2, 7.5))).toFixed(1)}px)`;
    // lying on your back -> sitting up -> standing
    const sit = ease(6.6, 9.6), stand = ease(10.6, 12.6);
    const breath = Math.sin(t * 1.4) * 0.012 * (1 - stand);
    const look = Math.sin(clamp((t - 8.8) / 2.6, 0, 1) * Math.PI) * 0.7 * (t < 11.4 ? 1 : 0);
    const yaw = this.yaw0 + 0.25 * (1 - sit) + look;
    const pitch = lerp(1.25, 0.12, sit) - 0.1 * stand + Math.sin(t * 0.5) * 0.03 * (1 - sit);
    const roll = lerp(0.32, 0.04, sit) * (1 - stand);
    const hgt = lerp(lerp(0.26, 0.95, sit), 1.68, stand) + breath;
    camera.position.set(player.pos.x, player.pos.y + hgt, player.pos.z);
    camera.rotation.order = 'YXZ'; camera.rotation.set(pitch, yaw, roll);
    if (!this.said && t > 11.2) { this.said = true; toast('<i>…I must have fallen asleep.</i>', 4200); }
    if (t >= this.dur) this.end();
  },
  end() {
    this.active = false; document.body.classList.remove('waking');
    $('lidT').style.height = $('lidB').style.height = '0';
    renderer.domElement.style.filter = '';
    player.yaw = camera.rotation.y; player.pitch = camera.rotation.x; player.eye = 1.68;
    Adventure.timer = 1.5; // the forest calls a few seconds after you stand up
  },
};
