// ============================================================================
//  Buildings. A small house kit (textured plaster, timber framing, shingle / slate /
//  thatch roofs, chimneys, shutters, windows that glow at night) used for the
//  Leaping Hare Inn, the Greenhollow cottages and the Highwatch keep.
// ============================================================================
const HouseKit = {
  tex: {}, lit: [],
  paint(name) {
    const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), r = mulberry32(name.length * 977 + name.charCodeAt(0));
    const rect = (px, py, w, h, col, a = 1) => { x.globalAlpha = a; x.fillStyle = col; x.fillRect(px, py, w, h); x.globalAlpha = 1; };
    if (name === 'plaster') {
      rect(0, 0, S, S, '#d6c9aa'); for (let i = 0; i < 2600; i++) rect(r() * S, r() * S, 1 + r() * 3, 1 + r() * 3, r() < 0.5 ? '#8a7a5c' : '#f0e6cc', 0.07);
      for (let i = 0; i < 9; i++) { const px = r() * S; const g = x.createLinearGradient(0, 0, 0, S); g.addColorStop(0, 'rgba(90,75,50,0)'); g.addColorStop(0.5, 'rgba(90,75,50,.10)'); g.addColorStop(1, 'rgba(90,75,50,0)'); x.fillStyle = g; x.fillRect(px, 0, 6 + r() * 14, S); }
    } else if (name === 'shingle' || name === 'slate') {
      const pal = name === 'slate' ? ['#4a5568', '#566277', '#3f4a5c', '#5d6a80'] : ['#7a392b', '#8c4634', '#6c3126', '#95503a', '#5f2b23'];
      rect(0, 0, S, S, '#241410'); const th = 22, tw = 32;
      for (let row = 0; row * th < S + th; row++) for (let i = -1; i * tw < S + tw; i++) {
        const px = i * tw + (row % 2 ? tw / 2 : 0), py = row * th, col = pal[Math.floor(r() * pal.length)];
        x.fillStyle = col; x.beginPath(); x.moveTo(px + 1, py); x.lineTo(px + tw - 1, py); x.lineTo(px + tw - 1, py + th - 8); x.quadraticCurveTo(px + tw / 2, py + th + 3, px + 1, py + th - 8); x.fill();
        x.globalAlpha = 0.18; x.fillStyle = '#000'; x.fillRect(px + 1, py + th - 9, tw - 2, 3); x.globalAlpha = 1;
      }
    } else if (name === 'thatch') {
      rect(0, 0, S, S, '#9c7e49'); for (let i = 0; i < 1700; i++) { x.strokeStyle = r() < 0.5 ? '#c4a566' : '#6e552f'; x.globalAlpha = 0.5; x.lineWidth = 1 + r() * 1.4; const px = r() * S, py = r() * S; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - 0.5) * 6, py + 30 + r() * 70); x.stroke(); } x.globalAlpha = 1;
    } else if (name === 'stone') {
      rect(0, 0, S, S, '#3c3934'); let y = 0; while (y < S) { const h = 24 + r() * 14; let px = -r() * 30; while (px < S) { const w = 36 + r() * 46, g = 96 + r() * 46; x.fillStyle = `rgb(${g + 8},${g + 4},${g - 6})`; x.beginPath(); x.roundRect(px + 2, y + 2, w - 4, h - 4, 4); x.fill(); for (let k = 0; k < 40; k++) rect(px + r() * w, y + r() * h, 2, 2, r() < 0.5 ? '#fff' : '#000', 0.06); px += w; } y += h; }
    } else { // wood
      rect(0, 0, S, S, '#4c3522'); for (let i = 0; i < 70; i++) rect(0, r() * S, S, 1 + r() * 2, r() < 0.5 ? '#2c1d12' : '#6a4a30', 0.35);
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  },
  cache: {},
  mat(name, rx = 1, ry = 1, extra = {}) {
    rx = Math.round(rx * 2) / 2 || 0.5; ry = Math.round(ry * 2) / 2 || 0.5; const key = name + rx + '|' + ry + JSON.stringify(extra); if (this.cache[key]) return this.cache[key];
    const base = this.tex[name] || (this.tex[name] = this.paint(name)), t = base.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return (this.cache[key] = new THREE.MeshStandardMaterial(Object.assign({ map: t, roughness: 0.95 }, extra)));
  },
  solid(c, extra = {}) { const key = 's' + c + JSON.stringify(extra); return this.cache[key] || (this.cache[key] = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.9 }, extra))); },
  glass() { return this.cache.glass || (this.lit.push(this.cache.glass = new THREE.MeshStandardMaterial({ color: 0x1b2530, emissive: 0xffb25a, emissiveIntensity: 0.12, roughness: 0.2 })), this.cache.glass); },
  lamp() { return this.cache.lamp || (this.lit.push(this.cache.lamp = new THREE.MeshStandardMaterial({ color: 0x332211, emissive: 0xffa84a, emissiveIntensity: 0.2 })), this.cache.lamp); },
};

// merge a flat group's meshes into one mesh per material (a house becomes ~8 draw calls)
function mergeGroup(g) {
  const by = new Map(); g.updateMatrix();
  for (const o of [...g.children]) { if (!o.isMesh) continue; let ge = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); o.updateMatrix(); ge.applyMatrix4(o.matrix); ge.clearGroups(); if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(ge); g.remove(o); }
  for (const [m, list] of by) {
    let n = 0; for (const ge of list) n += ge.attributes.position.count; const P = new Float32Array(n * 3), N = new Float32Array(n * 3), UV = new Float32Array(n * 2); let o = 0;
    for (const ge of list) { const c = ge.attributes.position.count; P.set(ge.attributes.position.array, o * 3); N.set(ge.attributes.normal.array, o * 3); if (ge.attributes.uv) UV.set(ge.attributes.uv.array, o * 2); o += c; ge.dispose(); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(UV, 2));
    const me = new THREE.Mesh(geo, m); me.castShadow = me.receiveShadow = true; g.add(me);
  }
  return g;
}

// a boxy helper that places a mesh in a group
const bx = (g, x, y, z, sx, sy, sz, mat, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; g.add(m); return m; };

// o: w, d, fh (storey height), floors, roof ('shingle' | 'slate' | 'thatch'), jetty, chimney, porch, shutters (colour), drop (plinth depth), seed
function makeHouse(o) {
  const { w = 8, d = 6, fh = 3.0, floors = 1, roof = 'shingle', jetty = 0, chimney = true, porch = false, shutters = 0x3d5a3a, drop = 1.2, seed = 1 } = o, rng = mulberry32(seed), g = new THREE.Group(), K = HouseKit;
  const wood = K.mat('wood', 1, 1), stone = K.mat('stone', 2.5, 1);
  bx(g, 0, 0.5 - (drop + 0.5) / 2, 0, w + 0.5, drop + 0.5, d + 0.5, stone);
  let y = 0.5;
  for (let f = 0; f < floors; f++) {
    const J = f > 0 ? jetty : 0, W = w + J * 2, D = d + J * 2, cy = y + fh / 2;
    bx(g, 0, cy, 0, W, fh, D, K.mat('plaster', W / 3.2, fh / 3.2));
    const hx = W / 2, hz = D / 2, t = 0.24;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(g, sx * hx, cy, sz * hz, t * 1.2, fh + 0.05, t * 1.2, wood);
    for (const lv of [0, fh]) { for (const sz of [-1, 1]) bx(g, 0, y + lv, sz * hz, W + 0.2, t, t + 0.04, wood); for (const sx of [-1, 1]) bx(g, sx * hx, y + lv, 0, t + 0.04, t, D + 0.2, wood); }
    const nS = Math.max(2, Math.round(W / 2.2));
    for (let i = 1; i < nS; i++) { const px = -hx + (W / nS) * i; for (const sz of [-1, 1]) bx(g, px, cy, sz * (hz + 0.02), 0.14, fh - 0.1, 0.12, wood); if (i % 2) for (const sz of [-1, 1]) bx(g, px - W / nS / 2 * 0.0, cy, sz * (hz + 0.03), 0.12, fh * 0.75, 0.1, wood, 0, 0, sz * 0.7 * (i % 4 === 1 ? 1 : -1)); }
    if (J) for (let i = -2; i <= 2; i++) bx(g, i * (W / 5), y - 0.12, hz - J / 2, 0.18, 0.28, J + 0.1, wood, 0.0, 0, 0);          // corbels under the overhang
    // windows on the front and back, door on the front of the ground floor
    const nw = Math.max(1, Math.floor(W / 3.4));
    for (let i = 0; i < nw; i++) {
      const px = -hx + (W / nw) * (i + 0.5);
      if (f === 0 && Math.abs(px) < 1.5) continue;
      for (const sz of [1, -1]) {
        if (sz < 0 && i % 2) continue; const zz = sz * (hz + 0.04), wy = y + fh * 0.58;
        bx(g, px, wy, zz, 1.22, 1.28, 0.1, wood);
        bx(g, px, wy, zz + sz * 0.05, 0.92, 0.98, 0.06, K.glass());
        bx(g, px, wy, zz + sz * 0.09, 0.07, 1.0, 0.04, wood); bx(g, px, wy, zz + sz * 0.09, 0.94, 0.06, 0.04, wood); bx(g, px, wy - 0.7, zz + sz * 0.12, 1.5, 0.1, 0.22, stone);
        if (shutters >= 0) for (const s2 of [-1, 1]) bx(g, px + s2 * 0.82, wy, zz + sz * 0.1, 0.5, 1.2, 0.05, K.solid(shutters), 0, s2 * sz * 0.35, 0);
      }
    }
    for (const sx of [-1, 1]) { const wy = y + fh * 0.58; bx(g, sx * (hx + 0.04), wy, 0, 0.1, 1.2, 1.1, wood); bx(g, sx * (hx + 0.08), wy, 0, 0.06, 0.9, 0.82, K.glass()); }
    y += fh;
  }
  const topW = floors > 1 ? w + jetty * 2 : w, topD = floors > 1 ? d + jetty * 2 : d, topY = y, rh = Math.min(topD * 0.5, 3.6), ov = 0.75, thick = roof === 'thatch' ? 0.5 : 0.24;
  const rmat = K.mat(roof, topW / 3, (topD / 2 + ov) / 3, { roughness: 1 });
  const E = { z: topD / 2 + ov, y: topY - ov * rh / (topD / 2) }, R = { z: 0, y: topY + rh }, len = Math.hypot(E.z - R.z, E.y - R.y), ang = Math.atan2(R.y - E.y, E.z - R.z);
  for (const sz of [-1, 1]) bx(g, 0, (E.y + R.y) / 2 + 0.05, sz * E.z / 2, topW + ov * 2, thick, len + 0.1, rmat, sz * ang);
  bx(g, 0, R.y + 0.12, 0, topW + ov * 2 + 0.1, 0.22, 0.34, wood);
  for (const sx of [-1, 1]) { // gable ends: plaster triangle with a timber trim
    const sh = new THREE.Shape(); sh.moveTo(-topD / 2, 0); sh.lineTo(topD / 2, 0); sh.lineTo(0, rh); sh.closePath(); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false }), K.mat('plaster', 2, 1)); m.rotation.y = Math.PI / 2; m.position.set(sx * (topW / 2) + (sx > 0 ? -0.3 : 0), topY, 0); m.castShadow = true; g.add(m);
    for (const sz of [-1, 1]) bx(g, sx * (topW / 2 + 0.05), topY + rh / 2 - 0.02, sz * topD / 4, 0.1, len * 0.52, 0.14, wood, sz * ang);
    bx(g, sx * (topW / 2 + 0.06), topY + rh * 0.3, 0, 0.1, 0.14, topD * 0.7, wood);
  }
  if (chimney) { const cx = topW / 2 - 1.3, ch = rh + 1.6 + (topY - 0.5); bx(g, cx, 0.5 + ch / 2, -topD / 4, 1.0, ch, 1.0, stone); bx(g, cx, topY + rh + 1.2, -topD / 4, 1.3, 0.22, 1.3, stone); }
  // front door with lintel, step and a hanging lamp
  bx(g, 0, 1.75, d / 2 + 0.06, 1.7, 2.5, 0.12, wood); bx(g, 0, 1.65, d / 2 + 0.12, 1.3, 2.3, 0.08, K.solid(0x8a6a44));
  bx(g, 0, 3.05, d / 2 + 0.1, 2.0, 0.2, 0.2, wood); bx(g, 0, 0.42, d / 2 + 0.55, 1.9, 0.18, 0.9, stone);
  bx(g, 0.45, 1.6, d / 2 + 0.2, 0.1, 0.1, 0.1, K.solid(0xc9a45a, { metalness: 0.8, roughness: 0.4 }));
  bx(g, 1.4, 2.7, d / 2 + 0.45, 0.26, 0.3, 0.26, K.lamp()); bx(g, 1.4, 2.95, d / 2 + 0.3, 0.05, 0.4, 0.05, wood);
  if (porch) { bx(g, 0, 3.55, d / 2 + 1.4, 3.8, 0.2, 2.6, rmat, 0.28); for (const sx of [-1, 1]) bx(g, sx * 1.7, 1.8, d / 2 + 2.3, 0.18, 3.4, 0.18, wood); }
  g.userData.h = topY + rh; mergeGroup(g); return g;
}

// stand a house on uneven ground: the plinth reaches down to the lowest corner
function placeHouse(x, z, yaw, o) {
  const w = o.w || 8, d = o.d || 6, c = Math.cos(yaw), s = Math.sin(yaw); let lo = 1e9, hi = -1e9;
  for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0], [0, 1.2]]) { const px = x + (lx * w / 2) * c + (lz * d / 2) * s, pz = z - (lx * w / 2) * s + (lz * d / 2) * c, h = height(px, pz); lo = Math.min(lo, h); hi = Math.max(hi, h); }
  const g = makeHouse(Object.assign({}, o, { drop: hi - lo + 0.8 })); place(g, x, hi - 0.5, z, yaw);
  const R = Math.max(w, d) / 2; for (let k = -1; k <= 1; k++) { addObstacle(x + k * (w / 2 - 0.6) * c, z - k * (w / 2 - 0.6) * s, Math.min(d, w) / 2 + 0.5, 6, 'rock'); }
  return { g, y: hi };
}

const Village = {
  init() {
    // Greenhollow: a ring of cottages around the camp, doors turned toward the fire
    const rng = mulberry32(41), plans = [
      { a: 190, r: 21, w: 7, d: 5.5, roof: 'thatch', sh: 0x6a8a52 }, { a: 232, r: 24, w: 8.4, d: 6, roof: 'shingle', floors: 2, jetty: 0.35, sh: 0x3d5a7a },
      { a: 285, r: 23, w: 6.6, d: 5.2, roof: 'thatch', sh: 0x7a4a3a }, { a: 335, r: 25, w: 7.6, d: 5.8, roof: 'shingle', sh: 0x4a6a4a },
      { a: 20, r: 22, w: 7, d: 5.4, roof: 'thatch', sh: 0x8a6a3a }, { a: 120, r: 24, w: 8, d: 6, roof: 'shingle', sh: 0x5a3d6a }, { a: 160, r: 23, w: 6.4, d: 5, roof: 'thatch', sh: 0x3d6a6a },
    ];
    this.houses = [];
    for (const p of plans) {
      let best = null;
      for (let k = 0; k < 10 && !best; k++) { const a = (p.a + (rng() - 0.5) * 14) * Math.PI / 180, r = p.r + (rng() - 0.5) * 6, x = START.x + Math.cos(a) * r, z = START.z + Math.sin(a) * r; if (!wetAt(x, z, 0.5) && pathDist(x, z) > 7 && groundNormal(x, z).y > 0.93 && Math.hypot(x - SITES.camp.x, z - SITES.camp.z) > 14) best = { x, z }; }
      if (!best) continue;
      const yaw = Math.atan2(START.x - best.x, START.z - best.z) + (rng() - 0.5) * 0.3;
      this.houses.push(placeHouse(best.x, best.z, yaw, { w: p.w, d: p.d, floors: p.floors || 1, jetty: p.jetty || 0, roof: p.roof, shutters: p.sh, seed: Math.floor(rng() * 999), porch: rng() < 0.4, fh: 2.9 }));
    }
    // a well in the middle of the village
    const wx = START.x + 9, wz = START.z + 12, wy = height(wx, wz), well = new THREE.Group(), st = HouseKit.mat('stone', 2, 1), wd = HouseKit.mat('wood', 1, 1);
    mesh(new THREE.CylinderGeometry(1.15, 1.25, 1.1, 16), st, 0, 0.55, 0, well); mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.12, 16), new THREE.MeshStandardMaterial({ color: 0x1a3140, roughness: 0.1, metalness: 0.2 }), 0, 0.98, 0, well);
    for (const s2 of [-1, 1]) bx(well, s2 * 1.1, 1.7, 0, 0.14, 2.2, 0.14, wd); bx(well, 0, 2.7, 0, 2.7, 0.14, 0.14, wd); const rf = HouseKit.mat('shingle', 1, 1); for (const s2 of [-1, 1]) bx(well, 0, 3.0, s2 * 0.55, 3.0, 0.1, 1.5, rf, s2 * 0.6);
    mergeGroup(well); place(well, wx, wy, wz, 0); addObstacle(wx, wz, 1.5, 3, 'rock');
    // barrels, crates and a cart-load of hay at a few doors
    for (const h of this.houses.slice(0, 5)) { const bxp = h.g.position.x + 1.2, bzp = h.g.position.z + 2.6; const b = mesh(new THREE.CylinderGeometry(0.4, 0.36, 0.85, 10), HouseKit.mat('wood', 1, 1), 0, 0, 0); b.position.set(bxp, height(bxp, bzp) + 0.4, bzp); scene.add(b); }
  },
  update() { const n = U.night.value, v = 0.12 + n * 2.4; for (const m of HouseKit.lit) m.emissiveIntensity = v; },
};

// the Highwatch keep: a stone tower with corner turrets, a gated curtain wall and banners
function buildKeep(hx, hz) {
  const y0 = height(hx, hz), g = new THREE.Group(), st = HouseKit.mat('stone', 3, 3), roofM = HouseKit.mat('slate', 2, 2), dark = new THREE.MeshStandardMaterial({ color: 0x15130f, roughness: 1 }), wood = HouseKit.mat('wood', 1, 1);
  const banner = new THREE.MeshStandardMaterial({ color: 0x8e1f22, roughness: 0.85, side: THREE.DoubleSide });
  const battle = (cx, cy, cz, len, axis) => { const n = Math.max(2, Math.round(len / 2)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n - 0.5; bx(g, axis === 'x' ? cx + t * len : cx, cy + 0.6, axis === 'x' ? cz : cz + t * len, axis === 'x' ? 1.1 : 0.9, 1.2, axis === 'x' ? 0.9 : 1.1, st); } };
  bx(g, 0, 8, 0, 11, 24, 11, st); bx(g, 0, 14.6, 0, 11.6, 0.8, 11.6, st);                         // main keep and its parapet ledge
  for (const sz of [-1, 1]) battle(0, 20.4 + 0.4, sz * 5.2, 11, 'x'); for (const sx of [-1, 1]) battle(sx * 5.2, 20.8, 0, 10, 'z');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const tx = sx * 5.5, tz = sz * 5.5; mesh(new THREE.CylinderGeometry(2.3, 2.6, 26, 14), st, tx, 9, tz, g); mesh(new THREE.ConeGeometry(3.1, 5.6, 14), roofM, tx, 24.7, tz, g);
    bx(g, tx + sx * 2.3, 14, tz, 0.12, 1.6, 0.4, dark); bx(g, tx, 14, tz + sz * 2.3, 0.4, 1.6, 0.12, dark);
    const pole = mesh(new THREE.CylinderGeometry(0.06, 0.06, 3, 6), wood, tx, 29, tz, g); const fl = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.3), banner); fl.position.set(tx + 1.1, 29.4, tz); g.add(fl); g.userData.flags = (g.userData.flags || []).concat(fl);
  }
  for (const fy of [8, 14]) for (const sx of [-1, 1]) bx(g, sx * 5.52, fy, 0, 0.12, 2.2, 0.6, dark);
  bx(g, 0, 3.0, 5.6, 2.6, 4.4, 0.4, dark); bx(g, 0, 5.4, 5.7, 3.4, 0.5, 0.6, st);                       // keep door
  for (const sy of [4.6, 9.2]) for (const sx of [-1, 1]) { const g2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.6, 0.7), new THREE.MeshStandardMaterial({ color: 0x20180f, emissive: 0xffa040, emissiveIntensity: 0.12 })); g2.position.set(sx * 3.2, sy + 1.5, 5.62); g.add(g2); HouseKit.lit.push(g2.material); }
  // curtain wall with a gate and end towers
  for (const sx of [-1, 1]) { bx(g, sx * 10.5, 3.5, 13, 9, 9, 1.8, st); battle(sx * 10.5, 7.5, 13, 9, 'x'); mesh(new THREE.CylinderGeometry(2.3, 2.5, 13, 12), st, sx * 16, 3, 13, g); mesh(new THREE.ConeGeometry(3, 4.4, 12), roofM, sx * 16, 11.6, 13, g); const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 3.6), banner); fl.position.set(sx * 8, 5.5, 14.0); g.add(fl); }
  bx(g, 0, 7.4, 13, 5.2, 2.2, 1.8, st); battle(0, 8.4, 13, 5.2, 'x'); bx(g, 0, 2.8, 13, 4.4, 5.6, 0.5, dark);
  // the brazier, waiting to be lit
  mesh(new THREE.CylinderGeometry(1.2, 0.8, 0.9, 12), new THREE.MeshStandardMaterial({ color: 0x2a2a2e, metalness: 0.7, roughness: 0.5 }), 0, 21.7, 0, g); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78; bx(g, Math.cos(a) * 0.8, 21.0, Math.sin(a) * 0.8, 0.12, 1.2, 0.12, dark); }
  mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.2, 12), new THREE.MeshStandardMaterial({ color: 0x1a1612 }), 0, 22.1, 0, g);
  bx(g, 0, -6, 0, 12, 12, 12, st);                                                                   // foundation on the slope
  mergeGroup(g);
  place(g, hx, y0 + 0.2, hz, 0); addObstacle(hx, hz, 7.4, 40, 'rock'); for (const sx of [-1, 1]) { addObstacle(hx + sx * 16, hz + 13, 3, 14, 'rock'); for (let k = 1; k <= 3; k++) addObstacle(hx + sx * (4 + k * 3.4), hz + 13, 1.6, 9, 'rock'); }
  return { top: 22.2 };
}

