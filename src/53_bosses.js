// ============================================================================
//  Bosses. Each guards a place on the Long Road. They sleep until you come near,
//  telegraph every attack (red ground marks) and drop gear when they fall.
// ============================================================================
const BM = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.85, metalness: 0 }, o));
const glow = (color, k = 2.2) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.4, fog: false });
function mesh(geo, mat, x = 0, y = 0, z = 0, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; if (parent) parent.add(m); return m; }
function limb(parent, x, y, z, len, r, mat, rot = 0) { // arm or leg hanging from a pivot at (x,y,z)
  const p = new THREE.Group(); p.position.set(x, y, z); p.rotation.x = rot; parent.add(p);
  mesh(new THREE.CylinderGeometry(r, r * 0.8, len, 8), mat, 0, -len / 2, 0, p); return p;
}

// ---- model builders: front of every model faces +z; return { g, arm, parts }
function buildHumanoid(o) {
  const g = new THREE.Group(), cloth = BM(o.cloth, { roughness: 0.8 }), skin = BM(o.skin || 0xc9a07c), metal = BM(o.metal || 0x8a8f98, { metalness: 0.8, roughness: 0.35 });
  const w = o.bulk || 1, legL = limb(g, -0.22 * w, 1.0, 0, 1.0, 0.13 * w, cloth), legR = limb(g, 0.22 * w, 1.0, 0, 1.0, 0.13 * w, cloth);
  const torso = mesh(new THREE.CylinderGeometry(0.42 * w, 0.34 * w, 1.0, 10), o.armor ? metal : cloth, 0, 1.55, 0, g);
  mesh(new THREE.SphereGeometry(0.2, 12, 10), skin, 0, 2.28, 0, g);
  limb(g, -0.5 * w, 1.95, 0, 0.9, 0.1 * w, o.armor ? metal : cloth, 0.3);
  const arm = limb(g, 0.5 * w, 1.95, 0, 0.9, 0.1 * w, o.armor ? metal : cloth, -0.3);
  if (o.helm) { mesh(new THREE.SphereGeometry(0.23, 12, 8, 0, TAU, 0, Math.PI * 0.55), metal, 0, 2.3, 0, g); if (o.horns) for (const s of [-1, 1]) { const h = mesh(new THREE.ConeGeometry(0.06, 0.4, 6), BM(0xe8e0c8), s * 0.24, 2.48, 0, g); h.rotation.z = -s * 0.7; } }
  if (o.hat) mesh(new THREE.ConeGeometry(0.28, 0.7, 10), cloth, 0, 2.7, 0, g);
  if (o.robe) { mesh(new THREE.ConeGeometry(0.7, 2.0, 12), cloth, 0, 1.0, 0, g); }
  if (o.cape) { const c = mesh(new THREE.BoxGeometry(0.8 * w, 1.5, 0.05), BM(o.cape, { side: THREE.DoubleSide }), 0, 1.5, -0.32, g); c.rotation.x = 0.12; }
  const wp = new THREE.Group(); wp.position.set(0, -0.9, 0.1); arm.add(wp);
  if (o.weapon === 'axe') { mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 6), BM(0x4a3320), 0, 0.1, 0.5, wp).rotation.x = Math.PI / 2; const b = mesh(new THREE.BoxGeometry(0.06, 0.5, 0.6), metal, 0, 0.1, 1.1, wp); b.rotation.x = 0; }
  else if (o.weapon === 'sword') { const b = mesh(new THREE.BoxGeometry(0.06, 0.02, 1.6), BM(0xdfe6ee, { metalness: 0.9, roughness: 0.2, emissive: o.glow || 0x000000, emissiveIntensity: 0.4 }), 0, 0, 1.0, wp); mesh(new THREE.BoxGeometry(0.4, 0.05, 0.06), metal, 0, 0, 0.2, wp); }
  else if (o.weapon === 'staff') { mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.8, 6), BM(0x2a2020), 0, 0.4, 0.4, wp); const orb = mesh(new THREE.SphereGeometry(0.2, 12, 10), glow(o.glow || 0x9a5cff, 2.6), 0, 1.9, 0.4, wp); g.userData.orb = orb; }
  else if (o.weapon === 'mace') { mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 6), BM(0x3a3a3a), 0, 0.2, 0.5, wp).rotation.x = Math.PI / 2; mesh(new THREE.IcosahedronGeometry(0.28, 0), metal, 0, 0.2, 1.15, wp); }
  return { g, arm, legL, legR, torso };
}
function buildTreeGiant() {
  const g = new THREE.Group(), bark = BM(0x4a3a2a, { roughness: 1 }), moss = BM(0x4d6d3a, { roughness: 1 }), leaf = BM(0x3f7a38, { roughness: 0.9 });
  for (const s of [-1, 1]) { const l = limb(g, s * 0.9, 3.2, 0, 3.2, 0.55, bark); mesh(new THREE.SphereGeometry(0.75, 8, 6), moss, 0, -3.2, 0.1, l); }
  mesh(new THREE.CylinderGeometry(1.4, 1.9, 4.2, 10), bark, 0, 5.0, 0, g); mesh(new THREE.SphereGeometry(1.5, 10, 8), moss, 0.3, 6.2, 0.3, g).scale.set(1, 0.6, 1);
  const head = new THREE.Group(); head.position.set(0, 7.6, 0.6); g.add(head); mesh(new THREE.SphereGeometry(1.1, 10, 8), bark, 0, 0, 0, head).scale.set(1, 1.15, 1);
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.17, 8, 6), glow(0xd8e86a, 2), s * 0.38, 0.15, 0.95, head);
  mesh(new THREE.ConeGeometry(0.2, 0.55, 6), bark, 0, -0.1, 1.1, head).rotation.x = Math.PI / 2;
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; mesh(new THREE.IcosahedronGeometry(1.1 + (i % 3) * 0.2, 1), leaf, Math.cos(a) * 1.6, 1.1 + (i % 2) * 0.5, Math.sin(a) * 1.6, head); }
  mesh(new THREE.IcosahedronGeometry(1.7, 1), leaf, 0, 2, 0, head);
  const aL = limb(g, -1.8, 7.0, 0, 4.4, 0.5, bark, 0.2), arm = limb(g, 1.8, 7.0, 0, 4.4, 0.5, bark, -0.2);
  for (const a of [aL, arm]) for (let i = 0; i < 4; i++) { const f = mesh(new THREE.ConeGeometry(0.12, 1.2, 5), bark, (i - 1.5) * 0.28, -4.8, 0.1, a); f.rotation.x = Math.PI; }
  return { g, arm, head };
}
function buildStoneGiant() {
  const g = new THREE.Group(), rock = BM(0x4a4642, { roughness: 1, flatShading: true }), lava = glow(0xff7a2a, 2.4);
  for (const s of [-1, 1]) { const l = limb(g, s * 1.0, 3.0, 0, 3.0, 0.7, rock); mesh(new THREE.DodecahedronGeometry(0.95, 0), rock, 0, -3.0, 0.2, l); }
  mesh(new THREE.DodecahedronGeometry(2.3, 0), rock, 0, 5.0, 0, g).scale.set(1.15, 1.2, 0.95);
  for (let i = 0; i < 7; i++) { const a = i * 2.1; mesh(new THREE.BoxGeometry(0.12, 1.2 + (i % 3) * 0.5, 0.12), lava, Math.cos(a) * 1.9, 4.6 + (i % 4) * 0.5, Math.sin(a) * 1.7 + 0.4, g).rotation.z = (i - 3) * 0.3; }
  const head = mesh(new THREE.DodecahedronGeometry(1.0, 0), rock, 0, 7.5, 0.3, g);
  for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(0.3, 0.12, 0.1), lava, s * 0.38, 7.55, 1.2, g);
  const flame = mesh(new THREE.ConeGeometry(0.7, 2.2, 7), glow(0xff5a1a, 2), 0, 9.0, 0.3, g); g.userData.flame = flame;
  const aL = limb(g, -2.6, 6.6, 0, 4.6, 0.8, rock, 0.15), arm = limb(g, 2.6, 6.6, 0, 4.6, 0.8, rock, -0.15);
  for (const a of [aL, arm]) mesh(new THREE.DodecahedronGeometry(1.1, 0), rock, 0, -4.7, 0, a);
  mesh(new THREE.BoxGeometry(0.5, 4, 0.5), lava, 0, -3.2, 0.9, arm); // molten sword
  return { g, arm, head };
}
function buildWyrm() {
  const g = new THREE.Group(), ice = BM(0xbfe6f5, { roughness: 0.25, metalness: 0.2, emissive: 0x3a8fb8, emissiveIntensity: 0.35, flatShading: true }), seg = [];
  for (let i = 0; i < 12; i++) { const r = 1.3 - i * 0.07, m = mesh(new THREE.IcosahedronGeometry(r, 1), ice, 0, 1.4, -i * 1.5, g); seg.push(m); if (i % 2 === 0) mesh(new THREE.ConeGeometry(0.25, 1.0, 5), ice, 0, r + 0.2, 0, m); }
  const head = new THREE.Group(); head.position.set(0, 2.2, 2.0); g.add(head);
  mesh(new THREE.ConeGeometry(0.9, 2.4, 6), ice, 0, 0, 0.6, head).rotation.x = Math.PI / 2;
  mesh(new THREE.IcosahedronGeometry(1.0, 1), ice, 0, 0.1, -0.3, head);
  for (const s of [-1, 1]) { mesh(new THREE.SphereGeometry(0.15, 8, 6), glow(0x9af0ff, 3), s * 0.45, 0.35, 0.5, head); const h = mesh(new THREE.ConeGeometry(0.2, 1.4, 5), ice, s * 0.6, 0.9, -0.5, head); h.rotation.set(-0.6, 0, -s * 0.5); const w = mesh(new THREE.BoxGeometry(3.4, 0.08, 2.2), BM(0xd8f2ff, { transparent: true, opacity: 0.55, side: THREE.DoubleSide }), s * 2.4, 2.2, -2.2, g); w.rotation.z = s * 0.15; }
  return { g, arm: head, head, seg };
}
function buildWarBeast() {
  const g = new THREE.Group(), hide = BM(0x4f4338, { roughness: 1 }), plate = BM(0x6e6a64, { metalness: 0.7, roughness: 0.4 }), bone = BM(0xe3dcc6);
  mesh(new THREE.BoxGeometry(2.0, 1.8, 3.6), hide, 0, 2.2, 0, g); mesh(new THREE.BoxGeometry(2.1, 0.5, 2.4), plate, 0, 3.2, -0.1, g);
  for (const [x, z] of [[-0.8, 1.3], [0.8, 1.3], [-0.8, -1.3], [0.8, -1.3]]) limb(g, x, 1.6, z, 1.6, 0.34, hide);
  const head = new THREE.Group(); head.position.set(0, 2.5, 2.3); g.add(head); mesh(new THREE.BoxGeometry(1.2, 1.1, 1.5), hide, 0, 0, 0.3, head); mesh(new THREE.BoxGeometry(1.0, 0.4, 0.9), plate, 0, 0.55, 0.3, head);
  for (const s of [-1, 1]) { const t = mesh(new THREE.ConeGeometry(0.16, 1.4, 6), bone, s * 0.5, -0.25, 1.1, head); t.rotation.set(1.2, 0, s * 0.2); const h = mesh(new THREE.ConeGeometry(0.2, 1.2, 6), bone, s * 0.65, 0.7, 0, head); h.rotation.z = -s * 0.7; mesh(new THREE.SphereGeometry(0.1, 6, 6), glow(0xff6a3a, 2), s * 0.35, 0.2, 1.0, head); }
  const rider = buildHumanoid({ cloth: 0x5a2020, armor: true, metal: 0xa8a8b0, helm: true, weapon: 'sword', cape: 0xb02020, bulk: 1.0 }); rider.g.position.set(0, 2.9, -0.3); rider.g.scale.setScalar(0.9); g.add(rider.g);
  return { g, arm: rider.arm, head };
}
function buildTowerLord() {
  const o = buildHumanoid({ cloth: 0x1a1414, armor: true, metal: 0x2a2424, helm: true, horns: true, weapon: 'mace', cape: 0x3a0e0e, bulk: 1.5 }); const g = o.g;
  const eye = new THREE.Group(); eye.position.set(0, 4.6, 0); g.add(eye);
  mesh(new THREE.SphereGeometry(0.75, 16, 12), glow(0xffa21a, 2.8), 0, 0, 0, eye).scale.set(1.5, 1, 0.5);
  mesh(new THREE.SphereGeometry(0.28, 12, 10), BM(0x050505), 0, 0, 0.2, eye).scale.set(0.35, 1.9, 0.3);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; const f = mesh(new THREE.ConeGeometry(0.1, 0.7, 5), glow(0xff5a10, 2), Math.cos(a) * 1.35, Math.sin(a) * 0.9, 0, eye); f.rotation.z = a - Math.PI / 2; }
  g.userData.eye = eye; return Object.assign(o, { head: eye });
}

// ---- projectiles and ground telegraphs, shared by all bosses
const Shots = {
  list: [], geo: null,
  fire(from, dir, speed, dmg, color = 0xff6a2a, life = 4, r = 0.4) {
    this.geo = this.geo || new THREE.SphereGeometry(1, 10, 8); const m = new THREE.Mesh(this.geo, glow(color, 3)); m.scale.setScalar(r); m.position.copy(from); scene.add(m);
    this.list.push({ m, v: dir.clone().normalize().multiplyScalar(speed), dmg, life, r, color });
  },
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const s = this.list[i]; s.life -= dt; s.m.position.addScaledVector(s.v, dt); const p = s.m.position, pc = new V3(player.pos.x, player.pos.y + 1.0, player.pos.z);
      if (Math.random() < 0.5) Sparks.burst(p, s.color, 1, 0.6, 0);
      let dead = s.life <= 0 || p.y < height(p.x, p.z) + 0.1;
      if (!dead && p.distanceTo(pc) < s.r + 0.65) { Combat.hurt(s.dmg, p, 4); dead = true; }
      if (dead) { Sparks.burst(p, s.color, 8, 3); scene.remove(s.m); s.m.material.dispose(); this.list.splice(i, 1); }
    }
  },
  clear() { for (const s of this.list) { scene.remove(s.m); s.m.material.dispose(); } this.list.length = 0; },
};
const Tele = {
  mk() { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.3, depthWrite: false, fog: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 3; scene.add(m); return m; },
};

// ---- the boss itself
const Bosses = {
  list: [], defeated: {},
  load() { try { this.defeated = JSON.parse(localStorage.getItem('lr-def') || '{}'); } catch (_) {} },
  save() { try { localStorage.setItem('lr-def', JSON.stringify(this.defeated)); } catch (_) {} },
  count() { return Object.keys(this.defeated).length; },
  add(def) { const b = new Boss(def); this.list.push(b); return b; },
  update(dt) { Shots.update(dt); for (const b of this.list) b.update(dt); },
};

class Boss {
  constructor(d) {
    Object.assign(this, { radius: 2, speed: 4.2, aggro: 28, leash: 70, scale: 1, color: '#e8d9b0' }, d);
    this.home = new V3(d.x, 0, d.z); this.pos = this.home.clone(); this.yaw = 0; this.state = 'dormant'; this.t = 0; this.alive = !Bosses.defeated[d.id]; this.invuln = false; this.hp = this.maxHp = d.hp; this.cd = 2; this.atk = null; this.flash = 0; this.hit = false; this.phase2 = false;
    const m = d.build(); this.model = m; this.root = new THREE.Group(); this.root.add(m.g); m.g.scale.setScalar(this.scale); scene.add(this.root);
    this.mats = []; m.g.traverse((o) => { if (o.isMesh && o.material.emissive) this.mats.push(o.material); });
    this.mats.forEach((mm) => { mm._e0 = mm.emissive.clone(); mm._i0 = mm.emissiveIntensity; });
    this.tele = Tele.mk(); this.line = null;
    this.pos.y = this.groundY(); this.place(); this.root.visible = this.alive;
    Combat.targets.push(this);
  }
  groundY() { return d_ground(this.pos.x, this.pos.z); }
  center() { return new V3(this.pos.x, this.pos.y + (this.radius * 1.2), this.pos.z); }
  place() { this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; }
  reset() {
    if (!this.alive) return; this.state = 'dormant'; this.hp = this.maxHp; this.pos.copy(this.home); this.pos.y = this.groundY(); this.atk = null; this.cd = 2; this.phase2 = false; this.tele.visible = false; this.place(); Shots.clear(); this.bar(false);
  }
  bar(on) { if (on) { $('bossname').textContent = this.name; $('bossbar').classList.add('show'); this.barOn = true; } else if (this.barOn) { $('bossbar').classList.remove('show'); this.barOn = false; } }
  takeHit(dmg, crit) {
    if (this.state === 'dormant') this.wake(); this.hp -= dmg; this.flash = 0.12; this.recoil = 0.18; this.poise = (this.poise || 0) + dmg;
    if (this.state === 'wind' && this.poise > this.maxHp * 0.075) { // a heavy flurry knocks a boss out of its wind-up
      this.poise = 0; this.state = 'rec'; this.t = 0; this.atk = { rec: 1.3 }; this.tele.visible = false; Audio_.hit(); Combat.hitstop = 0.12;
      floatAt(this.center().add(new V3(0, this.radius, 0)), 'STAGGERED', '#ffd070', 30); Sparks.burst(this.center(), 0xffd070, 26, 6);
    }
    if (!this.phase2 && this.hp < this.maxHp * 0.5) { this.phase2 = true; this.speed *= 1.25; Audio_.roar(this.scale > 1.5 ? 2 : 1); toast(`<i>${this.name} grows furious!</i>`, 2200); Sparks.burst(this.center(), 0xff5a2a, 40, 8); }
    if (this.hp <= 0) this.die();
  }
  wake() { this.state = 'idle'; this.cd = 1.4; this.bar(true); Audio_.roar(this.scale > 1.5 ? 2 : 1); if (this.intro) toast(`<i>${this.intro}</i>`, 3800); }
  die() {
    this.alive = false; this.state = 'dead'; this.t = 0; this.tele.visible = false; Shots.clear(); this.bar(false); Audio_.victory(); Audio_.slam();
    Bosses.defeated[this.id] = true; Bosses.save(); Combat.kills++;
    toast(`<b style="letter-spacing:.2em">${this.name.toUpperCase()} FALLS</b>  ·  ${Bosses.count()} / ${Bosses.list.length}`, 5000);
    Loot.items.potion += this.tierMin >= 2 ? 2 : 1; if (this.tierMin >= 3) Loot.items.tonic++;
    Loot.drop(this.tierMin || 0, this.gold || 60, this.winText || 'A foe of the road is gone.'); Combat.heal(40);
    if (this.onDefeat) this.onDefeat(this); if (typeof Journey !== 'undefined') Journey.check();
  }
  face(dt, tx, tz, rate = 6) { const want = Math.atan2(tx - this.pos.x, tz - this.pos.z); let d = want - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * rate); }
  move(dx, dz, sp, dt) { const x = this.pos.x + dx * sp * dt, z = this.pos.z + dz * sp * dt; if (Math.hypot(x - this.home.x, z - this.home.z) < this.leash) { this.pos.x = x; this.pos.z = z; } this.pos.y = this.groundY(); }
  update(dt) {
    if (this.state === 'dead') { this.t += dt; const u = Math.min(1, this.t / 1.6); this.root.rotation.x = u * 1.3; this.root.position.y = this.pos.y - u * this.radius * 0.8; if (this.t > 1.6) { this.root.visible = false; } if (this.t < 1.2 && Math.random() < 0.5) Sparks.burst(this.center(), 0xffd9a0, 3, 3); return; }
    if (!this.alive) return;
    const p = player.pos, dx = p.x - this.pos.x, dz = p.z - this.pos.z, d = Math.hypot(dx, dz);
    if (this.state === 'dormant') { this.animate(dt, 0); if (d < this.aggro && !Combat.dead) this.wake(); this.place(); return; }
    if (Combat.dead || d > this.leash * 1.5 || Math.hypot(p.x - this.home.x, p.z - this.home.z) > this.leash * 1.3) { this.reset(); return; }
    this.bar(true); $('bossfill').style.width = (100 * clamp(this.hp / this.maxHp, 0, 1)) + '%';
    this.poise = Math.max(0, (this.poise || 0) - this.maxHp * 0.02 * dt); this.recoil = Math.max(0, (this.recoil || 0) - dt);
    this.flash = Math.max(0, this.flash - dt); const f = this.flash > 0 ? 1 : 0; for (const m of this.mats) { if (f) { m.emissive.setRGB(1, 0.8, 0.6); m.emissiveIntensity = 1.4; } else { m.emissive.copy(m._e0); m.emissiveIntensity = m._i0; } }
    this.t += dt;
    if (this.state === 'idle') {
      this.face(dt, p.x, p.z); const want = this.prefer || (this.radius + 2.5);
      if (d > want) this.move(dx / d, dz / d, this.speed, dt); else if (this.keepAway && d < want * 0.7) this.move(-dx / d, -dz / d, this.speed * 0.7, dt);
      this.cd -= dt; if (this.cd <= 0) this.startAttack(d);
      this.animate(dt, d > want ? 1 : 0);
    } else if (this.state === 'wind') {
      const a = this.atk, u = this.t / a.wind; if (a.kind !== 'charge') this.face(dt, p.x, p.z, a.track || 3); this.telegraph(a, u);
      this.animate(dt, 0, u);
      if (this.t >= a.wind) { this.state = 'strike'; this.t = 0; this.strikeInit(a); }
    } else if (this.state === 'strike') { this.strikeTick(dt); this.animate(dt, 0, 1.2); }
    else if (this.state === 'rec') { this.animate(dt, 0, -0.5); if (this.t >= this.atk.rec) { this.state = 'idle'; this.cd = (this.phase2 ? 0.5 : 1.0) + Math.random() * 0.8; this.atk = null; } }
    this.pos.y = this.groundY(); this.place();
    if (this.recoil > 0) { const k = this.recoil * 0.8; this.root.position.x -= Math.sin(this.yaw) * k; this.root.position.z -= Math.cos(this.yaw) * k; }
  }
  animate(dt, moving, wind = 0) {
    const g = this.model.g, T = U.time.value; g.position.y = Math.sin(T * 2 + this.x) * 0.04 * this.scale + (moving ? Math.abs(Math.sin(T * 6)) * 0.15 : 0);
    g.rotation.x = lerp(g.rotation.x, wind > 0 ? -0.22 * wind : wind < 0 ? 0.1 : 0, Math.min(1, dt * 10));
    if (this.model.arm) { const target = wind > 0 ? -2.4 * Math.min(1, wind) : wind < 0 ? 0.8 : -0.3 + Math.sin(T * 1.8) * 0.06; this.model.arm.rotation.x = lerp(this.model.arm.rotation.x, this.model.arm.isGroup && this.model.seg ? 0 : target, Math.min(1, dt * 12)); }
    if (this.model.seg) this.model.seg.forEach((s, i) => { s.position.x = Math.sin(T * 1.6 - i * 0.55) * 1.4 * (i / 4); s.position.y = 1.4 + Math.sin(T * 2.2 - i * 0.4) * 0.35; });
    if (g.userData.orb) g.userData.orb.scale.setScalar(1 + Math.sin(T * 4) * 0.15);
    if (g.userData.flame) g.userData.flame.scale.set(1 + Math.sin(T * 9) * 0.1, 1 + Math.sin(T * 7) * 0.2, 1);
    if (g.userData.eye) g.userData.eye.rotation.z = Math.sin(T * 0.8) * 0.2;
  }
  startAttack(d) {
    const pool = this.attacks.filter((a) => (!a.p2 || this.phase2) && (!a.near || d < a.near) && (!a.far || d > a.far)); const a = pool[Math.floor(Math.random() * pool.length)] || this.attacks[0];
    this.atk = Object.assign({}, a, { wind: a.wind * (this.phase2 ? 0.8 : 1) }); this.state = 'wind'; this.t = 0; this.hit = false;
    if (a.kind === 'charge') { this.cdir = new V3(player.pos.x - this.pos.x, 0, player.pos.z - this.pos.z).normalize(); this.yaw = Math.atan2(this.cdir.x, this.cdir.z); }
    if (a.kind === 'slam' || a.kind === 'melee') Audio_.roar(0.8 + 0.1 * this.scale);
  }
  telegraph(a, u) {
    const t = this.tele; t.visible = true; t.material.opacity = 0.15 + 0.3 * u; const y = this.pos.y + 0.12;
    if (a.kind === 'slam') { t.scale.set(a.r * (0.35 + 0.65 * u), a.r * (0.35 + 0.65 * u), 1); t.position.set(this.pos.x, y, this.pos.z); }
    else if (a.kind === 'melee') { const r = this.radius + a.reach * 0.7; t.scale.set(r, r, 1); t.position.set(this.pos.x + Math.sin(this.yaw) * (this.radius * 0.6 + a.reach * 0.3), y, this.pos.z + Math.cos(this.yaw) * (this.radius * 0.6 + a.reach * 0.3)); }
    else if (a.kind === 'charge') { const len = a.dist; t.scale.set(this.radius * 0.9, len / 2, 1); t.rotation.set(-Math.PI / 2, 0, -this.yaw); t.position.set(this.pos.x + this.cdir.x * len / 2, y, this.pos.z + this.cdir.z * len / 2); t.rotation.order = 'YXZ'; t.rotation.set(-Math.PI / 2, this.yaw, 0); }
    else t.visible = false;
    if (a.kind !== 'charge') { t.rotation.order = 'XYZ'; t.rotation.set(-Math.PI / 2, 0, 0); }
  }
  strikeInit(a) {
    this.tele.visible = false; const c = this.center(), p = player.pos;
    if (a.kind === 'slam') { Audio_.slam(); Sparks.burst(new V3(this.pos.x, this.pos.y + 0.5, this.pos.z), 0xcdbf9a, 36, a.r * 0.9, 1); Combat.shakeT = 0.35; if (Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < a.r && p.y < this.pos.y + 2.2) Combat.hurt(this.dmg * (a.mult || 1), this.pos, 8); this.t = 0; this.atk.strike = 0.2; }
    else if (a.kind === 'melee') { Audio_.swoosh(1.2); const fx = this.pos.x + Math.sin(this.yaw) * (this.radius * 0.6 + a.reach * 0.3), fz = this.pos.z + Math.cos(this.yaw) * (this.radius * 0.6 + a.reach * 0.3); Sparks.burst(new V3(fx, this.pos.y + 1.2, fz), 0xffffff, 10, 5); if (Math.hypot(p.x - fx, p.z - fz) < this.radius + a.reach * 0.7) Combat.hurt(this.dmg * (a.mult || 1), this.pos, 7); this.atk.strike = 0.25; }
    else if (a.kind === 'volley' || a.kind === 'nova') {
      const o = new V3(this.pos.x, this.pos.y + this.radius * 1.6, this.pos.z); Audio_.swoosh(1.5);
      if (a.kind === 'volley') { const base = Math.atan2(p.x - o.x, p.z - o.z); for (let i = 0; i < a.n; i++) { const ang = base + (i - (a.n - 1) / 2) * 0.22; Shots.fire(o, new V3(Math.sin(ang), (p.y + 1.1 - o.y) / Math.max(8, Math.hypot(p.x - o.x, p.z - o.z)), Math.cos(ang)), a.speed || 13, this.dmg * (a.mult || 0.6), this.shot || 0xff6a2a); } }
      else for (let i = 0; i < a.n; i++) { const ang = i / a.n * TAU + this.t; Shots.fire(o, new V3(Math.cos(ang), -0.05, Math.sin(ang)), a.speed || 7, this.dmg * (a.mult || 0.5), this.shot || 0xff6a2a, 5); }
      this.atk.strike = 0.2;
    } else if (a.kind === 'charge') { this.atk.strike = a.dist / (a.speed || 22); this.sx = this.pos.x; this.sz = this.pos.z; Audio_.roar(1); }
  }
  strikeTick(dt) {
    const a = this.atk;
    if (a.kind === 'charge') { this.move(this.cdir.x, this.cdir.z, a.speed || 22, dt); Sparks.burst(new V3(this.pos.x, this.pos.y + 0.3, this.pos.z), 0xbbaa88, 1, 2); if (!this.hit && Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z) < this.radius + 0.8 && Math.abs(player.pos.y - this.pos.y) < this.radius * 2) { this.hit = true; Combat.hurt(this.dmg * (a.mult || 1.2), this.pos, 10); } }
    if (this.t >= a.strike) { this.state = 'rec'; this.t = 0; }
  }
}
function d_ground(x, z) { return height(x, z); }
