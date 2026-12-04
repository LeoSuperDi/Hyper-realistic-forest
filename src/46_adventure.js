// ============================================================================
//  The adventure. Nobody tells you what to do: something happens — a call
//  rings out, a flock bursts from the canopy, your head turns toward it — and
//  a little robin starts leading you there, waiting for you, coming back for
//  you if you wander, while the mist thickens if you stray. Reach the animal,
//  record it, and after a pause the forest calls again.
// ============================================================================
const Adventure = {
  order: [], i: -1, state: 'idle', timer: 7, target: null, route: [], wp: 0, mist: 0,
  init() {
    // a winding route: always the nearest remaining creature, saving the rarest for last
    const left = ANIMALS.filter((a) => a.key !== 'bear' && a.key !== 'wolf');
    let p = player.pos.clone();
    while (left.length) {
      left.sort((a, b) => a.haunt.distanceTo(p) - b.haunt.distanceTo(p));
      const a = left.shift(); this.order.push(a); p = a.haunt;
    }
    this.order.push(...ANIMALS.filter((a) => a.key === 'wolf'), ...ANIMALS.filter((a) => a.key === 'bear'));
    Robin.init(); Flock.init();
  },
  next() {
    this.target = this.order.find((a) => Notebook.data[a.key].count === 0);
    if (!this.target) { this.state = 'done'; Robin.leave(); toast('<i>The forest is quiet now. Every page is full.</i>', 8000); return; }
    this.state = 'calling'; this.timer = 0;
    const a = this.target;
    a.calm = true;
    // the call, a flock bursting from the trees, and your head turning to look
    const dir = a.haunt.clone().sub(player.pos).setY(0).normalize();
    Audio_.call(a.key, player.pos.clone().addScaledVector(dir, 45).add(new V3(0, 6, 0)));
    Flock.burst(player.pos.clone().addScaledVector(dir, 22), dir);
    player.forceLook = { yaw: Math.atan2(-dir.x, -dir.z), t: 0 };
    this.buildRoute();
    Robin.appear(player.pos.clone().addScaledVector(dir, 4.5));
    this.chapters = (this.chapters || 0) + 1;
    if (this.chapters === 1) setTimeout(() => toast('<i>A robin hops closer, then flits away — as if it wants me to follow.</i>', 6500), 2600);
    this.waitT = 0;
  },
  buildRoute() {
    const a = this.target, from = player.pos.clone(), to = a.haunt.clone();
    const L = from.distanceTo(to), stop = clamp(a.sp.size * 30, 22, 45); // leave you at binocular distance
    const n = Math.max(1, Math.floor((L - stop) / 24));
    const dir = to.clone().sub(from).setY(0).normalize(), side = new V3(-dir.z, 0, dir.x);
    this.route = [];
    for (let k = 1; k <= n; k++) {
      const t = (k / n) * (L - stop);
      const p = from.clone().addScaledVector(dir, t).addScaledVector(side, Math.sin(k * 1.7 + L) * 7 * (k < n ? 1 : 0));
      const dp = Math.hypot(p.x - POND.x, p.z - POND.z);
      if (dp < POND.r + 4) { p.x = POND.x + (p.x - POND.x) / dp * (POND.r + 4); p.z = POND.z + (p.z - POND.z) / dp * (POND.r + 4); }
      p.y = heightFast(p.x, p.z);
      this.route.push(p);
    }
    this.wp = 0;
  },
  onFound(a) {
    if (this.target && a === this.target) { this.state = 'rest'; this.timer = 0; Robin.celebrate(); }
    else if (this.state !== 'done') { this.buildRoute(); }
  },
  update(dt) {
    if (!started || Cutscene.active || Intro.active) { Robin.update(dt); Flock.update(dt); return; }
    this.timer += dt;
    if (this.state === 'idle' && this.timer > 7 && this.autoChain) this.next();
    if (this.state === 'rest' && this.timer > 9) this.next();
    if (this.state === 'calling' || this.state === 'following') {
      this.state = 'following';
      const a = this.target;
      if (Notebook.data[a.key].count > 0) { this.state = 'rest'; this.timer = 0; }
      // hanging back from the robin? it waits, sings, and the diary notices
      const dR = Robin.pos ? Math.hypot(player.pos.x - Robin.pos.x, player.pos.z - Robin.pos.z) : 0;
      this.waitT = dR > 14 && Robin.state === 'perch' ? (this.waitT || 0) + dt : 0;
      if (this.waitT > 18) { this.waitT = -25; Robin.chirp(); toast('<i>The robin is waiting for me…</i>', 3500); }
      // nudge again now and then if you're dawdling
      if (this.timer > 50) { this.timer = 0; Audio_.call(a.key, a.pos.clone().add(new V3(0, 1, 0))); Robin.chirp(); }
      // wandered off: the mist closes in and the robin comes back for you
      const ref = Robin.pos || player.pos, d = Math.hypot(player.pos.x - ref.x, player.pos.z - ref.z);
      this.mist = lerp(this.mist, smoothstep(55, 120, d), dt * 0.5);
      if (d > 75 && Robin.state === 'perch') { this.buildRoute(); Robin.flyTo(player.pos.clone().add(new V3(Math.sin(player.yaw) * -5, 0, Math.cos(player.yaw) * -5))); this.wp = 0; }
    } else this.mist = lerp(this.mist, 0, dt * 0.5);
    scene.fog.density = lerp(0.00155, 0.02, this.mist);
    Robin.update(dt); Flock.update(dt);
  },
};

// ---------------------------------------------------------------- the robin guide
const Robin = {
  g: null, pos: null, state: 'hidden', t: 0, from: null, to: null, wings: [], chirpT: 3,
  init() {
    const g = new THREE.Group();
    const m = (c, r = 0.7) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
    const body = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10).scale(0.042, 0.04, 0.058), m(0x6b5440)); body.position.y = 0.06; g.add(body);
    const breast = this.breast = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10).scale(0.036, 0.034, 0.03), new THREE.MeshStandardMaterial({ color: 0xd8602a, roughness: 0.6, emissive: 0xd8602a, emissiveIntensity: 0.35 })); breast.position.set(0, 0.058, 0.03); g.add(breast);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), m(0x6b5440)); head.position.set(0, 0.1, 0.045); g.add(head);
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), m(0xd8602a)); face.position.set(0, 0.093, 0.063); g.add(face);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.02, 6), m(0x222222, 0.4)); beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.1, 0.08); g.add(beak);
    for (const s of [1, -1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), EYE_MAT); e.position.set(0.02 * s, 0.106, 0.064); g.add(e); }
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.006, 0.05), m(0x5a4636)); tail.position.set(0, 0.07, -0.07); tail.rotation.x = -0.4; g.add(tail); this.tail = tail;
    for (const s of [1, -1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.004, 0.05), m(0x5e4a38)); w.geometry.translate(0.035 * s, 0, 0); w.position.set(0.03 * s, 0.075, -0.005); g.add(w); w.userData.s = s; this.wings.push(w); }
    for (const s of [1, -1]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.03, 4), m(0x8a6a50)); l.position.set(0.012 * s, 0.015, 0.0); g.add(l); }
    g.visible = false;
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    scene.add(g); this.g = g;
  },
  appear(p) { this.pos = p.clone(); this.pos.y = heightFast(p.x, p.z); this.state = 'perch'; this.g.visible = true; this.chirp(); },
  flyTo(p) { this.from = this.pos.clone(); this.to = p.clone(); this.to.y = heightFast(p.x, p.z); this.state = 'fly'; this.t = 0; },
  chirp() { if (this.pos && Audio_.ctx) { const out = Audio_.panner(this.pos), t = Audio_.ctx.currentTime; let tt = t; for (let i = 0; i < 5; i++) { const f = 2600 + Math.random() * 2400, d = 0.07 + Math.random() * 0.1; Audio_.tone(out, tt, f, f * (0.75 + Math.random() * 0.5), d, 0.35); tt += d + 0.03; } } },
  celebrate() { this.chirp(); this.hop = 1; },
  leave() { if (!this.pos) return; this.flyTo(this.pos.clone().add(new V3(30, 0, -30))); this.leaving = true; },
  update(dt) {
    if (!this.pos || !this.g.visible) return;
    const A = Adventure;
    const dCam = this.pos.distanceTo(camera.position);
    this.breast.material.emissiveIntensity = lerp(0.35, 1.6, smoothstep(10, 45, dCam));
    this.g.scale.setScalar(2.1 * lerp(1, 1.6, smoothstep(15, 50, dCam)));
    if (this.state === 'fly') {
      const L = Math.max(1, this.from.distanceTo(this.to));
      this.t = Math.min(1, this.t + dt * 9 / L);
      const e = this.t * this.t * (3 - 2 * this.t);
      this.pos.lerpVectors(this.from, this.to, e); this.pos.y += Math.sin(this.t * Math.PI) * Math.min(5, L * 0.15) + (this.leaving ? this.t * 25 : 0);
      for (const w of this.wings) w.rotation.z = w.userData.s * Math.sin(performance.now() * 0.06) * 1.1;
      this.g.rotation.set(0.15, Math.atan2(this.to.x - this.from.x, this.to.z - this.from.z), 0);
      if (this.t >= 1) { this.state = 'perch'; if (this.leaving) { this.g.visible = false; this.leaving = false; } }
    } else {
      for (const w of this.wings) w.rotation.z = 0;
      // hop about, flick the tail, look at you
      const now = performance.now() * 0.001;
      this.g.rotation.set(0, Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z) + Math.sin(now * 1.3) * 0.5, 0);
      this.tail.rotation.x = -0.4 + Math.max(0, Math.sin(now * 5)) * 0.4;
      this.hop = Math.max(0, (this.hop || 0) - dt);
      // lead on when you come near
      const G = Guide.leading ? Guide : A;
      if ((G === Guide || A.state === 'following') && G.route.length) {
        const d = Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
        if (d < 11 && G.wp < G.route.length) { this.flyTo(G.route[G.wp]); G.wp++; this.chirp(); }
        this.chirpT -= dt;
        if (this.chirpT < 0) { this.chirpT = 4 + Math.random() * 4; if (d > 12) this.chirp(); }
      }
    }
    const bounce = this.state === 'perch' ? Math.abs(Math.sin(performance.now() * 0.008)) * 0.03 * (this.hop > 0 ? 6 : Math.sin(performance.now() * 0.0007) > 0.6 ? 1 : 0) : 0;
    this.g.position.set(this.pos.x, this.pos.y + bounce, this.pos.z);
  },
};

// ---------------------------------------------------------------- a flock bursting from the canopy
const Flock = {
  birds: [], t: 99,
  init() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.06, -0.12, 0, -0.02, 0, 0, -0.05, 0, 0, 0.06, 0.12, 0, -0.02, 0, 0, -0.05], 3));
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color: 0x1a1612, side: THREE.DoubleSide, roughness: 0.8 });
    for (let i = 0; i < 18; i++) { const m = new THREE.Mesh(geo, mat); m.visible = false; scene.add(m); this.birds.push({ m, p: new V3(), v: new V3(), ph: Math.random() * 10 }); }
  },
  burst(at, dir) {
    this.t = 0;
    for (const b of this.birds) {
      b.p.copy(at).add(new V3((Math.random() - 0.5) * 8, heightFast(at.x, at.z) - at.y + 9 + Math.random() * 6, (Math.random() - 0.5) * 8));
      b.v.copy(dir).multiplyScalar(7 + Math.random() * 4).add(new V3((Math.random() - 0.5) * 3, 4 + Math.random() * 3, (Math.random() - 0.5) * 3));
      b.m.visible = true;
    }
    if (Audio_.ctx) Audio_.flutter(at.clone().add(new V3(0, 10, 0)));
  },
  update(dt) {
    this.t += dt;
    for (const b of this.birds) {
      if (!b.m.visible) continue;
      b.v.y += dt * 0.6; b.p.addScaledVector(b.v, dt);
      b.m.position.copy(b.p); b.m.lookAt(b.p.clone().add(b.v));
      b.m.scale.set(1.3, 1.3 + Math.sin(performance.now() * 0.03 + b.ph) * 0.9, 1.3);
      if (this.t > 9) b.m.visible = false;
    }
  },
};

// ---------------------------------------------------------------- the robin as a gentle guide
// You explore freely. Only if nothing new has turned up for a while does the robin appear,
// sing, and lead you toward the nearest place or creature you have not found yet.
const Guide = {
  leading: false, route: [], wp: 0, last: 0, target: null,
  progress() { this.last = performance.now(); if (this.leading) this.stop(); },
  update() {
    if (!started || Intro.active || Cutscene.active || !player.hasNotebook) { this.last = this.last || performance.now(); return; }
    if (!this.last) this.last = performance.now();
    const quiet = (performance.now() - this.last) / 1000;
    if (!this.leading && quiet > (Tutorial.finished ? 210 : 120)) this.start();
    if (this.leading && this.target && Math.hypot(player.pos.x - this.target.x, player.pos.z - this.target.z) < 40) this.stop();
  },
  start() {
    const p = player.pos; let best = null, bd = 1e9, label = '';
    for (const k in SITES) { const st = SITES[k]; if (Discovery.found[k] || k === 'camp') continue; const d = Math.hypot(st.x - p.x, st.z - p.z); if (d < bd) { bd = d; best = st; label = st.name; } }
    for (const a of ANIMALS) { if (Notebook.data[a.key].count > 0 || !isActive(a.sp, DayNight.hour)) continue; const d = Math.hypot(a.pos.x - p.x, a.pos.z - p.z) * 1.3; if (d < bd) { bd = d; best = a.pos; label = ''; } }
    if (!best) return;
    this.target = new V3(best.x, 0, best.z); this.leading = true;
    const dir = this.target.clone().sub(p).setY(0); const L = dir.length(); dir.normalize();
    this.route = []; for (let k = 1; k * 24 < L - 25; k++) { const q = p.clone().addScaledVector(dir, k * 24); q.y = height(q.x, q.z); this.route.push(q); }
    this.wp = 0;
    Robin.appear(p.clone().addScaledVector(dir, 5));
    const lines = label ? [`<i>That robin again… heading toward ${label.replace(/^The /, 'the ')}.</i>`, `<i>I keep thinking about ${label.replace(/^The /, 'the ')}.</i>`] : ['<i>The robin seems to have found something.</i>'];
    toast(lines[Math.floor(Math.random() * lines.length)], 5000);
    this.last = performance.now();
  },
  stop() { this.leading = false; this.route = []; this.last = performance.now(); Robin.leave(); },
};
