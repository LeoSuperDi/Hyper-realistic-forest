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
  const m = (a, p) => ((a % p) + p) % p;
  const x0 = m(xi, px), x1 = m(xi + 1, px), y0 = m(yi, py), y1 = m(yi + 1, py);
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
const WORLD = 700, HALF = WORLD / 2, PLAY = HALF - 45;
const POND = { x: 70, z: -60, r: 30, level: 0 };
const pathZ = (x) => 22 * Math.sin(x * 0.011) + 9 * Math.sin(x * 0.029 + 1.3) + 3 * Math.sin(x * 0.07 + 0.4);
const pathDist = (x, z) => Math.abs(z - pathZ(x)) / Math.sqrt(1 + Math.pow(0.24 * Math.cos(x * 0.011) + 0.26 * Math.cos(x * 0.029 + 1.3), 2));
// broad valleys, ridges, rolling hills and knolls (the smooth base the trail follows)
const baseHeight = (x, z) => (fbm(x * 0.0035 + 10, z * 0.0035 - 3, 5) - 0.5) * 46 + (fbm(x * 0.011 + 3, z * 0.011 + 8, 4) - 0.5) * 14;
function rawHeight(x, z) {
  let h = baseHeight(x, z);
  // shallow gullies where water would run after rain
  h -= Math.pow(1 - Math.abs(2 * fbm(x * 0.007 - 20, z * 0.007 + 40, 3) - 1), 6) * 4.5;
  // banks, dips and mounds
  h += (fbm(x * 0.04, z * 0.04, 3) - 0.5) * 3.2;
  // mossy hummocks and root mounds underfoot
  h += Math.pow(vnoise(x * 0.22 + 7, z * 0.22 - 3), 3) * 0.9 + (vnoise(x * 0.5, z * 0.5) - 0.5) * 0.18;
  return h;
}
POND.level = rawHeight(POND.x, POND.z) - 0.8;
// distinct regions: rocky heather highlands, and an ancient mossy old-growth grove
const START = { x: -150, z: 0 }; START.z = pathZ(START.x);
const rocky = (x, z) => smoothstep(0.56, 0.68, fbm(x * 0.0042 + 77, z * 0.0042 - 31, 3)) * smoothstep(70, 140, Math.hypot(x - START.x, z - START.z)) * smoothstep(4, 14, pathDist(x, z));
const oldgrowth = (x, z) => smoothstep(0.56, 0.68, fbm(x * 0.0048 - 40, z * 0.0048 + 90, 3)) * (1 - rocky(x, z)) * smoothstep(50, 100, Math.hypot(x - START.x, z - START.z));
function height(x, z) {
  let h = rawHeight(x, z);
  const rk = rocky(x, z);
  if (rk > 0) h += rk * (5 + 7 * (1 - Math.abs(2 * fbm(x * 0.028 + 5, z * 0.028 - 9, 4) - 1)));
  const pd = pathDist(x, z);
  h = lerp(h, baseHeight(x, z) - 0.1, smoothstep(3, 0.6, pd) * 0.45); // a faint deer trail: only lightly worn
  const dp = Math.hypot(x - POND.x, z - POND.z);
  const t = clamp(dp / POND.r, 0, 1);
  const bowl = POND.level - 2.6 * (1 - t * t) + Math.max(0, dp - POND.r) * 0.12 + 0.12;
  h = lerp(h, bowl, smoothstep(POND.r + 16, POND.r - 2, dp));
  const e = Math.max(Math.abs(x), Math.abs(z));
  h += smoothstep(HALF - 80, HALF, e) * 34 * (0.6 + 0.8 * vnoise(x * 0.02, z * 0.02));
  return h;
}
function groundNormal(x, z) {
  const e = 0.6;
  return new V3(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize();
}
// forest density and biome (0 broadleaf .. 1 conifer)
const density = (x, z) => fbm(x * 0.012 + 40, z * 0.012 + 7, 3);
const biome = (x, z) => smoothstep(0.42, 0.62, fbm(x * 0.004 - 20, z * 0.004 + 50, 3));
const meadow = (x, z) => smoothstep(0.38, 0.28, density(x, z));

// GLSL twin of the functions the shaders need
const GLSL_WORLD = /* glsl */`
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise2(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.-2.*f);
  return mix(mix(hash12(i), hash12(i+vec2(1,0)), u.x), mix(hash12(i+vec2(0,1)), hash12(i+vec2(1,1)), u.x), u.y); }
float fbm2(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*vnoise2(p); p=p*2.03+vec2(17.3,-9.1); a*=.5;} return s/.9375; }
float pathZ(float x){ return 22.*sin(x*.011)+9.*sin(x*.029+1.3)+3.*sin(x*.07+.4); }
float pathDist(vec2 p){ float d = .24*cos(p.x*.011)+.26*cos(p.x*.029+1.3); return abs(p.y-pathZ(p.x))/sqrt(1.+d*d); }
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
