// ============================================================================
//  GHOST LENS — the spirits. Without the lens you barely see them. Raise it (hold right
//  mouse), keep one in the ring until it comes into focus, then photograph it to lay it to
//  rest. Four rarities, seventeen spirits, three clues and one legend.
// ============================================================================
const Ghost = {
  TIERS: [{ n: 'Common', c: '#cfd8dc', d: '#56646c', m: 1 }, { n: 'Uncommon', c: '#8fe6a0', d: '#2f8a4a', m: 1.5 }, { n: 'Rare', c: '#8fb4ff', d: '#2f55b8', m: 2.5 }, { n: 'Legendary', c: '#ffd36e', d: '#b3801a', m: 5 }],
  SITES: { pond: 'Orchard Pond', house: 'Marrow House', grave: 'Hollow Rest', cave: 'The Deep Hollow' },
  CASTDEF: [
    { id: 'deer', key: 'deer', tier: 0, site: 'pond', du: 0.022, side: 1, epi: 'Still waiting at the gate for the hunter who never came back.' },
    { id: 'rabbit', key: 'rabbit', tier: 0, site: 'pond', du: 0.05, side: -1, epi: 'Kept digging for the garden that used to be here.' },
    { id: 'squirrel', key: 'squirrel', tier: 0, site: 'pond', du: 0.968, side: 1, epi: 'Hid one acorn too many and forgot the oak.' },
    { id: 'fox', key: 'fox', tier: 0, site: 'pond', du: 0.99, side: -1, epi: 'Chased the last of the lantern-light across the frost.' },
    { id: 'heron', key: 'heron', tier: 0, site: 'pond', du: 0.008, water: 1, epi: 'Stood in the shallows until the water forgot its name.' },
    { id: 'mallard', key: 'mallard', tier: 0, site: 'pond', du: 0.035, water: 1, epi: 'Flew south one autumn. The pond is still holding its place.' },
    { id: 'hedgehog', key: 'hedgehog', tier: 1, site: 'house', du: -0.03, side: 1, epi: 'Curled up to sleep through a winter that never ended.' },
    { id: 'badger', key: 'badger', tier: 1, site: 'house', du: -0.012, side: -1, epi: 'Dug and dug, looking for the way back home.' },
    { id: 'marten', key: 'marten', tier: 1, site: 'house', du: 0.012, side: 1, epi: 'Followed a song through the trees and was lost in it.' },
    { id: 'boar', key: 'boar', tier: 1, site: 'house', du: 0.032, side: -1, epi: 'Guarded a wall that has not stood for a hundred years.' },
    { id: 'roedeer', key: 'roedeer', tier: 1, site: 'grave', du: -0.032, side: 1, epi: 'Lost the herd in the great fire and never found it again.' },
    { id: 'wolf', key: 'wolf', tier: 2, site: 'grave', du: -0.008, side: -1, epi: 'Howled for a pack that had already gone quiet.' },
    { id: 'lynx', key: 'lynx', tier: 2, site: 'grave', du: 0.02, side: 1, epi: 'Watched the stones so long it became one of them.' },
    { id: 'bear', key: 'bear', tier: 2, site: 'cave', s: -9, lat: 0.4, epi: 'Slept so soundly the valley forgot to wake it.' },
    { id: 'ibex', key: 'ibex', tier: 2, site: 'cave', s: 3, lat: -1.3, epi: 'Climbed toward a light that was only ever the moon.' },
    { id: 'marmot', key: 'marmot', tier: 2, site: 'cave', s: 12, lat: 1.2, epi: 'Whistled a warning no one was left to hear.' },
    { id: 'whitestag', key: 'deer', tier: 3, site: 'pond', du: -0.045, side: 1, scale: 1.3, name: 'The White Stag', stag: 1, epi: 'It never left. It was only waiting for someone to see it.' },
  ],
  CLUES: [
    { id: 'lamp', name: "Ilse's Lamp", site: 'house', text: 'A lamp burns in the upstairs window. It has burned every night for fifty years. Someone is still waiting up.', pos: () => Sites.S.house.clue },
    { id: 'stone', name: "Edric's Stone", site: 'grave', text: 'A stone with no grave beneath it. EDRIC MARROW. HE WENT TO LISTEN TO THE MOUNTAIN.', pos: () => Sites.S.grave.clue },
    { id: 'carving', name: 'The Stag Carving', site: 'cave', text: 'Scratched into the wall by a shaking hand: a stag with a circle of light between its antlers.', pos: () => Sites.S.cave.clue },
  ],
  ph: 0, ghosts: [], clues: [],
  init() {
    DayNight.speed = 1 / 6000; DayNight.setHour(20.4);
    const st = document.createElement('style');
    st.textContent = `
      #gl { position: fixed; inset: 0; pointer-events: none; z-index: 5; opacity: 0; background: radial-gradient(ellipse at center, rgba(120,230,255,0) 35%, rgba(20,60,90,.55) 100%), repeating-linear-gradient(0deg, rgba(150,240,255,.05) 0 1px, transparent 1px 4px); mix-blend-mode: screen; }
      #glring { position: absolute; left: 50%; top: 50%; width: 92px; height: 92px; margin: -46px 0 0 -46px; border-radius: 50%; opacity: 0; transition: opacity .2s; background: conic-gradient(#bff7ff var(--p, 0%), rgba(191,247,255,.12) 0); -webkit-mask: radial-gradient(circle, transparent 41px, #000 42px, #000 45px, transparent 46px); mask: radial-gradient(circle, transparent 41px, #000 42px, #000 45px, transparent 46px); filter: drop-shadow(0 0 6px rgba(150,240,255,.7)); }
      #glring.full { background: conic-gradient(#fff0b0 100%, #fff0b0 0); filter: drop-shadow(0 0 10px rgba(255,230,150,.95)); }
      #wfpop i { display: block; font-size: 19px; opacity: .85; margin-top: 4px; max-width: 540px; }
    `;
    document.head.appendChild(st);
    const g = document.createElement('div'); g.id = 'gl'; document.body.appendChild(g); this.gl = g;
    const r = document.createElement('div'); r.id = 'glring'; $('wf').appendChild(r); this.ring = r;
    const used = new Set();
    for (const def of this.CASTDEF) {
      let a = def.stag ? null : ANIMALS.find((q) => q.key === def.key && !q.ghost && !used.has(q));
      if (!a) a = this.spawn(def.key, def.id); used.add(a);
      a.ghost = { def, live: true, focus: 0, fade: 1, mat: null, done: false, yoff: 0, hidden: false }; a.gid = def.id; a.calm = true; a.snap = true; this.ghosts.push(a);
      this.place(a);
    }
    const glow = Sites.glowTex();
    for (const def of this.CLUES) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xffe9a8, transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); sp.scale.set(2.2, 2.2, 1);
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff2c4, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      const p = def.pos(); sp.position.copy(p); core.position.copy(p); scene.add(sp, core); this.clues.push({ def, sp, core, focus: 0, ride: false, p });
    }
  },
  spawn(key, id) {
    const sp = SPECIES[key], r = mulberry32(id.length * 131 + 7), root = new THREE.Group(); root.visible = false; const h = new V3(POND.x + 9000, 0, POND.z);
    const a = { key, sp, root, parts: null, pos: h.clone(), heading: 0, speed: 0, state: 'idle', timer: 2, home: new V3(h.x, 0, h.z), haunt: h.clone(), target: null, phase: r() * 10, headPitch: 0, headYaw: 0, alert: 0, climb: 0, tree: null, perch: null, flyT: 0, from: null, to: null, rng: r, callT: 9, frozen: false, shells: null, built: false, base: h.clone() };
    scene.add(root); ANIMALS.push(a); return a;
  },
  // put a spirit at its slot on the route
  place(a) {
    const g = a.ghost, d = g.def, S = Sites.S[d.site], tmp = new V3(), tan = new V3(); let p;
    g.done === 'gone' && (g.done = true); g.live = true; g.fade = 1; g.focus = 0; g.yoff = 0; a.frozen = false;
    if (d.stag && !Story.stagOpen()) { g.hidden = true; a.pos.set(POND.x + 9000, -500, POND.z); a.home.copy(a.pos); a.base.copy(a.pos); a.haunt.copy(a.pos); return; }
    g.hidden = false;
    if (d.site === 'cave') {
      const n = new V3(-S.t.z, 0, S.t.x); p = new V3(S.c.x + S.t.x * d.s + n.x * d.lat, 0, S.c.z + S.t.z * d.s + n.z * d.lat); p.y = S.floor; g.yoff = S.floor - height(p.x, p.z); a.frozen = true; a.heading = Math.atan2(-S.t.x, -S.t.z);
    } else {
      const u = ((S.u + d.du) % 1 + 1) % 1; Sites.curve.getPointAt(u, tmp); Sites.curve.getTangentAt(u, tan); const n = new V3(-tan.z, 0, tan.x);
      if (d.water) { const dx = tmp.x - POND.x, dz = tmp.z - POND.z, L = Math.hypot(dx, dz) || 1, rr = d.key === 'heron' ? POND.r - 2 : POND.r - 9; p = new V3(POND.x + dx / L * rr, 0, POND.z + dz / L * rr); p.y = waterAt(p.x, p.z); }
      else { const dry = (x, z) => height(x, z) > waterAt(x, z) + 0.6; p = null; for (const sd of [d.side || 1, -(d.side || 1)]) for (const off of [11, 14, 9, 17, 7, 20]) { const x = tmp.x + n.x * off * sd, z = tmp.z + n.z * off * sd; if (dry(x, z) && Math.hypot(x - POND.x, z - POND.z) > POND.r + 4) { p = new V3(x, 0, z); break; } } if (!p) p = new V3(tmp.x + n.x * 12, 0, tmp.z + n.z * 12); p.y = height(p.x, p.z); }
      a.heading = Math.atan2(tmp.x - p.x, tmp.z - p.z) + (a.rng() - 0.5) * 1.1;
    }
    a.pos.copy(p); a.home.set(p.x, 0, p.z); a.haunt.copy(p); a.base.copy(p); a.root.position.copy(p); a.state = 'idle'; a.timer = 2 + a.rng() * 4;
  },
  reset() { for (const a of this.ghosts) { const g = a.ghost; if (g.mat) g.mat.opacity = 0.05; a.root.visible = true; this.place(a); } for (const c of this.clues) { c.ride = false; c.focus = 0; } },
  convert(a) {
    const g = a.ghost, w = g.def.tier === 3, mat = new THREE.MeshBasicMaterial({ color: w ? 0xfff0c0 : 0x7dffc8, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }); g.mat = mat;
    a.root.traverse((o) => { if (o.isMesh) { o.material = mat; o.castShadow = false; o.receiveShadow = false; } });
    if (a.shells) for (const s of a.shells) s.visible = false; a.shells = null; if (g.def.scale) a.root.scale.setScalar(g.def.scale); g.done = true;
  },
  centred(p, lens, maxD = 60, tol = 0.2) { // is this point in the middle of the lens?
    if (lens < 0.6) return false; const n = p.clone().project(camera), d = camera.position.distanceTo(p);
    return n.z < 1 && d < maxD && Math.hypot(n.x / Snap.fx, n.y / Snap.fy) < tol && !lineBlocked(camera.position, p);
  },
  update(dt) {
    if (scene.fog) scene.fog.color.lerp(this._fog || (this._fog = new THREE.Color(0x3a2a6a)), 0.4);
    this.ph += dt; const lens = Snap.zoom; let top = 0;
    for (const a of this.ghosts) {
      const g = a.ghost;
      if (g.hidden) { if (Story.stagOpen() && g.def.stag) { this.place(a); } continue; }
      if (a.built && !g.done) this.convert(a);
      if (!g.done) continue;
      if (g.yoff && a.root) a.root.position.y += g.yoff;
      if (!g.live) { g.fade = Math.max(0, g.fade - dt * 0.55); g.mat.opacity = g.fade * 0.5 * (lens > 0.2 ? 1 : 0); a.root.position.y += (1 - g.fade) * 1.6; if (g.fade <= 0) { a.root.visible = false; a.pos.set(POND.x + 9000, -500, POND.z); g.mat.opacity = 0; g.done = 'gone'; } continue; }
      if (g.done === 'gone') continue;
      const p = a.root.position, c = new V3(p.x, p.y + Math.max(a.sp.size, 0.3) * 0.45, p.z), on = a.root.visible && this.centred(c, lens);
      g.focus = clamp(g.focus + (on ? dt / 1.5 : -dt * 1.6), 0, 1);
      if (on && g.focus > 0.25) { if (!a.frozen && a.state !== 'alert') { a.state = 'alert'; a.timer = 1.5; } else if (a.frozen) a.heading = turnTo(a.heading, Math.atan2(camera.position.x - a.pos.x, camera.position.z - a.pos.z), dt * 2); }
      top = Math.max(top, g.focus);
      const pulse = 0.5 + 0.5 * Math.sin(this.ph * 2.4 + a.phase), w = g.focus, leg = g.def.tier === 3;
      g.mat.opacity = 0.035 + pulse * 0.025 + lens * (0.3 + 0.12 * pulse + (leg ? 0.15 : 0)) + w * 0.28;
      g.mat.color.setRGB(leg ? 1 : 0.45 + w * 0.55, leg ? 0.94 : 1, leg ? 0.72 : 0.78 + w * 0.2);
    }
    // clues glow through the lens and can be focused like spirits
    this.cfocus = null;
    for (const c of this.clues) {
      const found = Story.save.clues[c.def.id], k = lens * (c.ride ? 0.3 : 1), on = !c.ride && this.centred(c.p, lens, 34, 0.17);
      c.focus = clamp(c.focus + (on ? dt / 1.2 : -dt * 1.6), 0, 1); top = Math.max(top, c.focus); if (c.focus > 0.01) this.cfocus = this.cfocus && this.cfocus.focus > c.focus ? this.cfocus : c;
      const pu = 0.5 + 0.5 * Math.sin(this.ph * 2 + c.p.x);
      c.sp.material.opacity = 0.1 + pu * 0.06 + k * (0.5 + c.focus * 0.4); c.core.material.opacity = 0.25 + k * 0.7; c.sp.scale.setScalar(2 + pu * 0.5 + c.focus * 1.2);
      c.sp.material.color.setHex(found ? 0xa8ffc8 : 0xffe9a8);
    }
    this.gl.style.opacity = (lens * 0.85).toFixed(3);
    this.ring.style.opacity = lens > 0.6 && top > 0.02 ? 1 : 0; this.ring.style.setProperty('--p', (top * 100).toFixed(1) + '%'); this.ring.classList.toggle('full', top >= 0.999);
    this.sound(lens, top);
  },
  clueFocus() { const c = this.cfocus; return c && c.focus > 0.1 && Snap.zoom > 0.6 ? c.def : null; },
  clueShot() {
    const c = this.cfocus; if (!c || c.ride || c.focus < 0.8) return null; c.ride = true;
    return { key: 'clue:' + c.def.id, gid: 'clue:' + c.def.id, name: c.def.name, total: 75, pts: 400, stars: 3, note: 'Clue found', focus: 1, isClue: true, clue: c.def, tier: null, site: c.def.site, d: 0 };
  },
  sound(lens, f) {
    const A = Audio_; if (!A.ctx) return;
    if (!this.o) { const c = A.ctx, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o2.type = 'sine'; g.gain.value = 0; o.connect(g); o2.connect(g); g.connect(A.master); o.start(); o2.start(); this.o = o; this.o2 = o2; this.og = g; }
    const t = A.ctx.currentTime; this.o.frequency.setTargetAtTime(420 + f * 560, t, 0.1); this.o2.frequency.setTargetAtTime(424 + f * 560 + Math.sin(this.ph) * 2, t, 0.1);
    this.og.gain.setTargetAtTime(lens > 0.6 ? 0.012 + f * 0.035 : 0, t, 0.15);
  },
  // after a photo has been scored
  onShot(r) {
    if (r.isClue) { r.epi = r.clue.text; Snap.pop('🔍', `${r.name}<i>${r.clue.text}</i>`); Story.record(r); return; }
    const a = r.obj, g = a && a.ghost; if (!g) return;
    const def = g.def, stars = '★'.repeat(r.stars) + '☆'.repeat(4 - r.stars);
    r.epi = def.epi; r.tier = def.tier; r.site = def.site;
    if (r.total >= 28 && r.focus >= 0.5) {
      g.live = false; Audio_.ctx && Audio_.fanfare && Audio_.fanfare(1 + def.tier); Story.record(r);
      Snap.pop(stars, `${r.name} laid to rest — ${r.note}  ·  +${r.pts}<i>“${def.epi}”</i>`);
    } else if (r.focus < 0.5) Snap.pop('', 'Too blurred. Hold it in the ring until it fills');
    else Snap.pop('', `${r.name} slipped away from the lens. Centre it and try again`);
  },
};
