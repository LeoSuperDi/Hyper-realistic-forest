// ============================================================================
//  Easter egg: a mossy stone with a carved paw print hides near the start of
//  the trail (a tennis ball is the only hint). Press E beside it and Cookie the
//  cockapoo bounds out, gets her own cinematic and secret notebook page, and
//  follows you for the rest of the walk.
// ============================================================================
const SecretStone = {
  pos: null, pressed: false, mesh: null, cap: null,
  init() {
    const x = player.pos.x + 26, z = pathZ(player.pos.x + 26) + 21;
    this.pos = new V3(x, heightFast(x, z), z);
    const g = new THREE.Group(); g.position.copy(this.pos);
    const stone = new THREE.Mesh(makeRock(808, 0.38, 0.75), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
    stone.castShadow = stone.receiveShadow = true; g.add(stone);
    // carved paw-print "button" on top
    const btn = new THREE.Group(); btn.position.y = 0.24;
    const mat = new THREE.MeshStandardMaterial({ color: 0x8a8576, roughness: 0.6, emissive: 0x2a2410, emissiveIntensity: 0.0 });
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.02, 20), mat); pad.scale.z = 0.8; btn.add(pad);
    for (const [px, pz] of [[-0.05, -0.05], [-0.018, -0.075], [0.018, -0.075], [0.05, -0.05]]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.02, 12), mat); t.position.set(px, 0, pz); btn.add(t); }
    g.add(btn); this.cap = btn; this.capMat = mat;
    const toy = makeToy();
    toy.position.set(0.6, heightFast(x + 0.6, z + 0.25) - this.pos.y + 0.035, 0.25); toy.rotation.set(0, 0.7, 0.15);
    g.add(toy); this.toy = toy;
    scene.add(g); this.mesh = g;
    addObstacle(x, z, 0.4, 0.3, 'rock');
  },
  update(dt) {
    if (this.pressed) return;
    const d = Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
    if (d >= 2.6) { this.near = false; if (this.capMat.emissiveIntensity !== 0) this.capMat.emissiveIntensity = 0; return; }
    const fwd = new V3(0, 0, -1).applyQuaternion(camera.quaternion);
    const to = this.pos.clone().add(new V3(0, 0.25, 0)).sub(camera.position).normalize();
    const near = fwd.dot(to) > 0.8 && !player.notebook && !Cutscene.active;
    this.capMat.emissiveIntensity = near ? 0.4 + 0.3 * Math.sin(performance.now() * 0.006) : 0;
    this.near = near;
  },
  press() {
    if (!this.near || this.pressed) return;
    this.pressed = true; this.cap.position.y -= 0.012; this.capMat.emissiveIntensity = 0;
    Audio_.boop();
    setTimeout(() => Cookie.spawn(), 500);
  },
};

// Cookie's favourite toy: a fuzzy green plush with a red Santa hat
function makeToy() {
  const g = new THREE.Group();
  const fuzz = (hex) => { const m = new THREE.MeshStandardMaterial({ color: hex, roughness: 1 }); m.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec3 vTP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vTP = position;');
    sh.fragmentShader = 'varying vec3 vTP;\n' + GLSL_WORLD + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= 0.78 + 0.4 * vnoise2(vTP.xy * 900.0 + vTP.z * 700.0);'); };
    m.customProgramCacheKey = () => 'fuzz' + hex; return m; };
  const green = fuzz(0x8fd33a), dark = fuzz(0x3f9a2a), red = fuzz(0xd42a22), white = fuzz(0xf4efe6);
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; g.add(o); return o; };
  add(new THREE.SphereGeometry(1, 16, 12).scale(0.05, 0.035, 0.075), green, 0, 0, 0);                    // body
  add(new THREE.SphereGeometry(0.045, 16, 12), green, 0, 0.01, 0.1);                                      // head
  for (const [sx, sz, ry] of [[1, 0.04, 0.6], [-1, 0.04, -0.6], [1, -0.06, 2.4], [-1, -0.06, -2.4]]) {    // floppy limbs with darker cuffs
    const limb = add(new THREE.CapsuleGeometry(0.018, 0.075, 4, 10), green, sx * 0.07, -0.01, sz, Math.PI / 2, 0, 0); limb.rotation.y = ry;
    add(new THREE.SphereGeometry(0.021, 10, 8), dark, sx * 0.07 + Math.sin(ry) * 0.05, -0.01, sz + Math.cos(ry) * 0.05);
  }
  add(new THREE.ConeGeometry(0.04, 0.09, 16), red, 0, 0.02, 0.17, Math.PI / 2 + 0.3, 0, 0);               // Santa hat
  add(new THREE.TorusGeometry(0.04, 0.012, 8, 20), white, 0, 0.012, 0.135, 0.3, 0, 0);                    // hat brim
  add(new THREE.SphereGeometry(0.016, 10, 8), white, 0, 0.05, 0.215);                                     // pom-pom
  return g;
}

const Cookie = {
  a: null, barkT: 20,
  spawn() {
    const { root, parts, shells } = buildAnimal('cookie');
    const s = SecretStone.pos, f = new V3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    const p = new V3(player.pos.x + f.x * 3.2 - f.z * 0.8, 0, player.pos.z + f.z * 3.2 + f.x * 0.8);
    p.y = heightFast(p.x, p.z);
    this.a = { key: 'cookie', sp: COOKIE, root, parts, shells, pos: p, heading: Math.atan2(player.pos.x - p.x, player.pos.z - p.z), speed: 0, state: 'idle', phase: 0, headPitch: 0, frozen: false, sit: 0, climb: 0, tree: null };
    root.position.copy(p); scene.add(root);
    this.toy = SecretStone.toy; this.carry(true);
    Notebook.cookie.found = true; Notebook.cookie.first = new Date();
    Audio_.bark(p); setTimeout(() => Audio_.bark(p), 350);
    Cutscene.start(this.a, `<div class="cn">Cookie</div><div class="cl">a cockapoo — and a very good girl</div><div class="cc">secret companion found · ♥</div>`);
  },
  update(dt) {
    const a = this.a; if (!a) return;
    if (a.frozen) { animateQuadruped(a, dt, heightFast(a.pos.x, a.pos.z)); this.wag(1); return; }
    const pp = player.pos, f = new V3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    // heel slightly behind and to the side of the player
    const tx = pp.x - f.x * 1.8 + f.z * 1.1, tz = pp.z - f.z * 1.8 - f.x * 1.1;
    let dx = tx - a.pos.x, dz = tz - a.pos.z, d = Math.hypot(dx, dz);
    if (d > 45) { a.pos.set(pp.x - f.x * 6, 0, pp.z - f.z * 6); d = 0; }
    const want = d > 6 ? COOKIE.run : d > 1.2 ? Math.min(COOKIE.walk * 1.6, d * 1.4) : 0;
    a.speed = lerp(a.speed, want, clamp(dt * 4, 0, 1));
    if (a.speed > 0.05) {
      a.heading = turnTo(a.heading, Math.atan2(dx, dz), dt * 6);
      a.pos.x += Math.sin(a.heading) * a.speed * dt; a.pos.z += Math.cos(a.heading) * a.speed * dt;
      for (const o of obstaclesNear(a.pos.x, a.pos.z, 0)) { const ox = a.pos.x - o.x, oz = a.pos.z - o.z, od = Math.hypot(ox, oz); if (od < o.r + 0.25 && od > 1e-3) { a.pos.x = o.x + ox / od * (o.r + 0.25); a.pos.z = o.z + oz / od * (o.r + 0.25); } }
    } else a.heading = turnTo(a.heading, Math.atan2(pp.x - a.pos.x, pp.z - a.pos.z), dt * 2);
    a.state = a.speed > 0.1 ? 'walk' : 'idle';
    animateQuadruped(a, dt, heightFast(a.pos.x, a.pos.z));
    // sit when you stand still
    a.sit = lerp(a.sit, a.speed < 0.1 && !player.moving ? 1 : 0, clamp(dt * 3, 0, 1));
    if (a.sit > 0.01) {
      a.root.rotation.x -= 0.42 * a.sit; a.root.position.y -= 0.05 * a.sit;
      for (const L of a.parts.legs) L.rotation.x = L.userData.front ? 0.42 * a.sit : -1.25 * a.sit;
      a.parts.head.rotation.x = -0.25 * a.sit;
    }
    this.wag(a.speed > 0.1 ? 0.6 : 1);
    if (a.sit > 0.8) this.carry(false); else if (a.speed > 0.4) this.carry(true);
    const showFur = a.pos.distanceTo(camera.position) < 38;
    if (a.shells[0] && a.shells[0].visible !== showFur) for (const sh of a.shells) sh.visible = showFur;
    this.barkT -= dt;
    if (this.barkT < 0) { this.barkT = 25 + Math.random() * 40; Audio_.bark(a.pos); }
  },
  carry(inMouth) {
    const t = this.toy; if (!t || this.carrying === inMouth) return;
    this.carrying = inMouth;
    if (inMouth) { this.a.parts.head.add(t); t.position.set(0, -0.06, 0.15); t.rotation.set(0.2, Math.PI / 2, 0); t.scale.setScalar(0.85); }
    else {
      const a = this.a, f = new V3(Math.sin(a.heading), 0, Math.cos(a.heading));
      scene.add(t); t.scale.setScalar(0.85);
      const x = a.pos.x + f.x * 0.32, z = a.pos.z + f.z * 0.32;
      t.position.set(x, heightFast(x, z) + 0.03, z); t.rotation.set(0, a.heading + Math.PI / 2, 0.12);
    }
  },
  wag(k) { const t = this.a.parts.tail; if (t) { t.rotation.z = Math.sin(performance.now() * 0.022) * 0.7 * k; t.rotation.y = 0; } },
};
