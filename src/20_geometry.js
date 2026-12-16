// ============================================================================
//  Procedural geometry: trees (oak, birch, spruce, dead snag), bushes, ferns,
//  rocks, logs, stumps, mushrooms. Each returns {wood, leaves, lowLeaves, ...}.
// ============================================================================
class Geo {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.i = []; }
  get count() { return this.p.length / 3; }
  v(p, n, u, v, col) {
    this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.uv.push(u, v);
    if (col) this.c.push(col[0], col[1], col[2]); else this.c.push(1, 1, 1);
    return this.count - 1;
  }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  build(normals = false) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    if (normals) g.computeVertexNormals();
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}
function randUnit(rng) {
  for (;;) { const v = new V3(rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1); const l = v.length(); if (l > 0.05 && l <= 1) return v.divideScalar(l); }
}

// generalized cylinder with parallel-transport frames
function addTube(g, pts, radii, segs, uRep, vScale, noiseFn, colFn, cap = true, side = null) {
  let prevN = null, len = 0;
  const rings = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    let t;
    if (i === 0) t = pts[1].clone().sub(p).normalize();
    else if (i === pts.length - 1) t = p.clone().sub(pts[i - 1]).normalize();
    else t = pts[i + 1].clone().sub(p).normalize().add(p.clone().sub(pts[i - 1]).normalize()).normalize();
    let n;
    if (side) n = side.clone().sub(t.clone().multiplyScalar(side.dot(t))).normalize();
    else if (!prevN) { const ref = Math.abs(t.y) < 0.9 ? new V3(0, 1, 0) : new V3(1, 0, 0); n = new V3().crossVectors(t, ref).normalize(); }
    else n = prevN.clone().sub(t.clone().multiplyScalar(prevN.dot(t))).normalize();
    prevN = n;
    const b = new V3().crossVectors(t, n).normalize();
    if (i > 0) len += p.distanceTo(pts[i - 1]);
    const ring = [];
    const R = radii[i];
    for (let s = 0; s <= segs; s++) {
      const a = (s / segs) * TAU;
      const dir = n.clone().multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a));
      let rx = Array.isArray(R) ? R[0] : R, ry = Array.isArray(R) ? R[1] : R;
      let k = 1 + (noiseFn ? noiseFn(p, a, i / (pts.length - 1)) : 0);
      const off = n.clone().multiplyScalar(Math.cos(a) * rx * k).addScaledVector(b, Math.sin(a) * ry * k);
      const pos = p.clone().add(off);
      const nrm = n.clone().multiplyScalar(Math.cos(a) / rx).addScaledVector(b, Math.sin(a) / ry).normalize();
      ring.push(g.v(pos, nrm, (s / segs) * uRep, len * vScale, colFn ? colFn(pos, nrm, i / (pts.length - 1)) : null));
    }
    rings.push(ring);
  }
  for (let i = 0; i < rings.length - 1; i++)
    for (let s = 0; s < segs; s++) g.quad(rings[i][s], rings[i + 1][s], rings[i + 1][s + 1], rings[i][s + 1]);
  if (cap) {
    const last = pts[pts.length - 1], dir = last.clone().sub(pts[pts.length - 2]).normalize();
    const R = radii[radii.length - 1], r = Array.isArray(R) ? R[0] : R;
    const tip = g.v(last.clone().addScaledVector(dir, r * 0.6), dir, 0.5 * uRep, (len + r) * vScale, colFn ? colFn(last, dir, 1) : null);
    const ring = rings[rings.length - 1];
    for (let s = 0; s < segs; s++) g.tri(ring[s], tip, ring[s + 1]);
  }
  return len;
}

// textured card (optionally drooping), normal can be overridden for soft foliage lighting
function addCard(g, center, normal, up, w, h, rect, bend = 0, segs = 2, nOverride = null, col = null) {
  normal = normal.clone().normalize();
  const right = new V3().crossVectors(up, normal).normalize();
  const u2 = new V3().crossVectors(normal, right).normalize();
  const [u0, v0, u1, v1] = rect;
  const rows = [];
  for (let j = 0; j <= segs; j++) {
    const t = j / segs, droop = -bend * t * t * h;
    const row = [];
    for (let i = 0; i < 2; i++) {
      const x = (i - 0.5) * w;
      const p = center.clone().addScaledVector(right, x).addScaledVector(u2, t * h).addScaledVector(normal, droop);
      const nn = nOverride ? (typeof nOverride === 'function' ? nOverride(p) : nOverride) : normal;
      row.push(g.v(p, nn, lerp(u0, u1, i), lerp(v0, v1, t), typeof col === 'function' ? col(p) : col));
    }
    rows.push(row);
  }
  for (let j = 0; j < segs; j++) g.quad(rows[j][0], rows[j][1], rows[j + 1][1], rows[j + 1][0]);
}

// ---------------------------------------------------------------- broadleaf trees
const OAK = { wobble: 0.18, up: [0.06, 0.03, -0.02, 0], taper: 0.72, minR: 0.012, children: [7, 5, 4], start: [0.42, 0.25, 0.3], angle: [52, 45, 40], lenRatio: [0.62, 0.55, 0.5], rRatio: [0.55, 0.55, 0.6], lenTaper: 1, extra: 2 };
const BIRCH = { wobble: 0.07, up: [0.08, 0.02, -0.1, -0.12], taper: 0.86, minR: 0.008, children: [12, 4, 3], start: [0.35, 0.3, 0.3], angle: [38, 42, 35], lenRatio: [0.34, 0.6, 0.55], rRatio: [0.4, 0.55, 0.6], lenTaper: 1.2, extra: 2 };

function growTree(seed, P, height, radius, opts) {
  const rng = mulberry32(seed);
  const wood = new Geo(), woodLow = new Geo();
  const tips = [];
  const branch = (start, dir, length, radius, depth, maxDepth, segs) => {
    const pts = [start.clone()], rads = [radius];
    let d = dir.clone().normalize(), pos = start.clone();
    const step = length / segs;
    for (let i = 1; i <= segs; i++) {
      const t = i / segs;
      d.addScaledVector(randUnit(rng), P.wobble).add(new V3(0, P.up[depth], 0)).normalize();
      pos = pos.clone().addScaledVector(d, step);
      pts.push(pos); rads.push(Math.max(radius * (1 - t * P.taper), P.minR));
    }
    const nf = depth > 0 ? null : (p, a) => 0.07 * (vnoise(p.x * 2 + Math.cos(a) * 1.5 + seed, p.z * 2 + Math.sin(a) * 1.5 + p.y * 0.6) - 0.5) * 2
      + Math.pow(Math.max(0, 1.3 - p.y), 2) * (0.55 + 0.45 * Math.cos(a * 5 + seed));
    const radial = Math.max(4, opts.radial - depth * 3);
    const barkCol = (p, n) => {
      const g = 1 - smoothstep(0, 1.6, p.y), mossy = smoothstep(0.35, 0.8, vnoise(p.x * 3 + seed, p.z * 3 + p.y * 1.2));
      const v = 0.82 + 0.3 * vnoise(p.x * 2.3 + 5, p.y * 1.1 + p.z * 2.3 + seed);
      const sh = depth === 0 ? 1 : 0.88 + 0.12 * Math.min(1, p.y / (height * 0.9));
      const m = g * mossy * 0.55 + (depth === 0 ? 0 : 0.12 * mossy);         // moss creeps up the trunk base, lichen on limbs
      return [v * sh * (1 - 0.3 * m) * (1 - 0.35 * g), v * sh * (1 + 0.1 * m) * (1 - 0.35 * g), v * sh * (1 - 0.35 * m) * (1 - 0.4 * g)];
    };
    const colFn = depth === 0 && opts.trunkCol ? opts.trunkCol : barkCol;
    if (depth <= 2) addTube(wood, pts, rads, radial, Math.max(1, Math.round(radius * 9)), opts.vScale, nf, colFn);
    if (depth <= 1) addTube(woodLow, pts, rads, Math.max(4, radial - 2), Math.max(1, Math.round(radius * 9)), opts.vScale, nf, colFn);
    if (depth >= maxDepth) { tips.push([pts[pts.length - 1], d.clone()]); return; }
    const nc = P.children[depth];
    for (let c = 0; c < nc; c++) {
      const t = P.start[depth] + (1 - P.start[depth]) * (c + rng() * 0.8) / nc;
      const idx = Math.min(Math.floor(t * segs), segs - 1);
      const p = pts[idx].clone().lerp(pts[idx + 1], t * segs - idx);
      const az = c * 2.39996 + (rng() - 0.5) * 0.8;
      const ref = Math.abs(d.y) < 0.95 ? new V3(0, 1, 0) : new V3(1, 0, 0);
      const sideV = new V3().crossVectors(d, ref).normalize().applyAxisAngle(d, az);
      const ang = THREE.MathUtils.degToRad(P.angle[depth] + (rng() - 0.5) * 24);
      const nd = d.clone().multiplyScalar(Math.cos(ang)).addScaledVector(sideV, Math.sin(ang)).normalize();
      const cl = length * P.lenRatio[depth] * (1.15 - 0.6 * t * P.lenTaper) * (0.8 + rng() * 0.3);
      branch(p, nd, cl, Math.max(rads[idx] * 0.95 * P.rRatio[depth], P.minR), depth + 1, maxDepth, Math.max(2, segs - 2));
    }
    if (depth === maxDepth - 1) for (let k = 0; k < P.extra; k++) {
      const t = 0.45 + 0.55 * rng(), idx = Math.min(Math.floor(t * segs), segs - 1);
      tips.push([pts[idx].clone(), d.clone().addScaledVector(randUnit(rng), 0.6).normalize()]);
    }
  };
  branch(new V3(0, -0.4, 0), new V3((rng() - 0.5) * 0.1, 1, (rng() - 0.5) * 0.1), height, radius, 0, 3, opts.segs);
  // crown
  const ctr = new V3(); tips.forEach(([p]) => ctr.add(p)); ctr.divideScalar(tips.length);
  let crownR = 0; tips.forEach(([p]) => crownR = Math.max(crownR, p.distanceTo(ctr)));
  const leaves = new Geo(), low = new Geo();
  const nFn = (p) => p.clone().sub(ctr).multiply(new V3(1, 0.7, 1)).normalize().add(new V3(0, 0.35, 0)).normalize();
  const colFn = (p) => {
    const d = p.distanceTo(ctr) / crownR;
    const ao = clamp(0.35 + 0.75 * d * d + 0.25 * (p.y - ctr.y) / crownR, 0.3, 1.15);
    const hue = 0.9 + 0.2 * vnoise(p.x * 0.4 + seed, p.z * 0.4 + p.y * 0.3);
    const clump = vnoise(p.x * 1.7 + 11 + seed, p.z * 1.7 + p.y * 1.3);          // per-twig clump tint: some warmer/yellower, some bluer-green
    const wm = clamp((clump - 0.5) * 2.2, -0.6, 0.6), sun = clamp((p.y - ctr.y) / crownR, -1, 1) * 0.5 + 0.5;
    return [ao * hue * (1 + 0.16 * wm + 0.05 * sun), ao * (0.95 + 0.1 * hue) * (1 - 0.03 * Math.abs(wm)), ao * 0.95 * (1 - 0.2 * wm)];
  };
  tips.forEach(([pos, d], idx) => {
    for (let k = 0; k < opts.perTip; k++) {
      const up = d.clone().addScaledVector(randUnit(rng), opts.spread).add(new V3(0, 0.15, 0)).normalize();
      let nrm = randUnit(rng);
      if (Math.abs(nrm.dot(up)) > 0.9) nrm = new V3().crossVectors(up, new V3(1, 0, 0)).normalize();
      const s = opts.leafSize * (0.75 + rng() * 0.45);
      const c = pos.clone().addScaledVector(up, -s * 0.3);
      addCard(leaves, c, nrm, up, s, s, opts.tile, opts.droop, 2, nFn, colFn);
      if ((idx + k) % 3 === 0) addCard(low, c, nrm, up, s * 1.7, s * 1.7, opts.tile, opts.droop, 1, nFn, colFn);
    }
    // inner foliage so the crown isn't a hollow shell
    if (idx % 2 === 0) {
      const c2 = pos.clone().lerp(ctr, 0.4 + rng() * 0.25), s2 = opts.leafSize * (0.9 + rng() * 0.4);
      const up2 = d.clone().addScaledVector(randUnit(rng), 0.9).add(new V3(0, 0.3, 0)).normalize();
      let n2 = randUnit(rng); if (Math.abs(n2.dot(up2)) > 0.9) n2 = new V3().crossVectors(up2, new V3(1, 0, 0)).normalize();
      addCard(leaves, c2, n2, up2, s2, s2, opts.tile, opts.droop, 2, nFn, colFn);
      if (idx % 6 === 0) addCard(low, c2, n2, up2, s2 * 1.6, s2 * 1.6, opts.tile, opts.droop, 1, nFn, colFn);
    }
  });
  return { wood: wood.build(), woodLow: woodLow.build(), leaves: leaves.build(), lowLeaves: low.build(), height, trunkR: radius };
}
function makeOak(seed) {
  const r = mulberry32(seed);
  return growTree(seed, OAK, 9 + r() * 3, 0.38 + r() * 0.12, { radial: 12, segs: 10, vScale: 0.55, perTip: 2, spread: 0.8, leafSize: 2.2, droop: 0.15, tile: TILE[0] });
}
function makeBirch(seed) {
  const r = mulberry32(seed);
  const trunkCol = (p) => { const k = (p.y < 1.2 ? lerp(0.45, 1, smoothstep(0, 1.2, p.y + (vnoise(p.x * 9, p.z * 9) - 0.5))) : 1) * (0.74 + 0.14 * vnoise(p.x * 2 + 3, p.y * 0.7 + p.z * 2)); return [k * 1.02, k, k * 0.94]; };
  return growTree(seed, BIRCH, 13 + r() * 4, 0.17 + r() * 0.06, { radial: 10, segs: 12, vScale: 0.6, perTip: 2, spread: 0.6, leafSize: 1.6, droop: 0.45, tile: TILE[1], trunkCol });
}
function makeSnag(seed) {
  const P = Object.assign({}, OAK, { children: [4, 3, 0], wobble: 0.25 });
  const t = growTree(seed, P, 7 + mulberry32(seed)() * 3, 0.32, { radial: 10, segs: 8, vScale: 0.55, perTip: 0, spread: 0, leafSize: 0, droop: 0, tile: TILE[0] });
  return t;
}

// ---------------------------------------------------------------- conifer
function makeSpruce(seed) {
  const rng = mulberry32(seed);
  const H = 18 + rng() * 7, r0 = 0.3 + rng() * 0.1;
  const wood = new Geo(), woodLow = new Geo(), leaves = new Geo(), low = new Geo();
  const pts = [], rads = [];
  for (let i = 0; i <= 14; i++) { pts.push(new V3(0.03 * Math.sin(i + seed), -0.4 + H * i / 14, 0.03 * Math.cos(i * 1.3))); rads.push(r0 * (1 - 0.95 * i / 14) + 0.01); }
  const flare = (p, a) => Math.pow(Math.max(0, 1.1 - p.y), 2) * (0.5 + 0.45 * Math.cos(a * 6 + seed)) + 0.05 * (vnoise(p.y * 3, a * 2) - 0.5);
  const pineCol = (p) => { const g = 1 - smoothstep(0, 1.4, p.y), v = (0.8 + 0.3 * vnoise(p.x * 3, p.y * 0.8 + p.z * 3 + seed)) * (1 - 0.35 * g); return [v, v * (1 + 0.06 * g), v * (1 - 0.1 * g)]; };
  addTube(wood, pts, rads, 10, 3, 0.5, flare, pineCol);
  addTube(woodLow, pts, rads, 6, 3, 0.5, flare, pineCol);
  const tile = TILE[2];
  const colFn = (p) => {
    const t = clamp(p.y / H, 0, 1);
    const r = Math.hypot(p.x, p.z) / (5 * (1 - t) + 0.6);
    const ao = clamp(0.35 + 0.75 * r * r + 0.25 * t, 0.3, 1.1);
    return [ao * 0.95, ao, ao * 0.98];
  };
  let z = 1.8 + rng() * 0.6;
  while (z < H - 0.8) {
    const t = (z - 1.8) / (H - 1.8);
    const blen = Math.pow(1 - t, 0.85) * (3.8 + rng() * 1.2) + 0.45;
    const n = 5 + Math.floor(rng() * 3);
    for (let k = 0; k < n; k++) {
      const az = (k / n) * TAU + rng() * 0.6 + z * 1.7;
      const out = new V3(Math.cos(az), 0, Math.sin(az));
      const bp = [], br = [];
      for (let s = 0; s <= 4; s++) {
        const u = s / 4;
        bp.push(new V3(0, z + (-0.5 * u * u + 0.2 * u) * blen, 0).addScaledVector(out, blen * u));
        br.push(Math.max(0.05 * (1 - t) * (1 - u) + 0.008, 0.008));
      }
      if (blen > 1.2 && t < 0.8) addTube(wood, bp.slice(0, 3), br.slice(0, 3), 4, 1, 0.5, null, () => [0.4, 0.36, 0.34], false);
      const sideAx = new V3().crossVectors(out, new V3(0, 1, 0));
      const dir = bp[4].clone().sub(bp[0]).normalize();
      const nFn = (p) => new V3(p.x, (p.y - z) + 1.6, p.z).normalize();
      // a big drooping sprig card along the branch + two tilted fill cards
      for (let c = 0; c < 3; c++) {
        const tilt = c === 0 ? 0 : (c === 1 ? 0.5 : -0.5);
        const nrm = new V3(0, 1, 0).applyAxisAngle(dir, tilt).addScaledVector(randUnit(rng), 0.15).normalize();
        const sz = c === 0 ? 1 : 0.75;
        addCard(leaves, bp[0].clone().addScaledVector(dir, 0.1), nrm, dir, blen * 0.75 * sz + 0.3, blen * 1.02 * sz, tile, 0.22, 3, nFn, colFn);
        if (c === 0) addCard(low, bp[0], nrm, dir, blen * 0.9 + 0.4, blen * 1.05, tile, 0.22, 1, nFn, colFn);
      }
    }
    z += 0.5 + rng() * 0.25;
  }
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI;
    addCard(leaves, new V3(0, H - 1.6, 0), new V3(Math.cos(a), 0, Math.sin(a)), new V3(0, 1, 0), 0.9, 1.9, tile, 0, 1, null, [0.9, 0.95, 0.9]);
    addCard(low, new V3(0, H - 1.6, 0), new V3(Math.cos(a), 0, Math.sin(a)), new V3(0, 1, 0), 0.9, 1.9, tile, 0, 1, null, [0.9, 0.95, 0.9]);
  }
  return { wood: wood.build(), woodLow: woodLow.build(), leaves: leaves.build(), lowLeaves: low.build(), height: H, trunkR: r0 };
}

// ---------------------------------------------------------------- undergrowth
function makeBush(seed) {
  const rng = mulberry32(seed), g = new Geo(), w = new Geo();
  const ctr = new V3(0, 0.7, 0);
  for (let i = 0; i < 20; i++) {
    const d = randUnit(rng).add(new V3(0, 1.4, 0)).normalize(), L = 0.8 + rng() * 0.8;
    addTube(w, [new V3(), d.clone().multiplyScalar(L * 0.5).addScaledVector(randUnit(rng), 0.08), d.clone().multiplyScalar(L)], [0.02, 0.012, 0.006], 4, 1, 0.5);
    for (let k = 0; k < 2; k++) {
      const c = d.clone().multiplyScalar(L * (0.45 + rng() * 0.55)), up = d.clone().addScaledVector(randUnit(rng), 0.55).normalize();
      const sz = 0.78 + rng() * 0.26, tint = rng();
      addCard(g, c.addScaledVector(up, -0.22), randUnit(rng), up, sz, sz, TILE[0], 0.22, 2,
        (p) => p.clone().sub(ctr).normalize().add(new V3(0, 0.4, 0)).normalize(),
        (p) => { const a = clamp(0.4 + p.distanceTo(ctr) * 0.5, 0.4, 1.0); return [a * (0.82 + 0.3 * tint), a * (0.9 - 0.05 * tint), a * (0.8 - 0.12 * tint)]; });
    }
  }
  return { wood: w.build(), leaves: g.build() };
}
function makeFern(seed) {
  const rng = mulberry32(seed), g = new Geo();
  const n = 9 + Math.floor(rng() * 5);
  for (let i = 0; i < n; i++) {
    const az = (i / n) * TAU + (rng() - 0.5) * 0.4, out = new V3(Math.cos(az), 0, Math.sin(az));
    const tilt = 0.5 + rng() * 0.45;
    const up = out.clone().multiplyScalar(Math.cos(tilt)).add(new V3(0, Math.sin(tilt), 0)).normalize();
    let nrm = new V3().crossVectors(up, new V3().crossVectors(out, new V3(0, 1, 0))).normalize();
    if (nrm.y < 0) nrm.negate();
    const L = 0.75 + rng() * 0.5;
    addCard(g, new V3(0, 0.02, 0), nrm, up, L * 0.6, L, TILE[3], 0.6, 4, (p) => new V3(p.x * 0.6, 1, p.z * 0.6).normalize(),
      (p) => { const a = clamp(0.45 + p.y * 1.0 + Math.hypot(p.x, p.z) * 0.4, 0.45, 1.1); return [a, a, a]; });
  }
  return g.build();
}

// ---------------------------------------------------------------- rocks, deadwood, fungi
// fractured boulder: a lumpy core sliced by a few random fracture planes (sharp faces,
// rounded elsewhere), slight strata ridges, crisp normals only across the cuts
function makeRock(seed, sx = 1, sy = 0.65, detail = 4) {
  const rng = mulberry32(seed * 977 + 3);
  const geo = new THREE.IcosahedronGeometry(1, detail);
  const pos = geo.attributes.position;
  const o = seed * 7.13;
  const planes = [];
  for (let k = 0; k < 7; k++) {
    const n = k === 0 ? new V3(rng() - 0.5, 2.5, rng() - 0.5).normalize() : randUnit(rng);
    planes.push([n, 0.55 + rng() * 0.3]);
  }
  for (let i = 0; i < pos.count; i++) {
    const v = new V3().fromBufferAttribute(pos, i);
    const d = 0.3 * (noise3(v.x * 0.9 + o, v.y * 0.9, v.z * 0.9) - 0.5) * 2 + 0.1 * (noise3(v.x * 2.6, v.y * 2.6 + o, v.z * 2.6) - 0.5) * 2;
    v.multiplyScalar(1 + d);
    for (const [n, off] of planes) { const t = v.dot(n); if (t > off) v.addScaledVector(n, -(t - off) * 0.94); }
    v.multiplyScalar(1 + 0.012 * Math.sin(v.y * 26 + 3 * noise3(v.x * 2, v.y * 2, v.z * 2 + o))); // strata ridges
    v.multiplyScalar(1 + 0.02 * (noise3(v.x * 9, v.y * 9, v.z * 9 + o) - 0.5));
    v.x *= sx * 1.2; v.z *= sx; v.y *= sy * sx;
    if (v.y < -0.15 * sx) v.y = -0.15 * sx + (v.y + 0.15 * sx) * 0.25;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  // smooth normals except across hard fracture edges
  geo.computeVertexNormals();
  const nor = geo.attributes.normal, acc = new Map(), key = (i) => `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
  for (let i = 0; i < pos.count; i++) { const k = key(i); const a = acc.get(k) || new V3(); a.add(new V3().fromBufferAttribute(nor, i)); acc.set(k, a); }
  for (let i = 0; i < pos.count; i++) {
    const f = new V3().fromBufferAttribute(nor, i), sm2 = acc.get(key(i)).clone().normalize();
    const n = f.dot(sm2) > 0.8 ? sm2 : f;
    nor.setXYZ(i, n.x, n.y, n.z);
  }
  const cols = [];
  for (let i = 0; i < pos.count; i++) {
    const v = new V3().fromBufferAttribute(pos, i), n = new V3().fromBufferAttribute(nor, i);
    const g = 0.85 + 0.25 * noise3(v.x * 2 + o, v.y * 2, v.z * 2);
    let c = [g, g * 0.98, g * 0.95];
    const moss = clamp((n.y - 0.6) * 2.0 + (noise3(v.x * 1.5 + o, v.y * 1.5, v.z * 1.5) - 0.55) * 2.2, 0, 0.85) * (0.6 + 0.4 * noise3(v.x * 6, v.y * 6, v.z * 6 + o));
    const mc = [0.2 + 0.08 * noise3(v.x * 9, v.y * 9, v.z * 9), 0.28 + 0.08 * noise3(v.x * 9 + 3, v.y * 9, v.z * 9), 0.08];
    c = c.map((x, k) => lerp(x, mc[k], moss));
    // darker in crevices and near the ground
    const ao = 0.6 + 0.4 * smoothstep(-0.15 * sx, 0.3 * sx, v.y);
    cols.push(...c.map((x) => x * ao));
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  geo.computeBoundingSphere();
  return geo;
}
// tri-planar stone texture + relief for any mesh (works with instancing)
function stonePatch(mat, tex, scale = 0.55, bump = 0.06) {
  mat.map = null;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.rockMap = { value: tex.rock.map }; sh.uniforms.rockH = { value: tex.rock.height };
    sh.vertexShader = 'varying vec3 vOP; varying vec3 vON;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vOP = position; vON = normal;');
    sh.fragmentShader = 'varying vec3 vOP; varying vec3 vON; uniform sampler2D rockMap, rockH;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
      vec3 tw = pow(abs(normalize(vON)), vec3(4.0)); tw /= (tw.x + tw.y + tw.z);
      vec3 sp = vOP * ${scale.toFixed(3)};
      vec3 rockC = texture2D(rockMap, sp.zy).rgb * tw.x + texture2D(rockMap, sp.xz).rgb * tw.y + texture2D(rockMap, sp.xy).rgb * tw.z;
      float rockHt = texture2D(rockH, sp.zy).r * tw.x + texture2D(rockH, sp.xz).r * tw.y + texture2D(rockH, sp.xy).r * tw.z;
      diffuseColor.rgb *= rockC * 1.35;`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec2 dH = vec2(dFdx(rockHt), dFdy(rockHt)) * ${bump.toFixed(3)} * 12.0;
        vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), vN = normal;
        vec3 R1 = cross(sy, vN), R2 = cross(vN, sx); float det = dot(sx, R1) * faceDirection;
        normal = normalize(abs(det) * vN - sign(det) * (dH.x * R1 + dH.y * R2)); }`);
  };
  mat.customProgramCacheKey = () => 'stone' + scale + bump;
  return mat;
}
const mossCol = (seed, thr) => (p, n) => {
  const m = clamp((n.y - thr) * 3 + (vnoise(p.x * 1.3 + seed, p.z * 1.3 + p.y) - 0.5) * 1.6, 0, 1);
  return [lerp(1, 0.36, m), lerp(1, 0.5, m), lerp(1, 0.2, m)];
};
function makeLog(seed) {
  const rng = mulberry32(seed), g = new Geo();
  const L = 5 + rng() * 4, r = 0.28 + rng() * 0.14;
  const pts = [], rads = [];
  for (let i = 0; i <= 10; i++) { pts.push(new V3(-L / 2 + L * i / 10, r * 0.8 + 0.03 * Math.sin(i * 1.7), 0.1 * Math.sin(i * 0.9 + seed))); rads.push(r * (1 - 0.25 * i / 10)); }
  const bumps = (p, a) => 0.07 * (vnoise(p.x * 1.5 + seed, Math.cos(a) * 1.2 + Math.sin(a) * 1.7) - 0.5) * 2;
  addTube(g, pts, rads, 14, 4, 0.5, bumps, mossCol(seed, 0.3), false);
  for (let k = 0; k < 2; k++) {
    const x = (rng() - 0.5) * L * 0.6, d = new V3((rng() - 0.5) * 0.8, 0.9, (rng() - 0.5) * 2).normalize(), b = new V3(x, r * 0.8, 0);
    addTube(g, [b, b.clone().addScaledVector(d, 0.5), b.clone().addScaledVector(d, 0.9)], [0.09, 0.07, 0.05], 6, 1, 0.5, null, mossCol(seed, 0.3));
  }
  const ends = new Geo();
  for (const [e, rr, dir] of [[pts[0], rads[0], -1], [pts[10], rads[10], 1]]) {
    const c = ends.v(e, new V3(dir, 0, 0), 0.5, 0.5, [0.55, 0.42, 0.28]);
    const ring = [];
    for (let s = 0; s <= 14; s++) { const a = s / 14 * TAU; ring.push(ends.v(e.clone().add(new V3(0, Math.sin(a) * rr, Math.cos(a) * rr)), new V3(dir, 0, 0), 0, 0, [0.34, 0.24, 0.15])); }
    for (let s = 0; s < 14; s++) dir > 0 ? ends.tri(c, ring[s], ring[s + 1]) : ends.tri(c, ring[s + 1], ring[s]);
  }
  return { bark: g.build(), ends: ends.build(), len: L, r };
}
function makeStump(seed) {
  const rng = mulberry32(seed), g = new Geo();
  const r = 0.35 + rng() * 0.15, h = 0.5 + rng() * 0.5;
  const pts = [new V3(0, -0.3, 0), new V3(0, 0.15, 0), new V3(0, h * 0.6, 0), new V3(0, h, 0)];
  const flare = (p, a) => Math.pow(Math.max(0, 0.45 - p.y), 2) * (2.2 + 1.6 * Math.cos(a * 5 + seed)) + 0.05 * (vnoise(Math.cos(a) * 3, p.y * 3 + Math.sin(a) * 3) - 0.5);
  addTube(g, pts, [r, r, r * 0.98, r * 0.96], 16, 4, 0.5, flare, mossCol(seed, 0.1), false);
  const top = new Geo();
  const c = top.v(new V3(0, h + 0.02, 0), new V3(0, 1, 0), 0, 0, [0.5, 0.38, 0.25]);
  const ring = [];
  for (let s = 0; s <= 16; s++) { const a = s / 16 * TAU, rr = r * 0.94 * (1 + 0.05 * Math.sin(a * 7)); ring.push(top.v(new V3(Math.cos(a) * rr, h + 0.03 * Math.sin(a * 3), Math.sin(a) * rr), new V3(0, 1, 0), 0, 0, s % 4 ? [0.42, 0.31, 0.2] : [0.3, 0.22, 0.14])); }
  for (let s = 0; s < 16; s++) top.tri(c, ring[s + 1], ring[s]);
  return { bark: g.build(), top: top.build(), h, r };
}
function makeMushrooms(seed, kind) {
  const rng = mulberry32(seed), g = new Geo();
  const n = 3 + Math.floor(rng() * 4);
  for (let m = 0; m < n; m++) {
    const x = (rng() - 0.5) * 0.5, z = (rng() - 0.5) * 0.5;
    const h = (0.07 + rng() * 0.12) * (kind === 0 ? 1.4 : 1), rr = h * (kind === 0 ? 0.5 : 0.75);
    addTube(g, [new V3(x, 0, z), new V3(x, h * 0.5, z), new V3(x, h, z)], [rr * 0.3, rr * 0.24, rr * 0.22], 8, 1, 1, null, () => [0.92, 0.88, 0.8], false);
    const spots = []; for (let k = 0; k < 40; k++) spots.push(randUnit(rng));
    const rows = 7, segs = 14, idx = [];
    for (let j = 0; j <= rows; j++) {
      const t = j / rows, phi = t * Math.PI * 0.62;
      const row = [];
      for (let s = 0; s <= segs; s++) {
        const a = s / segs * TAU;
        const n3 = new V3(Math.sin(phi) * Math.cos(a), Math.cos(phi), Math.sin(phi) * Math.sin(a));
        const p = new V3(x + n3.x * rr, h + (n3.y - 0.55) * rr * (kind === 0 ? 0.75 : 0.9), z + n3.z * rr);
        let col;
        if (kind === 0) col = spots.some((sp) => sp.distanceTo(n3) < 0.16) && t < 0.9 ? [0.95, 0.93, 0.86] : [lerp(0.75, 0.55, t), 0.06, 0.03];
        else col = [0.42 - 0.1 * t, 0.26 - 0.05 * t, 0.12];
        row.push(g.v(p, n3, 0, 0, col));
      }
      idx.push(row);
    }
    for (let j = 0; j < rows; j++) for (let s = 0; s < segs; s++) g.quad(idx[j][s], idx[j][s + 1], idx[j + 1][s + 1], idx[j + 1][s]);
    // gills underside
    const c = g.v(new V3(x, h - rr * 0.35, z), new V3(0, -1, 0), 0, 0, kind === 0 ? [0.9, 0.88, 0.8] : [0.7, 0.62, 0.35]);
    for (let s = 0; s < segs; s++) g.tri(c, idx[rows][s], idx[rows][s + 1]);
  }
  return g.build();
}
function makeFlowers(seed) {
  // a small clump of wood anemones / bluebells
  const rng = mulberry32(seed), g = new Geo();
  const blue = false; // high summer: white wood-sorrel / stitchwort, no spring bluebells
  for (let k = 0; k < 9; k++) {
    const x = (rng() - 0.5) * 0.5, z = (rng() - 0.5) * 0.5, h = 0.12 + rng() * 0.14;
    const top = new V3(x + (rng() - 0.5) * 0.04, h, z + (rng() - 0.5) * 0.04);
    addTube(g, [new V3(x, 0, z), new V3(x, h * 0.6, z), top], [0.004, 0.003, 0.003], 3, 1, 1, null, () => [0.3, 0.45, 0.15], false);
    const ctr = g.v(top.clone().add(new V3(0, 0.005, 0)), new V3(0, 1, 0), 0, 0, blue ? [0.5, 0.45, 0.85] : [0.95, 0.85, 0.3]);
    const ring = [];
    for (let s = 0; s <= 12; s++) {
      const a = s / 12 * TAU, r = (s % 2 ? 0.018 : 0.03) * (blue ? 0.8 : 1);
      ring.push(g.v(top.clone().add(new V3(Math.cos(a) * r, blue ? -0.012 : 0.002, Math.sin(a) * r)), new V3(0, 1, 0), 0, 0, blue ? [0.38, 0.34, 0.78] : [0.97, 0.96, 0.92]));
    }
    for (let s = 0; s < 12; s++) g.tri(ctr, ring[s + 1], ring[s]);
  }
  return g.build();
}
