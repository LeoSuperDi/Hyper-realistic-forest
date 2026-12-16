// ============================================================================
//  Forest-floor detail: a dense layer of real 3D debris streamed in around the
//  player — curled fallen leaves, pebbles, mossy stones, twigs, fallen
//  branches, bark chips, pinecones, moss cushions, earthworms — plus surface
//  roots at the base of trees. Placement is deterministic (hashed grid) so it
//  never "pops" differently when you come back.
// ============================================================================

// ---- fast height/normal lookups from a pre-baked grid (matches the terrain mesh)
const HG = { n: 561, cell: WORLD / 560, data: null };
// Lattice helper for the baked maps: the ride only ever sees the pond valley up close, so out there (beyond
// SNAP_NEAR) the field is evaluated on every `S`th node only and bilinearly filled in between; near the pond
// every node is evaluated exactly as before. evalNode(i, j, out, o) writes the C channels of node (i, j) at out[o].
const SNAP_NEAR = 400;
function bakeLattice(N, S, nearFn, evalNode, C, out) {
  const idx = []; for (let i = 0; i < N; i += S) idx.push(i); if (idx[idx.length - 1] !== N - 1) idx.push(N - 1);
  const lo = new Int32Array(N), hi = new Int32Array(N), isL = new Uint8Array(N);
  for (let k = 0, i = 0; i < N; i++) { while (idx[k + 1] !== undefined && idx[k + 1] <= i) k++; lo[i] = idx[k]; hi[i] = idx[Math.min(k + (idx[k] === i ? 0 : 1), idx.length - 1)]; isL[i] = idx[k] === i ? 1 : 0; }
  for (const i of idx) for (const j of idx) evalNode(i, j, out, (i * N + j) * C);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    if (isL[i] && isL[j]) continue;
    const o = (i * N + j) * C;
    if (nearFn(i, j)) { evalNode(i, j, out, o); continue; }
    const i0 = lo[i], i1 = hi[i], j0 = lo[j], j1 = hi[j], v = i1 === i0 ? 0 : (i - i0) / (i1 - i0), u = j1 === j0 ? 0 : (j - j0) / (j1 - j0);
    const a = (i0 * N + j0) * C, b = (i0 * N + j1) * C, c = (i1 * N + j0) * C, d = (i1 * N + j1) * C;
    for (let k = 0; k < C; k++) out[o + k] = (out[a + k] * (1 - u) + out[b + k] * u) * (1 - v) + (out[c + k] * (1 - u) + out[d + k] * u) * v;
  }
}
function bakeHeightGrid() {
  HG.data = new Float32Array(HG.n * HG.n);
  const nearR2 = SNAP_NEAR * SNAP_NEAR;
  if (SNAP) bakeLattice(HG.n, 4, (i, j) => (-HALF + j * HG.cell - POND.x) ** 2 + (-HALF + i * HG.cell - POND.z) ** 2 < nearR2, (i, j, d, o) => { d[o] = height(-HALF + j * HG.cell, -HALF + i * HG.cell); }, 1, HG.data);
  else for (let i = 0; i < HG.n; i++) for (let j = 0; j < HG.n; j++) HG.data[i * HG.n + j] = height(-HALF + j * HG.cell, -HALF + i * HG.cell);
  HG.tex = new THREE.DataTexture(HG.data, HG.n, HG.n, THREE.RedFormat, THREE.FloatType);
  HG.tex.magFilter = HG.tex.minFilter = THREE.LinearFilter; HG.tex.needsUpdate = true;
}
function heightFast(x, z) {
  const fx = clamp((x + HALF) / HG.cell, 0, HG.n - 1.001), fz = clamp((z + HALF) / HG.cell, 0, HG.n - 1.001);
  const j = Math.floor(fx), i = Math.floor(fz), u = fx - j, v = fz - i, d = HG.data, n = HG.n;
  return (d[i * n + j] * (1 - u) + d[i * n + j + 1] * u) * (1 - v) + (d[(i + 1) * n + j] * (1 - u) + d[(i + 1) * n + j + 1] * u) * v;
}
function normalFast(x, z, out) {
  const e = 0.7;
  return out.set(heightFast(x - e, z) - heightFast(x + e, z), 2 * e, heightFast(x, z - e) - heightFast(x, z + e)).normalize();
}

// ---- world map texture: r = conifer biome, g = canopy density, b = meadow, a = moss
let worldMap;
const WM = {};
// cheap CPU lookup into the baked maps (nearest texel), 0..1
function wm(arr, N, x, z, ch) {
  const j = clamp(Math.floor((x + HALF) / WORLD * N), 0, N - 1), i = clamp(Math.floor((z + HALF) / WORLD * N), 0, N - 1);
  return arr[(i * N + j) * 4 + ch] / 255;
}
function bakeWorldMap() {
  const N = 384, d = new Uint8Array(N * N * 4), nearR2 = SNAP_NEAR * SNAP_NEAR;
  const tx = (j, N) => -HALF + (j + 0.5) / N * WORLD;
  const isNear = (N) => (i, j) => (tx(j, N) - POND.x) ** 2 + (tx(i, N) - POND.z) ** 2 < nearR2;
  const bake = (N, out, fn) => {
    const node = (i, j, o2, o) => fn(tx(j, N), tx(i, N), o2, o);
    if (SNAP) bakeLattice(N, 4, isNear(N), node, 4, out);
    else for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) node(i, j, out, (i * N + j) * 4);
  };
  bake(N, d, (x, z, d, o) => {
    d[o] = biome(x, z) * 255; d[o + 1] = density(x, z) * 255; d[o + 2] = meadow(x, z) * 255;
    d[o + 3] = smoothstep(0.5, 0.68, fbm(x * 0.05 + 13, z * 0.05 - 4, 3)) * 255;
  });
  worldMap = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); WM.a = d; WM.n = N;
  worldMap.magFilter = worldMap.minFilter = THREE.LinearFilter; worldMap.needsUpdate = true;
  const d2 = new Uint8Array(N * N * 4);
  bake(N, d2, (x, z, d2, o) => { d2[o] = rockyRaw(x, z) * 255; d2[o + 1] = oldgrowth(x, z) * 255; d2[o + 2] = marshW(x, z) * 255; d2[o + 3] = alpine(x, z) * 255; });
  worldMap2 = new THREE.DataTexture(d2, N, N, THREE.RGBAFormat);
  const M3 = 512, d3 = new Uint8Array(M3 * M3 * 4);
  bake(M3, d3, (x, z, d3, o) => {
    const r = riverNear(x, z);
    if (r) { d3[o] = smoothstep(r.q.w + 5, r.q.w, r.d) * 255; d3[o + 1] = smoothstep(r.q.w + 2, r.q.w * 0.8, r.d) * 255; }
    const wa = waterAt(x, z); if (wa > -Infinity) d3[o + 2] = smoothstep(1.2, -0.2, heightFast(x, z) - wa) * 255;
    d3[o + 3] = 255;
  });
  worldMap3 = new THREE.DataTexture(d3, M3, M3, THREE.RGBAFormat); WM.c = d3; WM.cn = M3; WM.b = d2;
  worldMap3.magFilter = worldMap3.minFilter = THREE.LinearFilter; worldMap3.needsUpdate = true;
  worldMap2.magFilter = worldMap2.minFilter = THREE.LinearFilter; worldMap2.needsUpdate = true;
}
let worldMap2, worldMap3;
const mossAt = (x, z) => smoothstep(0.5, 0.68, fbm(x * 0.05 + 13, z * 0.05 - 4, 3));

// ---- distance fade so the streamed ring never shows an edge
function fadePatch(mat, R, key) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.uniforms.uCS = U.clutterScale;
    sh.vertexShader = 'uniform float uCS;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      { vec3 ipf = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        transformed *= smoothstep(${R.toFixed(1)} * uCS, ${(R * 0.72).toFixed(1)} * uCS, length(ipf.xz - cameraPosition.xz)); }
      #endif`);
  };
  mat.customProgramCacheKey = () => 'fade' + key;
  return mat;
}

// ---------------------------------------------------------------- clutter geometry
function leafClusterGeo(seed, n = 9) {
  const g = new Geo(), rng = mulberry32(seed);
  const pal = [[0.4, 0.3, 0.21], [0.47, 0.36, 0.25], [0.33, 0.25, 0.18], [0.52, 0.42, 0.3], [0.26, 0.2, 0.15], [0.44, 0.38, 0.29], [0.36, 0.31, 0.24], [0.3, 0.28, 0.22]];
  for (let k = 0; k < n; k++) {
    const cx = (rng() - 0.5) * 0.7, cz = (rng() - 0.5) * 0.7, rot = rng() * TAU;
    const L = 0.07 + rng() * 0.09, W = L * (0.3 + rng() * 0.22), curl = 0.2 + rng() * 0.6, lift = rng() * 0.012;
    const base = srgb(pal[Math.floor(rng() * pal.length)]).map((c) => c * (0.7 + rng() * 0.5));
    const cs = Math.cos(rot), sn = Math.sin(rot), rows = [];
    const lobed = rng() < 0.4;
    for (let r = 0; r <= 5; r++) {
      const t = r / 5;
      let w = W * Math.pow(Math.sin(Math.PI * Math.min(t * 1.05, 1)), 0.75);
      if (lobed) w *= 0.8 + 0.25 * Math.sin(t * Math.PI * 7);
      const row = [];
      for (const s of [-1, 0, 1]) {
        const lx = s * w, lz = (t - 0.5) * L;
        const y = lift + curl * (lx * lx) * 12 + 0.25 * curl * Math.pow(Math.max(0, t - 0.6), 2) * L * 3 + 0.002 * k;
        const p = new V3(cx + lx * cs - lz * sn, y, cz + lx * sn + lz * cs);
        const shade = s === 0 ? 0.75 : 1.0;
        row.push(g.v(p, new V3(-s * curl * 0.5, 1, 0).normalize(), 0, 0, base.map((c) => c * shade)));
      }
      rows.push(row);
    }
    for (let r = 0; r < 5; r++) for (let c = 0; c < 2; c++) g.quad(rows[r][c], rows[r][c + 1], rows[r + 1][c + 1], rows[r + 1][c]);
  }
  return g.build();
}
function pebbleGeo(seed) {
  const geo = new THREE.IcosahedronGeometry(1, 1), p = geo.attributes.position, cols = [];
  for (let i = 0; i < p.count; i++) {
    const v = new V3().fromBufferAttribute(p, i);
    v.multiplyScalar(1 + 0.18 * (noise3(v.x * 2 + seed, v.y * 2, v.z * 2) - 0.5) * 2); v.y *= 0.55; v.x *= 1.25;
    p.setXYZ(i, v.x, v.y, v.z);
    const k = 0.5 + 0.35 * noise3(v.x * 4, v.y * 4 + seed, v.z * 4);
    cols.push(...srgb([k * 0.55, k * 0.5, k * 0.44]));
  }
  geo.computeVertexNormals(); geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  return geo;
}
function stickGeo(seed, fork) {
  const g = new Geo(), rng = mulberry32(seed);
  const col = (p) => srgb([0.32 + 0.1 * vnoise(p.x * 40, p.z * 40), 0.24, 0.17]);
  const pts = []; for (let i = 0; i <= 6; i++) pts.push(new V3(i / 6 - 0.5, 0.012 + Math.sin(i * 1.3 + seed) * 0.01, Math.sin(i * 0.9 + seed) * 0.04));
  addTube(g, pts, pts.map((_, i) => [0.016 * (1 - i / 9), 0.016 * (1 - i / 9)]), 5, 1, 1, null, col);
  if (fork) {
    const b = pts[3], d = new V3(0.5, 0.06, rng() < 0.5 ? 0.6 : -0.6).normalize();
    addTube(g, [b, b.clone().addScaledVector(d, 0.15), b.clone().addScaledVector(d, 0.3)], [0.008, 0.006, 0.003], 4, 1, 1, null, col);
  }
  return g.build();
}
function branchGeo(seed) {
  const g = new Geo(), rng = mulberry32(seed);
  const col = (p, n) => { const m = clamp((n.y - 0.3) * 2 + (vnoise(p.x * 3, p.z * 3) - 0.5), 0, 1); return srgb(lerp3([0.34, 0.27, 0.2], [0.28, 0.36, 0.12], m)); };
  const pts = []; for (let i = 0; i <= 8; i++) pts.push(new V3(i / 8 * 2.2 - 1.1, 0.04 + Math.sin(i * 0.8 + seed) * 0.03, Math.sin(i * 0.6 + seed) * 0.15));
  addTube(g, pts, pts.map((_, i) => 0.045 * (1 - i / 11)), 7, 2, 0.5, null, col);
  for (let k = 0; k < 4; k++) {
    const b = pts[2 + k], d = new V3(0.6, (rng() - 0.3) * 0.6, (k % 2 ? 1 : -1) * (0.5 + rng() * 0.5)).normalize(), L = 0.3 + rng() * 0.5;
    addTube(g, [b, b.clone().addScaledVector(d, L * 0.5), b.clone().addScaledVector(d, L).add(new V3(0, -0.05, 0))], [0.018, 0.012, 0.005], 5, 1, 0.5, null, col);
  }
  return g.build();
}
function mossGeo(seed) {
  const geo = new THREE.IcosahedronGeometry(1, 3), p = geo.attributes.position, cols = [];
  for (let i = 0; i < p.count; i++) {
    const v = new V3().fromBufferAttribute(p, i);
    const bump = 1 + 0.3 * (noise3(v.x * 3 + seed, v.y * 3, v.z * 3) - 0.5) * 2 + 0.12 * (noise3(v.x * 14, v.y * 14, v.z * 14) - 0.5) * 2;
    v.multiplyScalar(bump); v.y = Math.max(v.y, -0.1) * 0.6; v.x *= 1.25;
    p.setXYZ(i, v.x, v.y, v.z);
    const t = noise3(v.x * 9, v.y * 9 + seed, v.z * 9);
    cols.push(...srgb(lerp3([0.1, 0.16, 0.03], [0.34, 0.44, 0.1], t * (0.5 + v.y * 1.5))));
  }
  geo.computeVertexNormals(); geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  return geo;
}
function coneGeo() {
  const geo = new THREE.IcosahedronGeometry(1, 3), p = geo.attributes.position, cols = [];
  for (let i = 0; i < p.count; i++) {
    const v = new V3().fromBufferAttribute(p, i);
    const a = Math.atan2(v.z, v.x), sc = 1 + 0.3 * Math.max(0, Math.sin(a * 6 + v.y * 9)) * (1 - Math.abs(v.y));
    v.x *= 0.38 * sc; v.z *= 0.38 * sc; v.y *= 0.95;
    p.setXYZ(i, v.y, v.x + 0.36, v.z); // lie on its side
    const k = 0.75 + 0.25 * Math.sin(a * 6 + v.y * 9);
    cols.push(...srgb([0.42 * k, 0.27 * k, 0.15 * k]));
  }
  geo.computeVertexNormals(); geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  geo.scale(0.045, 0.045, 0.045);
  return geo;
}
function chipGeo() {
  const geo = new THREE.BoxGeometry(1, 0.12, 0.45, 3, 1, 2), p = geo.attributes.position, cols = [];
  for (let i = 0; i < p.count; i++) {
    const v = new V3().fromBufferAttribute(p, i);
    v.y += 0.06 + (noise3(v.x * 3, v.z * 3, 1) - 0.5) * 0.08; v.z *= 1 - Math.abs(v.x) * 0.5;
    p.setXYZ(i, v.x, v.y, v.z);
    cols.push(...srgb(v.y > 0.08 ? [0.5, 0.36, 0.22] : [0.26, 0.2, 0.15]));
  }
  geo.computeVertexNormals(); geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  geo.scale(0.08, 0.08, 0.08);
  return geo;
}
function wormGeo() {
  const g = new Geo(), pts = [];
  for (let i = 0; i <= 10; i++) pts.push(new V3(i / 10 * 0.13 - 0.065, 0.004, Math.sin(i * 0.9) * 0.012));
  addTube(g, pts, pts.map((_, i) => 0.0035 * Math.sin(Math.PI * (0.15 + 0.7 * i / 10))), 6, 1, 1, null, (p) => srgb([0.62 + 0.1 * Math.sin(p.x * 400), 0.36, 0.33]));
  return g.build();
}
function rootsGeo(seed, trunkR) {
  const g = new Geo(), rng = mulberry32(seed);
  const n = 5 + Math.floor(rng() * 3);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + (rng() - 0.5) * 0.6, L = 1.2 + rng() * 1.6, dir = new V3(Math.cos(a), 0, Math.sin(a));
    const pts = [], rad = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6, side = new V3(-dir.z, 0, dir.x).multiplyScalar(Math.sin(t * 4 + k) * 0.15 * t);
      pts.push(dir.clone().multiplyScalar(trunkR * 0.7 + L * t).add(side).add(new V3(0, 0.22 * (1 - t) - 0.12 * t * t, 0)));
      rad.push(Math.max(0.01, trunkR * 0.32 * Math.pow(1 - t, 1.3)));
    }
    addTube(g, pts, rad, 6, 1, 0.5, null, (p, nn) => { const m = clamp((nn.y - 0.4) * 2.5, 0, 1) * (vnoise(p.x * 3 + k, p.z * 3) > 0.45 ? 1 : 0.3); return srgb(lerp3([0.85, 0.8, 0.75], [0.45, 0.55, 0.2], m)); });
  }
  return g.build();
}

// ---------------------------------------------------------------- streaming clutter
const CLUTTER = { types: [], last: new V3(1e9, 0, 1e9) };
function makeClutter() {
  const std = (rough = 0.85, side = THREE.FrontSide) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, side });
  const T = (name, geo, mat, o) => {
    const cap = o.cap;
    fadePatch(mat, o.R, name);
    const im = new THREE.InstancedMesh(geo, mat, cap);
    im.count = 0; im.frustumCulled = false; im.castShadow = !!o.shadow; im.receiveShadow = true; im.matrixAutoUpdate = false;
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
    scene.add(im);
    const shells = [];
    if (o.pile) for (let i = 1; i <= 6; i++) {
      const L = i / 6, sm2 = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
      sm2.onBeforeCompile = (sh) => {
        sh.vertexShader = 'varying vec3 vSP;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          vSP = position; transformed += objectNormal * ${(o.pile * L).toFixed(4)};`);
        sh.fragmentShader = 'varying vec3 vSP;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
          { vec3 q = vSP * 34.0; vec3 c = floor(q); vec3 f = fract(q) - 0.5; float h = fract(sin(dot(c, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
            if (h < ${(L * 0.85).toFixed(3)} || length(f) > ${(0.6 * (1 - L * 0.6)).toFixed(3)}) discard;
            diffuseColor.rgb *= ${(0.6 + 0.6 * L).toFixed(2)} * vec3(0.95, 1.05, 0.8); }`);
      };
      sm2.customProgramCacheKey = () => 'pile' + name + i;
      fadePatch(sm2, o.R, 'pile' + name + i);
      const sim = new THREE.InstancedMesh(geo, sm2, cap);
      sim.instanceMatrix = im.instanceMatrix; sim.instanceColor = im.instanceColor;
      sim.count = 0; sim.frustumCulled = false; sim.receiveShadow = true; sim.matrixAutoUpdate = false;
      scene.add(sim); shells.push(sim);
    }
    CLUTTER.types.push(Object.assign({ name, im, shells, salt: CLUTTER.types.length * 7919 + 13 }, o));
  };
  // prob(x, z, ctx) -> 0..1 ; ctx has path, pond, dens, conifer, meadow, moss
  T('leaves', leafClusterGeo(3), std(0.8, THREE.DoubleSide), { R: 24, cell: 0.85, cap: 3200, s: [0.8, 1.3], flat: true,
    prob: (c) => 0.95 * (1 - c.meadow * 0.55) * (1 - c.conifer * 0.75) * (1 - c.rocky * 0.9) * (c.path < 0.6 ? 0.55 : 1) * (c.pond < 3 ? 0.2 : 1) });
  T('leaves2', leafClusterGeo(11, 7), std(0.8, THREE.DoubleSide), { R: 24, cell: 1.1, cap: 2000, s: [0.8, 1.2], flat: true,
    prob: (c) => 0.8 * (1 - c.meadow * 0.5) * (1 - c.rocky * 0.9) * (c.path < 0.5 ? 0.6 : 1) * (c.pond < 3 ? 0.2 : 1) });
  T('pebbles', pebbleGeo(1), std(0.75), { R: 20, cell: 0.6, cap: 3000, s: [0.018, 0.06], color: [0.55, 1.0],
    prob: (c) => 0.12 + c.rocky * 0.7 + (c.path < 1.6 ? 0.55 : 0) + (c.pond < 4 && c.pond > -1 ? 0.6 : 0) });
  T('stones', makeRock(77, 1, 0.6, 3), stonePatch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), TEX, 1.6, 0.05), { R: 40, cell: 3.2, cap: 700, s: [0.08, 0.32], shadow: true, sink: 0.35, tilt: 0.3,
    prob: (c) => 0.22 + c.rocky * 0.75 + (c.path < 2.5 ? 0.15 : 0) + (c.pond < 5 ? 0.3 : 0) });
  T('sticks', stickGeo(5, false), std(0.9), { R: 28, cell: 1.5, cap: 1500, s: [0.35, 0.95], aniso: true, color: [0.8, 1.2],
    prob: (c) => (0.25 + c.dens * 0.4 + c.og * 0.2 - (c.path < 1 ? 0.2 : 0)) * (1 - c.rocky * 0.8) });
  T('forks', stickGeo(9, true), std(0.9), { R: 28, cell: 2.4, cap: 700, s: [0.5, 1.1], aniso: true, color: [0.8, 1.2],
    prob: (c) => 0.15 + c.dens * 0.35 });
  T('branches', branchGeo(4), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), { R: 50, cell: 7, cap: 300, s: [0.8, 1.5], shadow: true,
    prob: (c) => (c.path < 2.5 ? 0 : 0.3 * c.dens + 0.05 + c.og * 0.3) * (1 - c.rocky * 0.7) });
  T('moss', mossGeo(2), std(1.0), { R: 32, cell: 1.6, cap: 1500, s: [0.12, 0.45], pile: 0.06, color: [0.8, 1.2],
    prob: (c) => c.moss * 0.85 + (c.pond < 6 && c.pond > 0 ? 0.3 : 0) });
  T('cones', coneGeo(), std(0.8), { R: 18, cell: 0.9, cap: 1600, s: [0.8, 1.3], color: [0.8, 1.15],
    prob: (c) => c.conifer * 0.55 * (c.path < 1 ? 0.3 : 1) });
  T('chips', chipGeo(), std(0.85), { R: 18, cell: 1.6, cap: 900, s: [0.7, 1.6], color: [0.8, 1.2],
    prob: (c) => 0.1 + c.dens * 0.15 });
  T('worms', wormGeo(), std(0.25), { R: 9, cell: 2.5, cap: 120, s: [0.8, 1.3],
    prob: (c) => (c.path < 1.6 ? 0.18 : 0.03) + (c.pond < 5 && c.pond > 0 ? 0.25 : 0) });
}
const _cm = new THREE.Matrix4(), _cq = new THREE.Quaternion(), _cqy = new THREE.Quaternion(), _cs = new V3(), _cpos = new V3(), _cn = new V3(), _cup = new V3(0, 1, 0), _ccol = new THREE.Color(), _ctl = new V3(), _cctx = {};
// Rebuilt in row slices spread over several frames into back buffers that are swapped in per type when complete,
// so crossing the 2.5 m threshold never costs one big hitch. A far jump / quality change rebuilds at once.
function updateClutter(p) {
  let job = CLUTTER.job;
  if (!job) {
    const dd = Math.hypot(p.x - CLUTTER.last.x, p.z - CLUTTER.last.z);
    if (dd < 2.5) return;
    CLUTTER.last.copy(p);
    job = CLUTTER.job = { px: p.x, pz: p.z, ti: 0, i: null, c: 0, sync: dd > 40 };
  }
  const t0 = performance.now(), px = job.px, pz = job.pz, ctx = _cctx, m = _cm, q = _cq, qy = _cqy, s = _cs, pos = _cpos, n = _cn, up = _cup, col = _ccol;
  while (job.ti < CLUTTER.types.length) {
    const T = CLUTTER.types[job.ti];
    if (!T.mbuf) { T.mbuf = new Float32Array(T.im.instanceMatrix.array.length); T.cbuf = new Float32Array(T.im.instanceColor.array.length); }
    const arr = T.mbuf, carr = T.cbuf;
    const R = T.R * U.clutterScale.value, C = T.cell;
    if (job.i === null) { job.i = Math.floor((px - R) / C); job.c = 0; }
    const i1 = Math.ceil((px + R) / C), j0 = Math.floor((pz - R) / C), j1 = Math.ceil((pz + R) / C);
    let c = job.c;
    while (job.i <= i1 && c < T.cap) {
      const i = job.i++;
      for (let j = j0; j <= j1 && c < T.cap; j++) {
        const h1 = hash2(i + T.salt, j), h2 = hash2(j - T.salt, i + 3), h3 = hash2(i * 3 + T.salt, j * 5 - 1), h4 = hash2(i - 11, j + T.salt * 2);
        const x = (i + h1) * C, z = (j + h2) * C;
        if ((x - px) ** 2 + (z - pz) ** 2 > R * R) continue;
        ctx.path = pathDist(x, z);
        const wet = wm(WM.c, WM.cn, x, z, 2), bankR = wm(WM.c, WM.cn, x, z, 0);
        if (wet > 0.85 || x > 345) continue;             // underwater / the Cinderlands
        ctx.pond = wet > 0.25 ? 2 : 9;                   // a shore
        ctx.dens = wm(WM.a, WM.n, x, z, 1); ctx.conifer = wm(WM.a, WM.n, x, z, 0); ctx.meadow = wm(WM.a, WM.n, x, z, 2);
        ctx.rocky = Math.max(wm(WM.b, WM.n, x, z, 0), wm(WM.b, WM.n, x, z, 3) * 0.8, bankR * 0.6); ctx.og = wm(WM.b, WM.n, x, z, 1);
        ctx.moss = Math.max(wm(WM.a, WM.n, x, z, 3), ctx.og * 0.7, wm(WM.b, WM.n, x, z, 2) * 0.6);
        const y = heightFast(x, z);
        if (y > 100) continue;                           // snowfields
        if (h3 > T.prob(ctx)) continue;
        normalFast(x, z, n);
        if (T.tilt) n.lerp(_ctl.set(h1 - 0.5, 1, h2 - 0.5).normalize(), T.tilt);
        q.setFromUnitVectors(up, n); qy.setFromAxisAngle(up, h4 * TAU); q.multiply(qy);
        const sc = lerp(T.s[0], T.s[1], h3 * 0.5 + h1 * 0.5);
        if (T.aniso) s.set(sc, 0.6 + sc * 0.6, 0.6 + sc * 0.6); else s.set(sc, sc * (T.flat ? 1 : 0.8 + h2 * 0.4), sc);
        pos.set(x, y - (T.sink ? sc * T.sink : 0.005), z);
        m.compose(pos, q, s); m.toArray(arr, c * 16);
        const k = T.color ? lerp(T.color[0], T.color[1], h2) : 1;
        col.setRGB(k, k, k); col.toArray(carr, c * 3);
        c++;
      }
      if (!job.sync && performance.now() - t0 > 1.2) { job.c = c; return; }
    }
    // this type is complete: swap the back buffers in
    const im = T.im, ma = im.instanceMatrix, ca = im.instanceColor, om = ma.array, oc = ca.array;
    ma.array = arr; ca.array = carr; T.mbuf = om; T.cbuf = oc;
    im.count = c;
    for (const a of [ma, ca]) { a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(16, c * (a === ma ? 16 : 3))); a.needsUpdate = true; }
    for (const sh of T.shells) sh.count = c;
    job.ti++; job.i = null;
    if (!job.sync && performance.now() - t0 > 1.2) return;
  }
  CLUTTER.job = null;
}
