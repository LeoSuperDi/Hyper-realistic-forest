// ============================================================================
//  Anatomical animal sculpting. Each mammal is described by a handful of real
//  measurements; a template turns those into overlapping anatomical forms
//  (ribcage, belly, pelvis, shoulder blades, haunches, jointed legs, skull,
//  muzzle, jaw...) that are blended with smooth-min into one signed distance
//  field per body part and meshed with Surface Nets. Result: organic,
//  muscled silhouettes with seamless joints instead of tubes.
// ============================================================================
const v3 = (f, u, s = 0) => [s, u, f];
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
function sdRoundCone(px, py, pz, a, b, r1, r2) {
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const l2 = bax * bax + bay * bay + baz * baz, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  const pax = px - a[0], pay = py - a[1], paz = pz - a[2];
  const y = pax * bax + pay * bay + paz * baz, z = y - l2;
  const qx = pax * l2 - bax * y, qy = pay * l2 - bay * y, qz = paz * l2 - baz * y;
  const x2 = qx * qx + qy * qy + qz * qz, y2 = y * y * l2, z2 = z * z * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}
function sdEll(px, py, pz, c, r, pitch = 0) {
  let x = px - c[0], y = py - c[1], z = pz - c[2];
  if (pitch) { const cs = Math.cos(pitch), sn = Math.sin(pitch), y2 = y * cs - z * sn; z = y * sn + z * cs; y = y2; }
  const k0 = Math.hypot(x / r[0], y / r[1], z / r[2]), k1 = Math.hypot(x / (r[0] * r[0]), y / (r[1] * r[1]), z / (r[2] * r[2]));
  return k1 > 0 ? (k0 * (k0 - 1)) / k1 : -Math.min(r[0], r[1], r[2]);
}
const cone = (a, b, r1, r2, k = 0.02) => ({ t: 'c', a, b, r1, r2, k });
const ell = (c, r, k = 0.02, pitch = 0) => ({ t: 'e', c, r, k, pitch });
function sdfOf(prims) {
  return (x, y, z) => {
    let d = 1e9;
    for (const p of prims) {
      const e = p.t === 'c' ? sdRoundCone(x, y, z, p.a, p.b, p.r1, p.r2) : sdEll(x, y, z, p.c, p.r, p.pitch);
      d = d === 1e9 ? e : smin(d, e, p.k);
    }
    return d;
  };
}
function primBounds(prims, pad) {
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  const grow = (c, r) => { for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], c[i] - r); mx[i] = Math.max(mx[i], c[i] + r); } };
  for (const p of prims) { if (p.t === 'c') { grow(p.a, p.r1 + p.k); grow(p.b, p.r2 + p.k); } else grow(p.c, Math.max(...p.r) + p.k); }
  return [mn.map((v) => v - pad), mx.map((v) => v + pad)];
}
// Naive Surface Nets: one vertex per sign-changing cell, quads across sign-changing edges
function surfaceNets(sdf, bmin, bmax, h, colFn) {
  const nx = Math.ceil((bmax[0] - bmin[0]) / h) + 1, ny = Math.ceil((bmax[1] - bmin[1]) / h) + 1, nz = Math.ceil((bmax[2] - bmin[2]) / h) + 1;
  const F = new Float32Array(nx * ny * nz), I = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[I(i, j, k)] = sdf(bmin[0] + i * h, bmin[1] + j * h, bmin[2] + k * h);
  const cx = nx - 1, cy = ny - 1, C = (i, j, k) => i + cx * (j + cy * k);
  const vid = new Int32Array(cx * cy * (nz - 1)).fill(-1);
  const pos = [], nor = [], col = [], idx = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const cv = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) {
    let mask = 0;
    for (let b = 0; b < 8; b++) { const v = F[I(i + (b & 1), j + ((b >> 1) & 1), k + ((b >> 2) & 1))]; cv[b] = v; if (v < 0) mask |= 1 << b; }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of E) {
      if ((cv[a] < 0) === (cv[b] < 0)) continue;
      const t = cv[a] / (cv[a] - cv[b]);
      sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; sz += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t; n++;
    }
    const x = bmin[0] + (i + sx / n) * h, y = bmin[1] + (j + sy / n) * h, z = bmin[2] + (k + sz / n) * h;
    vid[C(i, j, k)] = pos.length / 3;
    pos.push(x, y, z);
    const e = h * 0.5, gx = sdf(x + e, y, z) - sdf(x - e, y, z), gy = sdf(x, y + e, z) - sdf(x, y - e, z), gz = sdf(x, y, z + e) - sdf(x, y, z - e), gl = Math.hypot(gx, gy, gz) || 1;
    const nn = new V3(gx / gl, gy / gl, gz / gl);
    nor.push(nn.x, nn.y, nn.z);
    col.push(...colFn(new V3(x, y, z), nn));
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, d, c, a, c, b) : idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < cy; j++) for (let i = 0; i < cx; i++) { // x edges
    const s0 = F[I(i, j, k)] < 0, s1 = F[I(i + 1, j, k)] < 0; if (s0 === s1) continue;
    quad(vid[C(i, j - 1, k - 1)], vid[C(i, j, k - 1)], vid[C(i, j, k)], vid[C(i, j - 1, k)], s0);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 0; j < cy; j++) for (let i = 1; i < cx; i++) { // y edges
    const s0 = F[I(i, j, k)] < 0, s1 = F[I(i, j + 1, k)] < 0; if (s0 === s1) continue;
    quad(vid[C(i - 1, j, k - 1)], vid[C(i - 1, j, k)], vid[C(i, j, k)], vid[C(i, j, k - 1)], s0);
  }
  for (let k = 0; k < nz - 1; k++) for (let j = 1; j < cy; j++) for (let i = 1; i < cx; i++) { // z edges
    const s0 = F[I(i, j, k)] < 0, s1 = F[I(i, j, k + 1)] < 0; if (s0 === s1) continue;
    quad(vid[C(i - 1, j - 1, k)], vid[C(i, j - 1, k)], vid[C(i, j, k)], vid[C(i - 1, j, k)], s0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  // make winding agree with the field gradient
  const p = g.attributes.position, nr = g.attributes.normal, ix = g.index.array;
  const A = new V3(), B = new V3(), Cc = new V3(), N = new V3();
  for (let t = 0; t < ix.length; t += 3) {
    A.fromBufferAttribute(p, ix[t]); B.fromBufferAttribute(p, ix[t + 1]); Cc.fromBufferAttribute(p, ix[t + 2]);
    N.subVectors(B, A).cross(Cc.clone().sub(A));
    const gn = new V3().fromBufferAttribute(nr, ix[t]);
    if (N.dot(gn) < 0) { const tmp = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = tmp; }
  }
  g.computeBoundingSphere();
  return g;
}

// ---------------------------------------------------------------- the mammal template
function mammalLayout(M) {
  const { H, L, D, W } = M, arch = M.arch || 0, Hr = H * (1 + arch);
  const fS = 0.34 * L, fH = -0.36 * L, k = D * 0.16;
  const body = [
    ell(v3(0.12 * L, H - D * 0.5), [W, D * 0.5, 0.31 * L], k),                          // ribcage
    ell(v3(-0.1 * L, (H + Hr) / 2 - D * 0.53), [W * 0.88, D * 0.4, 0.27 * L], k),        // belly (tucked)
    ell(v3(fH + 0.02 * L, Hr - D * 0.37), [W * 0.86, D * 0.38, 0.2 * L], k),             // pelvis
    ell(v3(fH - 0.09 * L, Hr - D * 0.31), [W * 0.68, D * 0.3, 0.12 * L], k),             // croup / rump
    ell(v3(fS + 0.07 * L, H - D * 0.62), [W * 0.7, D * 0.33, 0.12 * L], k),              // brisket
    ell(v3(fS - 0.03 * L, H - D * 0.22), [W * 0.55, D * 0.25 * (M.crest || 1), 0.17 * L], k), // withers
  ];
  for (const s of [1, -1]) body.push(ell(v3(fS - 0.01 * L, H - D * 0.42, s * W * 0.6), [W * 0.36, D * 0.34, 0.11 * L], k * 0.8)); // shoulder blades
  if (M.hump) body.push(ell(v3(fS, H - D * 0.02), [W * 0.62, D * 0.28 * M.hump, 0.2 * L], k * 1.4));
  const nb = v3(fS + 0.04 * L, H - D * 0.3), A = M.neckA * Math.PI / 180;
  const T = v3(fS + 0.04 * L + M.neckL * Math.cos(A), H - D * 0.3 + M.neckL * Math.sin(A));
  const neck = cone(nb, T, M.neckR0, M.neckR1, k);
  const hl = M.headL, hh = M.headH, hw = M.headW, md = M.muzzleDrop || 0.3;
  const at = (df, du, ds = 0) => [T[0] + ds, T[1] + du, T[2] + df];
  const head = [
    ell(at(hl * 0.16, hh * 0.1), [hw, hh * 0.5, hl * 0.3], hh * 0.2),                      // skull
    ell(at(hl * 0.04, hh * 0.22), [hw * 0.88, hh * 0.42, hl * 0.22], hh * 0.2),            // cranium
    cone(at(hl * 0.34, hh * 0.04), at(hl, -hh * md), hh * 0.38, M.muzzleR, hh * 0.18),     // muzzle
    cone(at(hl * 0.12, -hh * 0.2), at(hl * 0.86, -hh * (md + 0.18)), hh * 0.27, M.muzzleR * 0.65, hh * 0.15), // jaw
  ];
  for (const s of [1, -1]) head.push(ell(at(hl * 0.2, -hh * 0.06, s * hw * 0.48), [hw * 0.5, hh * 0.33, hl * 0.16], hh * 0.15)); // cheeks
  for (const s of [1, -1]) head.push(ell(at(hl * 0.3, hh * 0.26, s * hw * 0.62), [hw * 0.32, hh * 0.16, hl * 0.12], hh * 0.12)); // brows
  if (M.fluffy) { // doodle face: topknot, cheek puffs and a rounded beard around the muzzle
    head.push(ell(at(hl * 0.08, hh * 0.42), [hw * 1.02, hh * 0.38, hl * 0.32], hh * 0.25));
    for (const sg of [1, -1]) head.push(ell(at(hl * 0.42, -hh * 0.08, sg * hw * 0.42), [hw * 0.5, hh * 0.36, hl * 0.3], hh * 0.22));
    head.push(ell(at(hl * 0.75, -hh * 0.24), [hw * 0.62, hh * 0.32, hl * 0.3], hh * 0.2));
  }
  if (M.neckWithHead) head.unshift(neck); else body.push(neck);
  // legs (left side; mirrored for the right)
  const legs = [];
  const foot = (fe, ft, r) => M.foot === 'hoof' ? [cone(fe, ft, r * 1.05, r * 1.35, r * 0.5)]
    : M.foot === 'plant' ? [ell([ft[0], r * 0.75, ft[2] + r * 1.1], [r * 1.35, r * 0.75, r * 2.6], r * 0.8)]
      : [ell([ft[0], r * 0.8, ft[2] + r * 0.7], [r * 1.45, r * 0.85, r * 2.0], r * 0.6)];
  const r = M.legR, sF = W * 0.58, sB = W * 0.62;
  {
    const sh = v3(fS, H - D * 0.45, sF), el = v3(fS - 0.035 * L, H - D * 0.98, sF), kn = v3(fS + 0.005 * L, H * 0.28, sF);
    const fe = v3(fS + 0.012 * L, Math.max(H * 0.065, r * 1.3), sF), ft = v3(fS + 0.03 * L, 0, sF);
    legs.push({ name: 'F', pivot: sh, prims: [
      ell(v3(fS, H - D * 0.62, sF), [W * 0.4, D * 0.36, 0.1 * L], D * 0.1),                // shoulder muscle
      cone(sh, el, D * 0.19, D * 0.13 * (M.legT || 1), D * 0.1),                           // upper arm
      cone(el, kn, D * 0.14 * (M.legT || 1), r * 1.25, r * 0.6),                           // forearm
      ell(kn, [r * 1.25, r * 1.4, r * 1.3], r * 0.5),                                        // knee (carpus)
      cone(kn, fe, r * 1.12, r, r * 0.4), ell(fe, [r * 1.3, r * 1.3, r * 1.4], r * 0.5),     // cannon + fetlock
      ...foot(fe, ft, r)] });
  }
  {
    const hp = v3(fH, Hr - D * 0.35, sB), st = v3(fH + 0.1 * L, H - D * 0.96, sB);
    const long = M.hind === 'long', plant = M.foot === 'plant';
    const ho = v3(fH - 0.085 * L, long ? H * 0.12 : plant ? H * 0.14 : H * 0.33, sB);
    const fe = v3(fH - (long ? -0.04 : 0.06) * L, Math.max(H * 0.065, r * 1.3), sB), ft = v3(fH - (long ? -0.12 : 0.04) * L, 0, sB);
    legs.push({ name: 'B', pivot: hp, prims: [
      ell([hp[0], (hp[1] + st[1]) / 2, (hp[2] * 0.55 + st[2] * 0.45)], [W * 0.46, D * 0.48, 0.16 * L], D * 0.12), // haunch / thigh
      cone(st, ho, D * 0.15 * (M.legT || 1), r * 1.3, r * 0.6),                             // gaskin
      ell(ho, [r * 1.3, r * 1.5, r * 1.6], r * 0.5),                                          // hock
      cone(ho, fe, r * 1.2, r, r * 0.4), ell(fe, [r * 1.3, r * 1.3, r * 1.4], r * 0.5),
      ...foot(fe, ft, r * (long ? 1.2 : 1))] });
  }
  // tail
  if (M.bell) head.push(ell(at(hl * 0.32, -hh * 0.95), [hw * 0.3, hh * 0.5, hl * 0.09], hh * 0.2));
  const tr = v3(-0.5 * L, Hr - D * 0.14);
  const tpts = M.tail.map(([df, du, rr]) => [[tr[0], tr[1] + du, tr[2] + df], rr]);
  const tail = [];
  for (let i = 0; i < tpts.length - 1; i++) tail.push(cone(tpts[i][0], tpts[i + 1][0], tpts[i][1], tpts[i + 1][1], tpts[i][1] * 0.6));
  if (tpts.length === 1) tail.push(ell(tpts[0][0], [tpts[0][1], tpts[0][1], tpts[0][1]], 0.01));
  if (M.paddle) { tail.length = 0; tail.push(cone(tr, [tr[0], tr[1] - 0.03, tr[2] - 0.08], 0.05, 0.035, 0.02), ell([tr[0], tr[1] - 0.05, tr[2] - 0.2], [W * 0.5, 0.022, 0.15], 0.03)); }
  return { body, head, legs, tail, tailPivot: tr, T, nb, at };
}

const MAMMALS = {
  deer: { H: 1.2, L: 1.2, D: 0.52, W: 0.19, neckL: 0.52, neckA: 58, neckR0: 0.17, neckR1: 0.085, headL: 0.42, headH: 0.17, headW: 0.085, muzzleR: 0.042, muzzleDrop: 0.35, legR: 0.026, foot: 'hoof', eyeR: 0.017, neckWithHead: true,
    tail: [[0, 0, 0.045], [-0.06, -0.06, 0.04], [-0.08, -0.14, 0.02]], ears: [0.19, 0.055, 1.05, 0.25], res: 0.015 },
  fox: { H: 0.38, L: 0.52, D: 0.19, W: 0.07, neckL: 0.14, neckA: 42, neckR0: 0.065, neckR1: 0.046, headL: 0.2, headH: 0.085, headW: 0.052, muzzleR: 0.011, muzzleDrop: 0.15, legR: 0.011, foot: 'paw', eyeR: 0.009,
    tail: [[0, 0, 0.035], [-0.1, -0.05, 0.06], [-0.24, -0.12, 0.07], [-0.38, -0.16, 0.055], [-0.45, -0.17, 0.02]], ears: [0.09, 0.037, 0.35, -0.1], res: 0.0055 },
  wolf: { H: 0.8, L: 1.0, D: 0.36, W: 0.12, neckL: 0.26, neckA: 35, neckR0: 0.13, neckR1: 0.09, headL: 0.33, headH: 0.15, headW: 0.085, muzzleR: 0.028, muzzleDrop: 0.2, legR: 0.022, foot: 'paw', eyeR: 0.014,
    tail: [[0, 0, 0.05], [-0.12, -0.12, 0.065], [-0.25, -0.3, 0.06], [-0.32, -0.42, 0.03]], ears: [0.1, 0.045, 0.3, -0.05], res: 0.011 },
  rabbit: { H: 0.17, L: 0.26, D: 0.15, W: 0.075, arch: 0.3, neckL: 0.045, neckA: 45, neckR0: 0.05, neckR1: 0.042, headL: 0.11, headH: 0.07, headW: 0.045, muzzleR: 0.022, muzzleDrop: 0.25, legR: 0.009, foot: 'paw', hind: 'long', eyeR: 0.011,
    tail: [[0, 0.01, 0.028]], ears: [0.11, 0.026, 0.2, 0.5], res: 0.0045 },
  boar: { H: 0.82, L: 1.1, D: 0.55, W: 0.24, arch: -0.06, crest: 1.5, neckL: 0.16, neckA: 12, neckR0: 0.25, neckR1: 0.2, headL: 0.5, headH: 0.28, headW: 0.13, muzzleR: 0.06, muzzleDrop: 0.55, legR: 0.03, foot: 'hoof', eyeR: 0.012,
    tail: [[0, 0, 0.025], [-0.05, -0.1, 0.018], [-0.06, -0.22, 0.012]], ears: [0.12, 0.05, 0.7, 0.1], res: 0.014 },
  bear: { H: 1.0, L: 1.45, D: 0.72, W: 0.36, hump: 1.0, arch: -0.05, neckL: 0.25, neckA: 12, neckR0: 0.3, neckR1: 0.2, headL: 0.42, headH: 0.27, headW: 0.17, muzzleR: 0.06, muzzleDrop: 0.3, legR: 0.075, legT: 1.3, foot: 'plant', eyeR: 0.014,
    tail: [[0, 0, 0.055], [-0.05, -0.04, 0.03]], ears: [0.08, 0.055, 0.5, -0.1], res: 0.017 },
  badger: { H: 0.28, L: 0.6, D: 0.24, W: 0.15, neckL: 0.07, neckA: 0, neckR0: 0.1, neckR1: 0.075, headL: 0.21, headH: 0.1, headW: 0.065, muzzleR: 0.017, muzzleDrop: 0.3, legR: 0.022, foot: 'paw', eyeR: 0.008,
    tail: [[0, 0, 0.03], [-0.06, -0.03, 0.022], [-0.1, -0.05, 0.01]], ears: [0.03, 0.025, 0.8, -0.2], res: 0.007 },
  squirrel: { H: 0.11, L: 0.15, D: 0.08, W: 0.038, arch: 0.3, neckL: 0.03, neckA: 50, neckR0: 0.028, neckR1: 0.024, headL: 0.07, headH: 0.045, headW: 0.028, muzzleR: 0.009, muzzleDrop: 0.2, legR: 0.005, foot: 'paw', hind: 'long', eyeR: 0.006,
    tail: [[0, 0, 0.018], [-0.05, 0.03, 0.035], [-0.07, 0.11, 0.042], [-0.04, 0.18, 0.038], [0, 0.21, 0.02]], ears: [0.03, 0.012, 0.2, 0.1], res: 0.0028 },
  // Cookie: a 25 lb (11 kg) cockapoo, ~38 cm at the shoulder, sturdy and curly
  // Cookie: 25 lb (11 kg) cockapoo modelled on her photo — leggy, light caramel curls, white paws & bib,
  // round fluffy head, long wavy ears, plumed tail curled over her back, dark collar
  cookie: { H: 0.41, L: 0.46, D: 0.2, W: 0.1, neckL: 0.13, neckA: 56, neckR0: 0.078, neckR1: 0.068, headL: 0.13, headH: 0.15, headW: 0.09, muzzleR: 0.04, muzzleDrop: 0.12, legR: 0.017, foot: 'paw', eyeR: 0.019, fluffy: true, noseColor: [0.3, 0.17, 0.13],
    tail: [[0, 0, 0.03], [-0.035, 0.07, 0.042], [-0.02, 0.15, 0.048], [0.03, 0.19, 0.044], [0.08, 0.18, 0.022]], ears: [0.16, 0.072, 2.8, 0.1], floppy: true, curl: 0.0025, res: 0.005 },
};

// coat colouring in terms of the template's own landmarks
function mammalColor(key, M, Ly) {
  const { H, D, L, W } = M, T = Ly.T;
  const belly = (u) => sm(H - D * 0.68, H - D * 0.9, u);
  const nearMuzzle = (q) => sm(T[2] + M.headL * 0.55, T[2] + M.headL * 0.9, q.z);
  return (q, n, part) => {
    const f = q.z, u = q.y, s = q.x;
    let c;
    switch (key) {
      case 'deer': c = [0.5, 0.32, 0.18];
        if (part === 'head') c = lerp3([0.55, 0.36, 0.21], [0.42, 0.3, 0.2], sm(T[1] - 0.5, T[1] - 0.02, u)); // neck keeps the coat colour, darkening towards the face
        if (part === 'body') { c = lerp3(c, [0.7, 0.6, 0.46], belly(u)); if (f < -0.36 * L && u > H - D * 0.45 && Math.abs(s) < W * 0.75) c = lerp3(c, [0.88, 0.78, 0.6], sm(-0.36 * L, -0.48 * L, f)); }
        if (part === 'leg') c = lerp3(c, [0.3, 0.23, 0.17], sm(H * 0.5, H * 0.15, u));
        if (part === 'tail') c = [0.86, 0.76, 0.6];
        if (part === 'head') c = lerp3(c, [0.15, 0.12, 0.1], nearMuzzle(q) * sm(T[1] - 0.02, T[1] - 0.09, u) * 0.6);
        break;
      case 'fox': case 'wolf': {
        const wolf = key === 'wolf';
        const base = wolf ? [0.55, 0.52, 0.47] : [0.84, 0.42, 0.14], light = wolf ? [0.86, 0.83, 0.76] : [0.95, 0.92, 0.87], dark = wolf ? [0.22, 0.2, 0.18] : [0.09, 0.07, 0.05];
        c = base;
        if (part === 'body') { if (wolf) c = lerp3(c, dark, sm(H - D * 0.25, H - D * 0.02, u) * 0.75); c = lerp3(c, light, belly(u) * (f > 0 ? 1 : 0.6)); if (f > 0.3 * L) c = lerp3(c, light, sm(H - D * 0.5, H - D * 0.8, u)); }
        if (part === 'head') c = lerp3(c, light, sm(T[1] - M.headH * 0.05, T[1] - M.headH * 0.3, u) * sm(T[2] + M.headL * 0.1, T[2] + M.headL * 0.3, f));
        if (part === 'leg') c = wolf ? lerp3(c, light, sm(H * 0.45, H * 0.15, u)) : lerp3(c, dark, sm(H * 0.5, H * 0.32, u));
        if (part === 'tail') c = lerp3(base, wolf ? dark : light, sm(-0.5 * L - 0.36, -0.5 * L - 0.43, f) + (wolf ? sm(-0.5 * L - 0.25, -0.5 * L - 0.33, f) : 0));
        break;
      }
      case 'rabbit': c = [0.53, 0.45, 0.36];
        if (part === 'body') c = lerp3(c, [0.88, 0.85, 0.78], belly(u));
        if (part === 'tail') c = [0.92, 0.9, 0.86];
        if (part === 'head') c = lerp3(c, [0.82, 0.78, 0.7], sm(T[1] - 0.01, T[1] - 0.04, u) * nearMuzzle(q));
        break;
      case 'boar': c = lerp3([0.2, 0.16, 0.12], [0.36, 0.3, 0.24], noise3(q.x * 30, q.y * 30, q.z * 30));
        if (part === 'head') c = lerp3(c, [0.12, 0.1, 0.08], nearMuzzle(q));
        if (part === 'leg') c = lerp3(c, [0.08, 0.07, 0.06], sm(H * 0.35, H * 0.1, u));
        break;
      case 'bear': c = lerp3([0.32, 0.2, 0.11], [0.46, 0.33, 0.19], Math.max(0, noise3(q.x * 7, q.y * 7, q.z * 7) - 0.3) * 2);
        if (part === 'body') c = lerp3(c, [0.55, 0.42, 0.27], sm(H - D * 0.1, H + D * 0.2, u) * 0.7);
        if (part === 'head') c = lerp3(c, [0.5, 0.38, 0.24], nearMuzzle(q));
        if (part === 'leg') c = lerp3(c, [0.15, 0.1, 0.06], sm(H * 0.5, H * 0.1, u));
        break;
      case 'badger': {
        const grey = [0.58, 0.56, 0.52], black = [0.06, 0.06, 0.06], white = [0.94, 0.94, 0.9];
        c = grey;
        if (part === 'body') c = lerp3(grey, black, belly(u));
        if (part === 'leg') c = black;
        if (part === 'head') { const ss = Math.abs(s) / M.headW; const stripe = sm(0.18, 0.3, ss) * sm(0.85, 0.65, ss) * sm(T[1] - M.headH * 0.3, T[1] - M.headH * 0.05, u); c = lerp3(white, black, Math.max(stripe, sm(T[1] - M.headH * 0.25, T[1] - M.headH * 0.5, u))); }
        break;
      }
      case 'squirrel': c = [0.7, 0.31, 0.1];
        if (part === 'body' || part === 'head') c = lerp3(c, [0.96, 0.92, 0.85], part === 'body' ? belly(u) : sm(T[1] - 0.005, T[1] - 0.02, u));
        if (part === 'tail') c = lerp3(c, [0.5, 0.22, 0.08], noise3(q.x * 60, q.y * 60, q.z * 60));
        break;
      case 'cookie': {
        // light caramel with paler curl tips; white socks and chest bib
        const curlT = noise3(q.x * 55, q.y * 55, q.z * 55);
        c = lerp3([0.9, 0.68, 0.48], [0.99, 0.85, 0.68], curlT);
        if (part === 'head') c = lerp3(c, [0.99, 0.89, 0.74], sm(T[2] + M.headL * 0.45, T[2] + M.headL * 0.8, q.z) * 0.85);
        if (part === 'ear') c = lerp3([0.8, 0.58, 0.38], [0.93, 0.74, 0.52], curlT);
        if (part === 'body' && f > 0.3 * L && u < H - D * 0.45 && Math.abs(s) < W * 0.55) c = lerp3(c, [0.96, 0.93, 0.87], sm(H - D * 0.45, H - D * 0.75, u) * 0.85);
        if (part === 'leg') c = lerp3(c, [0.96, 0.94, 0.89], sm(0.085, 0.05, u));
        if (part === 'tail') c = lerp3(c, [0.95, 0.8, 0.6], sm(0.1, 0.2, u - (H - D * 0.14)) * 0.5);
        return srgb(c);
      }
      default: c = mammalColor2(key, M, Ly, q, n, part) || [0.5, 0.4, 0.3];
    }
    // darker skin round the eyes and nostrils, hooves and pads
    if (part === 'head') {
      for (const sg of [1, -1]) { const e = Ly.at(M.headL * (M.fluffy ? 0.7 : 0.31), M.headH * (M.fluffy ? 0.16 : 0.2), sg * M.headW * (M.fluffy ? 0.5 : 0.8)); const d = Math.hypot(q.x - e[0], q.y - e[1], q.z - e[2]); c = lerp3(c, [0.08, 0.06, 0.05], sm(M.eyeR * (key === 'cookie' ? 1.5 : 2.4), M.eyeR * 1.1, d) * 0.85); }
      c = lerp3(c, [0.08, 0.06, 0.05], sm(T[2] + M.headL * 0.95, T[2] + M.headL * 1.03, q.z) * (key === 'cookie' ? 0 : key === 'fox' || key === 'wolf' ? 0.45 : 0.3));
    }
    if (part === 'leg' && u < M.legR * (M.foot === 'hoof' ? 2.5 : 1.0)) c = M.foot === 'hoof' ? [0.07, 0.06, 0.05] : lerp3(c, [0.12, 0.1, 0.09], 0.5);
    return srgb(mottle(c, q, 0.08, 18 / Math.max(0.2, H)));
  };
}

const MAMMAL_CACHE = {};
function buildMammal(key) {
  if (MAMMAL_CACHE[key]) return cloneMammal(MAMMAL_CACHE[key]);
  const M = MAMMALS[key], Ly = mammalLayout(M), colorOf = mammalColor(key, M, Ly);
  const h = M.res, info = SPECIES[key] || COOKIE;
  const mat = furMaterial(60 / Math.max(0.3, info.size));
  const curl = (geo) => {
    if (!M.curl) return geo;
    const p = geo.attributes.position, n = geo.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = M.curl * ((noise3(x * 70, y * 70, z * 70) - 0.5) * 2 + 0.5 * (noise3(x * 150 + 3, y * 150, z * 150) - 0.5));
      p.setXYZ(i, x + n.getX(i) * k, y + n.getY(i) * k, z + n.getZ(i) * k);
    }
    geo.computeVertexNormals(); return geo;
  };
  const mesh = (prims, part) => { const [mn, mx] = primBounds(prims, h * 2); return curl(surfaceNets(sdfOf(prims), mn, mx, h, (q, n) => colorOf(q, n, part))); };
  const root = new THREE.Group(); root.name = key;
  const body = new THREE.Mesh(mesh(Ly.body, 'body'), mat); body.name = 'body'; root.add(body);
  const hp = new V3(...(M.neckWithHead ? Ly.nb : Ly.T));
  const head = new THREE.Group(); head.name = 'head'; head.position.copy(hp); root.add(head);
  const addH = (geo, m) => { geo.translate(-hp.x, -hp.y, -hp.z); const me = new THREE.Mesh(geo, m); head.add(me); return me; };
  addH(mesh(Ly.head, 'head'), mat);
  const [eL, ew, tilt, back] = M.ears;
  for (const sg of [1, -1]) {
    const b = Ly.at(M.headL * 0.02, M.headH * 0.42, sg * M.headW * 0.58), base = new V3(...b);
    const d = new V3(Math.sin(tilt) * sg, Math.cos(tilt), -Math.sin(back)).normalize();
    const pts = [0, 0.35, 0.7, 1].map((t) => base.clone().addScaledVector(d, eL * t));
    const rad = M.floppy ? [[ew * 0.55, ew * 0.5], [ew * 0.95, ew * 0.6], [ew, ew * 0.55], [ew * 0.65, ew * 0.42]] : [[ew * 0.7, ew * 0.28], [ew, ew * 0.22], [ew * 0.7, ew * 0.16], [ew * 0.1, ew * 0.06]];
    const em = addH(curl(blobChain(pts, rad, new V3(1, 0, 0), (q, n) => colorOf(q, n, 'ear'), 12, 3)), mat); em.name = 'ear';
    { const pv = base.clone().sub(hp); em.geometry.translate(-pv.x, -pv.y, -pv.z); em.position.copy(pv); em.userData.s = sg; } // pivot at the ear base so it can flick
  }
  for (const sg of [1, -1]) { const e = new V3(...Ly.at(M.headL * (M.fluffy ? 0.7 : 0.31), M.headH * (M.fluffy ? 0.16 : 0.2), sg * M.headW * (M.fluffy ? 0.5 : 0.8))), er = M.eyeR * 1.2; addH(eyeGeo(e, er, sg), EYE_VMAT); addH(eyeGlint(e, er, sg), GLINT_MAT).castShadow = false; }
  addH(sphereGeo(new V3(...Ly.at(M.headL + M.muzzleR * (M.fluffy ? 0.95 : 0.25), -M.headH * (M.muzzleDrop || 0.3) + (M.fluffy ? M.muzzleR * 0.3 : 0))), M.muzzleR * (M.fluffy ? 0.5 : 0.78), M.noseColor ? srgb(M.noseColor) : [0.02, 0.018, 0.015], [1.15, 0.8, 0.7], 8, 5), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25 }));
  { // mouth: dark lip line running back from under the nose to each corner
    const md = M.muzzleDrop || 0.3, mr = M.muzzleR, f0 = M.fluffy ? 0.62 : 0.45;
    const mid = new V3(...Ly.at(M.headL + mr * f0, -M.headH * md - mr * (M.fluffy ? 0.72 : 0.8)));
    const lips = new Geo(), lr = Math.max(0.0018, mr * 0.11);
    for (const sg of [1, -1]) {
      const corner = new V3(...Ly.at(M.headL * (M.fluffy ? 0.66 : 0.62), -M.headH * (md + 0.12), sg * M.headW * (M.fluffy ? 0.42 : 0.38)));
      const bend = mid.clone().lerp(corner, 0.5).add(new V3(sg * mr * 0.25, -mr * 0.25, mr * 0.15));
      addTube(lips, [mid, bend, corner], [lr, lr, lr * 0.7], 5, 1, 1, null, () => [0.03, 0.022, 0.02]);
    }
    addH(lips.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 }));
    if (M.fluffy) { // Cookie's mouth is a little open: dark inside and the tip of a pink tongue
      addH(sphereGeo(mid.clone().add(new V3(0, -mr * 0.18, 0)), mr * 0.42, srgb([0.12, 0.05, 0.05]), [1.25, 0.55, 0.8]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }));
      addH(sphereGeo(mid.clone().add(new V3(0, -mr * 0.36, mr * 0.12)), mr * 0.3, srgb([0.86, 0.42, 0.46]), [1.1, 0.45, 1.0]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3 }));
    }
  }
  if (key === 'cookie') {
    const nb = new V3(...Ly.nb), T = new V3(...Ly.T), at = nb.clone().lerp(T, 0.55), dir = T.clone().sub(nb).normalize();
    const r0 = lerp(M.neckR0, M.neckR1, 0.55) + 0.012;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(r0, 0.007, 8, 32), new THREE.MeshStandardMaterial({ color: 0x1d2430, roughness: 0.45 }));
    collar.position.copy(at); collar.quaternion.setFromUnitVectors(new V3(0, 0, 1), dir); collar.name = 'collar'; root.add(collar);
    const tag = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.002, 16), new THREE.MeshStandardMaterial({ color: 0xd4b04a, metalness: 0.9, roughness: 0.25 }));
    tag.rotation.x = Math.PI / 2; tag.position.copy(at).add(new V3(0, -r0 - 0.012, 0.004)); root.add(tag);
  }
  if (key === 'deer') {
    const g = new Geo(), ac = (p) => srgb(lerp3([0.42, 0.32, 0.22], [0.92, 0.88, 0.78], sm(Ly.T[1] + 0.5, Ly.T[1] + 0.95, p.y)));
    for (const sg of [1, -1]) {
      const b0 = Ly.at(M.headL * 0.12, M.headH * 0.48, sg * M.headW * 0.4);
      const Q = (df, du, ds) => new V3(b0[0] + ds * sg, b0[1] + du, b0[2] + df);
      const beam = [Q(0, 0, 0), Q(-0.04, 0.16, 0.1), Q(-0.1, 0.36, 0.23), Q(-0.18, 0.58, 0.31), Q(-0.2, 0.78, 0.29), Q(-0.15, 0.94, 0.23)];
      addTube(g, beam, [0.035, 0.03, 0.026, 0.022, 0.018, 0.01], 8, 1, 1, null, ac);
      for (const [i, df, du, ds, Lt] of [[0, 0.25, 0.1, 0.02, 1], [1, 0.28, 0.12, 0, 0.9], [2, 0.22, 0.18, 0.02, 0.85], [4, 0.15, 0.2, -0.05, 0.6], [4, -0.05, 0.22, 0.08, 0.6]]) {
        const b = beam[i], d = new V3(ds * sg, du, df).normalize().multiplyScalar(0.28 * Lt);
        addTube(g, [b, b.clone().addScaledVector(d, 0.55), b.clone().add(d).add(new V3(0, 0.06 * Lt, 0))], [0.022, 0.016, 0.006], 6, 1, 1, null, ac);
      }
    }
    addH(g.build(), HORN_MAT);
  }
  mammalExtras(key, M, Ly, addH, root, mat);
  if (key === 'boar') {
    const g = new Geo();
    for (const sg of [1, -1]) { const b = new V3(...Ly.at(M.headL * 0.8, -M.headH * 0.42, sg * M.muzzleR * 0.9)); addTube(g, [b, b.clone().add(new V3(0.025 * sg, 0.04, 0.02)), b.clone().add(new V3(0.045 * sg, 0.08, 0.0))], [0.012, 0.009, 0.002], 6, 1, 1); }
    addH(g.build(), new THREE.MeshStandardMaterial({ color: 0xd8ceb0, roughness: 0.35 }));
  }
  // legs: sculpt the left one, mirror for the right
  for (const leg of Ly.legs) {
    const geo = mesh(leg.prims, 'leg');
    const pv = leg.pivot;
    geo.translate(-pv[0], -pv[1], -pv[2]);
    const mir = geo.clone(); mir.applyMatrix4(new THREE.Matrix4().makeScale(-1, 1, 1));
    const ix = mir.index.array; for (let t = 0; t < ix.length; t += 3) { const tmp = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = tmp; }
    for (const [g, sg, sfx] of [[geo, 1, 'L'], [mir, -1, 'R']]) {
      const grp = new THREE.Group(); grp.name = 'leg_' + leg.name + sfx; grp.position.set(pv[0] * sg, pv[1], pv[2]);
      grp.add(new THREE.Mesh(g, mat)); grp.userData = { front: leg.name === 'F', left: sg > 0 }; root.add(grp);
    }
  }
  if (Ly.tail.length) {
    const geo = mesh(Ly.tail, 'tail'), tp = Ly.tailPivot; geo.translate(-tp[0], -tp[1], -tp[2]);
    const g = new THREE.Group(); g.name = 'tail'; g.position.set(...tp); g.add(new THREE.Mesh(geo, mat)); root.add(g);
  }
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  MAMMAL_CACHE[key] = root;
  return cloneMammal(root);
}
function cloneMammal(src) {
  const root = src.clone(true);
  const legs = [];
  root.traverse((o) => { if (o.name.startsWith('leg_')) { o.userData = { ...o.userData }; legs.push(o); } });
  const ears = []; root.getObjectByName('head').children.forEach((o) => { if (o.name === 'ear') ears.push(o); });
  return { root, parts: { head: root.getObjectByName('head'), legs, tail: root.getObjectByName('tail'), body: root.getObjectByName('body'), ears } };
}
