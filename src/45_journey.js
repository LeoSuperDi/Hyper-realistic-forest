// ============================================================================
//  The journey: exactly one of each animal lives somewhere in Whisperwood,
//  each in its own haunt. Tracks lead from the trail to every haunt, signs
//  (owl pellets, stripped cones) mark the trickier ones, animals call out when
//  you're near, and the notebook holds a written clue for each. Finding one
//  plays a short cinematic.
// ============================================================================
const CLUES = {
  deer: 'Cloven hoofprints cross the trail toward an open glade. Stags bellow when they sense company.',
  fox: 'Neat, narrow prints in a single straight line — one paw in front of the other. Listen for a sharp bark.',
  wolf: 'Big paw prints heading far into the dark conifers. The howl carries a long way.',
  rabbit: 'Tiny paired prints at the sunny edge of a grassy clearing.',
  boar: 'Cloven prints and churned mud close to the pond. Grunting in the undergrowth.',
  bear: 'Huge, broad prints in the oldest spruce forest, far from the trail.',
  badger: 'Five-toed prints leading to a sett under dense broadleaf cover.',
  squirrel: 'Stripped spruce cones piled at the foot of a tall conifer. Chattering overhead.',
  hedgehog: 'Very small prints near the undergrowth. You may hear it snuffling before you see it.',
  owl: 'White pellets and a feather beneath a bare, dead tree. It hoots from its perch.',
};
const PRINT = { deer: ['hoof', 0.09], boar: ['hoof', 0.075], fox: ['paw', 0.055], wolf: ['paw', 0.1], bear: ['paw', 0.2], badger: ['paw', 0.06], rabbit: ['paw', 0.045], hedgehog: ['paw', 0.028], squirrel: ['paw', 0.03] };

function findHaunts() {
  const rng = mulberry32(2026), start = player.pos, H = {};
  const want = {
    deer: (x, z) => meadow(x, z) > 0.55,
    rabbit: (x, z) => meadow(x, z) > 0.3 && meadow(x, z) < 0.8,
    fox: (x, z) => density(x, z) > 0.4 && density(x, z) < 0.6,
    wolf: (x, z) => rocky(x, z) > 0.45 && Math.hypot(x - start.x, z - start.z) > 150,
    bear: (x, z) => biome(x, z) > 0.75 && rocky(x, z) < 0.2 && Math.hypot(x - start.x, z - start.z) > 240,
    boar: (x, z) => { const d = Math.hypot(x - POND.x, z - POND.z); return d > POND.r + 8 && d < POND.r + 40; },
    badger: (x, z) => oldgrowth(x, z) > 0.35 || (density(x, z) > 0.55 && biome(x, z) < 0.3),
    squirrel: (x, z) => density(x, z) > 0.5 && biome(x, z) > 0.45,
    hedgehog: (x, z) => density(x, z) > 0.35 && density(x, z) < 0.55 && biome(x, z) < 0.5,
  };
  const placed = [];
  const farEnough = (x, z, d) => placed.every((p) => Math.hypot(p.x - x, p.z - z) > d) && Math.hypot(x - start.x, z - start.z) > 70;
  const ok = (x, z) => Math.abs(x) < PLAY - 30 && Math.abs(z) < PLAY - 30 && pathDist(x, z) > 18 && Math.hypot(x - POND.x, z - POND.z) > POND.r + 3;
  for (const key of ['bear', 'wolf', 'boar', 'deer', 'rabbit', 'fox', 'badger', 'squirrel', 'hedgehog']) {
    let best = null;
    for (let tries = 0; tries < 6000 && !best; tries++) {
      const x = (rng() - 0.5) * (WORLD - 120), z = (rng() - 0.5) * (WORLD - 120);
      const sep = tries < 3000 ? 95 : 55;
      if (ok(x, z) && want[key](x, z) && farEnough(x, z, sep)) best = new V3(x, 0, z);
    }
    if (!best) { for (let tries = 0; tries < 4000 && !best; tries++) { const x = (rng() - 0.5) * (WORLD - 120), z = (rng() - 0.5) * (WORLD - 120); if (ok(x, z) && farEnough(x, z, 50)) best = new V3(x, 0, z); } }
    best.y = height(best.x, best.z); placed.push(best); H[key] = best;
  }
  // owl: a dead snag far from the start and from the others
  const snags = PERCHES.filter((p) => p.y - height(p.x, p.z) > 2).sort((a, b) => b.distanceTo(start) - a.distanceTo(start));
  const grove = PERCHES.filter((p) => oldgrowth(p.x, p.z) > 0.3 && farEnough(p.x, p.z, 50) && p.distanceTo(start) > 100);
  H.owl = grove.sort((a, b) => b.y - heightFast(b.x, b.z) - (a.y - heightFast(a.x, a.z)))[0] || snags.find((p) => farEnough(p.x, p.z, 60) && p.distanceTo(start) > 120) || snags[0] || PERCHES[0] || new V3(POND.x + 30, heightFast(POND.x + 30, POND.z), POND.z);
  hauntsFor2(H, placed, farEnough);
  return H;
}

function spawnAnimals() {
  const H = findHaunts();
  for (const key of Object.keys(SPECIES)) {
    if (SNAP && !Snap.CAST.includes(key)) continue; // the photo ride only ever meets its cast
    const sp = SPECIES[key], r = mulberry32(key.length * 977 + 5);
    const root = new THREE.Group(), parts = null, shells = null; root.visible = false;
    const h = H[key];
    const a = { key, sp, root, parts, pos: h.clone(), heading: r() * TAU, speed: 0, state: 'idle', timer: r() * 5, home: new V3(h.x, 0, h.z), haunt: h.clone(),
      target: null, phase: r() * 10, headPitch: 0, headYaw: 0, alert: 0, climb: 0, tree: null, perch: key === 'owl' ? h : null, flyT: 0, from: null, to: null, rng: r,
      callT: 8 + r() * 15, frozen: false, shells, built: false, base: h.clone() };
    root.position.copy(a.pos);
    scene.add(root);
    ANIMALS.push(a);
  }
  makeTracks(H);
}
// assemble the real model the first time you come near
function buildInto(a) {
  const { root, parts, shells } = buildAnimal(a.key);
  scene.remove(a.root); a.root = root; a.parts = parts; a.shells = shells; a.built = true;
  root.position.copy(a.pos); scene.add(root);
  if (a.key === 'deer') { /* stag */ }
}

// ---------------------------------------------------------------- tracks & signs
function makeTracks(H) {
  const hoof = new Geo(), paw = new Geo();
  const mud = srgb([0.11, 0.08, 0.055]);
  const blob = (g, cx, cz, rx, rz, rot = 0) => {
    const c = g.v(new V3(cx, 0.006, cz), new V3(0, 1, 0), 0, 0, mud.map((x) => x * 0.7)), ring = [];
    for (let s = 0; s <= 10; s++) { const a = (s / 10) * TAU, x = Math.cos(a) * rx, z = Math.sin(a) * rz; ring.push(g.v(new V3(cx + x * Math.cos(rot) - z * Math.sin(rot), 0.004, cz + x * Math.sin(rot) + z * Math.cos(rot)), new V3(0, 1, 0), 0, 0, mud)); }
    for (let s = 0; s < 10; s++) g.tri(c, ring[s + 1], ring[s]);
  };
  // cloven hoof: two teardrops; paw: heel pad + four toes (unit size ~1)
  blob(hoof, -0.18, 0, 0.16, 0.45, 0.08); blob(hoof, 0.18, 0, 0.16, 0.45, -0.08);
  blob(paw, 0, -0.12, 0.3, 0.24);
  for (const [x, z] of [[-0.32, 0.22], [-0.11, 0.38], [0.11, 0.38], [0.32, 0.22]]) blob(paw, x, z, 0.1, 0.13);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 });
  const fields = { hoof: new Field([{ parts: [[hoof.build(), mat, false]], dist: 45 }], 0.3), paw: new Field([{ parts: [[paw.build(), mat, false]], dist: 45 }], 0.3) };
  const n = new V3();
  for (const key of Object.keys(PRINT)) {
    const [kind, size] = PRINT[key], h = H[key];
    if (SNAP && farFromPond(h.x, h.z)) continue; // beyond view
    // a trail from the nearest stretch of path to the haunt, plus a short loop around it
    const sx = h.x + (Math.random() < 0.5 ? -1 : 1) * 30 * (mulberry32(key.length)() + 0.5), sz = pathZ(sx);
    const legs = [[new V3(sx, 0, sz), h], [h, new V3(h.x + 14, 0, h.z - 9)]];
    for (const [p0, p1] of legs) {
      const L = p0.distanceTo(p1), stride = Math.max(0.35, size * 6);
      const dir = p1.clone().sub(p0).normalize();
      let side = 1;
      for (let t = 0; t < L; t += stride) {
        const wob = Math.sin(t * 0.08 + key.length) * 3;
        const x = p0.x + dir.x * t - dir.z * wob + (-dir.z) * side * size * 1.2, z = p0.z + dir.z * t + dir.x * wob + dir.x * side * size * 1.2;
        if (Math.hypot(x - POND.x, z - POND.z) < POND.r) continue;
        normalFast(x, z, n);
        fields[kind].add(x, heightFast(x, z), z, Math.atan2(dir.x, dir.z), size, size, [n.z * 0.8, -n.x * 0.8]);
        side = -side;
      }
    }
  }
  // signs: owl pellets & feathers, stripped cones under the squirrel's tree, rooted earth by the boar
  const pel = new Field([{ parts: [[pebbleGeo(4), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, color: 0xd8d2c4 }), false]], dist: 40 }], 0.1);
  const cones = new Field([{ parts: [[coneGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, color: 0xc8a080 }), false]], dist: 40 }], 0.1);
  const rr = mulberry32(31);
  for (let i = 0; i < 14; i++) { const a = rr() * TAU, d = rr() * 1.6, x = H.owl.x + Math.cos(a) * d, z = H.owl.z + Math.sin(a) * d; pel.add(x, heightFast(x, z), z, rr() * TAU, 0.025 + rr() * 0.02); }
  for (let i = 0; i < 26; i++) { const a = rr() * TAU, d = 0.5 + rr() * 2, x = H.squirrel.x + Math.cos(a) * d, z = H.squirrel.z + Math.sin(a) * d; cones.add(x, heightFast(x, z), z, rr() * TAU, 0.7 + rr() * 0.5); }
  const churn = new Field([{ parts: [[mossGeo(9), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, color: 0x3a2618 }), false]], dist: 60 }], 0.5);
  for (let i = 0; i < 18; i++) { const a = rr() * TAU, d = rr() * 7, x = H.boar.x + Math.cos(a) * d, z = H.boar.z + Math.sin(a) * d; churn.add(x, heightFast(x, z) - 0.03, z, rr() * TAU, 0.3 + rr() * 0.4, 0.25); }
  for (const f of [fields.hoof, fields.paw, pel, cones, churn]) { f.finalize(); FIELDS.push(f); }
}

// calls: each animal makes itself heard now and then when you're within earshot
function updateCalls(dt) {
  for (const a of ANIMALS) {
    if (a.frozen) continue;
    a.callT -= dt;
    if (a.callT > 0) continue;
    a.callT = 14 + a.rng() * 22;
    const d = a.pos.distanceTo(player.pos);
    if (d < (a.key === 'wolf' || a.key === 'owl' || a.key === 'deer' ? 160 : 70)) Audio_.call(a.key, a.pos.clone().add(new V3(0, a.sp.size * 0.6, 0)));
  }
}

// ---------------------------------------------------------------- discovery cinematic
const Cutscene = {
  active: false, t: 0, a: null, dur: 8.2,
  start(a, title) {
    this.active = true; this.t = 0; this.a = a; this.captured = false;
    a.frozen = true; a.state = 'idle'; a.speed = 0;
    player.binocHeld = false; player.binoc = 0;
    this.p0 = camera.position.clone(); this.q0 = camera.quaternion.clone();
    const c = a.root.position.clone().add(new V3(0, a.sp.size * 0.45, 0));
    this.center = c;
    const R = Math.max(1.3, a.sp.size * 3.2);
    this.R = R;
    // pick a clear orbit start angle close to the player's side
    const base = Math.atan2(this.p0.x - c.x, this.p0.z - c.z);
    this.ang0 = base;
    for (const off of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4, Math.PI]) {
      const ang = base + off, p = this.orbitPos(ang, 0);
      if (!lineBlocked(p, c) && !obstaclesNear(p.x, p.z, 0).some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r + 0.4)) { this.ang0 = ang; break; }
    }
    this.dir = Math.sin(base * 7) > 0 ? 1 : -1;
    U.clear.value.set(c.x, c.y, c.z, R + 0.6);
    document.body.classList.add('cinema');
    $('ctitle').innerHTML = title || `<div class="cn">${a.sp.name}</div><div class="cl">${a.sp.latin}</div><div class="cc">${['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][Math.max(0, Object.values(Notebook.data).filter((x) => x.count > 0).length - 1)]}</div>`;
    if (a.shells) for (const sh of a.shells) sh.visible = true;
    Audio_.chord();
  },
  orbitPos(ang, k) {
    const c = this.center, R = this.R * (1 - 0.12 * k);
    const p = new V3(c.x + Math.sin(ang) * R, 0, c.z + Math.cos(ang) * R);
    p.y = Math.max(heightFast(p.x, p.z) + Math.min(0.75, 0.25 + this.a.sp.size * 0.45) + this.a.sp.size * 0.2, c.y + this.a.sp.size * 0.15 + 0.15 * k);
    return p;
  },
  skip() { if (this.active && this.t > 1.0) this.t = Math.max(this.t, this.dur - 0.9); },
  update(dt) {
    this.t += dt;
    const t = this.t, a = this.a, c = this.center;
    const ease = (x) => x * x * (3 - 2 * x);
    const k = clamp((t - 1.3) / 5.6, 0, 1);
    const orbit = this.orbitPos(this.ang0 + this.dir * k * 1.1, k);
    const look = new THREE.Matrix4();
    let pos, q = new THREE.Quaternion();
    const lookAt = (from, to) => { look.lookAt(from, to, new V3(0, 1, 0)); return new THREE.Quaternion().setFromRotationMatrix(look); };
    if (t < 1.3) { const e = ease(t / 1.3); pos = this.p0.clone().lerp(this.orbitPos(this.ang0, 0), e); q.slerpQuaternions(this.q0, lookAt(pos, c), Math.min(1, e * 1.4)); }
    else if (t < this.dur - 1.0) { pos = orbit; q = lookAt(pos, c.clone().add(new V3(0, 0.05 * Math.sin(t), 0))); }
    else { const e = ease(clamp((t - (this.dur - 1.0)) / 1.0, 0, 1)); pos = orbit.clone().lerp(this.p0, e); q.slerpQuaternions(lookAt(orbit, c), this.q0, e); }
    camera.position.copy(pos); camera.quaternion.copy(q);
    if (camera.fov !== 50) { camera.fov = lerp(camera.fov, 50, Math.min(1, dt * 3)); camera.updateProjectionMatrix(); }
    // the animal turns to regard you
    a.parts.head.rotation.y = lerp(a.parts.head.rotation.y, clamp(Math.atan2(pos.x - c.x, pos.z - c.z) - a.heading, -0.9, 0.9) * (a.key === 'owl' ? 1.8 : 0.6), dt * 2);
    if (!this.captured && t > 3.6) { this.captured = true; pendingCapture = a.key; }
    $('ctitle').classList.toggle('show', t > 1.6 && t < this.dur - 1.4);
    if (t >= this.dur) this.end();
  },
  end() {
    this.active = false; U.clear.value.w = 0; document.body.classList.remove('cinema'); $('ctitle').classList.remove('show');
    camera.fov = 68; camera.updateProjectionMatrix();
    const a = this.a; a.frozen = false; a.state = 'idle'; a.timer = 4;
    if (a.key === 'cookie') { toast('<b>Cookie</b> will follow you everywhere now.<br>She has her own secret page in your notebook <span class="k">N</span>', 6500); return; }
    const n = Object.values(Notebook.data).filter((x) => x.count > 0).length;
    toast(n >= Object.keys(SPECIES).length
      ? '<b>Every species recorded.</b><br>Your field journal of Whisperwood is complete.'
      : `<b>${a.sp.name}</b> — sketched into your notebook <span class="k">N</span>`, 4500);
    Adventure.onFound(a);
  },
};
