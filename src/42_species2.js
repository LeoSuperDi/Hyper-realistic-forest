// ============================================================================
//  Fifteen more species: five more mammals from the anatomy template (moose,
//  roe deer, beaver, otter, ibex, marmot, lynx, pine marten), birds (heron,
//  golden eagle, kingfisher, mallard), a frog, a trout and bats — each with a
//  habitat, a daily rhythm and its own way of moving.
// ============================================================================
Object.assign(SPECIES, {
  moose: { name: 'Moose', latin: 'Alces alces', walk: 1.1, run: 7, wary: 45, gait: 'walk', stride: 1.9, size: 2.2, rarity: 4, active: 'any',
    habitat: 'Bogs and marsh edges, wading for water plants.', diet: 'Willow, birch shoots, pondweed, water lilies.',
    notes: ['The largest deer alive — taller than a horse.', 'Palm-shaped antlers, a long drooping nose and a "bell" of skin under the throat.', 'Surprisingly good swimmers.'] },
  roedeer: { name: 'Roe Deer', latin: 'Capreolus capreolus', walk: 1.1, run: 9, wary: 50, gait: 'walk', stride: 1.0, size: 0.9, rarity: 1, active: 'dusk',
    habitat: 'Woodland edges and meadows at first and last light.', diet: 'Buds, brambles, herbs.',
    notes: ['Small and fox-red in summer.', 'Bucks bark like dogs when alarmed.', 'A white rump patch and no visible tail.'] },
  beaver: { name: 'Eurasian Beaver', latin: 'Castor fiber', walk: 0.6, run: 2.5, wary: 26, gait: 'walk', stride: 0.3, size: 0.6, rarity: 3, active: 'dusk', water: true,
    habitat: 'Slow river reaches, building lodges and dams.', diet: 'Bark, twigs, water plants.',
    notes: ['Gnawed stumps like sharpened pencils give them away.', 'Slaps its flat tail on the water as a warning.', 'Orange teeth, hardened with iron.'] },
  otter: { name: 'Eurasian Otter', latin: 'Lutra lutra', walk: 1.0, run: 5, wary: 30, gait: 'walk', stride: 0.4, size: 0.8, rarity: 4, active: 'dusk', water: true,
    habitat: 'Clean rivers with rocky pools.', diet: 'Fish, frogs, crayfish.',
    notes: ['Sleek, with a thick tapering tail like a rudder.', 'Leaves smelly fish-scale droppings on rocks to mark territory.', 'Shy — usually just a V-shaped ripple.'] },
  ibex: { name: 'Alpine Ibex', latin: 'Capra ibex', walk: 0.9, run: 6, wary: 55, gait: 'walk', stride: 0.8, size: 1.0, rarity: 3, active: 'day',
    habitat: 'Steep crags above the treeline.', diet: 'Alpine grasses, herbs, lichen.',
    notes: ['Huge ridged horns sweep back over the shoulders.', 'Climbs near-vertical rock with ease.', 'Males sport a little beard.'] },
  marmot: { name: 'Alpine Marmot', latin: 'Marmota marmota', walk: 0.7, run: 4, wary: 30, gait: 'walk', stride: 0.25, size: 0.45, rarity: 2, active: 'day',
    habitat: 'Alpine meadows with burrows among boulders.', diet: 'Grasses, flowers, seeds.',
    notes: ['Whistles a piercing alarm and dives into its burrow.', 'Sleeps through half the year.', 'Sits upright on rocks to keep watch.'] },
  lynx: { name: 'Eurasian Lynx', latin: 'Lynx lynx', walk: 1.0, run: 9, wary: 60, gait: 'walk', stride: 0.7, size: 0.8, rarity: 5, active: 'dusk',
    habitat: 'Deep conifer forest and rocky outcrops.', diet: 'Roe deer, hares, birds.',
    notes: ['Black ear tufts and a short black-tipped tail.', 'Huge furry paws act like snowshoes.', 'A ghost of the forest — almost never seen.'] },
  marten: { name: 'Pine Marten', latin: 'Martes martes', walk: 1.0, run: 6, wary: 30, gait: 'hop', stride: 0.25, size: 0.4, rarity: 3, active: 'dusk',
    habitat: 'Old woodland with hollow trees.', diet: 'Voles, birds, berries, eggs.',
    notes: ['Chocolate fur with a creamy-yellow bib.', 'Bounds along branches as easily as the ground.', 'Loves bilberries in late summer.'] },
  heron: { name: 'Grey Heron', latin: 'Ardea cinerea', walk: 0.4, run: 6, wary: 50, gait: 'bird', stride: 0.4, size: 0.9, rarity: 1, active: 'any', type: 'bird',
    habitat: 'Marsh pools, shallows and slow rivers.', diet: 'Fish, frogs, voles.',
    notes: ['Stands motionless, then stabs like lightning.', 'Flies with its neck tucked in an S.', 'A harsh "fraank!" when disturbed.'] },
  eagle: { name: 'Golden Eagle', latin: 'Aquila chrysaetos', walk: 0, run: 14, wary: 40, gait: 'soar', stride: 0, size: 2.0, rarity: 4, active: 'day', type: 'bird',
    habitat: 'High mountains and open ridges.', diet: 'Hares, marmots, carrion.',
    notes: ['Wingspan over two metres.', 'Golden feathers on the back of the head.', 'Circles for hours on rising air without a wingbeat.'] },
  kingfisher: { name: 'Kingfisher', latin: 'Alcedo atthis', walk: 0, run: 10, wary: 18, gait: 'perch', stride: 0, size: 0.18, rarity: 3, active: 'day', type: 'bird',
    habitat: 'Clear rivers with low perches over the water.', diet: 'Small fish, water insects.',
    notes: ['A flash of electric blue low over the water.', 'Dives head-first and beats fish on a branch.', 'Nests in tunnels dug into riverbanks.'] },
  mallard: { name: 'Mallard', latin: 'Anas platyrhynchos', walk: 0.6, run: 6, wary: 28, gait: 'swim', stride: 0, size: 0.5, rarity: 1, active: 'any', type: 'bird', water: true,
    habitat: 'Lakes, ponds and marsh pools.', diet: 'Seeds, water plants, insects.',
    notes: ['Drakes have a glossy green head and white collar.', 'A blue patch on the wing — the speculum.', 'Dabbles tail-up for food.'] },
  frog: { name: 'Common Frog', latin: 'Rana temporaria', walk: 0.4, run: 2.5, wary: 7, gait: 'frog', stride: 0.2, size: 0.12, rarity: 2, active: 'any', type: 'frog',
    habitat: 'Damp grass and the edges of marsh pools.', diet: 'Slugs, flies, beetles.',
    notes: ['Olive-brown with a dark mask behind the eye.', 'Leaps into the water with a plop.', 'Can breathe through its skin.'] },
  trout: { name: 'Brown Trout', latin: 'Salmo trutta', walk: 0.6, run: 3, wary: 10, gait: 'fish', stride: 0, size: 0.4, rarity: 2, active: 'any', type: 'fish', water: true,
    habitat: 'Cold, clear river pools — below the falls.', diet: 'Insects, small fish.',
    notes: ['Golden flanks with red spots ringed in pale halos.', 'Holds in the current facing upstream.', 'Rises to snatch mayflies at dusk.'] },
  bat: { name: 'Common Pipistrelle', latin: 'Pipistrellus pipistrellus', walk: 0, run: 5, wary: 0, gait: 'bat', stride: 0, size: 0.25, rarity: 2, active: 'night', type: 'bat',
    habitat: 'Roosts in caves and hollow trees; hunts glades at night.', diet: 'Midges and moths — thousands a night.',
    notes: ['Weighs as much as a coin.', 'Finds its way by echo, too high for us to hear.', 'Flits in tight, jerky loops at dusk.'] },
});
SPECIES.badger.active = 'night'; SPECIES.hedgehog.active = 'night'; SPECIES.owl.active = 'night'; SPECIES.fox.active = 'dusk';
for (const k in SPECIES) SPECIES[k].active = SPECIES[k].active || 'any';
const isActive = (sp, h) => sp.active === 'any' || (sp.active === 'day' && h > 5.5 && h < 20.5) || (sp.active === 'night' && (h > 19.5 || h < 6.2)) || (sp.active === 'dusk' && (h > 17 || h < 9.5));

Object.assign(MAMMALS, {
  moose: { H: 1.85, L: 1.9, D: 0.85, W: 0.36, crest: 1.6, neckL: 0.55, neckA: 32, neckR0: 0.3, neckR1: 0.17, headL: 0.66, headH: 0.25, headW: 0.12, muzzleR: 0.085, muzzleDrop: 0.55, legR: 0.038, foot: 'hoof', eyeR: 0.02, neckWithHead: true,
    tail: [[0, 0, 0.06], [-0.05, -0.08, 0.035]], ears: [0.24, 0.07, 1.15, 0.3], res: 0.022, bell: true },
  roedeer: { H: 0.74, L: 0.9, D: 0.34, W: 0.12, neckL: 0.34, neckA: 56, neckR0: 0.11, neckR1: 0.055, headL: 0.25, headH: 0.105, headW: 0.055, muzzleR: 0.026, muzzleDrop: 0.3, legR: 0.015, foot: 'hoof', eyeR: 0.014, neckWithHead: true,
    tail: [[0, 0, 0.03]], ears: [0.13, 0.05, 0.95, 0.2], res: 0.01 },
  beaver: { H: 0.3, L: 0.66, D: 0.3, W: 0.18, arch: 0.18, neckL: 0.06, neckA: 10, neckR0: 0.14, neckR1: 0.12, headL: 0.17, headH: 0.12, headW: 0.09, muzzleR: 0.04, muzzleDrop: 0.3, legR: 0.026, foot: 'paw', eyeR: 0.008,
    tail: [[0, 0, 0.04]], paddle: true, ears: [0.025, 0.02, 0.9, 0], res: 0.008 },
  otter: { H: 0.25, L: 0.8, D: 0.18, W: 0.1, neckL: 0.13, neckA: 14, neckR0: 0.085, neckR1: 0.072, headL: 0.14, headH: 0.08, headW: 0.068, muzzleR: 0.03, muzzleDrop: 0.2, legR: 0.018, foot: 'paw', eyeR: 0.008,
    tail: [[0, 0, 0.07], [-0.15, -0.05, 0.058], [-0.3, -0.1, 0.038], [-0.43, -0.12, 0.012]], ears: [0.022, 0.02, 0.9, 0], res: 0.007 },
  ibex: { H: 0.9, L: 1.0, D: 0.45, W: 0.17, neckL: 0.3, neckA: 40, neckR0: 0.16, neckR1: 0.09, headL: 0.3, headH: 0.15, headW: 0.08, muzzleR: 0.034, muzzleDrop: 0.35, legR: 0.026, foot: 'hoof', eyeR: 0.014, neckWithHead: true,
    tail: [[0, 0, 0.04], [-0.04, -0.05, 0.02]], ears: [0.1, 0.035, 1.25, 0.2], res: 0.012, horns: true },
  marmot: { H: 0.22, L: 0.48, D: 0.24, W: 0.15, arch: 0.12, neckL: 0.05, neckA: 30, neckR0: 0.1, neckR1: 0.085, headL: 0.13, headH: 0.1, headW: 0.075, muzzleR: 0.03, muzzleDrop: 0.2, legR: 0.022, foot: 'paw', eyeR: 0.009,
    tail: [[0, 0, 0.04], [-0.08, -0.05, 0.035], [-0.15, -0.08, 0.02]], ears: [0.025, 0.022, 0.9, 0], res: 0.006 },
  lynx: { H: 0.64, L: 0.82, D: 0.32, W: 0.12, neckL: 0.18, neckA: 40, neckR0: 0.11, neckR1: 0.09, headL: 0.19, headH: 0.15, headW: 0.1, muzzleR: 0.034, muzzleDrop: 0.15, legR: 0.03, foot: 'paw', eyeR: 0.014,
    tail: [[0, 0, 0.045], [-0.08, -0.06, 0.04], [-0.12, -0.1, 0.03]], ears: [0.08, 0.038, 0.25, -0.05], res: 0.009, tufts: true },
  marten: { H: 0.24, L: 0.46, D: 0.13, W: 0.065, arch: 0.2, neckL: 0.1, neckA: 35, neckR0: 0.05, neckR1: 0.042, headL: 0.12, headH: 0.07, headW: 0.05, muzzleR: 0.012, muzzleDrop: 0.15, legR: 0.012, foot: 'paw', eyeR: 0.008,
    tail: [[0, 0, 0.03], [-0.12, -0.05, 0.048], [-0.25, -0.1, 0.048], [-0.34, -0.12, 0.02]], ears: [0.04, 0.025, 0.4, 0], res: 0.0055 },
});
Object.assign(FUR, {
  moose: [0.03, 200, [0, -0.4, -0.6]], roedeer: [0.012, 400, [0, -0.4, -0.7]], beaver: [0.02, 520, [0, -0.2, -0.9]], otter: [0.008, 800, [0, -0.1, -0.95]],
  ibex: [0.022, 300, [0, -0.6, -0.5]], marmot: [0.028, 380, [0, -0.4, -0.7]], lynx: [0.035, 360, [0, -0.3, -0.8]], marten: [0.025, 600, [0, -0.2, -0.9]],
});
// coat colours for the new mammals (sRGB); called from mammalColor
function mammalColor2(key, M, Ly, q, n, part) {
  const { H, D, L, W } = M, T = Ly.T, f = q.z, u = q.y, s = q.x;
  const belly = sm(H - D * 0.68, H - D * 0.9, u);
  const muz = sm(T[2] + M.headL * 0.55, T[2] + M.headL * 0.9, f);
  let c;
  switch (key) {
    case 'moose': c = lerp3([0.22, 0.16, 0.11], [0.3, 0.22, 0.15], noise3(q.x * 8, q.y * 8, q.z * 8)); if (part === 'leg') c = lerp3(c, [0.58, 0.52, 0.44], sm(H * 0.55, H * 0.25, u)); if (part === 'head') c = lerp3(c, [0.34, 0.26, 0.18], muz); break;
    case 'roedeer': c = [0.68, 0.38, 0.18]; if (part === 'body') { c = lerp3(c, [0.85, 0.78, 0.66], belly); if (f < -0.38 * L && u > H - D * 0.5 && Math.abs(s) < W * 0.7) c = lerp3(c, [0.95, 0.93, 0.88], sm(-0.38 * L, -0.48 * L, f)); }
      if (part === 'head') { c = lerp3(c, [0.12, 0.1, 0.08], muz * sm(T[1] - M.headH * 0.05, T[1] - M.headH * 0.25, u) * 0.8); c = lerp3(c, [0.95, 0.93, 0.88], sm(T[1] - M.headH * 0.3, T[1] - M.headH * 0.45, u) * muz); } if (part === 'leg') c = lerp3(c, [0.42, 0.3, 0.2], sm(H * 0.5, H * 0.2, u)); break;
    case 'beaver': c = lerp3([0.34, 0.22, 0.13], [0.45, 0.3, 0.17], noise3(q.x * 20, q.y * 20, q.z * 20)); if (part === 'tail') c = [0.2, 0.19, 0.19]; break;
    case 'otter': c = [0.33, 0.24, 0.15]; if (part === 'head' || part === 'body') c = lerp3(c, [0.82, 0.74, 0.6], sm(T[1] - M.headH * 0.2, T[1] - M.headH * 0.5, u) * sm(0.1 * L, 0.35 * L, f)); break;
    case 'ibex': c = lerp3([0.48, 0.42, 0.34], [0.58, 0.52, 0.42], noise3(q.x * 10, q.y * 10, q.z * 10)); if (part === 'body') c = lerp3(c, [0.72, 0.66, 0.56], belly); if (part === 'leg') c = lerp3(c, [0.25, 0.2, 0.16], sm(H * 0.6, H * 0.3, u) * 0.7); if (part === 'head') c = lerp3(c, [0.3, 0.24, 0.18], muz * 0.5); break;
    case 'marmot': c = lerp3([0.5, 0.4, 0.28], [0.66, 0.56, 0.4], noise3(q.x * 30, q.y * 30, q.z * 30)); if (part === 'head') { c = lerp3(c, [0.28, 0.22, 0.16], sm(T[1], T[1] + M.headH * 0.3, u)); c = lerp3(c, [0.86, 0.8, 0.7], muz); } if (part === 'tail') c = lerp3(c, [0.2, 0.16, 0.12], sm(-0.5 * L - 0.08, -0.5 * L - 0.14, f)); break;
    case 'lynx': { c = [0.72, 0.54, 0.34]; const spot = sm(0.62, 0.68, noise3(q.x * 26, q.y * 26, q.z * 26)); c = lerp3(c, [0.3, 0.2, 0.12], spot * (part === 'body' || part === 'leg' ? 0.8 : 0.3));
      if (part === 'body') c = lerp3(c, [0.92, 0.88, 0.8], belly); if (part === 'head') c = lerp3(c, [0.92, 0.88, 0.82], sm(T[1] - M.headH * 0.05, T[1] - M.headH * 0.3, u) * 0.8); if (part === 'ear') c = sm(0.04, 0.07, u - (T[1] + M.headH * 0.4)) > 0.5 ? [0.08, 0.07, 0.06] : [0.6, 0.48, 0.34];
      if (part === 'tail') c = lerp3(c, [0.06, 0.05, 0.05], sm(-0.5 * L - 0.07, -0.5 * L - 0.11, f)); break; }
    case 'marten': c = [0.34, 0.21, 0.11]; if (part === 'body' || part === 'head') c = lerp3(c, [0.92, 0.78, 0.44], sm(T[1] - M.headH * 0.3, T[1] - M.headH * 0.55, u) * sm(0.15 * L, 0.38 * L, f)); if (part === 'leg') c = [0.24, 0.15, 0.08]; break;
    default: return null;
  }
  return c;
}
// species-specific extras: palmate antlers, ibex horns, lynx ear tufts, the beaver's paddle
function mammalExtras(key, M, Ly, addH, root, mat) {
  if (key === 'moose') {
    const g = new Geo(), col = () => srgb([0.62, 0.55, 0.44]);
    for (const sg of [1, -1]) {
      const b = new V3(...Ly.at(M.headL * 0.1, M.headH * 0.45, sg * M.headW * 0.45));
      const out = new V3(sg, 0.25, -0.15).normalize();
      addTube(g, [b, b.clone().addScaledVector(out, 0.22)], [0.05, 0.045], 8, 1, 1, null, col);
      const pc = b.clone().addScaledVector(out, 0.55).add(new V3(0, 0.12, -0.05));
      const palm = new THREE.SphereGeometry(1, 16, 10); palm.scale(0.42, 0.06, 0.3);
      palm.rotateZ(sg * 0.35); palm.translate(pc.x, pc.y, pc.z);
      const pp = palm.attributes.position; for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), z = pp.getZ(i); if (Math.abs(x - pc.x) > 0.3) pp.setY(i, pp.getY(i) + Math.sin(z * 30) * 0.04); }
      palm.computeVertexNormals();
      const cc = []; for (let i = 0; i < pp.count; i++) cc.push(...col()); palm.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3));
      addH(palm, HORN_MAT);
      for (let k = 0; k < 6; k++) { const a = (k / 5 - 0.5) * 1.6, t0 = pc.clone().add(new V3(sg * Math.cos(a) * 0.38, 0.02, Math.sin(a) * 0.28)); addTube(g, [t0, t0.clone().add(new V3(sg * 0.07, 0.12, Math.sin(a) * 0.05))], [0.028, 0.006], 5, 1, 1, null, col); }
    }
    addH(g.build(), HORN_MAT);
  }
  if (key === 'ibex' || key === 'roedeer') {
    const g = new Geo(), col = (p) => srgb(key === 'ibex' ? [0.5, 0.43, 0.32] : [0.4, 0.32, 0.22]);
    for (const sg of [1, -1]) {
      const b = new V3(...Ly.at(M.headL * 0.12, M.headH * 0.45, sg * M.headW * 0.3));
      const pts = [], rad = [];
      const n = key === 'ibex' ? 12 : 5, L2 = key === 'ibex' ? 0.75 : 0.2;
      for (let i = 0; i <= n; i++) { const t = i / n, a = t * (key === 'ibex' ? 2.2 : 0.4); pts.push(b.clone().add(new V3(sg * t * 0.08, Math.sin(a) * L2 * 0.45 + t * L2 * 0.3, -(1 - Math.cos(a)) * L2 * 0.4 - t * L2 * 0.1))); rad.push((key === 'ibex' ? 0.045 : 0.014) * (1 - t * 0.75) * (key === 'ibex' ? 1 + 0.12 * Math.max(0, Math.sin(t * 60)) : 1)); }
      addTube(g, pts, rad, 8, 1, 1, null, col);
    }
    addH(g.build(), HORN_MAT);
    if (key === 'ibex') { const bd = new Geo(); addTube(bd, [new V3(...Ly.at(M.headL * 0.78, -M.headH * 0.45)), new V3(...Ly.at(M.headL * 0.72, -M.headH * 0.85))], [0.02, 0.006], 6, 1, 1, null, () => srgb([0.3, 0.25, 0.2])); addH(bd.build(), mat); }
  }
  if (key === 'lynx') {
    const g = new Geo();
    for (const sg of [1, -1]) { const b = new V3(...Ly.at(M.headL * 0.02, M.headH * 0.42, sg * M.headW * 0.58)).add(new V3(sg * Math.sin(0.25) * 0.08, Math.cos(0.25) * 0.08, 0.005)); addTube(g, [b, b.clone().add(new V3(sg * 0.005, 0.045, 0))], [0.004, 0.001], 4, 1, 1, null, () => [0.01, 0.01, 0.01]); }
    addH(g.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
  }
}

// ---------------------------------------------------------------- birds, frog, fish, bat
function meshPrims(prims, res, colFn) { const [mn, mx] = primBounds(prims, res * 2); return surfaceNets(sdfOf(prims), mn, mx, res, colFn); }
const BIRDS = {
  heron: { bodyY: 0.62, body: [0.1, 0.13, 0.2], neck: 0.4, neckA: 70, head: 0.045, beak: 0.13, leg: 0.58, wing: 0.7, tailL: 0.12,
    col: (q, part) => part === 'head' ? (Math.abs(q.x) < 0.012 && q.y > 1.05 ? [0.05, 0.05, 0.06] : [0.92, 0.92, 0.9]) : part === 'neck' ? (Math.abs(q.x) < 0.012 && q.z > 0 ? [0.2, 0.2, 0.22] : [0.85, 0.85, 0.84]) : part === 'wing' ? [0.5, 0.52, 0.56] : part === 'beak' ? [0.85, 0.7, 0.25] : part === 'leg' ? [0.55, 0.45, 0.25] : [0.58, 0.6, 0.63] },
  eagle: { bodyY: 0.3, body: [0.14, 0.15, 0.28], neck: 0.1, neckA: 30, head: 0.075, beak: 0.06, hook: true, leg: 0.2, wing: 1.0, tailL: 0.22,
    col: (q, part) => part === 'head' ? lerp3([0.35, 0.24, 0.14], [0.75, 0.58, 0.3], sm(0.0, 0.05, q.y - 0.38) + 0.3) : part === 'beak' ? [0.25, 0.22, 0.2] : part === 'leg' ? [0.85, 0.7, 0.25] : [0.24, 0.17, 0.11] },
  kingfisher: { bodyY: 0.05, body: [0.028, 0.028, 0.05], neck: 0.0, neckA: 30, head: 0.026, beak: 0.045, leg: 0.02, wing: 0.07, tailL: 0.03,
    col: (q, part) => part === 'beak' ? [0.06, 0.06, 0.06] : part === 'leg' ? [0.85, 0.3, 0.2] : (part === 'body' && q.y < 0.05) || (part === 'head' && q.y < 0.085 && Math.abs(q.x) > 0.012) ? [0.92, 0.48, 0.16] : part === 'head' && q.y < 0.075 && q.z > 0.04 ? [0.95, 0.95, 0.92] : [0.05, 0.55, 0.85] },
  mallard: { bodyY: 0.1, body: [0.11, 0.09, 0.2], neck: 0.09, neckA: 70, head: 0.045, beak: 0.055, flat: true, leg: 0.0, wing: 0.25, tailL: 0.08,
    col: (q, part) => part === 'head' ? [0.08, 0.36, 0.18] : part === 'neck' ? (q.y < 0.22 ? [0.95, 0.95, 0.92] : [0.08, 0.36, 0.18]) : part === 'beak' ? [0.9, 0.78, 0.2] : part === 'wing' ? (q.y > 0.13 && Math.abs(q.z) < 0.04 ? [0.15, 0.25, 0.7] : [0.55, 0.52, 0.48]) : q.z > 0.08 ? [0.45, 0.25, 0.15] : q.z < -0.15 ? [0.1, 0.1, 0.1] : [0.68, 0.68, 0.66] },
};
function buildBird(key) {
  const B = BIRDS[key], root = new THREE.Group(), res = Math.max(0.004, B.body[0] / 9);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
  const col = (part) => (q) => srgb(mottle(B.col(q, part), q, 0.06, 30 / B.body[0]));
  const by = B.bodyY, bl = B.body[2];
  const body = meshPrims([ell([0, by, 0], B.body, B.body[0] * 0.3), cone([0, by + B.body[1] * 0.2, -bl * 0.7], [0, by + B.body[1] * 0.1, -bl * 0.7 - B.tailL], B.body[0] * 0.5, B.body[0] * 0.15, B.body[0] * 0.2)], res, col('body'));
  root.add(new THREE.Mesh(body, mat));
  // neck + head pivot at the front of the body
  const nb = new V3(0, by + B.body[1] * 0.5, bl * 0.75), A = B.neckA * Math.PI / 180;
  const nt = nb.clone().add(new V3(0, Math.sin(A) * B.neck, Math.cos(A) * B.neck * 0.4));
  const head = new THREE.Group(); head.position.copy(nb); root.add(head);
  const hc = nt.clone().add(new V3(0, B.head * 0.4, B.head * 0.6));
  const hp = [ell([hc.x, hc.y, hc.z], [B.head * 0.85, B.head, B.head * 1.15], B.head * 0.3)];
  if (B.neck > 0.02) hp.push(cone([nb.x, nb.y, nb.z], [nt.x, nt.y, nt.z], B.body[0] * 0.45, B.head * 0.55, B.head * 0.5));
  const hg = meshPrims(hp, res * 0.8, (q, n) => srgb(B.col(q, q.y < hc.y - B.head * 0.6 && B.neck > 0.02 ? 'neck' : 'head')));
  hg.translate(-nb.x, -nb.y, -nb.z); head.add(new THREE.Mesh(hg, mat));
  const bk = new Geo(), tip = hc.clone().add(new V3(0, B.hook ? -B.head * 0.5 : -B.head * 0.15, B.head * 0.9 + B.beak));
  addTube(bk, [hc.clone().add(new V3(0, -B.head * 0.1, B.head * 0.8)), hc.clone().add(new V3(0, -B.head * 0.15, B.head * 0.9 + B.beak * 0.6)), tip], [B.head * (B.flat ? 0.45 : 0.32), B.head * (B.flat ? 0.38 : 0.18), 0.002], 7, 1, 1, null, () => srgb(B.col(tip, 'beak')));
  if (B.flat) { const pp = bk.p; for (let i = 1; i < pp.length; i += 3) pp[i] = hc.y - B.head * 0.15 + (pp[i] - (hc.y - B.head * 0.15)) * 0.35; }
  const bkg = bk.build(true); bkg.translate(-nb.x, -nb.y, -nb.z); head.add(new THREE.Mesh(bkg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 })));
  for (const sg of [1, -1]) { const e = eyeGeo(hc.clone().add(new V3(sg * B.head * 0.72, B.head * 0.2, B.head * 0.45)), B.head * 0.16, sg); e.translate(-nb.x, -nb.y, -nb.z); head.add(new THREE.Mesh(e, EYE_VMAT)); const g = eyeGlint(hc.clone().add(new V3(sg * B.head * 0.72, B.head * 0.2, B.head * 0.45)), B.head * 0.16, sg); g.translate(-nb.x, -nb.y, -nb.z); head.add(new THREE.Mesh(g, GLINT_MAT)); }
  // wings: flattened lobes hinged at the shoulder
  const wings = [];
  for (const sg of [1, -1]) {
    const sh = new V3(sg * B.body[0] * 0.8, by + B.body[1] * 0.45, bl * 0.25);
    const wgeo = meshPrims([ell([sg * B.wing * 0.45, 0, -bl * 0.25], [B.wing * 0.5, B.body[0] * 0.12, Math.max(B.wing * 0.22, bl * 0.45)], B.wing * 0.1), ell([sg * B.wing * 0.85, 0, -bl * 0.35], [B.wing * 0.2, B.body[0] * 0.08, B.wing * 0.16], B.wing * 0.1)], res, (q) => srgb(mottle(B.col(q.clone().add(sh), 'wing'), q, 0.08, 20 / B.wing)));
    const w = new THREE.Group(); w.position.copy(sh); w.add(new THREE.Mesh(wgeo, mat)); w.userData.s = sg; w.userData.fold = true; w.rotation.set(0, sg * 1.38, sg * 0.12); root.add(w); wings.push(w);
  }
  if (B.leg > 0.01) for (const sg of [1, -1]) { const lg = new Geo(); addTube(lg, [new V3(sg * B.body[0] * 0.35, by - B.body[1] * 0.6, 0), new V3(sg * B.body[0] * 0.38, by * 0.45, -0.01), new V3(sg * B.body[0] * 0.38, 0.0, 0.02)], [B.body[0] * 0.09, B.body[0] * 0.06, B.body[0] * 0.05], 5, 1, 1, null, () => srgb(B.col(new V3(), 'leg'))); root.add(new THREE.Mesh(lg.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }))); }
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { root, parts: { head, wings, legs: [] } };
}
function buildFrog() {
  const root = new THREE.Group(), r = 0.0025;
  const col = (q) => { const spot = sm(0.6, 0.66, noise3(q.x * 140, q.y * 140, q.z * 140)); let c = lerp3([0.42, 0.38, 0.2], [0.18, 0.15, 0.1], spot); if (q.y < 0.022) c = [0.85, 0.8, 0.6]; if (Math.abs(q.x) > 0.018 && q.z > 0.03 && q.y > 0.03) c = [0.2, 0.14, 0.1]; return srgb(c); };
  const prims = [ell([0, 0.03, 0], [0.028, 0.022, 0.045], 0.01), ell([0, 0.035, 0.04], [0.025, 0.018, 0.025], 0.012),
    ell([0.026, 0.02, -0.025], [0.014, 0.014, 0.03], 0.008), ell([-0.026, 0.02, -0.025], [0.014, 0.014, 0.03], 0.008),
    ell([0.032, 0.008, 0.0], [0.01, 0.006, 0.028], 0.006), ell([-0.032, 0.008, 0.0], [0.01, 0.006, 0.028], 0.006),
    cone([0.016, 0.02, 0.035], [0.022, 0.003, 0.05], 0.006, 0.004, 0.005), cone([-0.016, 0.02, 0.035], [-0.022, 0.003, 0.05], 0.006, 0.004, 0.005)];
  root.add(new THREE.Mesh(meshPrims(prims, r, col), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25 })));
  const head = new THREE.Group(); root.add(head);
  for (const sg of [1, -1]) root.add(new THREE.Mesh(sphereGeo(new V3(sg * 0.014, 0.05, 0.048), 0.006, [1, 1, 1]), EYE_MAT));
  root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { root, parts: { head, legs: [], wings: [] } };
}
function buildTrout() {
  const root = new THREE.Group(), r = 0.006;
  const col = (q) => { let c = lerp3([0.25, 0.27, 0.15], [0.72, 0.58, 0.28], sm(0.03, -0.01, q.y)); if (q.y < -0.025) c = [0.88, 0.85, 0.72];
    const sp = noise3(q.x * 90, q.y * 90, q.z * 90); if (sp > 0.7) c = sp > 0.78 && q.y < 0.01 ? [0.75, 0.15, 0.1] : [0.08, 0.06, 0.05]; return srgb(c); };
  const prims = [ell([0, 0, 0], [0.035, 0.055, 0.2], 0.02), cone([0, 0, -0.17], [0, 0, -0.24], 0.02, 0.008, 0.01), ell([0, 0, -0.27], [0.006, 0.05, 0.035], 0.01), ell([0, 0.06, -0.02], [0.004, 0.025, 0.04], 0.01)];
  const body = new THREE.Mesh(meshPrims(prims, r, col), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.15 }));
  root.add(body);
  for (const sg of [1, -1]) root.add(new THREE.Mesh(sphereGeo(new V3(sg * 0.022, 0.012, 0.15), 0.008, [1, 1, 1]), EYE_MAT));
  const head = new THREE.Group(); root.add(head);
  return { root, parts: { head, legs: [], wings: [], body } };
}
function buildBat() {
  const root = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: 0x2a201a, roughness: 0.8, side: THREE.DoubleSide });
  root.add(new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8).scale(0.018, 0.016, 0.035), mat));
  const hd = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), mat); hd.position.set(0, 0.006, 0.035); root.add(hd);
  const wings = [];
  for (const sg of [1, -1]) {
    const s = new THREE.Shape(); s.moveTo(0, 0.02); s.lineTo(sg * 0.07, 0.03); s.lineTo(sg * 0.13, 0.0); s.lineTo(sg * 0.1, -0.02); s.lineTo(sg * 0.065, -0.008); s.lineTo(sg * 0.035, -0.03); s.lineTo(0, -0.025);
    const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2);
    const w = new THREE.Group(); w.add(new THREE.Mesh(g, mat)); w.userData.s = sg; root.add(w); wings.push(w);
  }
  root.scale.setScalar(1.6);
  return { root, parts: { head: new THREE.Group(), legs: [], wings } };
}

// ---------------------------------------------------------------- where they live
function hauntsFor2(H, placed, farEnough) {
  if (SNAP) { // only the heron, mallard, roe deer and marten of the cast need their own spots
    const near = (cx, cz, rad, score, seed) => { const p = bestSpot(cx, cz, rad, score, 2500, seed); return p ? new V3(p.x, height(p.x, p.z), p.z) : new V3(cx, height(cx, cz), cz); };
    H.roedeer = near(START.x + 140, START.z + 60, 120, (x, z) => meadow(x, z) * 3 - Math.abs(density(x, z) - 0.42) * 6 + (farEnough(x, z, 45) ? 0 : -9), 12);
    H.marten = near(60, 60, 90, (x, z) => oldgrowth(x, z) * 2 + (farEnough(x, z, 30) ? 0 : -9) - (Math.hypot(x - 60, z - 60) < 20 ? 9 : 0), 18);
    H.heron = near(MARSH.x - 30, MARSH.z + 30, 120, (x, z) => { const w = waterAt(x, z), d = w - height(x, z); return d > 0.05 && d < 0.45 ? 5 + marshW(x, z) : -9; }, 19);
    H.heron.y = Math.max(H.heron.y, waterAt(H.heron.x, H.heron.z) - 0.3);
    H.mallard = new V3(LAKE.x - 40, LAKE.level, LAKE.z + 10);
    for (const k of Snap.CAST) if (!H[k]) H[k] = new V3(START.x, height(START.x, START.z), START.z);   // Ghost.place() moves every spirit onto the ride
    return;
  }
  const near = (cx, cz, rad, score, seed) => { const p = bestSpot(cx, cz, rad, score, 2500, seed); return p ? new V3(p.x, height(p.x, p.z), p.z) : new V3(cx, height(cx, cz), cz); };
  const riverAt = (frac) => RIVER.pts[Math.floor(RIVER.pts.length * frac)];
  const shore = (x, z) => { const w = waterAt(x, z); return w === -Infinity ? -99 : -Math.abs(height(x, z) - w + 0.1) * 10; };
  H.moose = near(MARSH.x + 40, MARSH.z - 40, 110, (x, z) => marshW(x, z) * 4 + shore(x, z) * 0.1 + (farEnough(x, z, 40) ? 0 : -9), 11);
  H.roedeer = near(START.x + 140, START.z + 60, 120, (x, z) => meadow(x, z) * 3 - Math.abs(density(x, z) - 0.42) * 6 + (farEnough(x, z, 45) ? 0 : -9), 12);
  const rb = riverAt(0.9); H.beaver = near(rb.x, rb.z, 30, (x, z) => shore(x, z), 13);
  const ro = RIVER.pts.find((q) => q.s > RIVER.fallS + 90); H.otter = near(ro.x, ro.z, 25, (x, z) => shore(x, z), 14);
  H.ibex = near(200, -380, 140, (x, z) => alpine(x, z) * 3 + (1 - groundNormal(x, z).y) * 4 + height(x, z) * 0.01, 15);
  H.marmot = near(120, -330, 120, (x, z) => alpine(x, z) * 2 + groundNormal(x, z).y * 2 - (height(x, z) > 95 ? 9 : 0), 16);
  H.lynx = near(-60, -230, 140, (x, z) => conifer(x, z) * 2 + rockyRaw(x, z) + (farEnough(x, z, 60) ? 0 : -9), 17);
  H.marten = near(60, 60, 90, (x, z) => oldgrowth(x, z) * 2 + (farEnough(x, z, 30) ? 0 : -9) - (Math.hypot(x - 60, z - 60) < 20 ? 9 : 0), 18);
  H.heron = near(MARSH.x - 30, MARSH.z + 30, 120, (x, z) => { const w = waterAt(x, z), d = w - height(x, z); return d > 0.05 && d < 0.45 ? 5 + marshW(x, z) : -9; }, 19);
  H.heron.y = Math.max(H.heron.y, waterAt(H.heron.x, H.heron.z) - 0.3);
  H.eagle = new V3(SITES.cairn.x, height(SITES.cairn.x, SITES.cairn.z) + 55, SITES.cairn.z);
  const rk = riverAt(0.97); H.kingfisher = near(rk.x, rk.z, 25, (x, z) => shore(x, z) + (gorge(x, z) > 0.3 ? -9 : 0), 20);
  H.mallard = new V3(LAKE.x - 40, LAKE.level, LAKE.z + 10);
  H.frog = near(POND.x, POND.z, POND.r + 12, (x, z) => shore(x, z) * 2, 21);
  const pool = RIVER.pts.find((q) => q.s > RIVER.fallS + 14); H.trout = new V3(pool.x, pool.L - 0.35, pool.z);
  const cm = CAVES[0].entrance; H.bat = new V3(cm.x, height(cm.x, cm.z) + 5, cm.z);
}

// ---------------------------------------------------------------- how the non-mammals move
function setWings(a, flap, t) {
  for (const w of a.parts.wings) {
    const s = w.userData.s;
    if (flap === 0) { w.rotation.set(0, s * (a.key === 'bat' ? 0.8 : 1.38), s * 0.12); }               // folded along the body
    else if (flap < 0) { w.rotation.set(0, 0, s * (0.05 + Math.sin(t * 0.8) * 0.04)); }                 // soaring, wings spread
    else w.rotation.set(0, 0, s * Math.sin(t * flap) * (a.key === 'bat' ? 1.1 : 0.75));
  }
}
function flyTo(a, to, h) { a.state = 'fly'; a.from = a.pos.clone(); a.to = to.clone(); a.flyT = 0; a.flyH = h; }
function updateSpecial(a, dt, dist, detect, pp) {
  const sp = a.sp, t = U.time.value + a.phase, r = a.rng, R = a.root;
  const away = () => { const d = new V3(a.pos.x - pp.x, 0, a.pos.z - pp.z).normalize(); return d; };
  if (a.state === 'fly') {
    const L = Math.max(1, a.from.distanceTo(a.to));
    a.flyT = Math.min(1, a.flyT + dt * sp.run / L);
    a.pos.lerpVectors(a.from, a.to, a.flyT); a.pos.y += Math.sin(a.flyT * Math.PI) * (a.flyH || 6);
    a.heading = Math.atan2(a.to.x - a.from.x, a.to.z - a.from.z);
    setWings(a, a.key === 'heron' ? 9 : 22, t);
    R.position.copy(a.pos); R.rotation.set(0.1, a.heading, 0);
    if (a.flyT >= 1) { a.state = 'idle'; a.timer = 6 + r() * 6; a.home.set(a.pos.x, 0, a.pos.z); }
    return;
  }
  switch (sp.gait) {
    case 'bird': { // the heron: wading slowly, stabbing, lifting off if you come too close
      if (dist < detect * 0.6) { let to = null; for (let k = 0; k < 30 && !to; k++) { const a2 = r() * TAU, d2 = 25 + r() * 40, x = a.base.x + Math.cos(a2) * d2, z = a.base.z + Math.sin(a2) * d2, w = waterAt(x, z); if (w > -Infinity && w - height(x, z) > 0.05 && w - height(x, z) < 0.45) to = new V3(x, w - 0.3, z); } if (to) { flyTo(a, to, 8); Audio_.flutter(a.pos); return; } }
      a.timer -= dt;
      if (a.timer < 0) { a.timer = 3 + r() * 6; a.walking = r() < 0.4; a.heading += (r() - 0.5) * 1.6; }
      if (a.walking) { const nx = a.pos.x + Math.sin(a.heading) * 0.25 * dt, nz = a.pos.z + Math.cos(a.heading) * 0.25 * dt, w = waterAt(nx, nz), d = w - height(nx, nz); if (d > 0 && d < 0.5) { a.pos.x = nx; a.pos.z = nz; } else a.heading += 1.5; }
      a.pos.y = Math.max(height(a.pos.x, a.pos.z), waterAt(a.pos.x, a.pos.z) - 0.32);
      setWings(a, 0, t);
      a.parts.head.rotation.x = Math.max(0, Math.sin(t * 0.7)) > 0.97 ? 0.9 : Math.sin(t * 0.3) * 0.1;
      R.position.copy(a.pos); R.rotation.set(0, a.heading, 0);
      break;
    }
    case 'soar': { // the eagle rides thermals in wide circles over the peaks
      a.ang = (a.ang || 0) + dt * 0.11;
      a.pos.set(a.base.x + Math.cos(a.ang) * 55, a.base.y + Math.sin(a.ang * 2.3) * 6, a.base.z + Math.sin(a.ang) * 55);
      a.heading = a.ang + Math.PI; setWings(a, -1, t);
      R.position.copy(a.pos); R.rotation.set(0, a.heading, -0.28);
      break;
    }
    case 'perch': { // the kingfisher: on a twig over the water, diving now and then
      if (!a.perchY) a.perchY = height(a.base.x, a.base.z) + 0.7;
      if (dist < detect * 0.6) { const q = riverNear(a.base.x, a.base.z), P = RIVER.pts, j = clamp(q.i + (r() < 0.5 ? -18 : 18), 0, P.length - 1); flyTo(a, new V3(P[j].x + P[j].w + 1, height(P[j].x + P[j].w + 1, P[j].z) + 0.7, P[j].z), 1.5); a.base = a.to.clone(); a.perchY = a.to.y; return; }
      a.timer -= dt;
      let dy = 0; if (a.timer < 1.2 && a.timer > 0) dy = -Math.sin((1.2 - a.timer) / 1.2 * Math.PI) * 0.9; if (a.timer < 0) a.timer = 8 + r() * 10;
      a.pos.set(a.base.x, a.perchY + dy, a.base.z); setWings(a, dy < -0.05 ? 30 : 0, t);
      a.heading = Math.atan2(pp.x - a.pos.x, pp.z - a.pos.z) + 1.2;
      R.position.copy(a.pos); R.rotation.set(0, a.heading, 0);
      break;
    }
    case 'swim': { // the mallard paddles slow circles, upending to feed
      a.ang = (a.ang || 0) + dt * 0.07;
      if (dist < detect * 0.5) { const d = away(); const to = new V3(a.pos.x + d.x * 40, LAKE.level, a.pos.z + d.z * 40); if (Math.hypot(to.x - LAKE.x, to.z - LAKE.z) < LAKE.r - 5) { flyTo(a, to, 4); a.base = to.clone(); return; } }
      const rr = a.snap ? 2.6 : 9, mx = a.base.x + Math.cos(a.ang) * rr, mz = a.base.z + Math.sin(a.ang) * rr; // on the photo ride it paddles on the pond, not the lake
      a.pos.set(mx, (a.snap ? waterAt(mx, mz) : LAKE.level) - 0.04 + Math.sin(t * 2) * 0.01, mz);
      a.heading = a.ang + Math.PI; setWings(a, 0, t);
      const dabble = Math.max(0, Math.sin(t * 0.25)) > 0.93;
      R.position.copy(a.pos); R.rotation.set(dabble ? 1.1 : 0, a.heading, 0);
      break;
    }
    case 'frog': {
      if (dist < detect && !a.hidden) { a.hidden = 25; Audio_.burst(Audio_.panner(a.pos), 600, 1, 0.15, 0.8, 'lowpass'); }
      if (a.hidden) { a.hidden -= dt; R.visible = false; if (a.hidden <= 0) a.hidden = 0; }
      a.pos.set(a.base.x, height(a.base.x, a.base.z), a.base.z);
      R.position.copy(a.pos); R.rotation.set(0, a.heading, 0);
      R.scale.y = 1 + Math.sin(t * 6) * 0.03; // breathing throat
      break;
    }
    case 'fish': {
      const fast = dist < detect ? 2.5 : 1;
      a.ang = (a.ang || 0) + dt * 0.25 * fast;
      a.pos.set(a.base.x + Math.cos(a.ang) * 2.2, a.base.y - (fast > 1 ? 0.5 : 0) + Math.sin(t) * 0.05, a.base.z + Math.sin(a.ang) * 2.2);
      a.heading = a.ang + Math.PI;
      R.position.copy(a.pos); R.rotation.set(0, a.heading, Math.sin(t * 2) * 0.05);
      if (a.parts.body) a.parts.body.rotation.y = Math.sin(t * 7 * fast) * 0.12;
      break;
    }
    case 'bat': {
      a.pos.set(a.base.x + Math.sin(t * 0.9) * 7 + Math.sin(t * 3.7) * 1.5, a.base.y + Math.sin(t * 1.7) * 1.5 + Math.sin(t * 5.1) * 0.4, a.base.z + Math.cos(t * 0.7) * 7 + Math.cos(t * 4.3) * 1.2);
      a.heading = Math.atan2(Math.cos(t * 0.9) * 0.9 * 7, -Math.sin(t * 0.7) * 0.7 * 7);
      setWings(a, 34, t);
      R.position.copy(a.pos); R.rotation.set(0, a.heading, Math.sin(t * 3) * 0.4);
      break;
    }
  }
}
