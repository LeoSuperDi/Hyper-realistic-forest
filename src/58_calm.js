// ============================================================================
//  STILLWOOD — meditation mode. A small valley around the pond. Six places to
//  listen (shore, brook, chimes, singing bowl, fire, frogs/crickets), a sit-and-breathe
//  session (Z), a sound mixer (V), and time of day (T). No enemies, no goals.
// ============================================================================
const CALM = true;
const Calm = {
  R: 95, vol: { water: 0.9, chimes: 0.9, bowl: 0.9, fire: 0.9, night: 0.9, rain: 0.8 }, spots: [], panel: false, sitting: false, sitT: 0, bellN: 0, rain: false, hi: 1, hintT: 14, aud: null,
  init() {
    if (SNAP) { const st = document.createElement('style'); st.textContent = '#chud, #hotbar, #bossbar, #quests, #compass, #stamina, #dmgvig, #lowhp, #cross { display: none !important; } body.calmpanel #pause { display: none !important; }'; document.head.appendChild(st); Combat.canAct = () => false; return; }
    const C = POND, pt = (a, d) => { const x = C.x + Math.cos(a * Math.PI / 180) * d, z = C.z + Math.sin(a * Math.PI / 180) * d; return [x, z]; };
    const dry = (x, z) => { for (const [dx, dz] of [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]]) if (height(x + dx, z + dz) < waterAt(x + dx, z + dz) + 0.7) return false; return true; };
    // nearest dry ground to the wanted spot (the valley has a marsh and a brook, so ask the terrain)
    const at = (a, d) => { for (let k = 0; k < 40; k++) for (const da of [0, 8, -8, 16, -16, 24, -24]) for (const dd of [0, 5, -5, 10, -10]) { const [x, z] = pt(a + da * (k / 10), d + dd + k); if (Math.hypot(x - C.x, z - C.z) < this.R - 6 && dry(x, z)) return new V3(x, height(x, z), z); } const [x, z] = pt(a, d); return new V3(x, height(x, z), z); };
    const edge = (a, extra) => { for (let d = C.r - 6; d < C.r + 30; d++) { const [x, z] = pt(a, d); if (dry(x, z)) { const [x2, z2] = pt(a, d + extra); return new V3(x2, height(x2, z2), z2); } } return at(a, C.r + 6); };
    this.C = C;
    this.defs = [
      { id: 'shore', name: 'The Shore', tip: 'water lapping the stones', p: edge(0, 1.5), col: 0x9fd8ff },
      { id: 'brook', name: 'The Brook', tip: 'a small stream over pebbles', p: at(300, 62), col: 0x8fe6e0 },
      { id: 'chimes', name: 'Wind Chimes', tip: 'bells in the breeze', p: at(150, 46), col: 0xffe6a0 },
      { id: 'bowl', name: 'The Singing Stone', tip: 'one long, low note', p: at(250, 55), col: 0xd9b8ff },
      { id: 'fire', name: 'The Little Fire', tip: 'embers and crackle', p: at(60, 44), col: 0xffb070 },
      { id: 'frogs', name: 'Frog Edge', tip: 'frogs and crickets, after dusk', p: edge(200, 1.5), col: 0xb6ff9a },
    ];
    const orbMat = (c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    for (const d of this.defs) {
      const g = new THREE.Group(); g.position.copy(d.p);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), orbMat(d.col)); orb.position.y = 1.6; g.add(orb);
      const halo = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), new THREE.MeshBasicMaterial({ color: d.col, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); halo.position.y = 1.6; g.add(halo);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 14, 8, 1, true), new THREE.MeshBasicMaterial({ color: d.col, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); beam.position.y = 7; g.add(beam);
      scene.add(g); d.g = g; d.orb = orb; d.halo = halo; this.spots.push(d);
    }
    // wind chimes: a post with hanging tubes that sway
    const cp = this.defs[2].p, post = new THREE.Group(); post.position.copy(cp);
    const wood = new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.9 }), brass = new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.8, roughness: 0.3 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 3.4, 8), wood); pole.position.y = 1.7; post.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.07, 0.07), wood); arm.position.y = 3.3; post.add(arm);
    this.tubes = []; for (let i = 0; i < 6; i++) { const L = 0.55 + (i % 3) * 0.18, t = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, L, 6), brass); const pv = new THREE.Group(); pv.position.set(-0.6 + i * 0.24, 3.3, 0); t.position.y = -L / 2 - 0.15; pv.add(t); post.add(pv); this.tubes.push(pv); }
    scene.add(post);
    // the singing stone: a flat boulder
    const bp = this.defs[3].p, st = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.15, 0.7, 10), new THREE.MeshStandardMaterial({ color: 0x77736c, roughness: 0.95 })); st.position.set(bp.x, bp.y + 0.3, bp.z); scene.add(st);
    // the little fire
    const fp = this.defs[4].p; this.fireL = new THREE.PointLight(0xff9a50, 6, 16, 1.6); this.fireL.position.set(fp.x, fp.y + 1.1, fp.z); scene.add(this.fireL);
    this.flame = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.1, 8), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); this.flame.position.set(fp.x, fp.y + 0.6, fp.z); scene.add(this.flame);
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), new THREE.MeshStandardMaterial({ color: 0x6d6a64, roughness: 1 })); s.position.set(fp.x + Math.cos(a) * 0.8, fp.y + 0.1, fp.z + Math.sin(a) * 0.8); scene.add(s); }
    for (const l of [-1, 1]) { const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 2.2, 7), wood); lg.rotation.z = Math.PI / 2; lg.rotation.y = l * 0.9; lg.position.set(fp.x + Math.cos(l * 0.9 + 1.2) * 2.6, fp.y + 0.2, fp.z + Math.sin(l * 0.9 + 1.2) * 2.6); scene.add(lg); }
    // start by the water, facing it
    const sh = this.defs[0].p, s0 = new V3(sh.x + 2.5, 0, sh.z - 5); s0.y = height(s0.x, s0.z); player.pos.set(s0.x, s0.y, s0.z); this.faceTo(C.x, C.z);
    DayNight.speed = 1 / 900; DayNight.setHour(17.4);
    Combat.canAct = () => false; if (Combat.sword) Combat.sword.visible = false;
    this.dom();
  },
  faceTo(x, z) { const dx = x - player.pos.x, dz = z - player.pos.z; player.yaw = Math.atan2(-dx, -dz); player.pitch = -0.04; },
  dom() {
    const st = document.createElement('style');
    st.textContent = `
      #chud, #hotbar, #bossbar, #quests, #compass, #stamina, #dmgvig, #lowhp { display: none !important; }
      body.calmpanel #pause { display: none !important; }
      #calmlabel { position: fixed; left: 50%; bottom: 17%; transform: translateX(-50%); text-align: center; pointer-events: none; opacity: 0; transition: opacity 1.2s; text-shadow: 0 2px 14px rgba(0,0,0,.8); z-index: 6; }
      #calmlabel b { display: block; font-family: Cinzel, serif; font-weight: 500; font-size: 26px; letter-spacing: .24em; text-transform: uppercase; } #calmlabel i { font-size: 19px; opacity: .8; }
      #calmhint { position: fixed; left: 50%; bottom: 28px; transform: translateX(-50%); font-size: 16px; letter-spacing: .12em; opacity: .65; text-shadow: 0 1px 8px #000; transition: opacity 2s; pointer-events: none; z-index: 6; white-space: nowrap; }
      #breath { position: fixed; inset: 0; pointer-events: none; opacity: 0; transition: opacity 2s; z-index: 7; display: flex; flex-direction: column; align-items: center; justify-content: center; background: radial-gradient(ellipse at center, rgba(0,0,0,0) 30%, rgba(4,6,8,.62) 100%); }
      #breath.on { opacity: 1; }
      #bring { width: 190px; height: 190px; border-radius: 50%; border: 1px solid rgba(255,244,214,.55); background: radial-gradient(circle, rgba(255,240,200,.16), rgba(255,240,200,.02) 70%); box-shadow: 0 0 60px rgba(255,230,170,.25); }
      #btxt { margin-top: 26px; font-family: Cinzel, serif; letter-spacing: .4em; font-size: 15px; opacity: .8; text-transform: uppercase; } #btim { margin-top: 8px; font-size: 18px; opacity: .55; font-variant-numeric: tabular-nums; }
      #calmpanel { position: fixed; inset: 0; display: none; align-items: center; justify-content: center; background: rgba(6,8,7,.5); backdrop-filter: blur(3px); z-index: 24; }
      #calmpanel .box { background: rgba(18,20,16,.94); border: 1px solid rgba(232,196,122,.3); border-radius: 6px; padding: 24px 32px 20px; min-width: 360px; }
      #calmpanel h2 { margin: 0 0 14px; font-family: Cinzel, serif; font-weight: 500; letter-spacing: .24em; font-size: 18px; color: #e8c47a; }
      #calmpanel label { display: flex; align-items: center; justify-content: space-between; gap: 18px; margin: 9px 0; font-size: 19px; } #calmpanel input[type=range] { width: 180px; accent-color: #e8c47a; }
      #calmpanel .row { display: flex; gap: 8px; margin: 14px 0 4px; flex-wrap: wrap; } #calmpanel button { flex: 1; padding: 8px 10px; font: inherit; font-size: 17px; color: #efe6d2; background: rgba(239,230,210,.08); border: 1px solid rgba(239,230,210,.3); border-radius: 4px; cursor: pointer; } #calmpanel button:hover { background: rgba(239,230,210,.2); }
    `;
    document.head.appendChild(st);
    const mk = (id, html, p = document.body) => { const d = document.createElement('div'); d.id = id; d.innerHTML = html; p.appendChild(d); return d; };
    mk('calmlabel', '<b></b><i></i>'); this.hint = mk('calmhint', '<span class="k">Z</span> sit &amp; breathe &nbsp;·&nbsp; <span class="k">V</span> sound mixer &nbsp;·&nbsp; <span class="k">T</span> time of day &nbsp;·&nbsp; <span class="k">R</span> rain');
    mk('breath', '<div id="bring"></div><div id="btxt"></div><div id="btim"></div>');
    const lab = { water: 'Water', chimes: 'Wind chimes', bowl: 'Singing stone', fire: 'Fire', night: 'Frogs &amp; crickets', rain: 'Rain' };
    mk('calmpanel', '<div class="box"><h2>SOUND MIXER</h2><label>Everything<input type="range" min="0" max="100" value="80" data-k="_master"></label>' + Object.keys(lab).map((k) => `<label>${lab[k]}<input type="range" min="0" max="100" value="${Math.round(this.vol[k] * 100)}" data-k="${k}"></label>`).join('') +
      '<div class="row"><button data-h="6.4">Dawn</button><button data-h="12">Day</button><button data-h="17.4">Dusk</button><button data-h="23">Night</button></div><div class="row"><button id="calmclose">Back to the valley</button></div></div>');
    $('calmpanel').addEventListener('input', (e) => { const k = e.target.dataset.k; if (!k) return; const v = e.target.value / 100; if (k === '_master') { if (Audio_.master) Audio_.master.gain.value = v; } else { this.vol[k] = v; this.applyVol(); } });
    $('calmpanel').addEventListener('click', (e) => { if (e.target.dataset.h) DayNight.setHour(+e.target.dataset.h); if (e.target.id === 'calmclose') this.togglePanel(false); });
    addEventListener('keydown', (e) => {
      if (e.repeat || !started) return;
      if (e.code === 'KeyV') this.togglePanel(!this.panel);
      if (this.panel) return;
      if (e.code === 'KeyZ') this.toggleSit();
      if (e.code === 'KeyT') { const H = [6.4, 12, 17.4, 23]; this.hi = (this.hi + 1) % 4; DayNight.setHour(H[this.hi]); toast(['Dawn', 'Midday', 'Dusk', 'Night'][this.hi], 1600); }
      if (e.code === 'KeyR') { this.rain = !this.rain; this.vol.rain = this.rain ? 0.8 : 0; this.applyVol(); toast(this.rain ? 'Rain' : 'Rain stops', 1600); }
    });
  },
  togglePanel(on) {
    this.panel = on; $('calmpanel').style.display = on ? 'flex' : 'none'; document.body.classList.toggle('calmpanel', on);
    if (on) { if (document.pointerLockElement) document.exitPointerLock(); } else if (started) renderer.domElement.requestPointerLock();
  },
  toggleSit() {
    this.sitting = !this.sitting; this.sitT = 0; this.bellN = 0; player.crouch = this.sitting;
    if (this.sitting) { this.sitPos = player.pos.clone(); this.bell(); } else { this.bell(0.6); this.endSession(); }
    $('breath').classList.toggle('on', this.sitting); this.hint.style.opacity = this.sitting ? 0 : 0.5;
  },
  endSession() { const m = this.sitT / 60; if (m < 0.25) return; let tot = 0; try { tot = parseFloat(localStorage.getItem('st-min') || '0') + m; localStorage.setItem('st-min', tot); } catch (_) {} toast(`<i>${m < 1 ? 'A short rest.' : Math.round(m) + ' quiet minutes.'}</i>` + (tot ? `<br><span style="opacity:.6;font-size:16px">${Math.round(tot)} minutes in the valley, all told</span>` : ''), 5000); },
  bell(v = 1) { const A = Audio_; if (!A.ctx || !this.aud) return; const t = A.ctx.currentTime; for (const [m, g, d] of [[1, 0.22, 9], [2.01, 0.1, 6], [2.76, 0.07, 4.5], [5.4, 0.03, 2.5]]) A.tone(this.aud.L.bowl, t, 196 * m, 195 * m, d, g * v, 'sine'); },
  applyVol() { if (!this.aud) return; for (const k in this.aud.L) this.aud.L[k].gain.value = this.vol[k]; },
  // ---- sound: built once the audio context exists (after the first click)
  build() {
    const A = Audio_, ctx = A.ctx, L = {}; for (const k in this.vol) { L[k] = ctx.createGain(); L[k].gain.value = this.vol[k]; L[k].connect(A.master); }
    const pan = (p, dest, ref = 5, roll = 1.5) => { const n = ctx.createPanner(); n.panningModel = 'HRTF'; n.distanceModel = 'inverse'; n.refDistance = ref; n.rolloffFactor = roll; n.positionX.value = p.x; n.positionY.value = p.y + 1.5; n.positionZ.value = p.z; n.connect(dest); return n; };
    const src = (buf, type, f, q, g, dest) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = Math.random() * 2; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const gn = ctx.createGain(); gn.gain.value = g; s.connect(fl).connect(gn).connect(dest); s.start(); return { g: gn, f: fl }; };
    const P = Object.fromEntries(this.defs.map((d) => [d.id, d.p])), loopT = (fn, a, b) => { const run = () => { fn(); setTimeout(run, (a + Math.random() * (b - a)) * 1000); }; setTimeout(run, a * 1000); };
    // shore: slow waves + drips
    const shore = pan(P.shore, L.water, 6, 1.2), lap = src(A.brown, 'lowpass', 700, 0.5, 0.3, shore);
    loopT(() => { const t = ctx.currentTime, d = 3 + Math.random() * 3; lap.g.gain.linearRampToValueAtTime(0.1 + Math.random() * 0.55, t + d); lap.f.frequency.linearRampToValueAtTime(450 + Math.random() * 600, t + d); }, 3, 6);
    loopT(() => A.tone(shore, ctx.currentTime, 1500 + Math.random() * 600, 700, 0.2, 0.05, 'sine'), 1.5, 5);
    // brook: steady, bright
    const br = pan(P.brook, L.water, 6, 1.4); src(A.white, 'bandpass', 1500, 0.35, 0.35, br); src(A.white, 'bandpass', 3400, 0.6, 0.1, br); src(A.brown, 'lowpass', 500, 0.5, 0.25, br);
    // singing stone: three partials that swell and fade
    const bp = pan(P.bowl, L.bowl, 7, 1.1), bg = ctx.createGain(); bg.gain.value = 0.0001; bg.connect(bp);
    [[128, 0.5], [256.7, 0.22], [385.4, 0.1]].forEach(([f, g]) => { const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.value = f; og.gain.value = g * 0.5; o.connect(og).connect(bg); o.start(); });
    loopT(() => { const t = ctx.currentTime; bg.gain.cancelScheduledValues(t); bg.gain.setValueAtTime(bg.gain.value, t); bg.gain.linearRampToValueAtTime(0.35, t + 6); bg.gain.linearRampToValueAtTime(0.03, t + 15); }, 14, 17);
    // chimes
    const ch = pan(P.chimes, L.chimes, 5, 1.3), NOTE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.7];
    loopT(() => { const f = NOTE[(Math.random() * NOTE.length) | 0], t = ctx.currentTime; A.tone(ch, t, f, f * 0.998, 5, 0.1, 'sine'); A.tone(ch, t, f * 2.76, f * 2.75, 2, 0.025, 'sine'); this.sway = 1; if (Math.random() < 0.4) setTimeout(() => { const g = NOTE[(Math.random() * NOTE.length) | 0]; A.tone(ch, ctx.currentTime, g, g, 4.5, 0.08, 'sine'); }, 300 + Math.random() * 500); }, 1.2, 5);
    // fire
    const fr = pan(P.fire, L.fire, 4, 1.5); src(A.brown, 'lowpass', 520, 0.4, 0.32, fr);
    loopT(() => { const n = 1 + ((Math.random() * 3) | 0); for (let i = 0; i < n; i++) setTimeout(() => A.burst(fr, 1800 + Math.random() * 3500, 2.5, 0.04, 0.25 + Math.random() * 0.4), i * 40); }, 0.07, 0.4);
    // frogs + crickets (only really there at night)
    const fg = pan(P.frogs, L.night, 5, 1.2), cg = ctx.createGain(); cg.gain.value = 0; cg.connect(L.night);
    for (const [f, r] of [[4300, 26], [4650, 31]]) { const o = ctx.createOscillator(), am = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain(); o.frequency.value = f; am.gain.value = 0.5; l.frequency.value = r; lg.gain.value = 0.5; l.connect(lg).connect(am.gain); o.connect(am).connect(cg); o.start(); l.start(); }
    loopT(() => { if (U.night.value < 0.25) return; const n = 2 + ((Math.random() * 3) | 0); for (let i = 0; i < n; i++) A.tone(fg, ctx.currentTime + i * 0.17, 260 + Math.random() * 40, 170, 0.14, 0.2, 'triangle'); }, 2, 6);
    // rain
    const rn = src(A.white, 'bandpass', 5500, 0.25, 0.45, L.rain); src(A.brown, 'lowpass', 900, 0.4, 0.4, L.rain);
    this.aud = { L, cg };
  },
  update(dt) {
    if (SNAP) { player.stamina = player.maxStamina; if (Combat.sword) Combat.sword.visible = false; return; }
    player.stamina = player.maxStamina; player.exhausted = false; if (Combat.sword) Combat.sword.visible = false;
    if (Audio_.ctx && !this.aud) this.build();
    if (this.aud) this.aud.cg.gain.value = U.night.value * 0.012;
    // soft edge of the valley
    const dx = player.pos.x - this.C.x, dz = player.pos.z - this.C.z, d = Math.hypot(dx, dz);
    if (d > this.R) { const k = this.R / d; player.pos.x = this.C.x + dx * k; player.pos.z = this.C.z + dz * k; player.vel.set(0, player.vel.y, 0); if (!this._edge || performance.now() - this._edge > 7000) { this._edge = performance.now(); toast('<i>The path curls gently back toward the water.</i>', 2600); } }
    // orbs breathe; nearest place gets named
    const t = performance.now() / 1000; let near = null, nd = 1e9;
    for (const s of this.spots) { const k = 0.5 + 0.5 * Math.sin(t * 1.3 + s.p.x); s.orb.scale.setScalar(0.85 + k * 0.3); s.halo.material.opacity = 0.1 + k * 0.1; s.orb.position.y = 1.6 + Math.sin(t * 0.9 + s.p.z) * 0.12; const q = Math.hypot(s.p.x - player.pos.x, s.p.z - player.pos.z); if (q < nd) { nd = q; near = s; } }
    const lb = $('calmlabel'); if (near && nd < 13 && !this.sitting) { if (lb._id !== near.id) { lb._id = near.id; lb.children[0].textContent = near.name; lb.children[1].textContent = near.tip; } lb.style.opacity = 1; } else lb.style.opacity = 0;
    this.fireL.intensity = 5 + Math.sin(t * 11) * 0.8 + Math.sin(t * 17.3) * 0.5; this.flame.scale.set(1 + Math.sin(t * 9) * 0.1, 1 + Math.sin(t * 13) * 0.18, 1); this.flame.rotation.y = t * 2;
    this.sway = (this.sway || 0) * Math.pow(0.5, dt); this.tubes.forEach((p, i) => { p.rotation.z = Math.sin(t * 1.4 + i) * 0.05 + Math.sin(t * 6 + i * 2) * 0.08 * this.sway; });
    if (this.hintT > 0 && started) { this.hintT -= dt; if (this.hintT <= 0) this.hint.style.opacity = 0; }
    if (this.sitting) {
      player.pos.copy(this.sitPos); player.vel.set(0, 0, 0); this.sitT += dt;
      const ph = this.sitT % 10, e = (x) => x * x * (3 - 2 * x), s = ph < 4 ? 0.55 + 0.45 * e(ph / 4) : 1 - 0.45 * e((ph - 4) / 6);
      $('bring').style.transform = `scale(${s.toFixed(3)})`; $('btxt').textContent = ph < 4 ? 'breathe in' : 'breathe out';
      const m = (this.sitT / 60) | 0; $('btim').textContent = m + ':' + String((this.sitT | 0) % 60).padStart(2, '0');
      if (m > this.bellN) { this.bellN = m; this.bell(0.7); }
    }
  },
};
