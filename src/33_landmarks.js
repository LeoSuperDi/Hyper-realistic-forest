// ============================================================================
//  Landmarks you can see from afar and want to reach: the Old Watchtower, the
//  Elder Tree and its treehouse, the Standing Stones, the lakeside cabin, the
//  summit cairn, the gorge bridge, the marsh boardwalk, and campfires to rest at.
// ============================================================================
const SITES = {}; const CLEARINGS = [];
const cleared = (x, z) => CLEARINGS.some((c) => (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r);
function bestSpot(cx, cz, rad, score, n = 900, seed = 1) {
  const rng = mulberry32(seed); let best = null, bs = -Infinity;
  for (let i = 0; i < n; i++) {
    const a = rng() * TAU, d = Math.sqrt(rng()) * rad, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
    if (wetAt(x, z, 0.5)) continue;
    const sc = score(x, z); if (sc > bs) { bs = sc; best = { x, z }; }
  }
  return best;
}
function computeSites() {
  const flat = (x, z) => groundNormal(x, z).y;
  SITES.camp = { name: 'Greenhollow Camp', x: START.x, z: START.z, r: 14 };
  const t = bestSpot(-215, -185, 90, (x, z) => height(x, z) + flat(x, z) * 30 - (flat(x, z) < 0.8 ? 99 : 0), 1500, 3);
  SITES.tower = { name: 'The Black Spire', ...t, r: 12 };
  SITES.elder = { name: 'The Heart of the Old Wood', x: 60, z: 60, r: 16 };
  const c = bestSpot(-215, 75, 70, (x, z) => height(x, z) - (flat(x, z) < 0.9 ? 99 : 0), 1200, 4);
  SITES.circle = { name: 'The Standing Stones', ...c, r: 15 };
  const ca = Math.PI + 0.35;
  SITES.cabin = { name: 'The Lakeside Cabin', x: LAKE.x + Math.cos(ca) * (LAKE.r + 20), z: LAKE.z + Math.sin(ca) * (LAKE.r + 20), r: 12 };
  const k = bestSpot(260, -430, 160, (x, z) => height(x, z) - (alpine(x, z) < 0.7 ? 999 : 0), 3000, 5);
  SITES.cairn = { name: 'Frostgap Summit', ...k, r: 6 };
  const bq = RIVER.pts.find((q) => q.s > RIVER.fallS + 150);
  SITES.bridge = { name: 'The Old Bridge', x: bq.x, z: bq.z, r: 4, q: bq };
  SITES.island = { name: 'Heron Island', x: MARSH.x, z: MARSH.z, r: 9 };
  SITES.falls = { name: 'Silverfall', x: RIVER.fall.x, z: RIVER.fall.z, r: 0 };
  SITES.hollow = { name: 'The Deepdelve Door', x: CAVES[0].entrance.x, z: CAVES[0].entrance.z, r: 0 };
  SITES.fallcave = { name: 'The Cave Behind Silverfall', x: CAVES[1].entrance.x, z: CAVES[1].entrance.z, r: 0 };
  SITES.sink = { name: 'The Deepdelve', x: SINKHOLES[0].x, z: SINKHOLES[0].z, r: 0 };
  SITES.lake = { name: 'Glassmere Lake', x: LAKE.x, z: LAKE.z, r: 0, far: LAKE.r + 30 };
  for (const k2 in SITES) if (SITES[k2].r) CLEARINGS.push({ x: SITES[k2].x, z: SITES[k2].z, r: SITES[k2].r });
  // the view from camp: an open meadow slope falling away to the east
  for (const [dx, dz, r] of [[0, 0, 30], [45, 0, 32], [85, -10, 30], [120, -25, 24], [40, -40, 22], [40, 40, 22]]) CLEARINGS.push({ x: START.x + dx, z: START.z + dz, r });
  for (const k2 in SITES) SITES[k2].key = k2;
}

// ---------------------------------------------------------------- building blocks
function addBox(g, c, size, rotY, col, rotX = 0, rotZ = 0) {
  const geo = new THREE.BoxGeometry(size.x, size.y, size.z);
  geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rotX, rotY, rotZ)));
  geo.translate(c.x, c.y, c.z);
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv, base = g.count;
  for (let i = 0; i < p.count; i++) g.v(new V3().fromBufferAttribute(p, i), new V3().fromBufferAttribute(n, i), uv.getX(i), uv.getY(i), typeof col === 'function' ? col(i) : col);
  const ix = geo.index.array; for (let i = 0; i < ix.length; i += 3) g.tri(base + ix[i], base + ix[i + 1], base + ix[i + 2]);
}
const stoneMat = () => stonePatch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }), TEX, 0.45, 0.07);
const woodMat = () => new THREE.MeshStandardMaterial({ map: TEX.oak.map, normalMap: TEX.oak.normalMap, vertexColors: true, roughness: 0.9 });
function place(mesh, x, y, z, ry = 0) { mesh.position.set(x, y, z); mesh.rotation.y = ry; mesh.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); scene.add(mesh); return mesh; }

// the ruined watchtower: rings of rough-cut blocks, window gaps, a broken crown
function buildTower(s) {
  const g = new Geo(), rng = mulberry32(17), R = 3.4, H = 16;
  const y0 = Math.min(height(s.x, s.z), height(s.x + 3, s.z), height(s.x - 3, s.z), height(s.x, s.z + 3), height(s.x, s.z - 3)) - 0.6;
  for (let row = 0; row < 32; row++) {
    const y = row * 0.55, n = 18, off = (row % 2) * 0.5;
    const top = H - 1.2 + Math.sin(row) * 0.3;
    for (let k = 0; k < n; k++) {
      const a = ((k + off) / n) * TAU;
      const broken = y > top - 1.6 * (0.5 + 0.5 * Math.sin(a * 2 + 1)) ;
      const window = (row > 10 && row < 14 && k % 6 === 2) || (row > 22 && row < 25 && k % 6 === 5);
      if (broken || window) continue;
      const t = 0.85 + rng() * 0.15;
      addBox(g, new V3(Math.cos(a) * R, y + 0.27, Math.sin(a) * R), new V3(0.62, 0.5, 1.22 * t), -a, [t, t * 0.97, t * 0.92]);
    }
  }
  // stair stones spiralling up the outside, and a timber floor on top
  for (let k = 0; k < 26; k++) { const a = k * 0.42, y = 0.4 + k * 0.56; addBox(g, new V3(Math.cos(a) * (R + 0.75), y, Math.sin(a) * (R + 0.75)), new V3(1.1, 0.25, 0.7), -a, [0.85, 0.83, 0.78]); }
  const m = place(new THREE.Mesh(g.build(true), stoneMat()), s.x, y0, s.z);
  const fl = new Geo();
  for (let k = -3; k <= 3; k++) addBox(fl, new V3(k * 0.86, 0, 0), new V3(0.8, 0.12, Math.sqrt(Math.max(0, (R - 0.2) ** 2 - (k * 0.86) ** 2)) * 2), 0, [0.62, 0.48, 0.34]);
  place(new THREE.Mesh(fl.build(true), woodMat()), s.x, y0 + H - 2.2, s.z);
  addObstacle(s.x, s.z, R + 0.35, H - 2.1 + (y0 - height(s.x, s.z)), 'tower');
  for (let k = 0; k < 26; k++) { const a = k * 0.42; addPlatform(s.x + Math.cos(a) * (R + 0.75), s.z + Math.sin(a) * (R + 0.75), 0.55, 0.4, -a, y0 + 0.52 + k * 0.56); }
  s.top = y0 + H - 2.1;
}
// the Elder Tree: a vast oak with a weathered treehouse deck and a rope ladder
function buildElder(s) {
  const t = makeOak(777), sc = 3.6, y = height(s.x, s.z);
  const w = new THREE.Mesh(t.wood, MATS.oak), l = new THREE.Mesh(t.leaves, MATS.leaves);
  for (const m of [w, l]) { m.scale.setScalar(sc); place(m, s.x, y - 0.4, s.z); }
  const R = t.trunkR * sc;
  addObstacle(s.x, s.z, R * 0.9, 14, 'elder');
  const deckY = y + 14, g = new Geo();
  for (let k = -5; k <= 5; k++) addBox(g, new V3(k * 0.42, 0, 0), new V3(0.4, 0.1, 4.6), 0.0, [0.55, 0.42, 0.3]);
  for (const [dx, dz, ry] of [[0, 2.3, 0], [0, -2.3, 0], [2.3, 0, Math.PI / 2]]) addBox(g, new V3(dx, 0.55, dz), new V3(dz ? 4.6 : 0.1, 0.08, dz ? 0.08 : 4.6), 0, [0.5, 0.38, 0.26]);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; addBox(g, new V3(Math.cos(a) * 2.1, 0.3, Math.sin(a) * 2.1), new V3(0.09, 0.6, 0.09), 0, [0.5, 0.38, 0.26]); }
  for (let k = 0; k < 28; k++) addBox(g, new V3(R + 2.6, -k * 0.5 - 0.2, 0.0), new V3(0.05, 0.05, 0.6), 0, [0.6, 0.5, 0.35]); // ladder rungs
  addBox(g, new V3(R + 2.6, -7, 0.3), new V3(0.03, 14, 0.03), 0, [0.55, 0.45, 0.32]); addBox(g, new V3(R + 2.6, -7, -0.3), new V3(0.03, 14, 0.03), 0, [0.55, 0.45, 0.32]);
  place(new THREE.Mesh(g.build(true), woodMat()), s.x + R + 0.2, deckY, s.z);
  addPlatform(s.x + R + 0.2, s.z, 2.4, 2.4, 0, deckY + 0.05);
  // the ladder: a climbable post you can scale like a wall
  addObstacle(s.x + R + 2.8, s.z, 0.35, 14.2, 'ladder');
  s.top = deckY;
}
// the standing stones: eleven weathered monoliths and a low altar stone
function buildCircle(s) {
  const y = height(s.x, s.z), n = 11, R = 9;
  s.stones = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU, x = s.x + Math.cos(a) * R, z = s.z + Math.sin(a) * R;
    const hgt = 2.4 + mulberry32(k + 50)() * 1.6;
    const m = new THREE.Mesh(makeRock(900 + k, 0.55, hgt / 0.55, 3), MATS.rock);
    m.rotation.set((mulberry32(k)() - 0.5) * 0.12, a, (mulberry32(k + 9)() - 0.5) * 0.12);
    place(m, x, height(x, z) - 0.3, z, a); m.rotation.x = (mulberry32(k)() - 0.5) * 0.12;
    addObstacle(x, z, 0.75, hgt * 0.95, 'rock');
    s.stones.push({ x, z, a, h: hgt, mesh: m });
  }
  const alt = new THREE.Mesh(makeRock(990, 1.3, 0.45, 3), MATS.rock);
  place(alt, s.x, y - 0.1, s.z); addObstacle(s.x, s.z, 1.3, 0.55, 'rock');
  s.altar = alt;
}
// the lakeside cabin: log walls, a shingled roof, a stove pipe, a bed inside
function buildCabin(s) {
  const y = height(s.x, s.z) + 0.15, g = new Geo(), roof = new Geo();
  const W = 5.2, D = 4.2, Hw = 2.5, ry = Math.atan2(LAKE.z - s.z, LAKE.x - s.x) + Math.PI / 2;
  const log = (p0, p1, r) => addTube(g, [p0, p0.clone().lerp(p1, 0.5), p1], [r, r, r], 8, 2, 0.5, null, () => [0.62 + Math.random() * 0.1, 0.5, 0.38], true);
  for (let k = 0; k < 10; k++) {
    const h = 0.14 + k * 0.25, rr = 0.14;
    log(new V3(-W / 2 - 0.3, h, D / 2), new V3(W / 2 + 0.3, h, D / 2), rr);
    if (k > 7 || true) { // the front wall has a door gap
      log(new V3(-W / 2 - 0.3, h, -D / 2), new V3(-0.6, h, -D / 2), rr);
      if (k > 7) log(new V3(-0.6, h, -D / 2), new V3(0.6, h, -D / 2), rr);
      log(new V3(0.6, h, -D / 2), new V3(W / 2 + 0.3, h, -D / 2), rr);
    }
    log(new V3(-W / 2, h + 0.12, -D / 2 - 0.3), new V3(-W / 2, h + 0.12, D / 2 + 0.3), rr);
    log(new V3(W / 2, h + 0.12, -D / 2 - 0.3), new V3(W / 2, h + 0.12, D / 2 + 0.3), rr);
  }
  for (const sd of [-1, 1]) for (let k = 0; k < 9; k++) addBox(roof, new V3(-W / 2 - 0.5 + k * 0.78, Hw + 0.95, sd * D * 0.28), new V3(0.8, 0.07, D * 0.62), 0, [0.36 + Math.random() * 0.08, 0.3, 0.25], sd * 0.55);
  addBox(g, new V3(0, 0.06, 0), new V3(W, 0.12, D), 0, [0.55, 0.42, 0.3]);
  addBox(g, new V3(W / 2 - 1.1, 0.45, 1.2), new V3(1.8, 0.35, 1.0), 0, [0.55, 0.42, 0.3]);                 // bed frame
  addBox(g, new V3(W / 2 - 1.1, 0.68, 1.2), new V3(1.7, 0.14, 0.9), 0, [0.62, 0.22, 0.18]);                // red wool blanket
  addBox(g, new V3(-W / 2 + 0.9, 0.75, 1.3), new V3(1.0, 0.06, 0.8), 0, [0.55, 0.42, 0.3]);                 // table
  addTube(g, [new V3(-W / 2 + 0.6, 0, -1.2), new V3(-W / 2 + 0.6, Hw + 2.4, -1.2)], [0.12, 0.12], 8, 1, 1, null, () => [0.15, 0.15, 0.16]);
  const grp = new THREE.Group();
  grp.add(new THREE.Mesh(g.build(true), woodMat()));
  grp.add(new THREE.Mesh(roof.build(true), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 })));
  place(grp, s.x, y, s.z, -ry);
  // walls you bump into (with a door), a floor to stand on, a bed to sleep in
  const cs = Math.cos(-ry), sn = Math.sin(-ry);
  const toW = (lx, lz) => [s.x + lx * cs + lz * sn, s.z - lx * sn + lz * cs];
  for (const [lx, lz, hw, hd] of [[0, D / 2, W / 2 + 0.3, 0.2], [-W / 2, 0, 0.2, D / 2], [W / 2, 0, 0.2, D / 2], [-(W / 4 + 0.3), -D / 2, W / 4 - 0.3, 0.2], [W / 4 + 0.3, -D / 2, W / 4 - 0.3, 0.2]]) {
    const [wx, wz] = toW(lx, lz); addPlatform(wx, wz, hw, hd, ry, y + 2.6, { solid: true });
  }
  const [bx, bz] = toW(W / 2 - 1.1, 1.2); s.bed = new V3(bx, y + 0.6, bz);
  addPlatform(s.x, s.z, W / 2, D / 2, ry, y + 0.12);
  s.door = new V3(...toW(0, -D / 2 - 1.2)).setY(y);
}
// summit cairn with a weathered prayer-flag line
function buildCairn(s) {
  const y = height(s.x, s.z), g = new Geo(), rng = mulberry32(8);
  for (let k = 0; k < 22; k++) { const lv = Math.floor(k / 5), a = rng() * TAU, rr = 0.9 - lv * 0.18; addBox(g, new V3(Math.cos(a) * rr * 0.5, 0.2 + lv * 0.32, Math.sin(a) * rr * 0.5), new V3(0.5, 0.3, 0.4), rng() * 3, [0.8, 0.79, 0.76]); }
  addTube(g, [new V3(0, 0, 0), new V3(0, 3.2, 0)], [0.04, 0.03], 6, 1, 1, null, () => [0.5, 0.4, 0.3]);
  const flags = new Geo(); const cols = [[0.8, 0.2, 0.15], [0.95, 0.85, 0.3], [0.2, 0.5, 0.25], [0.25, 0.4, 0.75], [0.95, 0.95, 0.92]];
  for (let k = 0; k < 10; k++) addBox(flags, new V3(0.3 + k * 0.45, 3.0 - k * 0.22, 0), new V3(0.3, 0.38, 0.01), 0, cols[k % 5], 0, -0.4);
  place(new THREE.Mesh(g.build(true), stoneMat()), s.x, y - 0.1, s.z);
  const fm = windPatch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }), { flutter: 1, sway: 2 });
  place(new THREE.Mesh(flags.build(true), fm), s.x, y - 0.1, s.z);
  addObstacle(s.x, s.z, 0.8, 1.6, 'rock');
}
// stone bridge across the gorge
function buildBridge(s) {
  const q = s.q, P = RIVER.pts, i = P.indexOf(q), a = P[i - 2], b = P[i + 2];
  const fx = b.x - a.x, fz = b.z - a.z, L = Math.hypot(fx, fz), ax = -fz / L, az = fx / L; // across the river
  const span = q.w * 2 + 34, top = Math.max(height(q.x + ax * (q.w + 14), q.z + az * (q.w + 14)), height(q.x - ax * (q.w + 14), q.z - az * (q.w + 14)), q.L + 6) + 0.3;
  const g = new Geo(), ry = Math.atan2(ax, az);
  for (let k = 0; k <= 40; k++) {
    const t = k / 40 - 0.5, x = t * span;
    const archY = -Math.max(0, 1 - (x / (span * 0.42)) ** 2) * 0 - 0.6;
    addBox(g, new V3(0, archY, x), new V3(2.6, 1.2, span / 40 + 0.05), 0, [0.82, 0.8, 0.76]);
    addBox(g, new V3(1.25, 0.55, x), new V3(0.25, 0.5, span / 40 + 0.03), 0, [0.78, 0.76, 0.72]);
    addBox(g, new V3(-1.25, 0.55, x), new V3(0.25, 0.5, span / 40 + 0.03), 0, [0.78, 0.76, 0.72]);
  }
  for (const sd of [-1, 1]) addBox(g, new V3(0, (q.L - top) / 2 - 0.5, sd * (q.w + 1.6)), new V3(2.4, top - q.L + 1.2, 1.6), 0, [0.8, 0.78, 0.74]);
  place(new THREE.Mesh(g.build(true), stoneMat()), q.x, top, q.z, ry);
  addPlatform(q.x, q.z, 1.3, span / 2, -ry, top);
  s.top = top;
}
// marsh boardwalk out to Heron Island
function buildBoardwalk(s) {
  const start = new V3(MARSH.x + 135, 0, MARSH.z - 80), end = new V3(MARSH.x + 6, 0, MARSH.z - 4);
  const g = new Geo(), n = Math.ceil(start.distanceTo(end) / 2.4), y = MARSH.level + 0.45, rng = mulberry32(3);
  const ry = Math.atan2(end.x - start.x, end.z - start.z);
  for (let k = 0; k <= n; k++) {
    const p = start.clone().lerp(end, k / n), wob = Math.sin(k * 0.4) * 2.5;
    p.x += Math.cos(ry) * wob; p.z -= Math.sin(ry) * wob;
    for (let j = 0; j < 5; j++) addBox(g, new V3(p.x - start.x, y + (rng() - 0.5) * 0.04, p.z - start.z + (j - 2) * 0.45), new V3(1.4, 0.07, 0.38), ry + (rng() - 0.5) * 0.05, [0.5 + rng() * 0.1, 0.42, 0.32]);
    for (const sd of [-1, 1]) addBox(g, new V3(p.x - start.x + Math.cos(ry) * 0.65 * sd, y - 0.4, p.z - start.z - Math.sin(ry) * 0.65 * sd), new V3(0.12, 1.0, 0.12), 0, [0.4, 0.33, 0.25]);
    addPlatform(p.x, p.z, 0.8, 1.3, -ry, y + 0.05);
  }
  place(new THREE.Mesh(g.build(true), woodMat()), start.x, 0, start.z);
}
// campfires: places to rest, warm light at night
const CAMPFIRES = [];
function buildCampfire(x, z, withBedroll) {
  const y = height(x, z), g = new Geo(), rng = mulberry32(Math.floor(x * 7 + z));
  for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU; addBox(g, new V3(Math.cos(a) * 0.55, 0.08, Math.sin(a) * 0.55), new V3(0.3, 0.18, 0.22), -a, [0.62, 0.6, 0.57]); }
  for (let k = 0; k < 4; k++) { const a = k * 1.6 + rng(); addTube(g, [new V3(Math.cos(a) * 0.45, 0.06, Math.sin(a) * 0.45), new V3(-Math.cos(a) * 0.1, 0.3, -Math.sin(a) * 0.1)], [0.06, 0.05], 6, 1, 1, null, () => [0.25, 0.2, 0.15]); }
  if (withBedroll) { addTube(g, [new V3(1.6, 0.12, -0.9), new V3(1.6, 0.12, 0.9)], [0.13, 0.13], 10, 1, 1, null, () => [0.25, 0.32, 0.22], true); addBox(g, new V3(2.1, 0.03, 0), new V3(0.9, 0.05, 1.9), 0, [0.28, 0.36, 0.25]); }
  place(new THREE.Mesh(g.build(true), woodMat()), x, y, z);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.7, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  flame.position.set(x, y + 0.4, z); scene.add(flame);
  CAMPFIRES.push({ x, z, y, flame, bedroll: withBedroll });
}
const FireLight = { light: null, init() { this.light = new THREE.PointLight(0xff8a3a, 0, 22, 1.4); scene.add(this.light); } };
function updateCampfires(t) {
  let near = null, nd = 1e9;
  for (const c of CAMPFIRES) {
    c.flame.scale.set(1 + Math.sin(t * 13 + c.x) * 0.15, 1 + Math.sin(t * 9 + c.z) * 0.25, 1);
    const d = Math.hypot(c.x - player.pos.x, c.z - player.pos.z); if (d < nd) { nd = d; near = c; }
  }
  if (near && FireLight.light) { FireLight.light.position.set(near.x, near.y + 0.8, near.z); FireLight.light.intensity = nd < 60 ? 10 * (0.85 + 0.15 * Math.sin(t * 11) * Math.sin(t * 6.3)) : 0; }
}

function buildLandmarks() {
  if (NEWMAP) { FireLight.init(); return; }   // Ashvale has its own places (Sites); none of the old wilderness landmarks
  // the ride never leaves the pond valley: skip what lies beyond sight (~400 m)
  const vis = (s) => !SNAP || Math.hypot(s.x - POND.x, s.z - POND.z) < 400;
  buildTower(SITES.tower); buildElder(SITES.elder); buildCircle(SITES.circle); buildCabin(SITES.cabin);
  if (vis(SITES.cairn)) buildCairn(SITES.cairn); if (vis(SITES.bridge)) buildBridge(SITES.bridge); buildBoardwalk(SITES.island);
  buildCampfire(START.x + 2, START.z + 3, true);
  buildCampfire(SITES.tower.x + 9, SITES.tower.z + 4, false);
  const cd = SITES.cabin.door; buildCampfire(cd.x + 3, cd.z + 2, false);
  buildCampfire(SITES.island.x + 2, SITES.island.z + 1.5, false);
  buildCampfire(SITES.elder.x - 8, SITES.elder.z + 6, false);
  FireLight.init();
}

// ---------------------------------------------------------------- discovery: names fade in as you arrive
const Discovery = {
  found: {}, region: null, regionsSeen: {}, t: 0, visited: new Set(),
  update(dt) {
    this.t += dt;
    const p = player.pos;
    const cx = Math.floor(p.x / 25), cz = Math.floor(p.z / 25), ck = cx * 100003 + cz;
    if (ck !== this._ck) { this._ck = ck; this.visited.add(`${cx},${cz}`); }
    if (this.t < 0.5) return; this.t = 0;
    if (!NEWMAP) for (const k in SITES) {
      const s = SITES[k]; if (this.found[k]) continue;
      const d = Math.hypot(p.x - s.x, p.z - s.z);
      if (d < (s.far || Math.max(16, s.r + 10))) { this.found[k] = true; if (k !== 'camp') { this.title(s.name, 'discovered'); Tutorial.event('named'); Guide.progress(); } }
    }
    const rg = regionAt(p.x, p.z);
    if (rg !== this.region) { this.region = rg; if (!this.regionsSeen[rg] && started && !Intro.active) { this.regionsSeen[rg] = true; this.title(rg, ''); } }
  },
  title(name, sub) {
    const el = $('place'); el.innerHTML = `<div class="pn">${name}</div>${sub ? `<div class="ps">${sub}</div>` : ''}`;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    clearTimeout(this._t); this._t = setTimeout(() => el.classList.remove('show'), 4200);
  },
};
