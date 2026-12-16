// ============================================================================
//  The Long Road: where each boss waits, the inn, the Highwatch beacon, the Iron Gate,
//  the Cinder Tower, and the quest line that ties them together.
// ============================================================================
function flatNear(x, z, R = 40, rad = 9) { // the flattest dry spot within R of (x, z), staying at the anchor's elevation
  let best = null, bs = 1e9; const hRef = height(x, z);
  for (let a = 0; a < 24; a++) for (let r = 0; r <= R; r += R / 6) {
    const px = x + Math.cos(a / 24 * TAU) * r, pz = z + Math.sin(a / 24 * TAU) * r; if (Math.abs(px) > 470 || Math.abs(pz) > 470) continue;
    const h0 = height(px, pz); if (waterAt(px, pz) > h0 - 0.3) continue;
    let s = 0; for (let k = 0; k < 8; k++) s += Math.abs(height(px + Math.cos(k * 0.785) * rad, pz + Math.sin(k * 0.785) * rad) - h0);
    s += r * 0.05 + Math.abs(h0 - hRef) * 0.35; if (s < bs) { bs = s; best = { x: px, z: pz }; }
  }
  return best || { x, z };
}
const A = {
  melee: (o = {}) => Object.assign({ kind: 'melee', wind: 0.8, rec: 0.7, reach: 3 }, o), slam: (o = {}) => Object.assign({ kind: 'slam', wind: 1.1, rec: 1.0, r: 6 }, o),
  charge: (o = {}) => Object.assign({ kind: 'charge', wind: 0.9, rec: 1.0, dist: 16, speed: 22 }, o), volley: (o = {}) => Object.assign({ kind: 'volley', wind: 0.7, rec: 0.8, n: 3, far: 7 }, o),
  nova: (o = {}) => Object.assign({ kind: 'nova', wind: 1.0, rec: 1.2, n: 12 }, o),
};
const Journey = {
  order: ['rook', 'elderwarden', 'vael', 'silverfall', 'deepdelve', 'frostgap', 'highwatch', 'lord'], lit: false, gateOpen: false, gate: null, goalT: 0, ended: false,
  where: {},
  init() {
    Bosses.load(); try { this.lit = localStorage.getItem('lr-lit') === '1'; } catch (_) {}
    const at = (x, z, R) => flatNear(x, z, R), road = (x) => ({ x, z: pathZ(x) });
    const P = {
      rook: at(-270, pathZ(-270) - 4, 14), elder: at(62, 52, 14), vael: at(-238, -128, 22), fall: at(236, -140, 30), delve: at(112, -42, 26), frost: at(0, -340, 60), watch: at(-330, -212, 50), lord: at(440, pathZ(440), 20),
    };
    this.where = P;
    const defs = [
      { id: 'rook', name: 'Rook Hargrave', title: 'the Bandit King', ...P.rook, hp: 380, dmg: 14, scale: 1.5, radius: 1.3, speed: 4.6, gold: 80, tierMin: 0, aggro: 22, leash: 45, color: '#c9a07c', shot: 0xc8c8d0, intro: 'Rook Hargrave bars the road: "Coin or blood, traveller!"', winText: 'The inn is free again.',
        build: () => buildHumanoid({ cloth: 0x5a4430, armor: false, metal: 0x777c84, helm: true, horns: true, weapon: 'axe', bulk: 1.3 }), attacks: [A.melee({ reach: 3.2 }), A.charge({ dist: 12 }), A.volley({ n: 3, speed: 15, mult: 0.55 })] },
      { id: 'elderwarden', name: 'The Elderwarden', title: 'Tree-Giant of the Old Wood', ...P.elder, hp: 760, dmg: 22, scale: 1, radius: 3.4, speed: 3.2, gold: 120, tierMin: 1, aggro: 30, leash: 60, shot: 0x9ad84a, intro: 'The Old Wood stirs. The great tree opens its eyes.', winText: 'The Old Wood sighs and goes still.',
        build: buildTreeGiant, attacks: [A.slam({ r: 7.5 }), A.melee({ reach: 5.2, mult: 1 }), A.nova({ p2: true, n: 10, speed: 7 }), A.charge({ far: 9, dist: 14, speed: 16, wind: 1.1 })] },
      { id: 'vael', name: 'Vael the Hollow', title: 'Warden of the Black Spire', ...P.vael, hp: 640, dmg: 19, scale: 1.4, radius: 1.2, speed: 4, gold: 150, tierMin: 1, aggro: 30, leash: 55, prefer: 12, keepAway: true, shot: 0xa65cff, intro: 'Vael the Hollow lifts his staff. "The Spire does not forgive trespass."', winText: 'The Black Spire falls silent.',
        build: () => buildHumanoid({ cloth: 0x2a1a3a, robe: true, hat: true, weapon: 'staff', glow: 0xa65cff }), attacks: [A.volley({ n: 5, wind: 0.8, speed: 14, far: 0 }), A.nova({ n: 14, speed: 8 }), A.melee({ near: 5, reach: 3.5, wind: 0.6 })] },
      { id: 'silverfall', name: 'Lirael Dawnblade', title: 'Champion of Silverfall', ...P.fall, hp: 820, dmg: 18, scale: 1.35, radius: 1.1, speed: 7.2, gold: 190, tierMin: 2, aggro: 28, leash: 55, shot: 0xdff4ff, intro: 'Lirael draws a pale blade. "Prove you are worthy of the valley."', winText: 'The waters of Silverfall run clear.',
        build: () => buildHumanoid({ cloth: 0xdfe8ee, armor: true, metal: 0xcfd8e0, helm: false, weapon: 'sword', cape: 0x3a6a8a, glow: 0x9ae0ff, bulk: 0.85 }), attacks: [A.melee({ wind: 0.55, rec: 0.5, reach: 3.2 }), A.charge({ dist: 15, speed: 26, wind: 0.7 }), A.volley({ n: 1, speed: 24, wind: 0.5, mult: 0.8 }), A.melee({ wind: 0.5, reach: 3.2, p2: true })] },
      { id: 'deepdelve', name: 'Durgrak, Flame of the Deep', title: 'Stone-and-fire Giant', ...P.delve, hp: 1120, dmg: 28, scale: 1, radius: 3.6, speed: 3.6, gold: 240, tierMin: 2, aggro: 30, leash: 60, shot: 0xff7a2a, intro: 'The Delve shakes. Durgrak rises from the dark.', winText: 'The deep door can rest again.',
        build: buildStoneGiant, attacks: [A.slam({ r: 9, wind: 1.2 }), A.melee({ reach: 5.8 }), A.volley({ n: 3, speed: 12, mult: 0.7, far: 10 }), A.nova({ p2: true, n: 14, speed: 8 })] },
      { id: 'frostgap', name: 'Whitemaw', title: 'Wyrm of the Frostgap', ...P.frost, hp: 1280, dmg: 24, scale: 1, radius: 2.6, speed: 5.2, gold: 300, tierMin: 3, aggro: 34, leash: 70, shot: 0x9af0ff, intro: 'The blizzard coils. Whitemaw rises from the snow.', winText: 'The Frostgap thaws a little.',
        build: buildWyrm, attacks: [A.charge({ dist: 20, speed: 24, wind: 0.9 }), A.nova({ n: 16, speed: 9 }), A.volley({ n: 5, speed: 16, far: 6 }), A.melee({ near: 7, reach: 4.2 })] },
      { id: 'highwatch', name: 'Warlord Karsk', title: 'Siege Commander of Highwatch', ...P.watch, hp: 1500, dmg: 28, scale: 1, radius: 3.2, speed: 6, gold: 380, tierMin: 3, aggro: 32, leash: 65, shot: 0xff8844, intro: 'A war-horn sounds. Karsk charges down from the keep.', winText: 'Highwatch is free. The beacon waits to be lit.',
        build: buildWarBeast, attacks: [A.charge({ dist: 20, speed: 25 }), A.slam({ r: 7.5 }), A.melee({ reach: 4.6 }), A.volley({ n: 3, p2: true, speed: 15 })] },
      { id: 'lord', name: 'The Watcher', title: 'Lord of the Cinder Tower', ...P.lord, hp: 2400, dmg: 34, scale: 2.0, radius: 2.4, speed: 4.8, gold: 700, tierMin: 4, aggro: 38, leash: 80, shot: 0xff9a1a, intro: 'The Eye opens. The Cinderlands tremble.', winText: 'The Eye closes. The Long Road is done.',
        build: buildTowerLord, attacks: [A.slam({ r: 8 }), A.melee({ reach: 4.6, mult: 1.1 }), A.nova({ n: 16, speed: 8 }), A.volley({ n: 5, speed: 15, far: 6 }), A.charge({ dist: 18, p2: true })] },
    ];
    for (const d of defs) { const b = Bosses.add(d); this.where[d.id] = { x: d.x, z: d.z }; }
    this.buildInn(); this.buildBeacon(); this.buildGate(); this.buildTower();
    const ht = document.createElement('div'); ht.id = 'goal'; ht.style.cssText = 'font-size:15px;margin-top:8px;opacity:.9;color:#e9dcae'; $('chud').appendChild(ht);
    addEventListener('keydown', (e) => { if (e.code === 'Escape' && Modal.open) Modal.hide(); });
  },
  // ---------- the Leaping Hare Inn
  buildInn() {
    const x = -296, z = pathZ(x) + 17, y0 = height(x, z), g = new THREE.Group(), wood = BM(0x4a3320, { roughness: 1 }), plaster = BM(0xa8987a, { roughness: 1 }), roof = BM(0x5a2f22, { roughness: 0.95 }), stone = BM(0x7a766e, { roughness: 1 });
    mesh(new THREE.BoxGeometry(14, 3, 10), stone, 0, -0.6, 0, g);
    mesh(new THREE.BoxGeometry(12, 4, 8), plaster, 0, 3.0, 0, g);
    for (const s of [-1, 1]) { mesh(new THREE.BoxGeometry(0.3, 4.1, 8.2), wood, s * 6.05, 3.0, 0, g); mesh(new THREE.BoxGeometry(12.2, 0.3, 0.3), wood, 0, 5.1, s * 4.05, g); }
    for (let i = -2; i <= 2; i++) mesh(new THREE.BoxGeometry(0.25, 4.1, 8.2), wood, i * 2.9, 3.0, 0, g).scale.set(1, 1, 1.002);
    for (const s of [-1, 1]) { const r = mesh(new THREE.BoxGeometry(14, 0.35, 6.4), roof, 0, 6.9, s * 2.55, g); r.rotation.x = s * 0.62; }
    mesh(new THREE.BoxGeometry(1.4, 4, 1.4), stone, 4, 7.5, -1.5, g);
    const door = mesh(new THREE.BoxGeometry(1.6, 2.8, 0.2), wood, 0, 2.3, 4.05, g); mesh(new THREE.BoxGeometry(2.2, 0.2, 2.6), wood, 0, 1.0, 5.2, g);
    for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(1.0, 1.0, 0.1), glow(0xffc070, 1.2), s * 3.6, 3.3, 4.05, g);
    for (const s2 of [-1, 1]) { const fr = mesh(new THREE.BoxGeometry(1.3, 1.3, 0.08), wood, s2 * 3.6, 3.3, 4.02, g); fr.castShadow = false; mesh(new THREE.BoxGeometry(0.06, 1.3, 0.12), wood, s2 * 3.6, 3.3, 4.1, g); mesh(new THREE.BoxGeometry(1.3, 0.06, 0.12), wood, s2 * 3.6, 3.3, 4.1, g); }
    for (const [bx, bz] of [[-5.4, 5.6], [-4.4, 6.3], [5.2, 5.6]]) mesh(new THREE.CylinderGeometry(0.42, 0.38, 0.9, 12), BM(0x5a3b22, { roughness: 1 }), bx, 0.55, bz, g);
    mesh(new THREE.BoxGeometry(2.6, 0.2, 1.6), roof, 0, 4.7, 4.8, g).rotation.x = 0.25;
    mesh(new THREE.SphereGeometry(0.18, 8, 6), glow(0xffb050, 2.2), 1.6, 3.9, 5.2, g);
    // the sign: a hare mid-leap
    mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.4, 6), wood, 5.2, 2.2, 6.2, g); const sg = mesh(new THREE.BoxGeometry(1.8, 1.2, 0.12), wood, 4.3, 3.3, 6.2, g);
    mesh(new THREE.SphereGeometry(0.28, 8, 6), BM(0xe8dcc0), 4.1, 3.3, 6.3, g).scale.set(1.4, 0.8, 0.6); mesh(new THREE.ConeGeometry(0.07, 0.4, 5), BM(0xe8dcc0), 4.45, 3.65, 6.3, g);
    place(g, x, y0 + 0.6, z, 0); this.inn = { x, z, y: y0 };
    for (let a = -6; a <= 6; a += 2) for (const dz of [-4.4, 4.4]) addObstacle(x + a, z + dz, 1.4, 5, 'rock');
    for (const dx of [-6.4, 6.4]) for (let c = -2; c <= 2; c += 2) addObstacle(x + dx, z + c * 1.8, 1.4, 5, 'rock');
    // outside the door: a dice table, the crates, a bed by the fire — all unlocked once the bandit king is gone
    const tx = x - 8.5, tz = z + 8, ty = height(tx, tz); const tbl = new THREE.Group(); mesh(new THREE.CylinderGeometry(1.1, 1.0, 0.1, 14), wood, 0, 1.0, 0, tbl); mesh(new THREE.CylinderGeometry(0.15, 0.15, 1.0, 6), wood, 0, 0.5, 0, tbl);
    for (const dx of [-0.25, 0.25]) mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), BM(0xf4efe0), dx, 1.14, 0.1, tbl).rotation.y = dx * 6; place(tbl, tx, ty, tz);
    const cx = x + 8.5, cz = z + 7.5, cy = height(cx, cz), cr = new THREE.Group();
    for (let i = 0; i < 3; i++) mesh(new THREE.BoxGeometry(1.1, 0.9, 0.9), BM(0x7a5530, { roughness: 1 }), (i - 1) * 1.2, 0.45 + (i === 1 ? 0.9 : 0), 0, cr);
    mesh(new THREE.BoxGeometry(0.4, 0.05, 0.3), glow(0xffd070, 1.5), 0, 2.0, 0.46, cr); place(cr, cx, cy, cz);
    const open = () => Bosses.defeated.rook, lock = () => { toast('<i>The innkeeper hides inside. "Not while Hargrave\'s men hold the road."</i>', 2800); };
    addInteract({ pos: new V3(tx, ty + 1.2, tz), r: 3.2, label: () => open() ? 'Play the dice table' : 'The table is empty', act: () => open() ? Loot.openDice() : lock() });
    addInteract({ pos: new V3(cx, cy + 1.2, cz), r: 3.2, label: () => open() ? 'Buy a mystery crate' : 'Crates, chained shut', act: () => open() ? Loot.openCrate() : lock() });
    const shop = (label, cost, key, off) => addInteract({ pos: new V3(cx - 2.6 - off * 1.4, cy + 1.2, cz + 0.2), r: 3.2, label: () => open() ? `Buy ${label} (${cost} gold)` : 'Supplies, locked away', act: () => { if (!open()) return lock(); if (Combat.gold < cost) { toast('<i>Not enough gold.</i>', 1400); return; } Combat.gold -= cost; Loot.items[key]++; Loot.version++; Loot.save(); Audio_.hit(); toast(`<i>+1 ${label}</i>`, 1200); } });
    shop('healing potion', 40, 'potion', 0); shop('tonic', 30, 'tonic', 1.2);
    buildCampfire(x - 4, z + 11, false); addInteract({ pos: new V3(x, y0 + 2.4, z + 4.2), r: 3, label: () => open() ? 'Rest at the Leaping Hare' : 'Barred door', act: () => open() ? Sleep.show('the Leaping Hare Inn') : lock() });
    Combat.respawn = { x: START.x, z: START.z };
  },
  // ---------- the beacon on Highwatch
  buildBeacon() {
    const w = this.where.highwatch, hx = w.x - 18, hz = w.z - 12, y0 = height(hx, hz), g = new THREE.Group(), white = BM(0xe9e6dc, { roughness: 0.9 }), cap = BM(0x7a8aa0, { roughness: 0.8 });
    const tiers = [[9, 7], [7.4, 6], [5.8, 5], [4.2, 4]]; let y = 0; for (const [wd, h] of tiers) { mesh(new THREE.BoxGeometry(wd, h, wd), white, 0, y + h / 2, 0, g); mesh(new THREE.BoxGeometry(wd + 0.6, 0.5, wd + 0.6), cap, 0, y + h + 0.1, 0, g); y += h + 0.4; }
    mesh(new THREE.CylinderGeometry(1.0, 0.7, 1.0, 10), BM(0x2a2a2a, { metalness: 0.6 }), 0, y + 0.5, 0, g); this.beaconTop = y + 1.1;
    place(g, hx, y0 - 0.5, hz, 0.4); addObstacle(hx, hz, 5.4, 25, 'rock');
    this.flame = new THREE.Mesh(new THREE.ConeGeometry(1.2, 3.6, 10), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); this.flame.position.set(hx, y0 + this.beaconTop + 1.2, hz); this.flame.visible = false; scene.add(this.flame);
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.6, 260, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffc070, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide })); this.beam.position.set(hx, y0 + this.beaconTop + 130, hz); this.beam.visible = false; scene.add(this.beam);
    this.blight = new THREE.PointLight(0xff9040, 0, 60, 1.4); this.blight.position.set(hx, y0 + this.beaconTop + 2, hz); scene.add(this.blight);
    this.bpos = new V3(hx, y0 + 2.2, hz); this.beaconXZ = { x: hx, z: hz };
    addInteract({ pos: new V3(hx + 3.8, y0 + 1.6, hz), r: 5, label: 'Light the beacon', ok: () => Bosses.defeated.highwatch && !this.lit, act: () => this.lightBeacon() });
    addInteract({ pos: new V3(hx + 3.8, y0 + 1.6, hz), r: 5, label: 'The beacon is cold. Clear Highwatch first.', ok: () => !Bosses.defeated.highwatch, act: () => toast('<i>The brazier is cold. Karsk\'s war-beast still roams Highwatch.</i>', 2500) });
    if (this.lit) this.setLit(true);
  },
  setLit(on) { this.flame.visible = this.beam.visible = on; this.blight.intensity = on ? 3 : 0; if (on) { this.gateOpen = true; if (this.gate) this.gate.open = 1; } },
  lightBeacon() { this.lit = true; try { localStorage.setItem('lr-lit', '1'); } catch (_) {} this.setLit(true); Audio_.victory(); Sparks.burst(this.bpos, 0xffb060, 50, 8); toast('<b style="letter-spacing:.2em">THE BEACON IS LIT</b><br><i>Far to the east, the Iron Gate groans open.</i>', 6500); this.goalT = 0; },
  // ---------- the Iron Gate
  buildGate() {
    const gx = 332, gz = pathZ(gx), y0 = height(gx, gz), g = new THREE.Group(), iron = BM(0x2a2a30, { metalness: 0.7, roughness: 0.55 }), stone = BM(0x4a4642, { roughness: 1, flatShading: true });
    for (const s of [-1, 1]) { mesh(new THREE.BoxGeometry(5, 22, 5), stone, 0, 9, s * 15, g); mesh(new THREE.ConeGeometry(3.6, 5, 4), stone, 0, 22.5, s * 15, g).rotation.y = Math.PI / 4; }
    mesh(new THREE.BoxGeometry(4, 3, 34), stone, 0, 19.5, 0, g);
    const door = new THREE.Group(); door.position.y = 0; g.add(door); mesh(new THREE.BoxGeometry(1.2, 17, 26), iron, 0, 8.5, 0, door);
    for (let i = -5; i <= 5; i++) mesh(new THREE.BoxGeometry(1.6, 17, 0.5), iron, 0, 8.5, i * 2.3, door); for (const yy of [3, 8, 13]) mesh(new THREE.BoxGeometry(1.6, 0.5, 26), iron, 0, yy, 0, door);
    mesh(new THREE.SphereGeometry(0.9, 10, 8), glow(0xff5a1a, 2.4), 0, 14.5, 0, door);
    place(g, gx, y0 - 1.5, gz, 0); this.gate = { door, open: 0, x: gx, z: gz, y: y0 }; for (let k = -6; k <= 6; k++) addObstacle(gx, gz + k * 2.2 + 0.0, 1.6, 22, 'rock');
    if (this.lit) this.gate.open = 1;
  },
  buildTower() {
    const p = this.where.lord, g = new THREE.Group(), obs = BM(0x15110f, { roughness: 0.95, flatShading: true }), lava = glow(0xff6a1a, 2);
    mesh(new THREE.CylinderGeometry(7, 11, 20, 8), obs, 0, 10, 0, g); mesh(new THREE.CylinderGeometry(5, 7, 30, 8), obs, 0, 35, 0, g); mesh(new THREE.CylinderGeometry(2.5, 5, 22, 8), obs, 0, 61, 0, g);
    for (let i = 0; i < 6; i++) { const a = i * 1.05; mesh(new THREE.ConeGeometry(0.9, 10, 5), obs, Math.cos(a) * 3, 76 + (i % 2) * 2, Math.sin(a) * 3, g); }
    const eye = new THREE.Group(); eye.position.y = 83; g.add(eye); mesh(new THREE.SphereGeometry(5, 16, 12), glow(0xff8a1a, 3), 0, 0, 0, eye).scale.set(1.5, 1, 0.5); mesh(new THREE.SphereGeometry(1.6, 12, 10), BM(0x030303), 0, 0, 2.2, eye).scale.set(0.35, 2.2, 0.3);
    this.eye = eye; this.eyeL = new THREE.PointLight(0xff7a20, 6, 220, 1.2); this.eyeL.position.set(0, 83, 6); eye.add(this.eyeL);
    for (let i = 0; i < 6; i++) { const a = i * 1.05, c = mesh(new THREE.BoxGeometry(0.3, 12 + i, 0.3), lava, Math.cos(a) * 6.5, 14, Math.sin(a) * 6.5, g); c.rotation.z = 0.1; }
    place(g, p.x + 26, height(p.x + 26, p.z) - 1, p.z, 0); addObstacle(p.x + 26, p.z, 8, 90, 'rock');
  },
  // ---------- quest line
  goal() { for (const id of this.order) { if (Bosses.defeated[id]) continue; if (id === 'lord' && !this.lit) return { id: 'beacon', text: 'Light the beacon on Highwatch', at: this.beaconXZ }; return { id, text: Bosses.list.find((b) => b.id === id).name, at: this.where[id] }; } return null; },
  check() { if (!this.ended && Bosses.count() >= this.order.length) { this.ended = true; setTimeout(() => { Audio_.victory(); toast('<b style="letter-spacing:.3em;font-size:26px">THE LONG ROAD IS WALKED</b><br><i>Every watcher on the road has fallen. You may wander as long as you like.</i>', 12000); }, 3500); } this.goalT = 0; },
  update(dt) {
    this.goalT -= dt; if (this.goalT <= 0) { this.goalT = 0.6; const g = this.goal(), el = $('goal'); if (g) { const dx = g.at.x - player.pos.x, dz = g.at.z - player.pos.z, d = Math.round(Math.hypot(dx, dz)), dir = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'][Math.round(((Math.atan2(dz, dx) + TAU) % TAU) / (TAU / 8)) % 8]; el.innerHTML = `◈ ${g.id === 'beacon' ? g.text : 'Defeat ' + g.text} — ${d} m ${dir}`; } else el.innerHTML = '◈ The Long Road is walked.'; }
    const T = U.time.value; if (this.lit) { this.flame.scale.set(1 + Math.sin(T * 11) * 0.12, 1 + Math.sin(T * 8) * 0.2, 1); this.blight.intensity = 3 + Math.sin(T * 13) * 0.5; }
    if (this.gate) { const G = this.gate; if (this.gateOpen || this.lit) G.open = Math.min(1, G.open + dt * 0.3); G.door.position.y = G.open * 18; if (G.open < 1 && !this.lit) { if (player.pos.x > G.x - 3) { player.pos.x = G.x - 3.2; player.vel.x = 0; if (!this._gt || performance.now() - this._gt > 4000) { this._gt = performance.now(); toast('<i>The Iron Gate is shut fast. Something on Highwatch could open it.</i>', 3200); } } } }
    { const c = smoothstep(335, 380, player.pos.x); if (c > 0.001 || this._cin) { this._cin = c > 0.001; FOG_COLOR.lerp(this._ck || (this._ck = new THREE.Color(0.42, 0.11, 0.05)), c * 0.85); scene.fog.color.copy(FOG_COLOR); scene.fog.density = 0.0013 + c * 0.003; } }
    if (this.eye) this.eye.rotation.z = Math.sin(T * 0.4) * 0.15;
  },
};
