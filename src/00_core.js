// ============================================================================
//  WHISPERWOOD — a procedural first-person forest. Everything you see (terrain,
//  bark, leaves, trees, animals, binoculars, the field notebook) is generated
//  in this file at load time. Only three.js is fetched.
// ============================================================================
import * as THREE from 'three';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const $ = (id) => document.getElementById(id);

// ---------------------------------------------------------------- random & noise
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash2(x, y) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, oct = 5) {
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += a * vnoise(x * f + i * 17.3, y * f - i * 9.1); n += a; a *= 0.5; f *= 2.03; }
  return s / n;
}
// periodic (tileable) noise for textures: lattice wraps every px/py cells
function pnoise(x, y, px, py) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  let x0 = xi % px, y0 = yi % py; if (x0 < 0) x0 += px; if (y0 < 0) y0 += py;
  let x1 = x0 + 1, y1 = y0 + 1; if (x1 >= px) x1 -= px; if (y1 >= py) y1 -= py;
  const a = hash2(x0, y0), b = hash2(x1, y0), c = hash2(x0, y1), d = hash2(x1, y1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function pfbm(u, v, px, py, oct = 5, seed = 0) {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * pnoise(u * px + seed * 31.7, v * py + seed * 17.1, px, py); n += a; a *= 0.5; px *= 2; py *= 2;
  }
  return s / n;
}
function noise3(x, y, z) { return (vnoise(x + z * 1.7, y - z * 2.3) + vnoise(y * 1.3 - z, x + z * 0.7)) * 0.5; }

// ---------------------------------------------------------------- the world
// A 1 km valley: woodland and meadows in the west where you wake, spruce forest
// rising to the Greyhorn Peaks in the north, heather highlands in the north-west,
// a river that falls into Kingfisher Gorge and runs south into Glassmere Lake,
// Mistfen Marsh in the south-west, and the Elder Grove at the heart.
const NEWMAP = true;   // Ghost Lens: Ashvale, a small enclosed valley instead of the old wilderness
const WORLD = 1000, HALF = WORLD / 2, PLAY = HALF - 45;
const START = { x: -330, z: 20 };
const POND = { x: -150, z: 140, r: 26, level: 0 };
const LAKE = NEWMAP ? { x: 9000, z: 9000, r: 1, level: 0 } : { x: 190, z: 305, r: 118, level: 0 };
const MARSH = NEWMAP ? { x: 9000, z: -9000, r: 190, level: 0 } : { x: -240, z: 300, r: 190, level: 0 };
const pathZ = (x) => 30 * Math.sin(x * 0.007) + 12 * Math.sin(x * 0.021 + 1.3) + 4 * Math.sin(x * 0.06 + 0.4);
const pathDist = (x, z) => Math.abs(z - pathZ(x)) / Math.sqrt(1 + Math.pow(0.21 * Math.cos(x * 0.007) + 0.252 * Math.cos(x * 0.021 + 1.3) + 0.24 * Math.cos(x * 0.06 + 0.4), 2));
// domain-warped region coordinates so borders wander naturally
// (single-entry memo: alpine/conifer/marshW/rocky are usually asked about the same point back to back; callers only destructure the result)
let _wx = NaN, _wz = NaN, _wr = null;
const warp = (x, z) => { if (x === _wx && z === _wz) return _wr; _wx = x; _wz = z; return (_wr = [x + (fbm(x * 0.004 + 3, z * 0.004 - 7, 3) - 0.5) * 140, z + (fbm(x * 0.004 - 11, z * 0.004 + 5, 3) - 0.5) * 140]); };
const alpine = (x, z) => { const [, wz] = warp(x, z); return smoothstep(-250, -350, wz); };
const conifer = (x, z) => { const [, wz] = warp(x, z); return smoothstep(-40, -150, wz); };
const marshW = (x, z) => { const [wx, wz] = warp(x, z); return smoothstep(MARSH.r, MARSH.r * 0.55, Math.hypot(wx - MARSH.x, wz - MARSH.z)); };
const elder = (x, z) => smoothstep(125, 70, Math.hypot(x - 60, z - 60));
const startClear = (x, z) => smoothstep(16, 9, Math.hypot(x - START.x, z - START.z));
// broad valleys, ridges, rolling hills and knolls; the land climbs toward the northern peaks
const baseHeight = (x, z) => (fbm(x * 0.0032 + 10, z * 0.0032 - 3, 5) - 0.5) * 44 + (fbm(x * 0.011 + 3, z * 0.011 + 8, 4) - 0.5) * 13 - z * 0.035;
function detailHeight(x, z) {
  let h = -Math.pow(1 - Math.abs(2 * fbm(x * 0.007 - 20, z * 0.007 + 40, 3) - 1), 6) * 4.5; // gullies
  h += (fbm(x * 0.04, z * 0.04, 3) - 0.5) * 3.2;                                          // banks, dips, mounds
  h += Math.pow(vnoise(x * 0.22 + 7, z * 0.22 - 3), 3) * 0.9 + (vnoise(x * 0.5, z * 0.5) - 0.5) * 0.18; // hummocks
  return h;
}
const rawHeight = (x, z) => baseHeight(x, z) + detailHeight(x, z);
const rockyRaw = (x, z) => { const [wx, wz] = warp(x, z); return smoothstep(170, 90, Math.hypot(wx + 270, wz + 170)) * (1 - alpine(x, z)); };
const rocky = (x, z) => rockyRaw(x, z) * smoothstep(4, 14, pathDist(x, z));
const oldgrowth = (x, z) => elder(x, z) * (1 - rocky(x, z));

// caves: a tunnel of capsules ending in a chamber; the hill above is part of the land
const CAVES = [
  { name: 'Hollow Hill', x: -232, z: -118, ang: -2.2, len: 42, room: 9.5, hill: 18 },
  { name: 'Behind the Falls', fall: true, len: 30, room: 8, hill: 0 },
];
const SINKHOLES = [{ x: 120, z: -60, r: 9, d: 12 }, { x: -60, z: 240, r: 7, d: 9 }, { x: -380, z: -210, r: 8, d: 11 }].map((q) => (NEWMAP ? { ...q, x: q.x + 9000 } : q));

// the river: from snowmelt in the peaks, over the falls, through the gorge, into the lake
const RIVER = { pts: [], grid: new Map(), fall: null };
const RIVER_CTRL = [[330, -470], [300, -385], [278, -300], [268, -232], [252, -172], [236, -112], [242, -30], [270, 42], [262, 120], [232, 190], [206, 238]];

// the line where Ashvale's ridges start to climb, by angle round the pond
const valleyRim = (a) => 250 + 30 * Math.sin(a * 3 + 1) + 22 * Math.sin(a * 5 + 4);
// Ashvale: low rolling hills round the pond, a ring of ridges that shuts the valley in, nothing beyond
function valleyHeight(x, z) {
  const dx = x - POND.x, dz = z - POND.z, d = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
  const hills = (fbm(x * 0.006 + 20, z * 0.006 - 9, 4) - 0.5) * 16 + (fbm(x * 0.021 - 5, z * 0.021 + 13, 3) - 0.5) * 3.2;
  const rim = valleyRim(a);
  const wall = smoothstep(rim - 40, rim + 90, d) * (46 + 34 * fbm(x * 0.01 + 7, z * 0.01 + 2, 3)) + smoothstep(rim + 90, rim + 400, d) * 140;
  return 4 + hills * smoothstep(0, 60, d) * 0.9 + wall + (1 - smoothstep(0, 80, d)) * 1.5;
}
function landHeight(x, z) {
  if (NEWMAP) return valleyHeight(x, z);
  // everything except water carving (used to work out where water can sit)
  let h = rawHeight(x, z);
  const al = alpine(x, z);
  if (al > 0) h += al * (38 + 120 * Math.pow(1 - Math.abs(2 * fbm(x * 0.0045 + 50, z * 0.0045 - 20, 5) - 1), 1.6) * smoothstep(-260, -470, z));
  const rk = rockyRaw(x, z);
  if (rk > 0) h += rk * (6 + 9 * (1 - Math.abs(2 * fbm(x * 0.028 + 5, z * 0.028 - 9, 4) - 1)));
  // wake-up knoll with a view over the valley
  h += 15 * smoothstep(95, 0, Math.hypot(x - START.x, z - START.z));
  for (const c of CAVES) if (c.hill) h += c.hill * smoothstep(42, 6, Math.hypot(x - (c.x + Math.cos(c.ang) * 26), z - (c.z + Math.sin(c.ang) * 26)));
  const pd = pathDist(x, z);
  h = lerp(h, baseHeight(x, z) - 0.1 + (al + rk) * 8, smoothstep(3, 0.6, pd) * 0.45 * (1 - al));
  const e = Math.max(Math.abs(x), Math.abs(z));
  h += smoothstep(HALF - 90, HALF, e) * 40 * (0.6 + 0.8 * vnoise(x * 0.02, z * 0.02));
  return h;
}
function buildRiver() {
  const curve = new THREE.CatmullRomCurve3(RIVER_CTRL.map(([x, z]) => new V3(x + (NEWMAP ? 9000 : 0), 0, z)), false, 'centripetal');   // Ashvale: the river runs far outside the valley
  const total = curve.getLength(), n = Math.ceil(total / 2);
  let run = Infinity, fallS = null;
  const fp = new V3(252, 0, -172);
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = curve.getPointAt(t), s = t * total;
    if (fallS === null && p.distanceTo(fp) < 2.5) fallS = s;
    run = Math.min(run, landHeight(p.x, p.z) - 1.4);
    RIVER.pts.push({ x: p.x, z: p.z, s, L: run, w: 3.2 + 4.2 * t });
  }
  // the falls: a sheer 15 m drop, then a gorge below
  for (const q of RIVER.pts) if (q.s > fallS) q.L = Math.min(q.L, RIVER.pts.find((r) => r.s >= fallS).L - 15 * smoothstep(fallS, fallS + 3, q.s) - (q.s - fallS) * 0.012);
  // monotonic again after the drop
  for (let i = 1; i < RIVER.pts.length; i++) RIVER.pts[i].L = Math.min(RIVER.pts[i].L, RIVER.pts[i - 1].L - 0.002);
  RIVER.fallS = fallS; RIVER.total = total;
  const f = RIVER.pts.find((r) => r.s >= fallS);
  RIVER.fall = { x: f.x, z: f.z, top: f.L, bottom: f.L - 15 };
  for (const [i, q] of RIVER.pts.entries()) { const k = rvKey(Math.floor(q.x / 24), Math.floor(q.z / 24)); if (!RIVER.grid.has(k)) RIVER.grid.set(k, []); RIVER.grid.get(k).push(i); }
  LAKE.level = RIVER.pts[RIVER.pts.length - 1].L - 0.15;
  MARSH.level = landHeight(MARSH.x, MARSH.z) - 0.6;
  POND.level = landHeight(POND.x, POND.z) - 0.8;
  // cave behind the falls: starts at the plunge pool, runs into the cliff upstream
  const cf = CAVES[1], up = RIVER.pts.find((r) => r.s >= fallS - 6);
  const dx = up.x - f.x, dz = up.z - f.z, dl = Math.hypot(dx, dz);
  cf.x = f.x + dz / dl * 7 - dx / dl * 2; cf.z = f.z - dx / dl * 7 - dz / dl * 2; cf.ang = Math.atan2(dz, dx) + 0.5;
  for (const c of CAVES) buildCaveShape(c);
}
// nearest river sample: {d, q, i}
const rvKey = (cx, cz) => (cx + 4096) * 8192 + (cz + 4096);
const _rvOut = { d: 0, q: null, i: 0 };   // shared result: every caller reads it straight away (no allocation in height())
function riverNear(x, z) {
  let best = -1, bd = 1e9;
  const cx = Math.floor(x / 24), cz = Math.floor(z / 24), pts = RIVER.pts;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const l = RIVER.grid.get(rvKey(cx + i, cz + j)); if (!l) continue;
    for (let n = 0; n < l.length; n++) { const k = l[n], q = pts[k], dx = q.x - x, dz = q.z - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; best = k; } }
  }
  if (best < 0) return null;
  _rvOut.d = Math.sqrt(bd); _rvOut.q = pts[best]; _rvOut.i = best; return _rvOut;
}
const gorge = (x, z) => { const r = riverNear(x, z); return r && r.q.s > RIVER.fallS - 4 && r.q.s < RIVER.total * 0.78 ? smoothstep(60, 20, r.d) : 0; };

function buildCaveShape(c) {
  const fy = (x, z) => landHeight(x, z);
  const dir = new V3(Math.cos(c.ang), 0, Math.sin(c.ang));
  const e = new V3(c.x, 0, c.z);
  e.y = c.fall ? RIVER.fall.bottom + 0.4 : fy(c.x, c.z) - 0.4;
  const R = 3.3;
  c.segs = [];
  let p = e.clone().add(new V3(0, 2.3, 0)).addScaledVector(dir, -4);
  const steps = 4;
  for (let k = 1; k <= steps; k++) {
    const q = e.clone().addScaledVector(dir, (c.len * k) / steps).add(new V3(Math.sin(k * 1.9) * 4, 2.3 - k * 0.8, Math.cos(k * 1.3) * 3));
    c.segs.push({ a: p.clone(), b: q.clone(), r: R * (1 + 0.15 * Math.sin(k)) });
    p = q;
  }
  c.room = { c: p.clone().add(new V3(0, c.room * 0.35, 0)).addScaledVector(dir, c.room * 0.6), r: c.room };
  c.entrance = e;
}
// signed distance to the open air inside any cave (negative = inside)
function caveSDF(x, y, z) {
  let d = 1e9;
  for (const c of CAVES) {
    if (!c.segs) continue;
    for (const s of c.segs) d = smin(d, sdRoundCone(x, y, z, [s.a.x, s.a.y, s.a.z], [s.b.x, s.b.y, s.b.z], s.r, s.r), 2.0);
    d = smin(d, Math.hypot(x - c.room.c.x, (y - c.room.c.y) * 1.5, z - c.room.c.z) - c.room.r, 3.0);
  }
  return d;
}

function height(x, z) {
  let h = landHeight(x, z);
  // marsh: flat wet ground with pools
  const mw = marshW(x, z);
  if (mw > 0) h = lerp(h, MARSH.level + 0.35 + (fbm(x * 0.05 + 4, z * 0.05, 3) - 0.5) * 1.8 + 1.2 * smoothstep(16, 7, Math.hypot(x - MARSH.x, z - MARSH.z)), mw); // + a little island
  // the woodland pond
  const dp = Math.hypot(x - POND.x, z - POND.z), tp = clamp(dp / POND.r, 0, 1);
  h = lerp(h, POND.level - 2.4 * (1 - tp * tp) + Math.max(0, dp - POND.r) * 0.12 + 0.12, smoothstep(POND.r + 16, POND.r - 2, dp));
  // the lake
  const dl = Math.hypot(x - LAKE.x, z - LAKE.z), tl = clamp(dl / LAKE.r, 0, 1);
  const lakeBed = LAKE.level - 7 * (1 - tl * tl) + Math.max(0, dl - LAKE.r) * 0.1 + 0.1;
  h = lerp(h, Math.min(h, lakeBed), smoothstep(LAKE.r + 40, LAKE.r - 4, dl));
  // river channel; steep cliffs in the gorge
  if (RIVER.pts.length) {
    const r = riverNear(x, z);
    if (r && r.d < 70) {
      const q = r.q, w = q.w, inGorge = q.s > RIVER.fallS - 2 && q.s < RIVER.total * 0.78;
      const bed = q.L - 1.1 - 0.5 * w / 7;
      let target;
      if (r.d < w) target = bed + (r.d / w) ** 2 * (q.L - bed + 0.5);
      else target = q.L + 0.5 + (r.d - w) * (inGorge ? 2.4 : 0.32) + (inGorge ? Math.max(0, r.d - w - 22) * -2.0 : 0);
      // where the land falls away beside the river, a natural bank holds the water in its channel
      const lv = inGorge ? 0 : smoothstep(LAKE.r - 6, LAKE.r + 14, dl);
      if (lv > 0 && r.d > w * 0.85 && r.d < w + 14) h = Math.max(h, lerp(h, q.L + 0.4 - Math.max(0, r.d - w - 1.5) * 0.45, lv));
      h = Math.min(h, target);
    }
  }
  // sinkholes: sheer-sided pits
  for (const s of SINKHOLES) {
    const d = Math.hypot(x - s.x, z - s.z);
    if (d < s.r + 6) { const floor = landHeight(s.x, s.z) - s.d; h = Math.min(h, d < s.r ? floor + (d / s.r) ** 4 * 1.5 : floor + 1.5 + (d - s.r) * 5); }
  }
  return h;
}
function groundNormal(x, z) {
  const e = 0.6;
  return new V3(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize();
}
// forest density and biome (0 broadleaf .. 1 conifer)
const density = (x, z) => fbm(x * 0.012 + 40, z * 0.012 + 7, 3);
const biome = (x, z) => conifer(x, z);
const meadow = (x, z) => Math.max(smoothstep(0.38, 0.28, density(x, z)) * (1 - conifer(x, z) * 0.7), smoothstep(120, 60, Math.hypot(x - START.x, z - START.z)) * 0.8) * (1 - marshW(x, z));
const REGIONS = [
  ['The Mistfen', (x, z) => marshW(x, z) > 0.55],
  ['Glassmere', (x, z) => Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 25],
  ['Silverfall Vale', (x, z) => gorge(x, z) > 0.5],
  ['Frostgap Pass', (x, z) => alpine(x, z) > 0.55],
  ['Highwatch Heights', (x, z) => rockyRaw(x, z) > 0.5],
  ['The Old Wood', (x, z) => elder(x, z) > 0.55],
  ['Pinewatch', (x, z) => conifer(x, z) > 0.6],
  ['Greenhollow', (x, z) => Math.hypot(x - START.x, z - START.z) < 130],
  ['The Long Road', () => true],
];
// Ashvale: the valley's own places, named as you ride into them
const nearSite = (k, r) => (x, z) => { const q = Sites.S && Sites.S[k]; return !!q && Math.hypot(x - q.p.x, z - q.p.z) < r; };
const REGIONS_NEW = [
  ['Marrow House', nearSite('house', 42)],
  ['Hollow Rest', nearSite('grave', 40)],
  ['The Deep Hollow', nearSite('cave', 44)],
  ['Orchard Pond', (x, z) => Math.hypot(x - POND.x, z - POND.z) < POND.r + 46],
  ['Ashvale', () => true],
];
const regionAt = (x, z) => (NEWMAP ? REGIONS_NEW : REGIONS).find(([, f]) => f(x, z))[0];
// surface level of any water here (or -Infinity)
function waterAt(x, z) {
  let w = -Infinity;
  const r = riverNear(x, z); if (r && r.d < r.q.w + 1.2 && !(r.i > RIVER.endI)) w = r.q.L;
  for (const B of STILL) if (stillAt(B, x, z)) w = Math.max(w, B.level);
  return w;
}
// still water only fills the basin it belongs to (not every low spot inside a circle)
const STILL = [POND, LAKE, MARSH];
function buildStillWater() {
  for (const [B, R, flood] of [[POND, POND.r + 14, true], [LAKE, LAKE.r + 48, true], [MARSH, MARSH.r + 30, false]]) {
    const st = 2, n = Math.ceil((2 * R) / st) + 1, x0 = B.x - R, z0 = B.z - R;
    const wet = new Uint8Array(n * n), fill = new Uint8Array(n * n), m = new Uint8Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = x0 + i * st, z = z0 + j * st;
      if (Math.hypot(x - B.x, z - B.z) > R) continue;
      if (height(x, z) < B.level + 0.02 && (flood || marshW(x, z) > 0.12)) wet[j * n + i] = 1;
    }
    if (flood) { // connected to the middle of the basin
      const c = Math.floor(n / 2), stack = [];
      let best = -1, bd = 1e9;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (wet[j * n + i]) { const d = (i - c) ** 2 + (j - c) ** 2; if (d < bd) { bd = d; best = j * n + i; } }
      if (best >= 0) { fill[best] = 1; stack.push(best); }
      while (stack.length) {
        const k = stack.pop(), i = k % n, j = (k - i) / n;
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= n || b >= n) continue;
          const q = b * n + a; if (wet[q] && !fill[q]) { fill[q] = 1; stack.push(q); }
        }
      }
    } else fill.set(wet);
    // grow one cell so the surface tucks under the shoreline
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      let f = 0; for (let dj = -1; dj <= 1 && !f; dj++) for (let di = -1; di <= 1; di++) { const a = i + di, b = j + dj; if (a >= 0 && b >= 0 && a < n && b < n && fill[b * n + a]) { f = 1; break; } }
      m[j * n + i] = f;
    }
    B.mask = { n, st, x0, z0, m };
  }
  // where the river opens into the lake (its surface ends there)
  const P = RIVER.pts; RIVER.endI = P.length - 1;
  for (let i = 1; i < P.length - 1; i++) {
    const q = P[i], a = P[i - 1], b = P[i + 1];
    let dx = b.x - a.x, dz = b.z - a.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const w = q.w + 0.8;
    if (stillAt(LAKE, q.x, q.z) && stillAt(LAKE, q.x - dz * w, q.z + dx * w) && stillAt(LAKE, q.x + dz * w, q.z - dx * w)) { RIVER.endI = i; break; }
  }
}
function stillAt(B, x, z) {
  const M = B.mask; if (!M) return false;
  const i = Math.round((x - M.x0) / M.st), j = Math.round((z - M.z0) / M.st);
  return i >= 0 && j >= 0 && i < M.n && j < M.n && M.m[j * M.n + i] === 1;
}
const wetAt = (x, z, m = 0.3) => { const w = waterAt(x, z); return w !== -Infinity && height(x, z) < w + m; }; // no water here: skip the (costly) height()

// GLSL twin of the functions the shaders need
const GLSL_WORLD = /* glsl */`
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise2(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.-2.*f);
  return mix(mix(hash12(i), hash12(i+vec2(1,0)), u.x), mix(hash12(i+vec2(0,1)), hash12(i+vec2(1,1)), u.x), u.y); }
float fbm2(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*vnoise2(p); p=p*2.03+vec2(17.3,-9.1); a*=.5;} return s/.9375; }
float pathZ(float x){ return 30.*sin(x*.007)+12.*sin(x*.021+1.3)+4.*sin(x*.06+.4); }
float pathDist(vec2 p){ float d = .21*cos(p.x*.007)+.252*cos(p.x*.021+1.3)+.24*cos(p.x*.06+.4); return abs(p.y-pathZ(p.x))/sqrt(1.+d*d); }
`;

// ---------------------------------------------------------------- light & mood
// Late-afternoon sun low in the west, slanting through the canopy.
const SUN_DIR = new V3(-0.5, 0.74, -0.46).normalize();
const SUN_COLOR = new THREE.Color(1.0, 0.84, 0.62);
const SKY_ZENITH = new THREE.Color(0.22, 0.38, 0.62);
const SKY_HORIZON = new THREE.Color(0.86, 0.78, 0.66);
const FOG_COLOR = new THREE.Color(0.56, 0.6, 0.58);
const vstr = (v) => `vec3(${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)})`;
const cstr = (c) => `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`;

const progress = (msg) => new Promise((r) => { $('loadmsg').textContent = msg; requestAnimationFrame(() => setTimeout(r, 0)); });
