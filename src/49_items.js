// ============================================================================
//  Things you can pick up, a satchel to keep them in, and sleep. One key (E)
//  does everything nearby: pick up, rest at a fire or bed, press, open.
// ============================================================================
const ITEMS = {
  notebook: { name: 'Field notebook', desc: 'Leather journal for sketches and notes. (N)', kind: 'gear' },
  binoculars: { name: 'Binoculars', desc: 'Hold right mouse to look; hold steady on a creature to record it.', kind: 'gear' },
  lantern: { name: 'Oil lantern', desc: 'Lights caves and the night. (L)', kind: 'gear' },
  bedroll: { name: 'Bedroll', desc: 'Rest anywhere and let the hours pass.', kind: 'gear', use: () => Sleep.show('your bedroll') },
  bilberries: { name: 'Bilberries', desc: 'Sweet and dark. Restores some stamina.', kind: 'food', stamina: 25 },
  chanterelle: { name: 'Chanterelle', desc: 'Apricot-scented golden mushroom. Restores stamina.', kind: 'food', stamina: 35 },
  porcini: { name: 'Porcini', desc: 'A fat brown cep from under the pines. Restores stamina.', kind: 'food', stamina: 40 },
  crystal: { name: 'Falls crystal', desc: 'Glows faintly blue, found behind the falls.', kind: 'treasure' },
  feather: { name: 'Feather', desc: 'A found feather.', kind: 'treasure' },
  token: { name: 'Carved token', desc: 'A small wooden carving left at a place of challenge.', kind: 'treasure' },
};
const Inventory = {
  items: {},
  add(k, n = 1, quiet) {
    this.items[k] = (this.items[k] || 0) + n;
    if (k === 'lantern') player.hasLantern = true;
    if (k === 'binoculars') player.hasBinoc = true;
    if (k === 'notebook') player.hasNotebook = true;
    if (!quiet) toast(`+ ${ITEMS[k].name}${n > 1 ? ' ×' + n : ''}`, 1600);
    Audio_.page();
    Tutorial.event('got:' + k);
    if (Satchel.open) Satchel.render();
  },
  take(k) { if (!this.items[k]) return false; if (--this.items[k] <= 0) delete this.items[k]; return true; },
};

// ---------------------------------------------------------------- interactions
const INTERACTS = []; // { pos, r, label(), act(), ok() }
const Interact = {
  cur: null,
  update() {
    const cam = camera.position, fwd = this._f || (this._f = new V3()), to = this._to || (this._to = new V3());
    fwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
    let best = null, bs = -1;
    if (!player.notebook && !Cutscene.active && !Intro.active && !Sleep.open) for (const it of INTERACTS) {
      if (it.done || (it.ok && !it.ok())) continue;
      const rr = it.r || 2.6, dx = it.pos.x - cam.x, dy = it.pos.y - cam.y, dz = it.pos.z - cam.z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > rr * rr) continue;
      to.set(dx, dy, dz).normalize();
      const fac = to.dot(fwd);
      if (fac > 0.72 && fac > bs) { bs = fac; best = it; }
    }
    this.cur = best;
    const op = best ? 1 : 0, pr = this._pr || (this._pr = $('prompt'));
    if (this._op !== op) { this._op = op; pr.style.opacity = op; }
    if (best) { const h = `<span class="k">E</span> ${typeof best.label === 'function' ? best.label() : best.label}`; if (this._h !== h) { this._h = h; pr.innerHTML = h; } }
  },
  use() { if (this.cur) this.cur.act(this.cur); },
};
function addInteract(o) { INTERACTS.push(o); return o; }

// ---------------------------------------------------------------- pickable things in the world
const PICKS = [];
function pickMesh(kind) {
  const g = new Geo(), rng = mulberry32(kind.length * 13 + PICKS.length);
  if (kind === 'bilberries') {
    for (let i = 0; i < 9; i++) { const a = rng() * TAU, r = rng() * 0.25; addTube(g, [new V3(Math.cos(a) * r, 0, Math.sin(a) * r), new V3(Math.cos(a) * r * 1.3, 0.22 + rng() * 0.12, Math.sin(a) * r * 1.3)], [0.008, 0.005], 4, 1, 1, null, () => [0.25, 0.4, 0.15]); }
    const m = new THREE.Mesh(g.build(), MATS.plain);
    const bg = new THREE.Group(); bg.add(m);
    const bm = new THREE.MeshStandardMaterial({ color: 0x1e2350, roughness: 0.3 });
    for (let i = 0; i < 18; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), bm); b.position.set((rng() - 0.5) * 0.45, 0.06 + rng() * 0.25, (rng() - 0.5) * 0.45); bg.add(b); }
    for (let i = 0; i < 20; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4).scale(1, 0.4, 0.6), new THREE.MeshStandardMaterial({ color: 0x3c6a22, roughness: 0.6 })); l.position.set((rng() - 0.5) * 0.5, 0.08 + rng() * 0.25, (rng() - 0.5) * 0.5); l.rotation.set(rng(), rng() * 3, 0); bg.add(l); }
    return bg;
  }
  if (kind === 'chanterelle' || kind === 'porcini') {
    const ch = kind === 'chanterelle', out = new THREE.Group();
    for (let i = 0; i < (ch ? 5 : 2); i++) {
      const x = (rng() - 0.5) * 0.25, z = (rng() - 0.5) * 0.25, h = ch ? 0.05 + rng() * 0.04 : 0.09 + rng() * 0.05, r = ch ? 0.035 : 0.07;
      const sg = new Geo();
      addTube(sg, [new V3(x, 0, z), new V3(x, h, z)], [ch ? 0.012 : 0.035, ch ? 0.02 : 0.03], 8, 1, 1, null, () => srgb(ch ? [0.95, 0.68, 0.22] : [0.85, 0.8, 0.66]));
      out.add(new THREE.Mesh(sg.build(), MATS.shroom));
      const cg = new THREE.SphereGeometry(r, 12, 8, 0, TAU, 0, ch ? 1.9 : 1.5); cg.scale(1, ch ? 0.5 : 0.7, 1); cg.translate(x, h, z);
      const cc = [], cap = srgb(ch ? [0.98, 0.7, 0.2] : [0.45, 0.28, 0.14]); for (let k = 0; k < cg.attributes.position.count; k++) cc.push(...cap);
      cg.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3));
      out.add(new THREE.Mesh(cg, MATS.shroom));
    }
    return out;
  }
  if (kind === 'crystal') {
    for (let k = 0; k < 3; k++) { const d = new V3(rng() - 0.5, 1.5, rng() - 0.5).normalize(), L = 0.25 + rng() * 0.2; addTube(g, [new V3(), d.clone().multiplyScalar(L * 0.8), d.clone().multiplyScalar(L)], [0.05, 0.04, 0.005], 6, 1, 1, null, () => [0.6, 0.9, 1.0]); }
    return new THREE.Mesh(g.build(), new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0x3ab0e0, emissiveIntensity: 2.2, roughness: 0.1 }));
  }
  if (kind === 'feather') {
    const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.035, 0.12, 0.004, 0.24); s.quadraticCurveTo(-0.03, 0.12, 0, 0);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshStandardMaterial({ color: 0xb8a68c, side: THREE.DoubleSide, roughness: 0.8 }));
    m.rotation.x = -Math.PI / 2 + 0.15; return m;
  }
  return new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), MATS.plain);
}
function addPick(kind, x, z, y, extra = {}) {
  const m = pickMesh(kind);
  y = y === undefined ? height(x, z) : y;
  m.position.set(x, y, z); m.rotation.y = Math.random() * TAU;
  m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(m);
  const it = addInteract({ pos: new V3(x, y + 0.15, z), r: 2.4, label: `Pick up ${(extra.name || ITEMS[kind].name).toLowerCase()}`,
    act: (self) => { self.done = true; scene.remove(m); Inventory.add(kind, extra.n || 1); if (extra.onPick) extra.onPick(); } });
  PICKS.push({ kind, m, it });
  return it;
}
function scatterPicks() {
  const rng = mulberry32(4242);
  let nb = 0, nc = 0, np = 0;
  for (let i = 0; i < 20000 && (nb < 70 || nc < 45 || np < 35); i++) {
    const x = (rng() - 0.5) * WORLD * 0.9, z = (rng() - 0.5) * WORLD * 0.9;
    if (wetAt(x, z, 0.3) || cleared(x, z) || pathDist(x, z) < 2 || groundNormal(x, z).y < 0.85 || height(x, z) > 88) continue;
    const cf = conifer(x, z), og = oldgrowth(x, z), d = density(x, z);
    const r = rng();
    if (nb < 70 && r < 0.4 * (cf + og * 0.6) * d) { addPick('bilberries', x, z); nb++; }
    else if (nc < 45 && r < 0.25 * (1 - cf) * d + og * 0.15) { addPick('chanterelle', x, z); nc++; }
    else if (np < 35 && r < 0.2 * cf * d) { addPick('porcini', x, z); np++; }
  }
  // crystals glitter in the chamber behind the falls
  const fc = CAVES[1];
  for (let k = 0; k < 3; k++) { const a = k * 2.1, p = fc.room.c; addPick('crystal', p.x + Math.cos(a) * fc.room.r * 0.5, p.z + Math.sin(a) * fc.room.r * 0.5, p.y - fc.room.r * 0.62 + 0.25); }
}

// ---------------------------------------------------------------- camp gear (the tutorial starts here)
function placeCampGear() {
  const c = START, y = height(c.x, c.z);
  // a canvas satchel with the notebook on top, binoculars beside it, a lantern on a rock
  const sat = new THREE.Group();
  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.2), new THREE.MeshStandardMaterial({ color: 0x6b5a3c, roughness: 0.9 })); bag.position.y = 0.14; sat.add(bag);
  const flap = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.04, 0.22), new THREE.MeshStandardMaterial({ color: 0x5a4a30, roughness: 0.85 })); flap.position.y = 0.29; sat.add(flap);
  sat.position.set(c.x + 1.8, y, c.z + 1.2); sat.rotation.y = 0.5; scene.add(sat);
  const book = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.025, 0.21), new THREE.MeshStandardMaterial({ color: 0x4a2a16, roughness: 0.55 })); book.position.set(c.x + 1.8, y + 0.33, c.z + 1.2); book.rotation.y = 0.2; scene.add(book);
  const bino = binocModel.clone(); bino.visible = true; bino.position.set(c.x + 2.25, y + 0.03, c.z + 1.0); bino.rotation.set(0, 1.0, 0); bino.scale.setScalar(1); bino.traverse((o) => { if (o.isMesh) o.renderOrder = 0; }); scene.add(bino);
  const lan = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 12), new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0x996633, emissiveIntensity: 0.4, transparent: true, opacity: 0.7, roughness: 0.1 })); glass.position.y = 0.13; lan.add(glass);
  for (const yy of [0.03, 0.24]) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.09, 0.05, 12), new THREE.MeshStandardMaterial({ color: 0x2a2a28, metalness: 0.7, roughness: 0.4 })); cap.position.y = yy; lan.add(cap); }
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.006, 6, 16, Math.PI), new THREE.MeshStandardMaterial({ color: 0x2a2a28, metalness: 0.7 })); handle.position.y = 0.27; lan.add(handle);
  lan.position.set(c.x + 1.1, y, c.z + 1.9); scene.add(lan);
  const gear = [['notebook', book, new V3(c.x + 1.8, y + 0.33, c.z + 1.2)], ['binoculars', bino, new V3(c.x + 2.25, y + 0.05, c.z + 1.0)], ['lantern', lan, new V3(c.x + 1.1, y + 0.15, c.z + 1.9)]];
  for (const [k, mesh, pos] of gear) addInteract({ pos, r: 2.6, label: `Pick up ${ITEMS[k].name.toLowerCase()}`, act: (self) => { self.done = true; scene.remove(mesh); Inventory.add(k); } });
  addInteract({ pos: new V3(c.x + 3.8, y + 0.1, c.z + 3), r: 2.8, label: 'Roll up your bedroll', ok: () => player.hasNotebook, act: (self) => { self.done = true; Inventory.add('bedroll'); } });
}

// ---------------------------------------------------------------- the satchel
const Satchel = {
  open: false, icons: {},
  toggle() {
    if (!Object.keys(Inventory.items).length && !this.open) { toast('<i>My satchel is empty.</i>', 1500); return; }
    this.open = !this.open;
    $('satchel').style.display = this.open ? 'flex' : 'none';
    if (this.open) { this.render(); if (document.pointerLockElement) document.exitPointerLock(); }
    else if (started) renderer.domElement.requestPointerLock();
  },
  render() {
    const keysA = Object.keys(Inventory.items);
    $('satgrid').innerHTML = keysA.map((k, i) => `<button class="slot" data-k="${k}"><img src="${this.icon(k)}"><span class="cnt">${Inventory.items[k] > 1 ? Inventory.items[k] : ''}</span><span class="num">${i + 1}</span><b>${ITEMS[k].name}</b><i>${ITEMS[k].desc}</i></button>`).join('');
    for (const b of $('satgrid').querySelectorAll('.slot')) b.onclick = () => this.use(b.dataset.k);
    $('sattime').textContent = `${DayNight.label()} · ${Discovery.region || ''}`;
  },
  useSlot(i) { const k = Object.keys(Inventory.items)[i]; if (k) this.use(k); },
  use(k) {
    const it = ITEMS[k];
    if (it.kind === 'food') { if (Inventory.take(k)) { player.stamina = Math.min(player.maxStamina, player.stamina + it.stamina); player.exhausted = false; toast(`Ate ${it.name.toLowerCase()} · stamina restored`, 1500); Audio_.scribble(); } this.render(); if (!Inventory.items[k] && !Object.keys(Inventory.items).length) this.toggle(); }
    else if (it.use) { this.toggle(); it.use(); }
    else if (k === 'lantern') { this.toggle(); Lantern.toggle(); }
    else if (k === 'notebook') { this.toggle(); toggleNotebook(); }
  },
  icon(k) {
    if (this.icons[k]) return this.icons[k];
    const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d');
    x.translate(48, 48); x.lineCap = x.lineJoin = 'round'; x.lineWidth = 3; x.strokeStyle = '#2d2418';
    const blob = (px, py, r, col) => { x.fillStyle = col; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill(); x.stroke(); };
    switch (k) {
      case 'bilberries': for (const [a, b] of [[-12, 6], [6, 10], [0, -8], [14, -4], [-8, -12]]) blob(a, b, 10, '#2b3470'); break;
      case 'chanterelle': case 'porcini': x.fillStyle = k === 'porcini' ? '#d8cfb6' : '#f0a636'; x.fillRect(-7, -2, 14, 26); x.strokeRect(-7, -2, 14, 26); x.fillStyle = k === 'porcini' ? '#7a4a24' : '#f6b440'; x.beginPath(); x.ellipse(0, -4, 26, 14, 0, Math.PI, 0); x.fill(); x.stroke(); break;
      case 'crystal': x.fillStyle = '#8fdcff'; for (const [a, h] of [[-0.4, 34], [0, 42], [0.45, 30]]) { x.save(); x.rotate(a); x.beginPath(); x.moveTo(-7, 20); x.lineTo(0, 20 - h); x.lineTo(7, 20); x.closePath(); x.fill(); x.stroke(); x.restore(); } break;
      case 'feather': x.fillStyle = '#c9b796'; x.rotate(0.6); x.beginPath(); x.moveTo(0, 34); x.quadraticCurveTo(18, 0, 0, -36); x.quadraticCurveTo(-16, 0, 0, 34); x.fill(); x.stroke(); x.beginPath(); x.moveTo(0, 40); x.lineTo(0, -30); x.stroke(); break;
      case 'lantern': x.fillStyle = '#ffd58a'; x.fillRect(-12, -14, 24, 30); x.strokeRect(-12, -14, 24, 30); x.fillStyle = '#3a3a36'; x.fillRect(-16, -20, 32, 7); x.fillRect(-16, 16, 32, 7); x.beginPath(); x.arc(0, -22, 10, Math.PI, 0); x.stroke(); break;
      case 'notebook': x.fillStyle = '#5a3218'; x.fillRect(-22, -30, 44, 60); x.strokeRect(-22, -30, 44, 60); x.strokeStyle = '#8a1414'; x.beginPath(); x.moveTo(10, -30); x.lineTo(10, 38); x.stroke(); break;
      case 'binoculars': blob(-13, 8, 13, '#2a3328'); blob(13, 8, 13, '#2a3328'); x.fillStyle = '#2a3328'; x.fillRect(-18, -24, 12, 30); x.fillRect(6, -24, 12, 30); x.strokeRect(-18, -24, 12, 30); x.strokeRect(6, -24, 12, 30); break;
      case 'bedroll': x.fillStyle = '#425a38'; x.beginPath(); x.ellipse(0, 0, 32, 16, 0, 0, TAU); x.fill(); x.stroke(); x.beginPath(); x.ellipse(-14, 0, 6, 15, 0, 0, TAU); x.stroke(); x.beginPath(); x.ellipse(14, 0, 6, 15, 0, 0, TAU); x.stroke(); break;
      case 'token': x.fillStyle = '#b08850'; x.beginPath(); x.arc(0, 0, 26, 0, TAU); x.fill(); x.stroke(); x.beginPath(); x.moveTo(-12, 8); x.lineTo(0, -14); x.lineTo(12, 8); x.closePath(); x.stroke(); break;
      default: blob(0, 0, 20, '#888');
    }
    return (this.icons[k] = c.toDataURL());
  },
};

// ---------------------------------------------------------------- sleep
const Sleep = {
  open: false, where: '',
  show(where) { this.open = true; this.where = where; $('sleepwhere').textContent = `Rest at ${where} until…`; $('sleep').style.display = 'flex'; if (document.pointerLockElement) document.exitPointerLock(); },
  hide() { this.open = false; $('sleep').style.display = 'none'; },
  choose(i) {
    if (!this.open) return;
    const target = [6, 12, 18, 22][i];
    this.hide();
    const fade = $('fade'); fade.style.opacity = 1;
    setTimeout(() => {
      DayNight.setHour(target); player.stamina = player.maxStamina; player.exhausted = false;
      setTimeout(() => { fade.style.opacity = 0; toast(`<i>${['Woke with the dawn chorus.', 'Woke at midday, rested.', 'Woke as the light turned gold.', 'Woke under the stars.'][i]}</i>`, 3000); }, 900);
      if (started) renderer.domElement.requestPointerLock();
    }, 1300);
  },
};
function setupSleepSpots() {
  for (const c of CAMPFIRES) addInteract({ pos: new V3(c.x, c.y + 0.3, c.z), r: 3.2, label: 'Rest by the fire', act: () => Sleep.show('the campfire') });
  const b = SITES.cabin.bed; if (b) addInteract({ pos: b, r: 2.8, label: 'Sleep in the bed', act: () => Sleep.show('the cabin') });
  addInteract({ pos: SecretStone.pos.clone().add(new V3(0, 0.25, 0)), r: 2.6, label: 'Press the paw-print', ok: () => !SecretStone.pressed, act: () => { SecretStone.near = true; SecretStone.press(); } });
}

// ---------------------------------------------------------------- the tutorial lives in your notebook
// A short checklist on the first page, in your own hand. Diary lines nudge you along;
// nothing is forced, and each step ticks itself when you do it.
const Tutorial = {
  steps: [
    { k: 'got:binoculars', text: 'Take the binoculars from beside my satchel  (E)' },
    { k: 'looked', text: 'Look through them  (hold right mouse, scroll to zoom)' },
    { k: 'got:lantern', text: 'Take the lantern  (E) — light it with L' },
    { k: 'got:bedroll', text: 'Roll up my bedroll  (E) — rest at any fire' },
    { k: 'climbed', text: 'Climb something — push into a rock or cliff' },
    { k: 'named', text: 'Walk to a place I can see from here' },
    { k: 'drawn', text: 'Draw my first creature' },
  ],
  done: {}, started: false, finished: false,
  start() {
    this.started = true;
    setTimeout(() => { if (!player.hasNotebook) toast('<i>My satchel… it should be by the fire, with my notebook.</i>', 6500); }, 1500);
  },
  event(k) {
    if (k === 'got:notebook' && !this.done[k]) { this.done[k] = true; setTimeout(() => toast('<i>The first page has my list of things to do.</i>  <span class="k">N</span>', 5500), 800); }
    const st = this.steps.find((s) => s.k === k);
    if (!st || this.done[k]) return;
    this.done[k] = true;
    if (player.hasNotebook) { Notebook.refresh(); toast(`<span style="opacity:.7">✓</span> <i>${st.text.split('  ')[0]}</i>`, 2200); }
    if (!this.finished && this.steps.every((s) => this.done[s.k])) { this.finished = true; setTimeout(() => toast('<i>That\'s everything. The valley is mine to wander now.</i>', 6000), 2500); }
  },
  update() {
    if (player.binoc > 0.95) this.event('looked');
    if (player.climbing) this.event('climbed');
  },
};
