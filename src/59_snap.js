// ============================================================================
//  WILDFRAME — a photo safari. You ride a slow loop around the pond; the wildlife
//  goes about its day. Frame it, zoom, shoot. Photos are scored on size, centring,
//  how the animal is posed and how rare it is. The Warden grades your roll at the end.
// ============================================================================
const SNAP = true;
const Snap = {
  speed: 3.2, v: 3.2, t: 0, film: 24, FILM: 24, shots: [], best: {}, total: 0, done: false, results: false, zoom: 0, zoomWant: 0, pend: false, relYaw: 0, y0: 0, cand: null, ct: 0, lockedOn: null,
  CAST: ['deer', 'rabbit', 'fox', 'roedeer', 'squirrel', 'boar', 'hedgehog', 'badger', 'marten', 'bear', 'heron', 'mallard'],
  init() {
    const C = POND, pt = (a, d) => [C.x + Math.cos(a * Math.PI / 180) * d, C.z + Math.sin(a * Math.PI / 180) * d];
    const dry = (x, z) => { for (const [dx, dz] of [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]]) if (height(x + dx, z + dz) < waterAt(x + dx, z + dz) + 0.7) return false; return true; };
    const pick = (a, d) => { for (let k = 0; k < 40; k++) for (const da of [0, 6, -6, 12, -12]) for (const dd of [0, 5, -5, 10]) { const [x, z] = pt(a + da * (k / 12), d + dd + k * 0.6); if (dry(x, z)) return new V3(x, 0, z); } const [x, z] = pt(a, d); return new V3(x, 0, z); };
    const pts = []; for (let a = 0; a < 360; a += 36) pts.push(pick(a + 10, C.r + 24));
    this.curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal'); this.L = this.curve.getLength();
    // the cast: pull one of each onto the route, away from the track, calm so they don't bolt
    const n = this.CAST.length, tmp = new V3(), tan = new V3();
    this.CAST.forEach((key, i) => {
      const a = ANIMALS.find((q) => q.key === key); if (!a) return;
      const u = (0.07 + i * (0.9 / n)) % 1; this.curve.getPointAt(u, tmp); this.curve.getTangentAt(u, tan);
      const nx = -tan.z, nz = tan.x; let p = null;
      const water = key === 'heron' || key === 'mallard';
      if (water) { const dx = tmp.x - C.x, dz = tmp.z - C.z, d = Math.hypot(dx, dz) || 1; const rr = key === 'heron' ? C.r - 2 : C.r - 8; p = new V3(C.x + dx / d * rr, 0, C.z + dz / d * rr); }
      else for (const side of [(i % 2) ? 1 : -1, (i % 2) ? -1 : 1]) for (const off of [11, 14, 9, 17, 7]) { const x = tmp.x + nx * off * side, z = tmp.z + nz * off * side; if (dry(x, z) && Math.hypot(x - C.x, z - C.z) > C.r + 4) { p = new V3(x, 0, z); break; } if (p) break; }
      if (!p) p = new V3(tmp.x + nx * 12, 0, tmp.z + nz * 12);
      p.y = water ? waterAt(p.x, p.z) : height(p.x, p.z);
      a.pos.copy(p); a.home.set(p.x, 0, p.z); a.haunt.copy(p); a.base.copy(p); a.root.position.copy(p); a.calm = true; a.snap = true; a.state = 'idle'; a.timer = 2 + a.rng() * 4;
      a.heading = Math.atan2(tmp.x - p.x, tmp.z - p.z) + (a.rng() - 0.5) * 1.2;
    });
    DayNight.speed = 1 / 2400; DayNight.setHour(16.6);
    try { this.album = JSON.parse(localStorage.getItem('wf-album') || '{}'); this.hi = +localStorage.getItem('wf-hi') || 0; } catch (_) { this.album = {}; this.hi = 0; }
    this.dom(); this.reset();
    addEventListener('mousedown', (e) => { if (!started || this.results || this.done) return; if (!(locked || lockErr)) return; if (e.button === 0) this.shoot(); if (e.button === 2) this.zoomWant = 1; });
    addEventListener('mouseup', (e) => { if (e.button === 2) this.zoomWant = 0; });
    addEventListener('keydown', (e) => { if (!started || this.results) return; if (e.code === 'Enter') this.shoot(); });
  },
  reset() {
    this.t = 0; this.film = this.FILM; this.shots = []; this.best = {}; this.total = 0; this.done = false; this.results = false; this.relYaw = 0;
    this.pose(0); this.y0 = this.yawAt(0); player.yaw = this.y0; player.pitch = -0.02; this.film_(); document.body.classList.remove('calmpanel');
    $('wfres') && ($('wfres').style.display = 'none');
  },
  yawAt(u) { const t = this.curve.getTangentAt(u % 1); return Math.atan2(-t.x, -t.z); },
  pose(u) { const p = this.curve.getPointAt(u % 1); player.pos.set(p.x, Math.max(height(p.x, p.z), waterAt(p.x, p.z)), p.z); player.vel.set(0, 0, 0); },
  dom() {
    const st = document.createElement('style');
    st.textContent = `
      #wf { position: fixed; inset: 0; pointer-events: none; z-index: 6; --cream: #f6ecd2; --gold: #e8c47a; --ink: rgba(16,13,8,.5); }
      #wfframe { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); box-shadow: 0 0 0 100vmax rgba(8,7,4,.07), inset 0 0 70px rgba(0,0,0,.12); }
      #wfframe::before { content: ''; position: absolute; inset: 0; opacity: .5; background: linear-gradient(90deg, transparent calc(33.33% - .5px), rgba(255,244,214,.2) calc(33.33% - .5px) calc(33.33% + .5px), transparent calc(33.33% + .5px) calc(66.66% - .5px), rgba(255,244,214,.2) calc(66.66% - .5px) calc(66.66% + .5px), transparent calc(66.66% + .5px)), linear-gradient(0deg, transparent calc(33.33% - .5px), rgba(255,244,214,.2) calc(33.33% - .5px) calc(33.33% + .5px), transparent calc(33.33% + .5px) calc(66.66% - .5px), rgba(255,244,214,.2) calc(66.66% - .5px) calc(66.66% + .5px), transparent calc(66.66% + .5px)); }
      #wfframe i { position: absolute; width: clamp(22px, 3.4vmin, 38px); height: clamp(22px, 3.4vmin, 38px); border: 0 solid var(--cream); filter: drop-shadow(0 0 2px rgba(0,0,0,.85)) drop-shadow(0 1px 4px rgba(0,0,0,.5)); }
      #wfframe i:nth-child(1) { left: -2px; top: -2px; border-width: 2px 0 0 2px; } #wfframe i:nth-child(2) { right: -2px; top: -2px; border-width: 2px 2px 0 0; }
      #wfframe i:nth-child(3) { left: -2px; bottom: -2px; border-width: 0 0 2px 2px; } #wfframe i:nth-child(4) { right: -2px; bottom: -2px; border-width: 0 2px 2px 0; }
      #wfret { position: absolute; left: 50%; top: 50%; width: 52px; height: 52px; margin: -26px 0 0 -26px; border: 1.5px solid rgba(246,236,210,.8); border-radius: 50%; transition: border-color .15s, transform .15s, box-shadow .15s; box-shadow: 0 0 0 1px rgba(0,0,0,.35), inset 0 0 0 1px rgba(0,0,0,.2); }
      #wfret::before, #wfret::after { content: ''; position: absolute; background: var(--cream); filter: drop-shadow(0 0 1.5px #000); } #wfret::before { left: 50%; top: -10px; bottom: -10px; width: 1.5px; margin-left: -.75px; clip-path: polygon(0 0,100% 0,100% 22%,0 22%,0 78%,100% 78%,100% 100%,0 100%); }
      #wfret::after { top: 50%; left: -10px; right: -10px; height: 1.5px; margin-top: -.75px; clip-path: polygon(0 0,22% 0,22% 100%,0 100%,78% 0,100% 0,100% 100%,78% 100%); }
      #wfret.on { border-color: #9af5ad; transform: scale(.8); box-shadow: 0 0 0 1px rgba(0,0,0,.35), 0 0 14px rgba(140,240,164,.55); }
      #wftag { position: absolute; left: 50%; top: calc(50% + 48px); transform: translateX(-50%); text-align: center; font-family: Cinzel, serif; font-size: 15px; letter-spacing: .14em; color: var(--cream); padding: 6px 16px 5px; background: var(--ink); border: 1px solid rgba(232,196,122,.4); border-radius: 2px; backdrop-filter: blur(4px); text-shadow: 0 1px 4px #000; opacity: 0; transition: opacity .2s; white-space: nowrap; }
      #wftag small { display: block; font-family: "Cormorant Garamond", Georgia, serif; font-size: 14px; font-style: italic; opacity: .8; letter-spacing: .12em; }
      #wftop, #wfscore { position: absolute; top: clamp(12px, 2.6vh, 24px); min-width: 74px; padding: 8px 16px 6px; font-family: Cinzel, serif; letter-spacing: .16em; color: var(--cream); background: linear-gradient(180deg, rgba(20,16,10,.55), rgba(20,16,10,.38)); border: 1px solid rgba(232,196,122,.34); border-radius: 2px; backdrop-filter: blur(5px); text-shadow: 0 1px 6px #000; box-shadow: 0 4px 18px rgba(0,0,0,.28); }
      #wftop { left: clamp(12px, 2.4vw, 26px); } #wfscore { right: clamp(12px, 2.4vw, 26px); text-align: right; }
      #wftop b, #wfscore b { display: block; font-size: clamp(22px, 3.4vmin, 30px); font-weight: 500; line-height: 1.1; font-variant-numeric: tabular-nums; } #wfscore b { color: var(--gold); }
      #wftop span, #wfscore span { display: block; font-size: 11px; opacity: .7; letter-spacing: .3em; margin-top: 2px; }
      #wfzoom { position: absolute; left: calc(50% + min(190px, 25vw) + 14px); bottom: 14px; font-family: Cinzel, serif; font-size: 12px; letter-spacing: .2em; color: var(--cream); opacity: .8; text-shadow: 0 1px 6px #000; white-space: nowrap; }
      #wfprog { position: absolute; left: 50%; bottom: 22px; width: min(380px, 50vw); height: 3px; transform: translateX(-50%); background: rgba(255,255,255,.22); border-radius: 2px; box-shadow: 0 0 0 1px rgba(0,0,0,.35); } #wfprog div { height: 100%; width: 0; background: linear-gradient(90deg, #f6ecd2, #e8c47a); border-radius: 2px; position: relative; } #wfprog div::after { content: ''; position: absolute; right: -4px; top: -3px; width: 9px; height: 9px; transform: rotate(45deg); background: #f6ecd2; box-shadow: 0 0 0 1px rgba(0,0,0,.5); }
      #wfhint { position: absolute; left: 50%; bottom: 52px; transform: translateX(-50%); max-width: 92vw; text-align: center; font-size: 15px; letter-spacing: .08em; color: var(--cream); padding: 5px 14px; background: rgba(14,11,7,.4); border-radius: 2px; text-shadow: 0 1px 8px #000; opacity: .8; transition: opacity 2s; }
      #wfhint .k { border-color: rgba(246,236,210,.55); }
      #wfflash { position: fixed; inset: 0; background: radial-gradient(ellipse at 50% 50%, #fffdf4 0%, #fff6dc 55%, #f4e2b0 100%); opacity: 0; pointer-events: none; z-index: 20; }
      #wfpop { position: absolute; left: 50%; top: 26%; transform: translate(-50%, 10px) scale(.96); text-align: center; text-shadow: 0 2px 12px #000; opacity: 0; transition: opacity .35s, transform .35s cubic-bezier(.2,.9,.3,1.2); font-size: 21px; letter-spacing: .04em; color: var(--cream); padding: 10px 28px 12px; background: radial-gradient(ellipse at 50% 50%, rgba(18,14,8,.62), rgba(18,14,8,.0) 78%); }
      #wfpop.on { transform: translate(-50%, 0) scale(1); }
      #wfpop b { display: block; font-family: Cinzel, serif; font-weight: 700; font-size: clamp(26px, 4.4vmin, 38px); background: linear-gradient(180deg, #fff3cf 10%, #f0cf86 60%, #c99a45 100%); -webkit-background-clip: text; background-clip: text; color: transparent; letter-spacing: .14em; filter: drop-shadow(0 2px 6px rgba(0,0,0,.8)); }
      #wfthumb { position: absolute; right: clamp(12px, 2.4vw, 26px); bottom: 74px; width: clamp(96px, 14vw, 150px); padding: 5px 5px 16px; background: #f6ecd2; box-shadow: 0 8px 26px rgba(0,0,0,.6); transform: translateY(30px) rotate(5deg); opacity: 0; transition: transform .5s cubic-bezier(.2,.9,.3,1.1), opacity .4s; } #wfthumb.on { opacity: 1; transform: rotate(3deg); } #wfthumb img { width: 100%; display: block; }
      #wfres { position: fixed; inset: 0; z-index: 26; display: none; flex-direction: column; align-items: center; color: #efe6d2; background: radial-gradient(ellipse at 50% 18%, rgba(70,56,32,.55), transparent 62%), radial-gradient(ellipse at 50% 40%, #241d12, #0a0806 85%); overflow: auto; padding: clamp(22px, 5vh, 54px) 16px 48px; box-sizing: border-box; animation: wfin .9s ease both; }
      @keyframes wfin { from { opacity: 0; } }
      #wfres::before { content: ''; position: fixed; inset: clamp(8px, 2vmin, 22px); border: 1px solid rgba(232,196,122,.28); pointer-events: none; outline: 1px solid rgba(232,196,122,.1); outline-offset: 5px; }
      #wfres .kick { font-family: Cinzel, serif; font-size: 12px; letter-spacing: .32em; text-align: center; color: rgba(232,196,122,.7); margin-bottom: 8px; }
      #wfres h2 { margin: 0; font-family: Cinzel, serif; font-weight: 500; letter-spacing: .26em; font-size: clamp(18px, 3.4vw, 26px); color: #e8c47a; text-align: center; }
      #wfres .orn { margin: 12px 0 8px; }
      #wfres .rank { font-size: clamp(30px, 6vw, 52px); margin: 4px 0 4px; font-family: Cinzel, serif; font-weight: 700; text-align: center; background: linear-gradient(180deg, #fff3cf 10%, #e8c47a 58%, #a8772f 100%); -webkit-background-clip: text; background-clip: text; color: transparent; filter: drop-shadow(0 3px 14px rgba(0,0,0,.6)); }
      #wfres .tot { opacity: .88; font-size: clamp(17px, 2.4vw, 21px); margin-bottom: 26px; text-align: center; line-height: 1.5; max-width: 760px; }
      #wfgrid { display: flex; flex-wrap: wrap; gap: clamp(14px, 2.4vw, 26px); justify-content: center; max-width: 1120px; padding: 6px 4px 0; }
      .wfc { position: relative; box-sizing: border-box; width: clamp(150px, 43vw, 236px); background: linear-gradient(180deg, #f8f0dc, #ece0c3); color: #2b2217; padding: 9px 9px 12px; box-shadow: 0 8px 26px rgba(0,0,0,.6), 0 1px 0 rgba(255,255,255,.5) inset; transform: rotate(var(--r, 0deg)); transition: transform .25s; animation: wfdeal .6s cubic-bezier(.2,.9,.3,1.1) both; animation-delay: calc(var(--i, 0) * 90ms + 250ms); }
      @keyframes wfdeal { from { opacity: 0; transform: translateY(24px) rotate(calc(var(--r, 0deg) * 3)) scale(.94); } }
      .wfc:hover { transform: rotate(0deg) scale(1.03); z-index: 2; }
      .wfc::before { content: ''; position: absolute; left: 50%; top: -9px; width: 62px; height: 18px; margin-left: -31px; background: rgba(226,206,150,.62); box-shadow: 0 1px 3px rgba(0,0,0,.25); transform: rotate(calc(var(--r, 0deg) * -2)); }
      .wfc img { width: 100%; display: block; box-shadow: inset 0 0 0 1px rgba(0,0,0,.3); filter: saturate(1.04) contrast(1.03); }
      .wfc b { display: block; margin-top: 8px; font-family: Caveat, "Cormorant Garamond", cursive; font-weight: 700; font-size: 25px; line-height: 1.05; }
      .wfc i { font-size: 16px; opacity: .78; } .wfc .st { color: #b8801a; letter-spacing: .12em; font-size: 18px; } .wfc .nb { display: inline-block; color: #b3261e; font-family: Cinzel, serif; font-size: 10px; letter-spacing: .14em; font-weight: 700; border: 1px solid currentColor; padding: 1px 5px; margin-left: 4px; transform: rotate(-4deg); vertical-align: 2px; }
      #wfres button { margin: 34px 0 6px; padding: 14px 48px; font-family: Cinzel, serif; font-size: 18px; letter-spacing: .28em; color: #1a1208; background: linear-gradient(180deg, #f3d791, #c99a45); border: 0; border-radius: 3px; cursor: pointer; box-shadow: 0 0 0 1px rgba(255,236,180,.5), 0 8px 30px rgba(232,170,70,.3); transition: filter .2s, transform .2s; } #wfres button:hover { filter: brightness(1.1); transform: translateY(-1px); }
      @media (max-width: 560px) { #wfhint { display: none; } #wftag { font-size: 13px; } #wfzoom { display: none; } }
      @media (max-height: 520px) { #wfhint, #wfzoom { display: none; } #wfthumb { display: none; } }
    `;
    document.head.appendChild(st);
    const w = document.createElement('div'); w.id = 'wf';
    w.innerHTML = '<div id="wfframe"><i></i><i></i><i></i><i></i></div><div id="wfret"></div><div id="wftag"></div><div id="wftop"><b id="wffilm">24</b><span>FILM</span></div><div id="wfscore"><b id="wfsc">0</b><span>SCORE</span></div><div id="wfpop"></div><div id="wfthumb"></div><div id="wfzoom"></div><div id="wfprog"><div></div></div><div id="wfhint"><span class="k">Click</span> photo &nbsp;·&nbsp; hold <span class="k">Right mouse</span> zoom &nbsp;·&nbsp; <span class="k">W</span>/<span class="k">S</span> ride faster / slower &nbsp;·&nbsp; arrows look if the mouse isn\'t captured</div>';
    $('hud').appendChild(w);
    const f = document.createElement('div'); f.id = 'wfflash'; document.body.appendChild(f);
    const r = document.createElement('div'); r.id = 'wfres'; document.body.appendChild(r);
    r.addEventListener('click', (e) => { if (e.target.id === 'wfagain') { this.reset(); renderer.domElement.requestPointerLock(); } });
    this.fit(); addEventListener('resize', () => this.fit());
    setTimeout(() => { const h = $('wfhint'); if (h) h.style.opacity = 0; }, 22000);
  },
  fit() { const w = innerWidth, h = innerHeight; this.cw = Math.min(w, h * 4 / 3) * 0.86; this.ch = this.cw * 3 / 4; if (this.ch > h * 0.86) { this.ch = h * 0.86; this.cw = this.ch * 4 / 3; } const fr = $('wfframe'); fr.style.width = this.cw + 'px'; fr.style.height = this.ch + 'px'; this.fx = this.cw / w; this.fy = this.ch / h; },
  film_() { $('wffilm').textContent = this.film; $('wfsc').textContent = this.total.toLocaleString(); },
  // ---- what would a photo of this animal be worth right now?
  rate(a) {
    if (!a.built || !a.awake || !a.root.visible) return null;
    const sp = a.sp, pos = a.root.position, c = new V3(pos.x, pos.y + Math.max(sp.size, 0.3) * 0.45, pos.z);
    const to = c.clone().sub(camera.position), d = to.length(); if (d > 70 || d < 1.2) return null;
    const ndc = c.clone().project(camera); if (ndc.z > 1 || Math.abs(ndc.x) > this.fx * 0.96 || Math.abs(ndc.y) > this.fy * 0.96) return null;
    if (lineBlocked(camera.position, c)) return null;
    const hh = Math.max(sp.size, 0.3) * 0.95 + 0.2, hf = hh / (2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))), size = clamp(hf / 0.42, 0, 1);
    const cen = 1 - clamp(Math.hypot(ndc.x / this.fx, ndc.y / this.fy) / 0.85, 0, 1);
    const toCam = new V3(camera.position.x - pos.x, 0, camera.position.z - pos.z).normalize(), face = Math.max(0, Math.sin(a.heading) * toCam.x + Math.cos(a.heading) * toCam.z);
    const act = { flee: 1, walk: 0.8, alert: 0.9, graze: 0.7, idle: 0.45, fly: 1, curl: 0.5 }[a.state] ?? 0.6;
    const total = Math.round(size * 40 + cen * 25 + face * 15 + act * 20), rar = sp.rarity || 1, pts = Math.round(total * 10 * (1 + (rar - 1) * 0.4));
    const notes = []; if (size > 0.7) notes.push('Close-up'); else if (size < 0.15) notes.push('Too far away'); if (cen > 0.8) notes.push('Dead centre'); if (face > 0.75) notes.push('Looking right at you'); if (a.state === 'flee') notes.push('Caught on the run'); else if (a.state === 'alert') notes.push('Alert'); else if (a.state === 'graze') notes.push('Grazing');
    return { a, key: a.key, name: sp.name, total, pts, stars: total >= 80 ? 4 : total >= 62 ? 3 : total >= 42 ? 2 : 1, note: notes[0] || 'In frame', d };
  },
  scan() { let best = null; for (const a of ANIMALS) { const r = this.rate(a); if (r && (!best || r.pts > best.pts)) best = r; } return best; },
  shoot() {
    if (this.film <= 0) { toast('<i>Out of film.</i>', 1400); return; }
    this.film--; this.shotRes = this.scan(); this.pend = true; this.film_();
    const f = $('wfflash'); f.style.transition = 'none'; f.style.opacity = 0.85; requestAnimationFrame(() => { f.style.transition = 'opacity .45s'; f.style.opacity = 0; });
    if (Audio_.ctx) { Audio_.burst(Audio_.master, 4200, 0.8, 0.05, 0.5, 'highpass'); setTimeout(() => Audio_.burst(Audio_.master, 2600, 1, 0.06, 0.45, 'highpass'), 70); }
  },
  // called straight after the frame is drawn
  grab() {
    this.pend = false; const r = this.shotRes; if (!r) { this.pop('', 'Nothing in frame'); return; }
    const src = renderer.domElement, w = src.width, h = src.height, cw = w * this.fx, ch = h * this.fy, c = document.createElement('canvas'); c.width = 320; c.height = 240;
    c.getContext('2d').drawImage(src, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, 320, 240); r.img = c.toDataURL('image/jpeg', 0.82); r.a = null;
    const prev = this.best[r.key]; if (!prev || r.pts > prev.pts) { if (prev) this.total -= prev.pts; this.best[r.key] = r; this.total += r.pts; this.film_(); }
    const th = $('wfthumb'); if (th) { th.innerHTML = `<img src="${r.img}">`; th.classList.add('on'); clearTimeout(this._tt); this._tt = setTimeout(() => th.classList.remove('on'), 2600); }
    this.pop('★'.repeat(r.stars) + '☆'.repeat(4 - r.stars), `${r.name} — ${r.note}  ·  +${r.pts}${prev && r.pts <= prev.pts ? ' (you have a better one)' : ''}`);
  },
  pop(a, b) { const p = $('wfpop'); p.innerHTML = `<b>${a}</b>${b}`; p.style.opacity = 1; p.classList.add('on'); clearTimeout(this._pt); this._pt = setTimeout(() => { p.style.opacity = 0; p.classList.remove('on'); }, 2400); },
  pre(dt) {
    if (this.results) { this.pose(this.t); return; }
    const k = (c) => keys.has(c); const want = k('KeyW') ? 5.2 : k('KeyS') ? 1.4 : 3.2; this.v = lerp(this.v, want, clamp(dt * 2, 0, 1));
    if (k('ArrowLeft')) player.yaw += dt * 1.4; if (k('ArrowRight')) player.yaw -= dt * 1.4; if (k('ArrowUp')) player.pitch = clamp(player.pitch + dt, -1.45, 1.45); if (k('ArrowDown')) player.pitch = clamp(player.pitch - dt, -1.45, 1.45);
    if (k('Space')) { if (!this._sp) { this._sp = true; this.shoot(); } } else this._sp = false;
    // the view keeps its offset from the direction of travel
    let rel = player.yaw - this.y0; rel = Math.atan2(Math.sin(rel), Math.cos(rel)); rel = clamp(rel, -1.5, 1.5);
    if (!this.done) this.t += this.v * dt / this.L;
    if (this.t >= 1) { this.t = 1; if (!this.done) { this.done = true; setTimeout(() => this.finish(), 600); } }
    this.pose(this.t); this.y0 = this.yawAt(Math.min(this.t, 0.9999)); player.yaw = this.y0 + rel; player.pitch = clamp(player.pitch, -0.7, 0.55);
    player.moving = false; player.running = false; player.crouch = false; player.vel.set(0, 0, 0);
  },
  update(dt) {
    this.zoom = lerp(this.zoom, this.zoomWant, clamp(dt * 6, 0, 1));
    const fov = lerp(62, 24, this.zoom * this.zoom * (3 - 2 * this.zoom)); if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    $('wfprog').firstChild.style.width = (this.t * 100) + '%'; $('wfzoom').textContent = '\u00d7' + (62 / camera.fov).toFixed(1) + ' \u00b7 ' + Math.round(this.t * 100) + '%';
    this.ct -= dt; if (this.ct <= 0 && !this.results) { this.ct = 0.15; const r = this.scan(), tag = $('wftag'), ret = $('wfret'); this.cand = r; ret.classList.toggle('on', !!r && r.total > 30); if (r) { tag.innerHTML = `${r.name}<small>${Math.round(r.d)} m</small>`; tag.style.opacity = 1; } else tag.style.opacity = 0; }
  },
  finish() {
    this.results = true; if (document.pointerLockElement) document.exitPointerLock(); document.body.classList.add('calmpanel'); $('wf').style.display = 'none';
    const list = Object.values(this.best).sort((a, b) => b.pts - a.pts), tot = this.total; const rank = tot < 1500 ? 'Novice Shutterbug' : tot < 4000 ? 'Field Naturalist' : tot < 8000 ? 'Wildframe Pro' : 'Master of the Lens';
    const newHi = tot > this.hi; if (newHi) { this.hi = tot; try { localStorage.setItem('wf-hi', tot); } catch (_) {} }
    const cards = list.map((r, i) => { const old = this.album[r.key], nb = !old || r.pts > old.pts; if (nb) this.album[r.key] = { pts: r.pts, stars: r.stars }; return `<div class="wfc" style="--r:${((i * 37) % 7 - 3) * 0.7}deg;--i:${i}"><img src="${r.img}"><b>${r.name}</b><span class="st">${'★'.repeat(r.stars)}${'☆'.repeat(4 - r.stars)}</span> <i>${r.note}</i><br><i>${r.pts.toLocaleString()} pts</i> ${nb ? '<span class="nb">NEW BEST</span>' : ''}</div>`; }).join('');
    try { localStorage.setItem('wf-album', JSON.stringify(this.album)); } catch (_) {}
    const missed = this.CAST.length - list.length, line = list.length ? `${list.length} of ${this.CAST.length} animals photographed` : 'No animals in your photos this time';
    $('wfres').innerHTML = `<div class="kick">FIELD JOURNAL \u00b7 END OF THE RIDE</div><h2>THE WARDEN'S VERDICT</h2><div class="orn"><i></i></div><div class="rank">${rank}</div><div class="tot">${tot.toLocaleString()} points · ${line}${newHi ? ' · <b style="color:#e8c47a">new record!</b>' : this.hi ? ' · best ' + this.hi.toLocaleString() : ''}${missed > 0 && list.length ? '<br><i style="opacity:.6;font-size:16px">' + missed + ' still hiding in the valley. Try zooming, and ride slowly past the pond.</i>' : ''}</div><div id="wfgrid">${cards}</div><button id="wfagain">RIDE AGAIN</button>`;
    $('wfres').style.display = 'flex'; Audio_.victory && Audio_.ctx && Audio_.victory();
  },
};
