// ============================================================================
//  WILDFRAME — a photo safari. You ride a slow loop around the pond; the wildlife
//  goes about its day. Frame it, zoom, shoot. Photos are scored on size, centring,
//  how the animal is posed and how rare it is. The Warden grades your roll at the end.
// ============================================================================
const SNAP = true;
const _rc = new V3(), _rn = new V3(), SNAP_ACT = { flee: 1, walk: 0.8, alert: 0.9, graze: 0.7, idle: 0.45, fly: 1, curl: 0.5 };
const Snap = {
  speed: 3.2, v: 3.2, t: 0, film: 24, FILM: 24, shots: [], best: {}, total: 0, done: false, results: false, zoom: 0, zoomWant: 0, pend: false, relYaw: 0, y0: 0, cand: null, ct: 0, lockedOn: null,
  CAST: ['deer', 'rabbit', 'fox', 'roedeer', 'squirrel', 'boar', 'hedgehog', 'badger', 'marten', 'bear', 'heron', 'mallard', 'wolf', 'lynx', 'ibex', 'marmot'],
  init() {
    this.curve = Sites.plan(); this.L = Sites.L; Sites.build();
    try { this.album = JSON.parse(localStorage.getItem('wf-album') || '{}'); this.hi = +localStorage.getItem('wf-hi') || 0; } catch (_) { this.album = {}; this.hi = 0; }
    this.dom();
    addEventListener('mousedown', (e) => { if (!started || this.results || this.done) return; if (!(locked || lockErr)) return; if (e.button === 0) this.shoot(); if (e.button === 2) this.zoomWant = 1; });
    addEventListener('mouseup', (e) => { if (e.button === 2) this.zoomWant = 0; });
    addEventListener('keydown', (e) => { if (!started || this.results) return; if (e.code === 'Enter') this.shoot(); });
  },
  reset() {
    this.FILM = 30 + 4 * Story.done(); this.paused = false; this.t = 0; this.film = this.FILM; this.shots = []; this.best = {}; this.total = 0; this.done = false; this.results = false; this.relYaw = 0;
    Ghost.reset(); Story.onRide();
    this.pose(0); this.y0 = this.yawAt(0); player.yaw = this.y0; player.pitch = -0.02; this.film_(); document.body.classList.remove('calmpanel');
    $('wfres') && ($('wfres').style.display = 'none');
  },
  yawAt(u) { const t = this.curve.getTangentAt(u % 1); return Math.atan2(-t.x, -t.z); },
  pose(u) { const p = this.curve.getPointAt(u % 1); player.pos.set(p.x, Sites.railY(p), p.z); player.vel.set(0, 0, 0); },
  dom() {
    const st = document.createElement('style');
    st.textContent = `
      #wf { position: fixed; inset: 0; pointer-events: none; z-index: 6; }
      #wfframe { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); }
      #wfframe i { position: absolute; width: 34px; height: 34px; border: 0 solid rgba(255,255,255,.85); filter: drop-shadow(0 1px 3px rgba(0,0,0,.7)); }
      #wfframe i:nth-child(1) { left: 0; top: 0; border-width: 3px 0 0 3px; } #wfframe i:nth-child(2) { right: 0; top: 0; border-width: 3px 3px 0 0; }
      #wfframe i:nth-child(3) { left: 0; bottom: 0; border-width: 0 0 3px 3px; } #wfframe i:nth-child(4) { right: 0; bottom: 0; border-width: 0 3px 3px 0; }
      #wfret { position: absolute; left: 50%; top: 50%; width: 54px; height: 54px; margin: -27px 0 0 -27px; border: 2px solid rgba(255,255,255,.75); border-radius: 50%; transition: border-color .15s, transform .15s; box-shadow: 0 0 8px rgba(0,0,0,.4); }
      #wfret::before, #wfret::after { content: ''; position: absolute; background: rgba(255,255,255,.8); } #wfret::before { left: 50%; top: -9px; bottom: -9px; width: 2px; margin-left: -1px; clip-path: polygon(0 0,100% 0,100% 22%,0 22%,0 78%,100% 78%,100% 100%,0 100%); }
      #wfret::after { top: 50%; left: -9px; right: -9px; height: 2px; margin-top: -1px; clip-path: polygon(0 0,22% 0,22% 100%,0 100%,78% 0,100% 0,100% 100%,78% 100%); }
      #wfret.on { border-color: #8ff0a4; transform: scale(.78); }
      #wftag { position: absolute; left: 50%; top: calc(50% + 46px); transform: translateX(-50%); text-align: center; font-size: 19px; text-shadow: 0 1px 8px #000; letter-spacing: .06em; opacity: 0; transition: opacity .2s; white-space: nowrap; }
      #wftag small { display: block; font-size: 14px; opacity: .7; letter-spacing: .15em; text-transform: uppercase; }
      #wftop { position: absolute; left: 24px; top: 20px; font-family: Cinzel, serif; letter-spacing: .16em; text-shadow: 0 1px 8px #000; } #wftop b { font-size: 30px; font-weight: 500; } #wftop span { display: block; font-size: 13px; opacity: .65; }
      #wfscore { position: absolute; right: 26px; top: 20px; text-align: right; font-family: Cinzel, serif; letter-spacing: .14em; text-shadow: 0 1px 8px #000; } #wfscore b { font-size: 30px; font-weight: 500; color: #e8c47a; } #wfscore span { display: block; font-size: 13px; opacity: .65; }
      #wfprog { position: absolute; left: 50%; bottom: 20px; width: min(380px, 50vw); height: 3px; transform: translateX(-50%); background: rgba(255,255,255,.2); } #wfprog div { height: 100%; width: 0; background: rgba(255,244,214,.85); }
      #wfhint { position: absolute; left: 50%; bottom: 34px; transform: translateX(-50%); width: min(900px, 94vw); text-align: center; line-height: 1.9; font-size: 13px; letter-spacing: .08em; opacity: .7; text-shadow: 0 1px 8px #000; transition: opacity 2s; }
      #wfflash { position: fixed; inset: 0; background: #fff; opacity: 0; pointer-events: none; z-index: 20; }
      #wfpop { position: absolute; left: 50%; top: 28%; transform: translateX(-50%); text-align: center; text-shadow: 0 2px 12px #000; opacity: 0; transition: opacity .4s; font-size: 22px; } #wfpop b { display: block; font-family: Cinzel, serif; font-weight: 500; font-size: 34px; color: #ffe49a; letter-spacing: .1em; }
      #wfres { position: fixed; inset: 0; z-index: 26; display: none; flex-direction: column; align-items: center; background: radial-gradient(ellipse at 50% 30%, #2a2418, #0c0a07 80%); overflow: auto; padding: 28px 16px 40px; box-sizing: border-box; }
      #wfres h2 { margin: 0; font-family: Cinzel, serif; font-weight: 500; letter-spacing: .3em; font-size: 24px; color: #e8c47a; } #wfres .rank { font-size: 34px; margin: 6px 0 2px; font-family: Cinzel, serif; } #wfres .tot { opacity: .8; font-size: 20px; margin-bottom: 18px; }
      #wfgrid { display: flex; flex-wrap: wrap; gap: 14px; justify-content: center; max-width: 1100px; }
      .wfc { width: 230px; background: #efe6d2; color: #2b2217; padding: 8px 8px 10px; box-shadow: 0 6px 22px rgba(0,0,0,.55); transform: rotate(var(--r, 0deg)); } .wfc img { width: 100%; display: block; } .wfc b { display: block; margin-top: 6px; font-size: 19px; } .wfc i { font-size: 15px; opacity: .75; } .wfc .st { color: #b8801a; letter-spacing: .15em; font-size: 18px; } .wfc .nb { color: #b3261e; font-size: 13px; letter-spacing: .12em; font-weight: 700; }
      #wfres button { margin-top: 24px; padding: 14px 44px; font-family: Cinzel, serif; font-size: 18px; letter-spacing: .26em; color: #1a1208; background: linear-gradient(180deg, #f3d791, #c99a45); border: 0; border-radius: 3px; cursor: pointer; }
    `;
    document.head.appendChild(st);
    const w = document.createElement('div'); w.id = 'wf';
    w.innerHTML = '<div id="wfframe"><i></i><i></i><i></i><i></i></div><div id="wfret"></div><div id="wftag"></div><div id="wftop"><b id="wffilm">24</b><span>FILM</span></div><div id="wfscore"><b id="wfsc">0</b><span>SCORE</span></div><div id="wfpop"></div><div id="wfprog"><div></div></div><div id="wfhint"><span class="k">J</span> index &nbsp;·&nbsp; hold <span class="k">Right mouse</span> raise the lens &nbsp;·&nbsp; keep a spirit in the ring &nbsp;·&nbsp; <span class="k">Click</span> photo &nbsp;·&nbsp; <span class="k">W</span>/<span class="k">S</span> ride faster / slower &nbsp;·&nbsp; arrows look if the mouse isn\'t captured</div>';
    $('hud').appendChild(w);
    const f = document.createElement('div'); f.id = 'wfflash'; document.body.appendChild(f);
    const r = document.createElement('div'); r.id = 'wfres'; document.body.appendChild(r);
    r.addEventListener('click', (e) => { if (e.target.id === 'wfix') Story.show(); if (e.target.id === 'wfagain') { this.reset(); renderer.domElement.requestPointerLock(); } });
    this.fit(); addEventListener('resize', () => this.fit());
    setTimeout(() => { const h = $('wfhint'); if (h) h.style.opacity = 0; }, 22000);
  },
  fit() { const w = innerWidth, h = innerHeight; this.cw = Math.min(w, h * 4 / 3) * 0.86; this.ch = this.cw * 3 / 4; if (this.ch > h * 0.86) { this.ch = h * 0.86; this.cw = this.ch * 4 / 3; } const fr = $('wfframe'); fr.style.width = this.cw + 'px'; fr.style.height = this.ch + 'px'; this.fx = this.cw / w; this.fy = this.ch / h; },
  film_() { $('wffilm').textContent = this.film; $('wfsc').textContent = this.total.toLocaleString(); },
  // ---- what would a photo of this animal be worth right now?
  rate(a) {
    if (!a.ghost || !a.ghost.live || this.zoom < 0.6) return null;
    if (!a.built || !a.awake || !a.root.visible) return null;
    const sp = a.sp, pos = a.root.position, cam = camera.position, c = _rc.set(pos.x, pos.y + Math.max(sp.size, 0.3) * 0.45, pos.z);
    const ex = c.x - cam.x, ey = c.y - cam.y, ez = c.z - cam.z, d2 = ex * ex + ey * ey + ez * ez;
    if (d2 > 4900 || d2 < 1.44) return null;                       // 70 m / 1.2 m
    const d = Math.sqrt(d2);
    const ndc = _rn.copy(c).project(camera); if (ndc.z > 1 || Math.abs(ndc.x) > this.fx * 0.96 || Math.abs(ndc.y) > this.fy * 0.96) return null;
    if (lineBlocked(cam, c)) return null;
    const hh = Math.max(sp.size, 0.3) * 0.95 + 0.2, hf = hh / (2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))), size = clamp(hf / 0.42, 0, 1);
    const cen = 1 - clamp(Math.hypot(ndc.x / this.fx, ndc.y / this.fy) / 0.85, 0, 1);
    const toCam = new V3(camera.position.x - pos.x, 0, camera.position.z - pos.z).normalize(), face = Math.max(0, Math.sin(a.heading) * toCam.x + Math.cos(a.heading) * toCam.z);
    const act = { flee: 1, walk: 0.8, alert: 0.9, graze: 0.7, idle: 0.45, fly: 1, curl: 0.5 }[a.state] ?? 0.6;
    const total = Math.round(size * 40 + cen * 25 + face * 15 + act * 20), pts0 = Math.round(total * 10 * Ghost.TIERS[a.ghost.def.tier].m), fo = a.ghost.focus, pts = Math.round(pts0 * (0.45 + 0.75 * fo));
    const notes = []; if (size > 0.7) notes.push('Close-up'); else if (size < 0.15) notes.push('Too far away'); if (cen > 0.8) notes.push('Dead centre'); if (face > 0.75) notes.push('Looking right at you'); if (a.state === 'flee') notes.push('Caught on the run'); else if (a.state === 'alert') notes.push('Alert'); else if (a.state === 'graze') notes.push('Grazing');
    if (fo >= 0.99) notes.unshift('In focus'); else if (fo < 0.4) notes.unshift('Blurred');
    return { focus: fo, a, key: a.gid, gid: a.gid, tier: a.ghost.def.tier, site: a.ghost.def.site, name: a.ghost.def.name || sp.name, total, pts, stars: total >= 80 ? 4 : total >= 62 ? 3 : total >= 42 ? 2 : 1, note: notes[0] || 'In frame', d };
  },
  scan() { let best = null; for (const a of ANIMALS) { const r = this.rate(a); if (r && (!best || r.pts > best.pts)) best = r; } return best; },
  shoot() {
    if (this.film <= 0) { toast('<i>Out of film.</i>', 1400); return; }
    if (this.zoom < 0.6) { toast('<i>Raise the lens first. Hold right mouse.</i>', 1700); return; }
    this.film--; this.shotRes = Ghost.clueShot() || this.scan(); this.pend = true; this.film_();
    const f = $('wfflash'); f.style.transition = 'none'; f.style.opacity = 0.85; requestAnimationFrame(() => { f.style.transition = 'opacity .45s'; f.style.opacity = 0; });
    if (Audio_.ctx) { Audio_.burst(Audio_.master, 4200, 0.8, 0.05, 0.5, 'highpass'); setTimeout(() => Audio_.burst(Audio_.master, 2600, 1, 0.06, 0.45, 'highpass'), 70); }
  },
  // called straight after the frame is drawn
  grab() {
    this.pend = false; const r = this.shotRes; if (!r) { this.pop('', 'Nothing in frame'); return; }
    const src = renderer.domElement, w = src.width, h = src.height, cw = w * this.fx, ch = h * this.fy, c = document.createElement('canvas'); c.width = 320; c.height = 240;
    c.getContext('2d').drawImage(src, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, 320, 240); r.img = c.toDataURL('image/jpeg', 0.82); r.obj = r.a; r.a = null;
    const prev = this.best[r.key]; if (!prev || r.pts > prev.pts) { if (prev) this.total -= prev.pts; this.best[r.key] = r; this.total += r.pts; this.film_(); }
    Ghost.onShot(r);
  },
  pop(a, b) { const p = $('wfpop'); p.innerHTML = `<b>${a}</b>${b}`; p.style.opacity = 1; clearTimeout(this._pt); this._pt = setTimeout(() => (p.style.opacity = 0), 2400); },
  pre(dt) {
    if (this.results || this.paused) { this.pose(this.t); return; }
    const k = (c) => keys.has(c); const want = k('KeyW') ? 5.2 : k('KeyS') ? 1.4 : 3.2; this.v = lerp(this.v, want, clamp(dt * 2, 0, 1));
    if (k('ArrowLeft')) player.yaw += dt * 1.4; if (k('ArrowRight')) player.yaw -= dt * 1.4; if (k('ArrowUp')) player.pitch = clamp(player.pitch + dt, -1.45, 1.45); if (k('ArrowDown')) player.pitch = clamp(player.pitch - dt, -1.45, 1.45);
    if (k('Space')) { if (!this._sp) { this._sp = true; this.shoot(); } } else this._sp = false;
    // the view keeps its offset from the direction of travel
    let rel = player.yaw - this.y0; rel = Math.atan2(Math.sin(rel), Math.cos(rel)); rel = clamp(rel, -2.0, 2.0);
    if (!this.done) this.t += this.v * dt / this.L;
    if (this.t >= 1) { this.t = 1; if (!this.done) { this.done = true; setTimeout(() => this.finish(), 600); } }
    this.pose(this.t); this.y0 = this.yawAt(Math.min(this.t, 0.9999)); player.yaw = this.y0 + rel; player.pitch = clamp(player.pitch, -0.7, 0.55);
    player.moving = false; player.running = false; player.crouch = false; player.vel.set(0, 0, 0);
  },
  update(dt) {
    this.zoom = lerp(this.zoom, this.zoomWant, clamp(dt * 6, 0, 1));
    const fov = lerp(62, 24, this.zoom * this.zoom * (3 - 2 * this.zoom)); if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    const pw = Math.round(this.t * 1000) / 10; if (pw !== this._pw) { this._pw = pw; (this._prog || (this._prog = $('wfprog').firstChild)).style.width = pw + '%'; }
    this.ct -= dt; if (this.ct <= 0 && !this.results) {
      this.ct = 0.15; const r = this.scan(); this.cand = r;
      const on = !!r && r.total > 30; if (on !== this._on) { this._on = on; (this._ret || (this._ret = $('wfret'))).classList.toggle('on', on); }
      const tag = this._tag || (this._tag = $('wftag'));
      if (r) { const h = `${r.name}<small style="color:${Ghost.TIERS[r.tier].c}">${Ghost.TIERS[r.tier].n} · ${Math.round(r.d)} m</small>`; if (h !== this._th) { this._th = h; tag.innerHTML = h; } if (this._to !== 1) { this._to = 1; tag.style.opacity = 1; } }
      else { const ct = Ghost.clueFocus(); if (ct) { const h = `${ct.name}<small style="color:#ffe9a8">Clue</small>`; if (h !== this._th) { this._th = h; tag.innerHTML = h; } this._to = 1; tag.style.opacity = 1; } else if (this._to !== 0) { this._to = 0; tag.style.opacity = 0; } }
    }
  },
  // camera placement for the ride (what updatePlayer(0) did every frame, minus the physics that cannot change while dt = 0)
  cam() {
    const p = player, bobX = Math.cos(p.stepPhase) * 0.025 * p.bob * (1 - p.binoc), bobY = Math.sin(p.stepPhase * 2) * 0.035 * p.bob * (1 - p.binoc);
    const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);   // right vector of f = (-sin yaw, 0, -cos yaw)
    camera.position.set(p.pos.x + rx * bobX, p.pos.y + p.eye + bobY, p.pos.z + rz * bobX);
    camera.rotation.order = 'YXZ';
    camera.rotation.set(p.pitch, p.yaw, Math.cos(p.stepPhase) * 0.004 * p.bob + (p.swimming ? Math.sin(U.time.value * 1.3) * 0.02 : 0));
    U.playerPos.value.copy(p.pos);
  },
  finish() {
    this.results = true; if (document.pointerLockElement) document.exitPointerLock(); document.body.classList.add('calmpanel'); $('wf').style.display = 'none';
    const list = Object.values(this.best).sort((a, b) => b.pts - a.pts), tot = this.total; const rank = tot < 1500 ? 'Candle-bearer' : tot < 4000 ? 'Lantern-keeper' : tot < 8000 ? 'Warden of the Quiet' : 'Keeper of the Valley';
    const newHi = tot > this.hi; if (newHi) { this.hi = tot; try { localStorage.setItem('wf-hi', tot); localStorage.setItem('gl-hi', tot); } catch (_) {} }
    const cards = list.map((r, i) => { const old = this.album[r.key], nb = !old || r.pts > old.pts; if (nb) this.album[r.key] = { pts: r.pts, stars: r.stars }; return `<div class="wfc" style="--r:${((i * 37) % 7 - 3) * 0.7}deg"><img src="${r.img}"><b>${r.name}</b>${r.tier != null ? '<span style="color:' + Ghost.TIERS[r.tier].d + ';font-size:12px;letter-spacing:.14em">' + Ghost.TIERS[r.tier].n.toUpperCase() + '</span><br>' : '<span style="color:#b3801a;font-size:12px;letter-spacing:.14em">CLUE</span><br>'}<span class="st">${'★'.repeat(r.stars)}${'☆'.repeat(4 - r.stars)}</span> <i>${r.note}</i><br><i>${r.pts.toLocaleString()} pts</i>${r.epi ? '<br><i style="font-size:14px">“' + r.epi + '”</i>' : ''} ${nb ? '<span class="nb">NEW BEST</span>' : ''}</div>`; }).join('');
    try { localStorage.setItem('wf-album', JSON.stringify(this.album)); } catch (_) {}
    const missed = Ghost.CASTDEF.length - list.length, line = list.length ? `${list.length} of ${Ghost.CASTDEF.length} spirits laid to rest` : 'No spirits laid to rest this time';
    $('wfres').innerHTML = `<h2>THE KEEPER'S LEDGER</h2><div class="rank">${rank}</div><div class="tot">${tot.toLocaleString()} points · ${line}${newHi ? ' · <b style="color:#e8c47a">new record!</b>' : this.hi ? ' · best ' + this.hi.toLocaleString() : ''}${missed > 0 && list.length ? '<br><i style="opacity:.6;font-size:16px">' + missed + ' still linger. Raise the lens, centre one, and wait for the ring to fill.</i>' : ''}</div><div id="wfgrid">${cards}</div><button id="wfagain">RIDE AGAIN</button> <button id="wfix" style="background:#d8d2c2">OPEN INDEX</button>`;
    $('wfres').style.display = 'flex'; Audio_.victory && Audio_.ctx && Audio_.victory();
  },
};
