// ============================================================================
//  Fauna: smooth spline "blob chain" bodies with painted coats, articulated
//  legs/head/tail, and a little behaviour brain per species.
//  Spec coordinates are (f forward, u up, s side) in metres; animals face +Z.
// ============================================================================
const P3 = (f, u, s = 0) => new V3(s, u, f);

const SPECIES = {
  deer: { name: 'Red Deer', latin: 'Cervus elaphus', count: 7, walk: 1.3, run: 9, wary: 55, gait: 'walk', stride: 1.6, size: 1.6, rarity: 2,
    habitat: 'Open woodland edges and glades; grazes at dawn and dusk.', diet: 'Grasses, shoots, bark, acorns.',
    notes: ['Stags carry antlers that are shed and regrown every year.', 'Listen for the roar in autumn rut.', 'Pale rump patch flashes as a warning when fleeing.'] },
  fox: { name: 'Red Fox', latin: 'Vulpes vulpes', count: 4, walk: 1.2, run: 8, wary: 40, gait: 'walk', stride: 0.55, size: 0.6, rarity: 2,
    habitat: 'Everywhere: forest, field margins, even towns.', diet: 'Voles, rabbits, beetles, berries.',
    notes: ['Pounces on prey hidden under leaves.', 'White tail tip — the "tag".', 'Solitary hunter, mostly crepuscular.'] },
  wolf: { name: 'Grey Wolf', latin: 'Canis lupus', count: 3, walk: 1.5, run: 10, wary: 70, gait: 'walk', stride: 1.0, size: 1.0, rarity: 4,
    habitat: 'Large undisturbed forests; packs range widely.', diet: 'Deer, boar, carrion.',
    notes: ['Rarely seen — far more wary of people than we are of them.', 'Travels in single file through snow and along trails.', 'Long legs, narrow chest, straight tail.'] },
  rabbit: { name: 'European Rabbit', latin: 'Oryctolagus cuniculus', count: 10, walk: 0.8, run: 6.5, wary: 22, gait: 'hop', stride: 0.3, size: 0.3, rarity: 1,
    habitat: 'Grassy clearings near cover; lives in warrens.', diet: 'Grasses, herbs, bark in winter.',
    notes: ['Thumps hind feet to warn others.', 'White scut flashes when it bolts.', 'Grazes close to its burrow.'] },
  boar: { name: 'Wild Boar', latin: 'Sus scrofa', count: 5, walk: 1.0, run: 7.5, wary: 35, gait: 'walk', stride: 0.6, size: 0.9, rarity: 2,
    habitat: 'Dense mixed woodland with wallows and mud.', diet: 'Roots, acorns, fungi, worms — omnivore.',
    notes: ['Turns over the forest floor rooting for food.', 'Males grow upturned tusks.', 'Bristly dark coat, wedge-shaped head.'] },
  bear: { name: 'Brown Bear', latin: 'Ursus arctos', count: 1, walk: 1.1, run: 7, wary: 20, gait: 'walk', stride: 0.9, size: 1.6, rarity: 5,
    habitat: 'Remote old-growth conifer forest.', diet: 'Berries, roots, insects, fish, carrion.',
    notes: ['Shoulder hump is pure digging muscle.', 'Keep your distance — never approach.', 'Walks on the whole sole of its feet.'] },
  badger: { name: 'European Badger', latin: 'Meles meles', count: 3, walk: 0.8, run: 3.5, wary: 18, gait: 'walk', stride: 0.3, size: 0.4, rarity: 3,
    habitat: 'Woodland with soft soil for its sett.', diet: 'Earthworms (lots of them), grubs, bulbs.',
    notes: ['Black-and-white striped face is unmistakable.', 'Lives in family groups in a sett.', 'Mainly nocturnal — lucky sighting.'] },
  squirrel: { name: 'Red Squirrel', latin: 'Sciurus vulgaris', count: 8, walk: 1.0, run: 5, wary: 16, gait: 'hop', stride: 0.2, size: 0.25, rarity: 2,
    habitat: 'Conifer and mixed woods; dreys high in the canopy.', diet: 'Pine and spruce seeds, hazelnuts, fungi.',
    notes: ['Ear tufts grow longer in winter.', 'Escapes up the nearest trunk.', 'Buries food caches and forgets some — planting trees.'] },
  hedgehog: { name: 'European Hedgehog', latin: 'Erinaceus europaeus', count: 4, walk: 0.35, run: 0.6, wary: 5, gait: 'walk', stride: 0.08, size: 0.25, rarity: 3,
    habitat: 'Leaf litter, hedges, woodland edges.', diet: 'Beetles, caterpillars, worms, slugs.',
    notes: ['About 6000 spines.', 'Rolls into a ball when threatened.', 'Snuffles loudly while foraging.'] },
  owl: { name: 'Tawny Owl', latin: 'Strix aluco', count: 3, walk: 0, run: 9, wary: 9, gait: 'perch', stride: 0, size: 0.4, rarity: 3,
    habitat: 'Mature woodland with old hollow trees.', diet: 'Mice, voles, small birds, frogs.',
    notes: ['The classic "twit-twoo" is a duet of two owls.', 'Can turn its head 270°.', 'Silent flight on fringed feathers.'] },
};

// ---------------------------------------------------------------- body builder
function blobChain(pts, radii, side, colFn, segs = 20, sub = 6) {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const n = pts.length, M = (n - 1) * sub;
  const g = new Geo();
  const rings = [];
  const ringAt = (p, t, rx, ry) => {
    const nn = side.clone().sub(t.clone().multiplyScalar(side.dot(t)));
    if (nn.lengthSq() < 1e-6) nn.set(0, 0, 1).sub(t.clone().multiplyScalar(t.z));
    nn.normalize();
    const b = new V3().crossVectors(t, nn).normalize();
    const ring = [];
    for (let k = 0; k < segs; k++) {
      const a = (k / segs) * TAU, dir = nn.clone().multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a));
      const q = p.clone().addScaledVector(nn, Math.cos(a) * rx).addScaledVector(b, Math.sin(a) * ry);
      ring.push(g.v(q, dir, 0, 0, colFn(q, dir)));
    }
    return ring;
  };
  const rAt = (u) => {
    const x = u * (n - 1), i = Math.min(Math.floor(x), n - 2), f = x - i, s = f * f * (3 - 2 * f);
    return [lerp(radii[i][0], radii[i + 1][0], s), lerp(radii[i][1], radii[i + 1][1], s)];
  };
  // start cap
  const t0 = curve.getTangentAt(0), p0 = curve.getPointAt(0), r0 = radii[0];
  for (let c = 3; c >= 1; c--) { const th = (c / 4) * Math.PI / 2; rings.push(ringAt(p0.clone().addScaledVector(t0, -Math.sin(th) * Math.min(r0[0], r0[1]) * 0.8), t0, r0[0] * Math.cos(th), r0[1] * Math.cos(th))); }
  for (let i = 0; i <= M; i++) {
    const u = i / M, p = curve.getPointAt(u), t = curve.getTangentAt(u), [rx, ry] = rAt(u);
    rings.push(ringAt(p, t, rx, ry));
  }
  const t1 = curve.getTangentAt(1), p1 = curve.getPointAt(1), r1 = radii[n - 1];
  for (let c = 1; c <= 3; c++) { const th = (c / 4) * Math.PI / 2; rings.push(ringAt(p1.clone().addScaledVector(t1, Math.sin(th) * Math.min(r1[0], r1[1]) * 0.8), t1, r1[0] * Math.cos(th), r1[1] * Math.cos(th))); }
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < segs; k++) {
    const k2 = (k + 1) % segs; g.quad(rings[i][k], rings[i + 1][k], rings[i + 1][k2], rings[i][k2]);
  }
  const pa = g.v(p0.clone().addScaledVector(t0, -Math.min(r0[0], r0[1]) * 0.8), t0.clone().negate(), 0, 0, colFn(p0, t0.clone().negate()));
  const pb = g.v(p1.clone().addScaledVector(t1, Math.min(r1[0], r1[1]) * 0.8), t1, 0, 0, colFn(p1, t1));
  const first = rings[0], last = rings[rings.length - 1];
  for (let k = 0; k < segs; k++) { const k2 = (k + 1) % segs; g.tri(pa, first[k], first[k2]); g.tri(pb, last[k2], last[k]); }
  const geo = g.build(true);
  return geo;
}
function sphereGeo(c, r, col, sq = [1, 1, 1], ws = 12, hs = 8) {
  const geo = new THREE.SphereGeometry(r, ws, hs);
  geo.scale(...sq); geo.translate(c.x, c.y, c.z);
  const cols = []; for (let i = 0; i < geo.attributes.position.count; i++) cols.push(...col);
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  return geo;
}
const lerp3 = (a, b, t) => { t = clamp(t, 0, 1); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; };
const mottle = (c, q, amt, f) => { const k = 1 + amt * (noise3(q.x * f, q.y * f, q.z * f) - 0.5) * 2; return c.map((x) => x * k); };
const srgb = (c) => c.map((x) => Math.pow(x, 2.2)); // author colours in sRGB, store linear

function furMaterial(scale) {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.88, sheen: 0.9, sheenRoughness: 0.55, sheenColor: new THREE.Color(0.5, 0.45, 0.38) });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec3 vLP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLP = position;');
    sh.fragmentShader = 'varying vec3 vLP;\n' + GLSL_WORLD + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 q = vLP * ${scale.toFixed(1)};
        float fur = vnoise2(q.xy * vec2(1.0, 6.0) + q.z * 3.1) * 0.5 + vnoise2(q.zy * vec2(1.0, 6.0) + q.x * 2.3) * 0.5;
        diffuseColor.rgb *= 0.78 + 0.44 * fur; }`);
  };
  m.customProgramCacheKey = () => 'fur' + scale;
  m.userData.isFur = true;
  return m;
}
const EYE_MAT = new THREE.MeshStandardMaterial({ color: 0x0b0604, roughness: 0.03, metalness: 0.15, envMapIntensity: 2.5 });
const EYE_VMAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.03, metalness: 0.15, envMapIntensity: 2.5 });
const GLINT_MAT = new THREE.MeshBasicMaterial({ color: 0xfff6e4, fog: false });
// a tiny catch-light on the upper front of the eye (sg = which side of the head): makes photos feel alive
function eyeGlint(c, r, sg) { return sphereGeo(new V3(c.x + sg * r * 0.5, c.y + r * 0.55, c.z + r * 0.62), r * 0.34, [1, 1, 1], [1, 1, 1], 6, 4); }
// the eye itself: dark pupil, a warm amber-brown iris ring, dark sclera/rim — reads at a distance far better than a black bead
function eyeGeo(c, r, sg) {
  const g = sphereGeo(c, r, [0, 0, 0]), p = g.attributes.position, col = g.attributes.color, ax = new V3(sg * 0.72, 0.12, 0.68).normalize();
  const pup = srgb([0.015, 0.01, 0.008]), iris = srgb([0.34, 0.19, 0.07]), rim = srgb([0.05, 0.035, 0.03]);
  for (let i = 0; i < p.count; i++) {
    const d = new V3(p.getX(i) - c.x, p.getY(i) - c.y, p.getZ(i) - c.z).normalize().dot(ax);
    const k = d > 0.9 ? pup : d > 0.5 ? lerp3(iris, pup, sm(0.66, 0.9, d)) : lerp3(rim, iris, sm(0.3, 0.55, d));
    col.setXYZ(i, k[0], k[1], k[2]);
  }
  return g;
}
const HORN_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });

function buildQuadruped(key, spec) {
  const info = SPECIES[key] || COOKIE;
  const furScale = 60 / Math.max(0.3, info.size);
  const mat = furMaterial(furScale);
  const root = new THREE.Group();
  const col = (part) => (q, n) => srgb(spec.color(q.z, q.x, q.y, part, n, q));
  const curl = (geo) => {
    if (!spec.curl) return geo;
    const p = geo.attributes.position, n = geo.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = spec.curl * ((noise3(x * 70, y * 70, z * 70) - 0.5) * 2 + 0.5 * (noise3(x * 150 + 3, y * 150, z * 150) - 0.5));
      p.setXYZ(i, x + n.getX(i) * k, y + n.getY(i) * k, z + n.getZ(i) * k);
    }
    geo.computeVertexNormals(); return geo;
  };
  const chainGeo = (arr, part, side = new V3(1, 0, 0)) => curl(blobChain(arr.map((a) => P3(a[0], a[1], a[4] || 0)), arr.map((a) => [a[2], a[3]]), side, col(part)));
  const parts = {};
  root.add(parts.body = new THREE.Mesh(chainGeo(spec.body, 'body'), mat));
  // head group with pivot at first head point
  const hp = P3(spec.head[0][0], spec.head[0][1]);
  const head = new THREE.Group(); head.position.copy(hp); root.add(head); parts.head = head;
  const addH = (geo, m) => { geo.translate(-hp.x, -hp.y, -hp.z); const me = new THREE.Mesh(geo, m); head.add(me); return me; };
  addH(chainGeo(spec.head, 'head'), mat);
  for (const [f, u, s, L, w, tilt, back] of spec.ears || []) for (const sg of [1, -1]) {
    const base = P3(f, u, s * sg), d = new V3(Math.sin(tilt) * sg, Math.cos(tilt), -Math.sin(back)).normalize();
    const pts = [0, 0.35, 0.7, 1].map((t) => base.clone().addScaledVector(d, L * t));
    addH(curl(blobChain(pts, spec.floppy ? [[w * 0.6, w * 0.35], [w, w * 0.35], [w * 1.05, w * 0.32], [w * 0.7, w * 0.25]] : [[w * 0.7, w * 0.25], [w, w * 0.2], [w * 0.7, w * 0.16], [w * 0.1, w * 0.06]], new V3(1, 0, 0), col('ear'), 12, 3)), mat);
  }
  if (spec.eyes) { const [f, u, s, r0] = spec.eyes, r = r0 * 1.2; for (const sg of [1, -1]) { const c = P3(f, u, s * sg); addH(eyeGeo(c, r, sg), EYE_VMAT); addH(eyeGlint(c, r, sg), GLINT_MAT).castShadow = false; } }
  if (spec.nose) { const [f, u, r] = spec.nose; addH(sphereGeo(P3(f, u), r, [0.02, 0.018, 0.015], [1.2, 0.7, 0.9], 8, 5), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3 })); }
  if (spec.antlers) addH(spec.antlers(), HORN_MAT);
  if (spec.tusks) addH(spec.tusks(), new THREE.MeshStandardMaterial({ color: 0xd8ceb0, roughness: 0.4 }));
  parts.legs = [];
  for (const leg of spec.legs) for (const [sg, sfx] of [[1, 'L'], [-1, 'R']]) {
    const pts = leg.pts.map(([f, u]) => P3(f, u, leg.s * sg)), rad = leg.pts.map(([, , a, b]) => [a, b]);
    pts.unshift(pts[0].clone().add(new V3(0, rad[0][1] * 0.9, 0))); rad.unshift([rad[0][0] * 0.8, rad[0][1] * 0.8]);
    const geo = blobChain(pts, rad, new V3(1, 0, 0), col('leg'), 12, 4);
    const pv = pts[1]; geo.translate(-pv.x, -pv.y, -pv.z);
    const g = new THREE.Group(); g.position.copy(pv); g.add(new THREE.Mesh(geo, mat)); root.add(g);
    g.userData = { front: leg.name === 'F', left: sg > 0 };
    parts.legs.push(g);
  }
  if (spec.tail) {
    const tp = P3(spec.tail[0][0], spec.tail[0][1]);
    const geo = chainGeo(spec.tail, 'tail'); geo.translate(-tp.x, -tp.y, -tp.z);
    const g = new THREE.Group(); g.position.copy(tp); g.add(new THREE.Mesh(geo, mat)); root.add(g); parts.tail = g;
  }
  if (spec.extra) spec.extra(root, mat);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { root, parts };
}

const sm = smoothstep;
function deerSpec() {
  return {
    body: [[-0.62, 1.12, 0.12, 0.14], [-0.52, 1.15, 0.2, 0.24], [-0.32, 1.13, 0.24, 0.3], [-0.05, 1.08, 0.26, 0.32], [0.22, 1.12, 0.25, 0.33], [0.38, 1.2, 0.2, 0.27]],
    head: [[0.36, 1.2, 0.18, 0.24], [0.48, 1.4, 0.14, 0.18], [0.57, 1.58, 0.11, 0.12], [0.63, 1.7, 0.09, 0.095], [0.71, 1.76, 0.1, 0.105], [0.8, 1.73, 0.085, 0.09], [0.92, 1.65, 0.062, 0.068], [1.0, 1.59, 0.048, 0.052], [1.04, 1.57, 0.03, 0.03]],
    ears: [[0.7, 1.8, 0.07, 0.17, 0.05, 1.0, 0.25]],
    eyes: [0.83, 1.765, 0.07, 0.017], nose: [1.035, 1.575, 0.028],
    legs: [{ name: 'F', s: 0.13, pts: [[0.3, 1.0, 0.08, 0.11], [0.32, 0.72, 0.05, 0.065], [0.31, 0.45, 0.028, 0.034], [0.33, 0.12, 0.024, 0.028], [0.35, 0.03, 0.028, 0.04]] },
      { name: 'B', s: 0.13, pts: [[-0.45, 1.02, 0.1, 0.15], [-0.36, 0.75, 0.065, 0.1], [-0.5, 0.48, 0.028, 0.04], [-0.47, 0.12, 0.024, 0.028], [-0.45, 0.03, 0.028, 0.04]] }],
    tail: [[-0.6, 1.2, 0.04, 0.04], [-0.67, 1.12, 0.035, 0.03], [-0.69, 1.04, 0.015, 0.015]],
    antlers: () => {
      const g = new Geo();
      const ac = (p) => srgb(lerp3([0.42, 0.32, 0.22], [0.92, 0.88, 0.78], sm(2.45, 2.85, p.y)));
      for (const sg of [1, -1]) {
        const Q = (f, u, s) => P3(f, u, s * sg);
        const beam = [Q(0.7, 1.84, 0.06), Q(0.66, 2.0, 0.17), Q(0.6, 2.2, 0.3), Q(0.52, 2.42, 0.38), Q(0.5, 2.62, 0.36), Q(0.55, 2.78, 0.3)];
        addTube(g, beam, [0.035, 0.03, 0.026, 0.022, 0.018, 0.01], 7, 1, 1, null, ac);
        for (const [i, df, du, ds, L] of [[0, 0.25, 0.1, 0.02, 1], [1, 0.28, 0.12, 0, 0.9], [2, 0.22, 0.18, 0.02, 0.85], [4, 0.15, 0.2, -0.05, 0.6], [4, -0.05, 0.22, 0.08, 0.6]]) {
          const b = beam[i], d = new V3(ds * sg, du, df).normalize().multiplyScalar(0.28 * L);
          addTube(g, [b, b.clone().addScaledVector(d, 0.55), b.clone().add(d).add(new V3(0, 0.06 * L, 0))], [0.022, 0.016, 0.006], 5, 1, 1, null, ac);
        }
      }
      return g.build();
    },
    color: (f, s, u, part, n, q) => {
      const base = [0.47, 0.3, 0.17]; let c = base;
      if (part === 'body') { c = lerp3(c, [0.68, 0.58, 0.44], sm(0.98, 0.84, u)); if (f < -0.42 && u > 0.88 && Math.abs(s) < 0.18) c = lerp3(c, [0.88, 0.78, 0.6], sm(-0.42, -0.56, f)); }
      if (part === 'head') { c = lerp3([0.32, 0.22, 0.13], [0.5, 0.35, 0.22], sm(1.55, 1.7, u)); c = lerp3(c, [0.2, 0.15, 0.11], sm(0.9, 1.02, f)); c = lerp3(c, [0.78, 0.7, 0.6], sm(1.67, 1.6, u) * sm(0.85, 0.95, f)); }
      if (part === 'ear') c = n.z > 0 ? [0.72, 0.62, 0.52] : [0.46, 0.34, 0.24];
      if (part === 'leg') { c = lerp3([0.42, 0.29, 0.18], [0.24, 0.18, 0.13], sm(0.6, 0.2, u)); if (u < 0.05) c = [0.07, 0.06, 0.05]; }
      if (part === 'tail') c = [0.86, 0.76, 0.6];
      return mottle(c, q, 0.08, 14);
    },
  };
}
function foxSpec(k = 1, wolf = false) {
  const S = (a) => a.map((t) => t.map((v, i) => (i < 4 ? v * k : v)));
  return {
    body: S([[-0.32, 0.42, 0.06, 0.07], [-0.25, 0.43, 0.09, 0.1], [-0.1, 0.41, 0.1, 0.11], [0.08, 0.41, 0.1, 0.12], [0.2, 0.44, 0.085, 0.1], [0.27, 0.5, 0.06, 0.07], [0.31, 0.55, 0.05, 0.055]]),
    head: S([[0.3, 0.55, 0.05, 0.05], [0.36, 0.59, 0.068, 0.06], [0.43, 0.57, 0.048, 0.04], [0.5, 0.54, 0.024, 0.022], [0.53, 0.535, 0.012, 0.012]]),
    ears: [[0.36 * k, 0.615 * k, 0.04 * k, (wolf ? 0.07 : 0.09) * k, 0.035 * k, 0.35, -0.1]],
    eyes: [0.43 * k, 0.595 * k, 0.034 * k, 0.009 * k], nose: [0.535 * k, 0.538 * k, 0.011 * k],
    legs: [{ name: 'F', s: 0.055 * k, pts: S([[0.17, 0.4, 0.035, 0.045], [0.18, 0.25, 0.022, 0.025], [0.17, 0.07, 0.015, 0.017], [0.19, 0.018, 0.018, 0.025]]) },
      { name: 'B', s: 0.06 * k, pts: S([[-0.22, 0.4, 0.045, 0.06], [-0.17, 0.26, 0.03, 0.04], [-0.24, 0.13, 0.015, 0.018], [-0.22, 0.018, 0.018, 0.025]]) }],
    tail: wolf ? S([[-0.32, 0.45, 0.035, 0.035], [-0.42, 0.38, 0.045, 0.045], [-0.52, 0.3, 0.045, 0.045], [-0.6, 0.24, 0.03, 0.03], [-0.63, 0.22, 0.012, 0.012]])
      : S([[-0.32, 0.45, 0.04, 0.04], [-0.42, 0.4, 0.06, 0.06], [-0.55, 0.32, 0.065, 0.065], [-0.66, 0.26, 0.05, 0.05], [-0.72, 0.24, 0.02, 0.02]]),
    color: (f, s, u, part, n, q) => {
      f /= k; u /= k; s /= k;
      const base = wolf ? [0.52, 0.49, 0.44] : [0.8, 0.38, 0.12], light = wolf ? [0.85, 0.81, 0.73] : [0.94, 0.91, 0.86], dark = wolf ? [0.2, 0.19, 0.17] : [0.09, 0.07, 0.05];
      let c = base;
      if (part === 'body') { if (wolf) c = lerp3(c, dark, sm(0.45, 0.53, u) * 0.8); c = lerp3(c, light, sm(0.4, 0.33, u) * (f > 0.05 ? 1 : 0.6)); }
      if (part === 'head') { c = lerp3(base, light, sm(0.565, 0.53, u) * sm(0.33, 0.4, f)); if (wolf) c = lerp3(c, light, sm(0.04, 0.055, Math.abs(s)) * sm(0.36, 0.42, f) * 0.6); }
      if (part === 'ear') c = n.z < -0.2 ? dark : lerp3(base, light, 0.5);
      if (part === 'leg') c = wolf ? lerp3(base, light, sm(0.3, 0.1, u)) : lerp3(base, dark, sm(0.3, 0.2, u));
      if (part === 'tail') c = lerp3(base, wolf ? dark : light, sm(-0.62, -0.68, f));
      return mottle(c, q, 0.1, 18 / k);
    },
  };
}
function rabbitSpec() {
  return {
    body: [[-0.13, 0.15, 0.06, 0.07], [-0.08, 0.17, 0.08, 0.09], [0.02, 0.16, 0.075, 0.08], [0.1, 0.17, 0.06, 0.065], [0.14, 0.2, 0.045, 0.045]],
    head: [[0.14, 0.21, 0.04, 0.04], [0.19, 0.23, 0.05, 0.048], [0.24, 0.215, 0.035, 0.032], [0.27, 0.195, 0.015, 0.015]],
    ears: [[0.18, 0.265, 0.02, 0.11, 0.024, 0.25, 0.45]], eyes: [0.215, 0.24, 0.036, 0.01], nose: [0.272, 0.198, 0.008],
    legs: [{ name: 'F', s: 0.035, pts: [[0.09, 0.12, 0.018, 0.02], [0.1, 0.06, 0.012, 0.014], [0.11, 0.012, 0.012, 0.02]] },
      { name: 'B', s: 0.05, pts: [[-0.08, 0.14, 0.035, 0.05], [-0.06, 0.07, 0.025, 0.03], [-0.1, 0.02, 0.015, 0.015], [-0.04, 0.01, 0.012, 0.02]] }],
    tail: [[-0.135, 0.17, 0.022, 0.022], [-0.155, 0.17, 0.022, 0.022], [-0.165, 0.17, 0.01, 0.01]],
    color: (f, s, u, part, n, q) => {
      const base = [0.52, 0.44, 0.35], light = [0.88, 0.84, 0.76]; let c = base;
      if (part === 'body') c = lerp3(base, light, sm(0.13, 0.1, u));
      if (part === 'head') c = lerp3(base, light, sm(0.2, 0.18, u) * sm(0.2, 0.25, f));
      if (part === 'ear') c = lerp3(base, [0.15, 0.12, 0.1], sm(0.33, 0.37, u));
      if (part === 'tail') c = light;
      return mottle(c, q, 0.12, 40);
    },
  };
}
function boarSpec() {
  return {
    body: [[-0.55, 0.62, 0.13, 0.15], [-0.45, 0.65, 0.22, 0.24], [-0.2, 0.64, 0.26, 0.29], [0.1, 0.66, 0.27, 0.32], [0.3, 0.7, 0.25, 0.33], [0.42, 0.72, 0.2, 0.27]],
    head: [[0.42, 0.72, 0.16, 0.21], [0.55, 0.68, 0.14, 0.17], [0.7, 0.6, 0.09, 0.1], [0.82, 0.52, 0.06, 0.06], [0.86, 0.5, 0.055, 0.055]],
    ears: [[0.48, 0.86, 0.1, 0.12, 0.05, 0.7, 0.1]], eyes: [0.6, 0.76, 0.09, 0.013], nose: [0.875, 0.5, 0.05],
    legs: [{ name: 'F', s: 0.13, pts: [[0.3, 0.5, 0.07, 0.09], [0.32, 0.28, 0.04, 0.045], [0.31, 0.08, 0.03, 0.03], [0.33, 0.025, 0.03, 0.035]] },
      { name: 'B', s: 0.13, pts: [[-0.42, 0.55, 0.09, 0.13], [-0.38, 0.3, 0.05, 0.06], [-0.45, 0.14, 0.03, 0.03], [-0.43, 0.025, 0.03, 0.035]] }],
    tail: [[-0.56, 0.66, 0.02, 0.02], [-0.6, 0.55, 0.015, 0.015], [-0.6, 0.45, 0.012, 0.012]],
    tusks: () => { const g = new Geo(); for (const sg of [1, -1]) { const b = P3(0.78, 0.5, 0.05 * sg); addTube(g, [b, b.clone().add(new V3(0.03 * sg, 0.04, 0.03)), b.clone().add(new V3(0.05 * sg, 0.08, 0.02))], [0.012, 0.009, 0.002], 6, 1, 1); } return g.build(); },
    color: (f, s, u, part, n, q) => {
      let c = lerp3([0.2, 0.16, 0.12], [0.34, 0.28, 0.22], noise3(q.x * 25, q.y * 25, q.z * 25));
      if (part === 'head') c = lerp3(c, [0.12, 0.1, 0.08], sm(0.7, 0.85, f));
      if (part === 'body') c = lerp3(c, [0.1, 0.08, 0.06], sm(0.95, 1.02, u)); // bristly dark crest
      if (part === 'leg') c = lerp3(c, [0.08, 0.07, 0.06], sm(0.25, 0.08, u));
      return c;
    },
  };
}
function bearSpec() {
  return {
    body: [[-0.85, 0.85, 0.2, 0.22], [-0.7, 0.92, 0.38, 0.4], [-0.35, 0.9, 0.42, 0.45], [0.05, 0.95, 0.42, 0.47], [0.35, 1.0, 0.38, 0.45], [0.55, 0.98, 0.28, 0.3], [0.68, 0.95, 0.2, 0.21]],
    head: [[0.68, 0.95, 0.19, 0.19], [0.82, 0.97, 0.2, 0.18], [0.95, 0.93, 0.12, 0.11], [1.06, 0.89, 0.07, 0.07], [1.1, 0.88, 0.04, 0.04]],
    ears: [[0.78, 1.11, 0.13, 0.08, 0.055, 0.5, -0.1]], eyes: [0.94, 1.0, 0.08, 0.015], nose: [1.11, 0.89, 0.035],
    legs: [{ name: 'F', s: 0.22, pts: [[0.4, 0.75, 0.13, 0.16], [0.42, 0.4, 0.1, 0.11], [0.41, 0.1, 0.09, 0.09], [0.46, 0.035, 0.1, 0.13]] },
      { name: 'B', s: 0.22, pts: [[-0.6, 0.8, 0.15, 0.22], [-0.55, 0.42, 0.11, 0.13], [-0.62, 0.12, 0.09, 0.09], [-0.56, 0.035, 0.1, 0.14]] }],
    tail: [[-0.88, 0.9, 0.05, 0.05], [-0.93, 0.86, 0.03, 0.03]],
    color: (f, s, u, part, n, q) => {
      let c = lerp3([0.3, 0.19, 0.1], [0.44, 0.31, 0.18], Math.max(0, noise3(q.x * 6, q.y * 6, q.z * 6) - 0.3) * 2);
      if (part === 'body') c = lerp3(c, [0.52, 0.4, 0.26], sm(1.3, 1.42, u) * 0.6);
      if (part === 'head') c = lerp3(c, [0.48, 0.36, 0.22], sm(0.95, 1.05, f));
      if (part === 'leg') c = lerp3(c, [0.15, 0.1, 0.06], sm(0.5, 0.15, u));
      return mottle(c, q, 0.1, 30);
    },
  };
}
function badgerSpec() {
  return {
    body: [[-0.35, 0.25, 0.08, 0.08], [-0.28, 0.27, 0.14, 0.13], [-0.05, 0.27, 0.16, 0.14], [0.15, 0.27, 0.14, 0.13], [0.25, 0.26, 0.1, 0.09], [0.3, 0.25, 0.07, 0.065]],
    head: [[0.3, 0.25, 0.065, 0.06], [0.38, 0.25, 0.06, 0.055], [0.46, 0.22, 0.035, 0.03], [0.5, 0.2, 0.015, 0.015]],
    ears: [[0.34, 0.3, 0.05, 0.03, 0.025, 0.8, -0.2]], eyes: [0.42, 0.262, 0.035, 0.008], nose: [0.505, 0.2, 0.012],
    legs: [{ name: 'F', s: 0.1, pts: [[0.18, 0.2, 0.04, 0.045], [0.19, 0.1, 0.03, 0.03], [0.2, 0.018, 0.03, 0.04]] },
      { name: 'B', s: 0.1, pts: [[-0.25, 0.22, 0.05, 0.06], [-0.24, 0.1, 0.03, 0.035], [-0.24, 0.018, 0.03, 0.04]] }],
    tail: [[-0.36, 0.27, 0.03, 0.03], [-0.42, 0.25, 0.02, 0.02]],
    color: (f, s, u, part, n, q) => {
      const grey = mottle([0.56, 0.54, 0.5], q, 0.18, 30), black = [0.06, 0.06, 0.06], white = [0.93, 0.93, 0.9];
      if (part === 'leg') return black;
      if (part === 'ear') return white;
      if (part === 'body') return lerp3(grey, black, sm(0.24, 0.18, u));
      if (part === 'head') { const stripe = 1 - sm(0.0, 0.006, Math.abs(Math.abs(s) - 0.026) - 0.009); return lerp3(lerp3(white, black, sm(0.235, 0.21, u) * 0.85), black, stripe); }
      return grey;
    },
  };
}
function squirrelSpec() {
  return {
    body: [[-0.06, 0.08, 0.03, 0.035], [0.0, 0.09, 0.04, 0.045], [0.06, 0.11, 0.035, 0.04], [0.09, 0.13, 0.025, 0.028]],
    head: [[0.09, 0.13, 0.024, 0.024], [0.12, 0.15, 0.03, 0.028], [0.15, 0.14, 0.018, 0.016], [0.165, 0.135, 0.008, 0.008]],
    ears: [[0.115, 0.17, 0.015, 0.03, 0.01, 0.2, 0.1]], eyes: [0.135, 0.155, 0.022, 0.006], nose: [0.167, 0.136, 0.005],
    legs: [{ name: 'F', s: 0.025, pts: [[0.06, 0.08, 0.01, 0.012], [0.07, 0.04, 0.007, 0.008], [0.075, 0.006, 0.007, 0.01]] },
      { name: 'B', s: 0.03, pts: [[-0.04, 0.07, 0.02, 0.03], [-0.02, 0.03, 0.012, 0.015], [0.0, 0.006, 0.008, 0.014]] }],
    tail: [[-0.06, 0.09, 0.02, 0.02], [-0.11, 0.12, 0.04, 0.04], [-0.12, 0.2, 0.045, 0.045], [-0.09, 0.27, 0.04, 0.04], [-0.05, 0.29, 0.02, 0.02]],
    color: (f, s, u, part, n, q) => {
      const base = [0.66, 0.29, 0.1], light = [0.95, 0.9, 0.82]; let c = base;
      if (part === 'body') c = lerp3(base, light, sm(0.085, 0.06, u));
      if (part === 'head') c = lerp3(base, light, sm(0.13, 0.12, u) * sm(0.12, 0.14, f));
      if (part === 'tail') c = lerp3(base, [0.45, 0.2, 0.08], noise3(q.x * 60, q.y * 60, q.z * 60));
      return mottle(c, q, 0.1, 80);
    },
  };
}
function hedgehogSpec() {
  return {
    body: [[-0.1, 0.06, 0.04, 0.035], [-0.05, 0.07, 0.07, 0.06], [0.03, 0.07, 0.065, 0.055], [0.08, 0.06, 0.04, 0.04]],
    head: [[0.08, 0.06, 0.035, 0.032], [0.12, 0.05, 0.025, 0.022], [0.15, 0.04, 0.01, 0.01]],
    ears: [[0.1, 0.08, 0.025, 0.015, 0.01, 0.8, 0]], eyes: [0.118, 0.062, 0.02, 0.006], nose: [0.152, 0.04, 0.007],
    legs: [{ name: 'F', s: 0.04, pts: [[0.05, 0.04, 0.012, 0.012], [0.055, 0.006, 0.01, 0.012]] },
      { name: 'B', s: 0.04, pts: [[-0.06, 0.04, 0.012, 0.012], [-0.06, 0.006, 0.01, 0.012]] }],
    color: (f, s, u, part) => part === 'head' ? lerp3([0.55, 0.45, 0.35], [0.3, 0.24, 0.18], sm(0.1, 0.14, f)) : [0.42, 0.34, 0.25],
    extra: (root) => {
      const g = new Geo(), rng = mulberry32(9), ctr = P3(-0.01, 0.06);
      for (let i = 0; i < 700; i++) {
        const d = new V3(rng() * 2 - 1, rng() * 1.2 - 0.2, rng() * 2 - 1); if (d.length() < 0.1) continue; d.normalize();
        if (d.z > 0.55 || d.y < -0.05) continue;
        const base = ctr.clone().add(new V3(d.x * 0.07, d.y * 0.06, d.z * 0.095));
        const dir = d.clone().add(new V3(0, 0.2, -0.6)).normalize(), tip = base.clone().addScaledVector(dir, 0.03 + rng() * 0.015);
        const side = new V3().crossVectors(dir, new V3(0, 1, 0)).normalize().multiplyScalar(0.003);
        const up = new V3().crossVectors(dir, side).normalize().multiplyScalar(0.003);
        const a = g.v(base.clone().add(side), d, 0, 0, srgb([0.2, 0.15, 0.1])), b = g.v(base.clone().sub(side), d, 0, 0, srgb([0.2, 0.15, 0.1]));
        const c = g.v(base.clone().add(up), d, 0, 0, srgb([0.2, 0.15, 0.1])), t = g.v(tip, d, 0, 0, srgb([0.92, 0.88, 0.8]));
        g.tri(a, b, t); g.tri(b, c, t); g.tri(c, a, t);
      }
      const m = new THREE.Mesh(g.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }));
      m.castShadow = true; root.add(m);
    },
  };
}
function buildOwl() {
  const root = new THREE.Group(), mat = furMaterial(140);
  const col = (part) => (q, n) => {
    let c = lerp3([0.52, 0.34, 0.19], [0.22, 0.13, 0.07], Math.max(0, noise3(q.x * 80, q.y * 14, q.z * 80) - 0.45) * 3);
    if (part === 'body' && q.z > 0.03) c = lerp3(c, [0.72, 0.58, 0.4], 0.45);
    if (part === 'head') {
      const r = Math.hypot(q.x * 0.85, q.y - 0.355);
      const disc = sm(0.03, 0.06, q.z) * sm(0.11, 0.08, r);
      c = lerp3(c, [0.66, 0.5, 0.34], disc);
      c = lerp3(c, [0.18, 0.1, 0.05], sm(0.008, 0, Math.abs(r - 0.085)) * sm(0.03, 0.06, q.z));
    }
    if (part === 'wing') c = lerp3(c, [0.74, 0.6, 0.42], sm(0.4, 0.6, 0.5 + 0.5 * Math.sin(q.y * 140)) * 0.35);
    return srgb(c);
  };
  const side = new V3(1, 0, 0);
  root.add(new THREE.Mesh(blobChain([P3(-0.02, 0.03), P3(0, 0.08), P3(0, 0.17), P3(0, 0.25), P3(0, 0.29)], [[0.04, 0.04], [0.1, 0.1], [0.11, 0.105], [0.095, 0.09], [0.07, 0.07]], side, col('body')), mat));
  const head = new THREE.Group(); head.position.set(0, 0.29, 0); root.add(head);
  const hg = blobChain([P3(0, 0.27), P3(0.005, 0.32), P3(0.005, 0.385), P3(0, 0.42)], [[0.075, 0.07], [0.098, 0.088], [0.088, 0.078], [0.035, 0.035]], side, col('head'));
  hg.translate(0, -0.29, 0); head.add(new THREE.Mesh(hg, mat));
  for (const s of [1, -1]) { const e = sphereGeo(P3(0.074, 0.355, 0.034 * s), 0.021, [1, 1, 1]); e.translate(0, -0.29, 0); head.add(new THREE.Mesh(e, EYE_MAT)); }
  const bk = sphereGeo(P3(0.09, 0.33), 0.012, srgb([0.75, 0.68, 0.45]), [0.7, 1.4, 1.3]); bk.translate(0, -0.29, 0);
  head.add(new THREE.Mesh(bk, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 })));
  const wings = [];
  for (const s of [1, -1]) {
    const pv = P3(0, 0.27, 0.085 * s);
    const wg = blobChain([P3(0.0, 0.27, 0.085 * s), P3(-0.02, 0.18, 0.1 * s), P3(-0.05, 0.08, 0.085 * s), P3(-0.09, 0.02, 0.05 * s)], [[0.02, 0.07], [0.025, 0.08], [0.02, 0.06], [0.008, 0.025]], side, col('wing'));
    wg.translate(-pv.x, -pv.y, -pv.z);
    const w = new THREE.Group(); w.position.copy(pv); w.add(new THREE.Mesh(wg, mat)); root.add(w); w.userData.s = s; wings.push(w);
  }
  root.add(new THREE.Mesh(blobChain([P3(-0.06, 0.08), P3(-0.09, 0.03), P3(-0.11, -0.01)], [[0.05, 0.015], [0.045, 0.012], [0.03, 0.006]], side, col('body')), mat));
  const talon = new THREE.MeshStandardMaterial({ color: 0x6a5c44, roughness: 0.6 });
  for (const s of [1, -1]) { const g = new Geo(); addTube(g, [P3(0.02, 0.07, 0.035 * s), P3(0.03, 0.0, 0.035 * s), P3(0.07, 0.0, 0.035 * s)], [0.01, 0.009, 0.005], 5, 1, 1); root.add(new THREE.Mesh(g.build(), talon)); }
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { root, parts: { head, wings, legs: [] } };
}
// ---------------------------------------------------------------- shell fur
// ~10 offset shells per furry mesh; each discards everything except tapering
// strands, combed along the body. Only drawn for animals close to the camera.
const SHELL_N = 10;
const FUR = {
  deer: [0.011, 420, [0, -0.4, -0.7]], fox: [0.026, 480, [0, -0.25, -0.9]], wolf: [0.04, 300, [0, -0.3, -0.9]],
  rabbit: [0.014, 900, [0, -0.2, -0.9]], boar: [0.022, 230, [0, -0.1, -0.6]], bear: [0.055, 170, [0, -0.5, -0.5]],
  badger: [0.026, 360, [0, -0.3, -0.8]], squirrel: [0.012, 1100, [0, -0.2, -0.9]], owl: [0.012, 700, [0, -0.9, -0.3]],
  cookie: [0.02, 260, [0, -0.08, -0.08]],
};
const shellMats = {};
function shellMat(key, i) {
  const id = key + i;
  if (shellMats[id]) return shellMats[id];
  const [len, dens, comb] = FUR[key], L = i / SHELL_N;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec3 vSP;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vSP = position;
      transformed += (objectNormal + vec3(${comb.map((x) => x.toFixed(2)).join(',')}) * ${L.toFixed(3)}) * ${(len * L).toFixed(5)};`);
    sh.fragmentShader = 'varying vec3 vSP;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 q = vSP * ${dens.toFixed(1)};
        ${key === 'cookie' ? 'q += vec3(sin(q.y * 0.8), sin(q.z * 0.8), sin(q.x * 0.8)) * 0.65;' : ''}
        vec3 c = floor(q); vec3 f = fract(q) - 0.5;
        float h = fract(sin(dot(c, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        if (h < ${(L * 0.92).toFixed(3)} || length(f) > ${(0.64 * (1 - L * 0.72)).toFixed(3)}) discard;
        diffuseColor.rgb *= ${(0.55 + 0.55 * L).toFixed(3)} * (0.9 + 0.2 * h); }`);
  };
  m.customProgramCacheKey = () => 'shell' + id;
  shellMats[id] = m;
  return m;
}
function addFurShells(root, key) {
  if (!FUR[key]) return [];
  const furry = [], out = [];
  root.traverse((o) => { if (o.isMesh && o.material.userData.isFur) furry.push(o); });
  for (const o of furry) {
    // faces carry short fur so eyes, nose and muzzle stay readable
    const n = o.parent && o.parent.name === 'head' && o.name !== 'ear' ? Math.ceil(SHELL_N * 0.45) : SHELL_N;
    for (let i = 1; i <= n; i++) { const s = new THREE.Mesh(o.geometry, shellMat(key, i)); s.receiveShadow = true; s.matrixAutoUpdate = false; o.add(s); out.push(s); }
  }
  return out;
}

// ---------------------------------------------------------------- Cookie (secret)
const COOKIE = { name: 'Cookie', latin: 'Canis lupus familiaris', size: 0.45, walk: 1.5, run: 5.2, stride: 0.33, gait: 'walk', rarity: 5 };
function cookieSpec() {
  return {
    curl: 0.006, floppy: true,
    body: [[-0.22, 0.33, 0.07, 0.08], [-0.16, 0.35, 0.1, 0.11], [-0.03, 0.34, 0.11, 0.12], [0.1, 0.35, 0.1, 0.12], [0.17, 0.38, 0.085, 0.1], [0.21, 0.44, 0.068, 0.072], [0.23, 0.48, 0.058, 0.062]],
    head: [[0.22, 0.48, 0.062, 0.062], [0.27, 0.525, 0.088, 0.084], [0.33, 0.515, 0.064, 0.058], [0.375, 0.49, 0.04, 0.036], [0.4, 0.48, 0.022, 0.022]],
    ears: [[0.27, 0.575, 0.06, 0.13, 0.045, 2.55, 0.15]],
    eyes: [0.335, 0.54, 0.042, 0.012], nose: [0.403, 0.482, 0.017],
    legs: [{ name: 'F', s: 0.06, pts: [[0.12, 0.32, 0.035, 0.04], [0.13, 0.18, 0.026, 0.028], [0.13, 0.045, 0.023, 0.025], [0.145, 0.016, 0.025, 0.032]] },
      { name: 'B', s: 0.065, pts: [[-0.16, 0.32, 0.045, 0.055], [-0.12, 0.19, 0.031, 0.036], [-0.17, 0.08, 0.021, 0.023], [-0.155, 0.016, 0.025, 0.032]] }],
    tail: [[-0.22, 0.37, 0.026, 0.026], [-0.27, 0.42, 0.032, 0.032], [-0.29, 0.47, 0.027, 0.027], [-0.29, 0.5, 0.012, 0.012]],
    color: (f, s, u, part, n, q) => {
      let c = [0.97, 0.72, 0.48];
      if (part === 'head') c = lerp3(c, [0.93, 0.76, 0.56], sm(0.33, 0.38, f));
      if (part === 'ear') c = [0.86, 0.58, 0.36];
      if (part === 'body') c = lerp3(c, [0.93, 0.78, 0.6], sm(0.3, 0.25, u));
      return mottle(c, q, 0.12, 50);
    },
  };
}
const SPEC_FN = { cookie: cookieSpec, deer: deerSpec, fox: () => foxSpec(1, false), wolf: () => foxSpec(1.75, true), rabbit: rabbitSpec, boar: boarSpec, bear: bearSpec, badger: badgerSpec, squirrel: squirrelSpec, hedgehog: hedgehogSpec };
function buildAnimal(key) {
  const r = key === 'owl' ? buildOwl() : BIRDS[key] ? buildBird(key) : key === 'frog' ? buildFrog() : key === 'trout' ? buildTrout() : key === 'bat' ? buildBat() : MAMMALS[key] ? buildMammal(key) : buildQuadruped(key, SPEC_FN[key]());
  r.shells = addFurShells(r.root, key);
  return r;
}

// ---------------------------------------------------------------- behaviour
const ANIMALS = [];
function nearestTree(x, z) {
  let best = null, bd = 1e9;
  for (const o of obstaclesNear(x, z, 2)) if (o.kind === 'oak' || o.kind === 'spruce' || o.kind === 'birch') { const d = Math.hypot(o.x - x, o.z - z); if (d < bd) { bd = d; best = o; } }
  return best;
}

function updateAnimals(dt, player) {
  const pp = player.pos, FR = ++updateAnimals.frame;
  updateAnimals.builtThisFrame = false;
  for (let i = 0; i < ANIMALS.length; i++) {
    const a = ANIMALS[i];
    const dx = a.pos.x - pp.x, dz = a.pos.z - pp.z, dist = Math.hypot(dx, dz);
    // built only once you come near (keeps loading quick)
    if (!a.built) { if (dist < 240 && !updateAnimals.builtThisFrame) { updateAnimals.builtThisFrame = true; buildInto(a); } else continue; }
    a.awake = isActive(a.sp, DayNight.hour) || a.frozen || a.snap;
    a.root.visible = dist < 260 && a.awake;
    if (!a.awake) continue;
    // far-off animals are a few pixels: think and animate them every 3rd frame with the accumulated time
    let step = dt;
    if (dist > 80 && !a.frozen && !a.snap) { a.dtAcc = (a.dtAcc || 0) + dt; if ((FR + i) % 3 !== 0) continue; step = a.dtAcc; a.dtAcc = 0; }
    stepAnimal(a, step, dx, dz, dist, pp);
  }
}
updateAnimals.frame = 0;
function stepAnimal(a, dt, dx, dz, dist, pp) {
    const showFur = (dist < 38 || a.frozen) && QSET[QUALITY.level].fur;
    if (a.shells && a.shells[0] && a.shells[0].visible !== showFur) for (const sh of a.shells) sh.visible = showFur;
    if (dist > 300) return;
    const sp = a.sp, r = a.rng;
    // how noticeable is the player?
    const noise = player.running ? 1.7 : player.crouch ? 0.45 : player.moving ? 1.0 : 0.7;
    const detect = sp.wary * noise * (a.calm ? 0.3 : 1.3);
    a.timer -= dt;
    if (a.frozen) { a.speed = 0; animateQuadrupedOrOwl(a, dt); return; }
    if (a.key === 'owl') { updateOwl(a, dt, dist, detect, pp); return; }
    if (a.sp.type) { updateSpecial(a, dt, dist, detect, pp); return; }
    if (a.state !== 'flee' && a.state !== 'climb' && dist < detect * 0.55) {
      a.curious = false;
      if (a.key === 'squirrel') { a.tree = nearestTree(a.pos.x, a.pos.z); a.state = a.tree ? 'toTree' : 'flee'; }
      else if (a.key === 'hedgehog') { a.state = 'curl'; a.timer = 6; }
      else if (a.key === 'bear' && dist > 8) { a.state = 'alert'; a.timer = 3; }
      else { a.state = 'flee'; a.timer = 6 + r() * 4; Audio_.rustle(a.pos, sp.size); }
    } else if ((a.state === 'idle' || a.state === 'graze' || a.state === 'walk') && dist < detect) {
      a.state = 'alert'; a.timer = 2 + r() * 3;
    }
    let want = 0;
    switch (a.state) {
      case 'idle': case 'graze':
        if (a.timer <= 0) {
          if (a.snap && dist < 34 && r() < 0.35) { a.state = 'alert'; a.curious = true; a.timer = 2.2 + r() * 2.2; }
          else if (r() < 0.55) { a.state = 'walk'; const ang = r() * TAU, d = 4 + r() * 18; a.target = new V3(a.home.x + Math.cos(ang) * d, 0, a.home.z + Math.sin(ang) * d); a.timer = 15; }
          else { a.state = r() < 0.6 ? 'graze' : 'idle'; a.timer = 3 + r() * 6; }
        }
        break;
      case 'walk': {
        want = sp.walk;
        const tx = a.target.x - a.pos.x, tz = a.target.z - a.pos.z;
        a.heading = turnTo(a.heading, Math.atan2(tx, tz), dt * 2);
        if (Math.hypot(tx, tz) < 1 || a.timer <= 0) { a.state = r() < 0.6 ? 'graze' : 'idle'; a.timer = 2 + r() * 6; }
        break;
      }
      case 'alert':
        a.heading = turnTo(a.heading, Math.atan2(-dx, -dz), dt * (a.curious ? 0.9 : 3));
        if (a.curious && a.timer <= 0) { a.curious = false; a.state = r() < 0.5 ? 'graze' : 'idle'; a.timer = 3 + r() * 5; }
        else if (a.timer <= 0) { a.state = dist < detect * 0.8 ? 'flee' : 'idle'; a.timer = a.state === 'flee' ? 6 : 2; if (a.key === 'bear') { a.state = 'walk'; a.target = new V3(a.pos.x + dx * 2, 0, a.pos.z + dz * 2); a.timer = 20; } }
        break;
      case 'flee':
        want = sp.run;
        a.heading = turnTo(a.heading, Math.atan2(dx, dz) + Math.sin(a.phase * 0.3) * 0.4, dt * 4);
        if (a.timer <= 0 && dist > detect * 1.3) { a.state = 'walk'; a.timer = 40; const ang = r() * TAU; a.target = new V3(a.haunt.x + Math.cos(ang) * 10, 0, a.haunt.z + Math.sin(ang) * 10); }
        break;
      case 'curl':
        if (a.timer <= 0 && dist > 4) { a.state = 'idle'; a.timer = 2; }
        break;
      case 'toTree': {
        want = sp.run;
        const t = a.tree, tx = t.x - a.pos.x, tz = t.z - a.pos.z, d = Math.hypot(tx, tz);
        a.heading = turnTo(a.heading, Math.atan2(tx, tz), dt * 8);
        if (d < t.r + 0.25) { a.state = 'climb'; a.climb = 0; a.timer = 12 + r() * 10; }
        break;
      }
      case 'climb': {
        const t = a.tree;
        a.climb = Math.min(a.climb + dt * (a.timer > 4 ? 2.2 : -1.6), 7);
        if (a.timer <= 4) a.climb = Math.max(0, a.climb - dt * 3.6);
        if (a.timer <= 0 && a.climb <= 0) { a.state = 'idle'; a.timer = 2; }
        const ang = Math.atan2(a.pos.x - t.x, a.pos.z - t.z);
        a.pos.x = t.x + Math.sin(ang) * (t.r + 0.05); a.pos.z = t.z + Math.cos(ang) * (t.r + 0.05);
        break;
      }
    }
    a.speed = lerp(a.speed, want, clamp(dt * 3, 0, 1));
    // move with simple obstacle steering
    if (a.speed > 0.01 && a.state !== 'climb') {
      let hx = Math.sin(a.heading), hz = Math.cos(a.heading);
      for (const o of obstaclesNear(a.pos.x, a.pos.z, 0)) {
        const ox = a.pos.x - o.x, oz = a.pos.z - o.z, od = Math.hypot(ox, oz);
        if (od < o.r + 1.2 && o.h > 0.5 && (!a.tree || o !== a.tree)) { hx += ox / od * 0.8; hz += oz / od * 0.8; }
      }
      const nl = Math.hypot(hx, hz); hx /= nl; hz /= nl;
      let nx = a.pos.x + hx * a.speed * dt, nz = a.pos.z + hz * a.speed * dt;
      const wet = height(nx, nz) < waterAt(nx, nz) - 0.12 && height(a.pos.x, a.pos.z) >= waterAt(a.pos.x, a.pos.z) - 0.12; // land animals don't wade in
      if (wet || Math.hypot(nx - POND.x, nz - POND.z) < POND.r - 1 || Math.abs(nx) > PLAY || Math.abs(nz) > PLAY) { a.heading += Math.PI * 0.5; nx = a.pos.x; nz = a.pos.z; if (wet && a.state === 'walk') { a.state = 'idle'; a.timer = 2 + r() * 3; } }
      a.pos.x = nx; a.pos.z = nz;
    }
    if (a._kx !== a.pos.x || a._kz !== a.pos.z) { a._kx = a.pos.x; a._kz = a.pos.z; a._gy = height(a.pos.x, a.pos.z); a._gn = null; }
    animateQuadruped(a, dt, a._gy);
}
function animateQuadrupedOrOwl(a, dt) {
  if (a.key === 'owl' || a.sp.type) { a.root.position.copy(a.pos); return; }
  a.state = 'idle';
  animateQuadruped(a, dt, height(a.pos.x, a.pos.z));
}
function turnTo(h, target, k) { let d = target - h; d = Math.atan2(Math.sin(d), Math.cos(d)); return h + clamp(d, -k, k); }

function animateQuadruped(a, dt, gy) {
  const sp = a.sp, P = a.parts, spd = a.speed;
  const hop = sp.gait === 'hop';
  a.phase += dt * (spd / Math.max(sp.stride, 0.05)) * Math.PI * (hop ? 0.8 : 1);
  const moving = clamp(spd / Math.max(sp.walk, 0.3), 0, 1.5);
  let bob = 0;
  if (hop) {
    const s = Math.sin(a.phase);
    bob = Math.max(0, s) * sp.size * 0.35 * clamp(spd, 0, 1);
    for (const L of P.legs) L.rotation.x = (L.userData.front ? -1 : 1) * s * 0.7 * clamp(spd, 0, 1);
  } else {
    const run = spd > sp.walk * 2;
    for (const L of P.legs) {
      const off = run ? (L.userData.front ? 0 : 0.6) + (L.userData.left ? 0 : 0.25) : (L.userData.front ? 0 : 0.5) + (L.userData.left ? 0 : 1) * 0.5 + (L.userData.front === L.userData.left ? 0 : 0);
      L.rotation.x = Math.sin(a.phase + off * TAU) * (run ? 0.75 : 0.42) * Math.min(moving, 1);
    }
    bob = Math.abs(Math.sin(a.phase * 2)) * 0.015 * sp.size * Math.min(moving, 1);
  }
  // head: graze down, alert up & toward player
  let pitch = 0;
  if (a.state === 'graze') pitch = a.key === 'deer' ? 1.15 : 0.55;
  if (a.state === 'alert') pitch = -0.2;
  if (a.state === 'curl') pitch = 0.6;
  a.headPitch = lerp(a.headPitch, pitch + Math.sin(a.phase * 2) * 0.04 * moving, clamp(dt * 3, 0, 1));
  P.head.rotation.x = a.headPitch;
  // head: wanders on its own when relaxed, swings round to look at the player when alert or curious
  const now = performance.now(), still = moving < 0.2 ? 1 : 0.25;
  let hy = (Math.sin(now * 0.0007 + a.phase) * 0.14 + Math.sin(now * 0.0017 + a.phase * 2.3) * 0.08) * (a.state === 'graze' ? 0.4 : still);
  if (a.state === 'alert') { const tp = player.pos, w = Math.atan2(tp.x - a.pos.x, tp.z - a.pos.z) - a.heading; hy = clamp(Math.atan2(Math.sin(w), Math.cos(w)), -1.0, 1.0); }
  a.headYaw = lerp(a.headYaw || 0, hy, clamp(dt * 4, 0, 1));
  P.head.rotation.y = a.headYaw;
  P.head.rotation.z = a.state === 'alert' ? Math.sin(now * 0.0011 + a.phase) * 0.05 : 0;
  if (P.tail) P.tail.rotation.y = Math.sin(now * 0.006 + a.phase) * (a.key === 'fox' || a.key === 'wolf' ? 0.15 : 0.35);
  // breathing: the ribcage swells a touch, a little faster on small animals
  if (P.body) { const b = Math.sin(now * 0.001 * (3.2 - Math.min(sp.size, 1.6) * 1.3) + a.phase) * 0.012; P.body.scale.set(1 + b, 1 + b * 0.8, 1); }
  // ears: twitch now and then, swivel forward when listening
  if (P.ears) for (let i = 0; i < P.ears.length; i++) {
    const e = P.ears[i], g = Math.sin(now * 0.00085 * (1 + i * 0.41) + a.phase * (3 + i)), k = g > 0.95 ? (g - 0.95) / 0.05 : 0, tw = k * Math.sin(now * 0.045 + i * 2);
    const listen = a.state === 'alert' ? 1 : 0;
    e.rotation.x = lerp(e.rotation.x, listen * 0.28 - tw * 0.3, clamp(dt * 12, 0, 1));
    e.rotation.z = lerp(e.rotation.z, (e.userData.s || 1) * (listen * 0.12 + tw * 0.18), clamp(dt * 12, 0, 1));
  }
  // climbing squirrels cling to the trunk
  a.root.position.set(a.pos.x, gy + bob + a.climb, a.pos.z);
  if (a.state === 'climb') { a.root.rotation.set(-Math.PI / 2 * (a.climb > 0.2 ? 1 : 0), 0, 0); a.root.rotation.y = Math.atan2(a.tree.x - a.pos.x, a.tree.z - a.pos.z); a.root.rotation.order = 'YXZ'; }
  else {
    // align to slope
    const n = a._gn && a._kx === a.pos.x && a._kz === a.pos.z ? a._gn : (a._gn = groundNormal(a.pos.x, a.pos.z)), fx = Math.sin(a.heading), fz = Math.cos(a.heading);
    a.root.rotation.order = 'YXZ';
    a.root.rotation.set(-Math.atan2(n.x * fx + n.z * fz, n.y) * 0.8, a.heading, 0);
  }
  if (a.state === 'curl') { a.root.scale.setScalar(1); a.root.rotation.x += 0.3; }
}

function updateOwl(a, dt, dist, detect, pp) {
  const P = a.parts;
  if (a.state !== 'fly' && dist < detect * 0.7) {
    const options = PERCHES.filter((p) => p.distanceTo(a.pos) > 30 && p.distanceTo(a.pos) < 120 && p.distanceTo(pp) > 25);
    if (options.length) { a.state = 'fly'; a.from = a.pos.clone(); a.to = options[Math.floor(a.rng() * options.length)]; a.flyT = 0; Audio_.flutter(a.pos); }
  }
  if (a.state === 'fly') {
    const L = a.from.distanceTo(a.to);
    a.flyT += dt * SPECIES.owl.run / L;
    const t = Math.min(a.flyT, 1);
    a.pos.lerpVectors(a.from, a.to, t); a.pos.y += Math.sin(t * Math.PI) * Math.min(12, L * 0.2);
    a.heading = Math.atan2(a.to.x - a.from.x, a.to.z - a.from.z);
    for (const w of P.wings) w.rotation.z = w.userData.s * (0.9 + Math.sin(performance.now() * 0.025) * 0.8);
    a.root.rotation.set(0.6, a.heading, 0);
    if (t >= 1) { a.state = 'idle'; a.perch = a.to; for (const w of P.wings) w.rotation.z = 0; }
  } else {
    // head tracks the player (owls can turn their heads ~270°)
    const want = Math.atan2(pp.x - a.pos.x, pp.z - a.pos.z) - a.heading;
    const d = Math.atan2(Math.sin(want), Math.cos(want));
    a.headYaw = lerp(a.headYaw, dist < 60 ? clamp(d, -2.3, 2.3) : Math.sin(performance.now() * 0.0004 + a.phase) * 1.2, dt * 2);
    P.head.rotation.y = a.headYaw;
    P.head.rotation.z = Math.sin(performance.now() * 0.0011 + a.phase) * 0.12;
    a.root.rotation.set(0, a.heading, 0);
  }
  a.root.position.copy(a.pos);
}
