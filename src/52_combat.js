// ============================================================================
//  Combat: your health, a sword in hand (left click), a dodge roll (Q), damage
//  numbers, sparks, and what happens when you fall (you wake at the last fire).
//  Anything that can be hit (a boss) registers itself in Combat.targets.
// ============================================================================
const Sparks = {
  N: 260, head: 0, pts: null, pos: null, col: null, vel: null, life: null,
  init() {
    const N = this.N; this.pos = new Float32Array(N * 3).fill(-9999); this.col = new Float32Array(N * 3); this.vel = new Float32Array(N * 3); this.life = new Float32Array(N);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
    const tex = new THREE.CanvasTexture(c);
    this.pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.34, map: tex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false }));
    this.pts.frustumCulled = false; scene.add(this.pts);
  },
  burst(p, color, n, speed, up = 2) {
    const c = new THREE.Color(color);
    for (let k = 0; k < n; k++) {
      const i = this.head++ % this.N, a = Math.random() * TAU, e = Math.random() * 1.4 - 0.2, s = speed * (0.4 + Math.random() * 0.8);
      this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
      this.vel[i * 3] = Math.cos(a) * Math.cos(e) * s; this.vel[i * 3 + 1] = Math.sin(e) * s + up; this.vel[i * 3 + 2] = Math.sin(a) * Math.cos(e) * s;
      const v = 0.7 + Math.random() * 0.5; this.col[i * 3] = c.r * v * 1.6; this.col[i * 3 + 1] = c.g * v * 1.6; this.col[i * 3 + 2] = c.b * v * 1.6; this.life[i] = 0.5 + Math.random() * 0.9;
    }
  },
  update(dt) {
    for (let i = 0; i < this.N; i++) {
      if (this.life[i] <= 0) continue; this.life[i] -= dt;
      if (this.life[i] <= 0) { this.pos[i * 3 + 1] = -9999; continue; }
      this.vel[i * 3 + 1] -= 9 * dt; this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
    }
    this.pts.geometry.attributes.position.needsUpdate = true; this.pts.geometry.attributes.color.needsUpdate = true;
  },
};

// floating numbers at a world position
function floatAt(worldPos, text, color = '#fff', size = 24) {
  const v = worldPos.clone().project(camera); if (v.z > 1) return;
  const d = document.createElement('div'); d.className = 'cfloat'; d.textContent = text; d.style.color = color; d.style.fontSize = size + 'px';
  d.style.left = ((v.x * 0.5 + 0.5) * innerWidth + (Math.random() - 0.5) * 30) + 'px'; d.style.top = ((-v.y * 0.5 + 0.5) * innerHeight) + 'px';
  document.body.appendChild(d); setTimeout(() => d.remove(), 900);
}

const Combat = {
  hp: 100, maxHp: 100, iframes: 0, cd: 0, swing: -1, swingHit: false, dashT: 0, dashDir: new V3(), regenT: 0, dead: false, deadT: 0,
  targets: [], respawn: { x: START.x, z: START.z }, kick: 0, shakeT: 0, hitstop: 0, sword: null, gold: 0, kills: 0,
  init() {
    installCombatAudio(); Sparks.init();
    const st = document.createElement('style');
    st.textContent = `
      #chud { position: fixed; left: 26px; bottom: 56px; width: 260px; text-shadow: 0 1px 6px #000; pointer-events: none; z-index: 5; }
      #hpbar { height: 14px; border-radius: 8px; background: rgba(0,0,0,.5); border: 1px solid rgba(255,255,255,.25); overflow: hidden; }
      #hpfill { height: 100%; width: 100%; background: linear-gradient(90deg, #a02c26, #e2584a); transition: width .15s; }
      #hptxt { font-size: 15px; letter-spacing: .1em; margin-bottom: 3px; opacity: .9; }
      #gearl { font-size: 16px; margin-top: 8px; line-height: 1.35; opacity: .92; }
      #bossbar { position: fixed; left: 50%; top: 5%; width: min(560px, 70vw); transform: translateX(-50%); text-align: center; opacity: 0; transition: opacity .5s; pointer-events: none; z-index: 5; text-shadow: 0 2px 8px #000; }
      #bossbar.show { opacity: 1; }
      #bossname { font-size: 26px; letter-spacing: .22em; text-transform: uppercase; margin-bottom: 6px; }
      #bossback { height: 12px; background: rgba(0,0,0,.6); border: 1px solid rgba(255,255,255,.35); border-radius: 3px; overflow: hidden; }
      #bossfill { height: 100%; width: 100%; background: linear-gradient(90deg, #7a1c1c, #d8453a); transition: width .12s; }
      #dmgvig { position: fixed; inset: 0; pointer-events: none; opacity: 0; background: radial-gradient(ellipse at center, transparent 40%, rgba(160,20,20,.75) 100%); z-index: 4; transition: opacity .35s; }
      .cfloat { position: fixed; transform: translate(-50%, -50%); font-weight: 700; text-shadow: 0 2px 6px #000; pointer-events: none; z-index: 6; animation: cfl .9s ease-out forwards; font-family: Georgia, serif; }
      @keyframes cfl { from { opacity: 1; margin-top: 0; } to { opacity: 0; margin-top: -70px; } }
      #lootcard { position: fixed; left: 50%; top: 32%; transform: translate(-50%, -20px) scale(.9); min-width: 330px; padding: 16px 26px; text-align: center; border: 2px solid #fff; border-radius: 6px; background: rgba(14,12,10,.86); opacity: 0; transition: opacity .25s, transform .3s cubic-bezier(.3,1.5,.5,1); z-index: 8; pointer-events: none; text-shadow: 0 1px 4px #000; }
      #lootcard.show { opacity: 1; transform: translate(-50%, 0) scale(1); }
      #lootcard .lr { font-size: 15px; letter-spacing: .26em; } #lootcard .ln { font-size: 28px; margin: 4px 0; } #lootcard .ls { font-size: 17px; opacity: .85; }
      #modal { position: fixed; inset: 0; display: none; align-items: center; justify-content: center; background: rgba(5,6,5,.55); z-index: 22; }
      #modal .box { background: rgba(20,17,13,.95); border: 1px solid rgba(239,230,210,.35); border-radius: 8px; padding: 22px 30px; min-width: 380px; text-align: center; }
      #modal h2 { margin: 0 0 6px; letter-spacing: .12em; font-weight: 500; } #modal .sub { opacity: .7; margin-bottom: 14px; font-size: 16px; }
      #modal button { margin: 5px; padding: 8px 18px; font: inherit; font-size: 18px; color: #efe6d2; background: rgba(239,230,210,.1); border: 1px solid rgba(239,230,210,.4); border-radius: 5px; cursor: pointer; }
      #modal button:hover { background: rgba(239,230,210,.25); } #modal .res { min-height: 54px; font-size: 21px; margin: 10px 0; } #modal .odds { font-size: 14px; opacity: .65; margin-top: 8px; }
    `;
    document.head.appendChild(st);
    const hud = $('hud'), mk = (id, html, parent = hud) => { const d = document.createElement('div'); d.id = id; d.innerHTML = html; parent.appendChild(d); return d; };
    mk('chud', '<div id="hptxt"></div><div id="hpbar"><div id="hpfill"></div></div><div id="gearl"></div>');
    mk('bossbar', '<div id="bossname"></div><div id="bossback"><div id="bossfill"></div></div>');
    mk('dmgvig', '', document.body); mk('lootcard', '<div class="lr"></div><div class="ln"></div><div class="ls"></div>', document.body); mk('modal', '<div class="box"></div>', document.body);
    // the sword in your hand
    const g = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: 0xcfd4dc, metalness: 0.9, roughness: 0.22, emissive: 0x000000, fog: false }), gold = new THREE.MeshStandardMaterial({ color: 0xb08a3a, metalness: 0.8, roughness: 0.35, fog: false }), leather = new THREE.MeshStandardMaterial({ color: 0x4a2f1c, roughness: 0.85, fog: false });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.72, 0.012), steel); blade.position.y = 0.4; g.add(blade);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0354, 0.1, 4), steel); tip.rotation.y = Math.PI / 4; tip.scale.set(1, 1, 0.24); tip.position.y = 0.81; g.add(tip);
    const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.56, 0.014), new THREE.MeshStandardMaterial({ color: 0x70767e, metalness: 0.9, roughness: 0.4, fog: false })); fuller.position.y = 0.38; g.add(fuller);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.04), gold); guard.position.y = 0.03; g.add(guard);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.17, 10), leather); grip.position.y = -0.07; g.add(grip);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 8), gold); pom.position.y = -0.17; g.add(pom);
    g.traverse((o) => { if (o.isMesh) o.renderOrder = 11; });
    g.userData.steel = steel; g.scale.setScalar(0.62); camera.add(g); this.sword = g; this.poseSword(0);
    addEventListener('mousedown', (e) => { if (e.button === 0 && locked && this.canAct()) this.attack(); });
    addEventListener('keydown', (e) => { if (e.code === 'KeyQ' && locked && this.canAct()) this.dodge(); });
    // resting at a fire or bed: remember it as where you wake, and heal
    const show = Sleep.show.bind(Sleep); Sleep.show = (where) => { this.setRespawn(); show(where); };
    const choose = Sleep.choose.bind(Sleep); Sleep.choose = (i) => { if (Sleep.open) this.heal(9999, true); choose(i); };
    this.refreshStats();
  },
  canAct() { return !this.dead && !player.notebook && !Cutscene.active && !Intro.active && !Satchel.open && !Sleep.open && !Modal.open && started; },
  stats() { return (typeof Loot !== 'undefined' && Loot.stats) ? Loot.stats() : { dmg: 12, def: 0, hp: 100, luck: 0, crit: 0.05, name: 'Rusty blade', color: 0xbdbdbd }; },
  refreshStats() {
    const s = this.stats(), frac = this.maxHp ? this.hp / this.maxHp : 1; this.maxHp = s.hp; this.hp = clamp(frac * this.maxHp, 1, this.maxHp);
    const c = new THREE.Color(s.color); this.sword.userData.steel.emissive.copy(c).multiplyScalar(s.tier ? 0.12 + s.tier * 0.08 : 0);
  },
  poseSword(u, idle = 0) {
    const g = this.sword; if (!g) return;
    if (u <= 0) { g.position.set(0.34 + Math.sin(idle * 1.4) * 0.004, -0.3 + Math.sin(idle * 2.1) * 0.006, -0.6); g.rotation.set(0.15, 0.1, -0.45); return; }
    const e = 1 - Math.pow(1 - u, 2.2);
    if (this.alt) { g.position.set(lerp(0.12, 0.05, e), lerp(0.25, -0.5, e), lerp(-0.5, -0.7, e)); g.rotation.set(lerp(-1.6, 0.5, e), lerp(0.1, 0, e), lerp(-0.3, -0.1, e)); return; }   // overhead chop on alternate swings
    g.position.set(lerp(0.42, -0.3, e), lerp(-0.12, -0.5, e), lerp(-0.42, -0.62, e)); g.rotation.set(lerp(-0.3, -1.35, e), lerp(0.1, 0.5, e), lerp(-1.3, 0.9, e));
  },
  attack() {
    if (this.cd > 0) return; const s = this.stats();
    if (player.stamina < 7) { toast('<i>…too winded to swing.</i>', 700); return; }
    player.stamina -= 7; player.staminaT = 0; this.cd = 0.5; this.swing = 0; this.swingHit = false; this.alt = !this.alt; Audio_.swoosh();
  },
  dodge() {
    if (this.dashT > 0 || player.stamina < 16) return;
    const f = new V3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw)), r = new V3(-f.z, 0, f.x), w = new V3();
    if (keys.has('KeyW')) w.add(f); if (keys.has('KeyS')) w.sub(f); if (keys.has('KeyD')) w.add(r); if (keys.has('KeyA')) w.sub(r);
    if (w.lengthSq() < 0.01) w.copy(f).multiplyScalar(-1); w.normalize();
    this.dashDir.copy(w); this.perfect = false; this.dashT = 0.3; this.iframes = Math.max(this.iframes, 0.38); player.stamina -= 16; player.staminaT = 0; player.dashT = 0.3; player.vel.set(w.x * 11, 0, w.z * 11); Audio_.swoosh(0.6);
  },
  hitTargets() {
    const s = this.stats(), cam = camera.position, fwd = new V3(0, 0, -1).applyQuaternion(camera.quaternion); let any = false;
    for (const t of this.targets) {
      if (!t.alive || t.invuln) continue;
      const c = t.center(), to = c.clone().sub(cam), flat = Math.hypot(to.x, to.z), reach = 3.1 + (t.radius || 1) + (s.reach || 0);
      if (flat > reach + 0.3 || Math.abs(to.y) > (t.radius || 1) * 2 + 3) continue;
      if (to.clone().normalize().dot(fwd) < 0.25 && flat > (t.radius || 1) + 1.2) continue;
      const crit = Math.random() < s.crit, dmg = Math.max(1, Math.round(s.dmg * (0.9 + Math.random() * 0.25) * (crit ? 1.9 : 1)));
      t.takeHit(dmg, crit, fwd); any = true;
      const hp = cam.clone().addScaledVector(fwd, Math.max(1, Math.min(flat, reach)));
      Sparks.burst(hp, crit ? 0xffd070 : 0xffe9b8, crit ? 22 : 12, crit ? 6 : 4, 1.5); floatAt(hp, String(dmg) + (crit ? '!' : ''), crit ? '#ffd070' : '#fff', crit ? 34 : 24);
    }
    if (any) { this.hitstop = 0.05; this.kick = 0.35; Audio_.hit(); }
  },
  hurt(dmg, fromPos, knock = 5) {
    if (this.dead || Cutscene.active || Intro.active) return false;
    if (this.iframes > 0) { if (this.dashT > 0 && !this.perfect) { this.perfect = true; player.stamina = Math.min(player.maxStamina, player.stamina + 30); floatAt(player.pos.clone().add(new V3(0, 2.2, 0)), 'PERFECT DODGE', '#8fdcff', 26); Audio_.fanfare(2); Sparks.burst(player.pos.clone().add(new V3(0, 1, 0)), 0x8fdcff, 18, 4); } return false; }
    const s = this.stats(), d = Math.max(1, Math.round(dmg * (1 - s.def))); this.hp -= d; this.iframes = 0.75; this.regenT = 0; this.kick = 1; this.shakeT = 0.3;
    $('dmgvig').style.transition = 'none'; $('dmgvig').style.opacity = 1; requestAnimationFrame(() => requestAnimationFrame(() => { $('dmgvig').style.transition = 'opacity .5s'; $('dmgvig').style.opacity = this.hp < this.maxHp * 0.3 ? 0.45 : 0; }));
    if (fromPos) { const k = new V3(player.pos.x - fromPos.x, 0, player.pos.z - fromPos.z).normalize().multiplyScalar(knock); player.vel.x += k.x; player.vel.z += k.z; }
    Audio_.hurt(); if (this.hp <= 0) this.die(); return true;
  },
  heal(n, full) { this.hp = Math.min(this.maxHp, full ? this.maxHp : this.hp + n); },
  setRespawn() { this.respawn = { x: player.pos.x, z: player.pos.z }; },
  die() {
    this.dead = true; this.deadT = 0; player.binocHeld = false; const f = $('fade'); f.style.transition = 'opacity 1.4s'; f.style.opacity = 1; toast('<i>…everything goes dark.</i>', 3000);
    if (document.pointerLockElement) { /* keep the lock: we respawn automatically */ }
  },
  doRespawn() {
    for (const b of (typeof Bosses !== 'undefined' ? Bosses.list : [])) b.reset();
    player.pos.set(this.respawn.x, height(this.respawn.x, this.respawn.z), this.respawn.z); player.vel.set(0, 0, 0); player.inCave = false; player.climbing = null;
    this.hp = this.maxHp; this.dead = false; this.iframes = 2; player.stamina = player.maxStamina; player.exhausted = false;
    const f = $('fade'); f.style.opacity = 0; $('dmgvig').style.opacity = 0; toast('<i>You wake by the last fire you rested at.</i>', 4000);
  },
  update(dt) {
    // swing animation and the moment the blade lands
    if (this.hitstop > 0) { this.hitstop -= dt; }
    this.cd = Math.max(0, this.cd - dt); this.iframes = Math.max(0, this.iframes - dt); this.dashT = Math.max(0, this.dashT - dt); player.dashT = this.dashT;
    if (this.swing >= 0) { this.swing += dt; const u = this.swing / 0.34; if (!this.swingHit && u > 0.35) { this.swingHit = true; this.hitTargets(); } if (u >= 1) { this.swing = -1; this.poseSword(0); } else this.poseSword(u); }
    else this.poseSword(0, U.time.value);
    this.sword.visible = !player.notebook && player.binoc < 0.3 && !Cutscene.active && !Intro.active;
    // slow recovery when nothing is hurting you
    this.regenT += dt; if (this.regenT > 6 && !this.dead && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + 1.5 * dt);
    // camera kick / shake after hits
    if (this.kick > 0) { camera.rotation.x += this.kick * 0.012 * Math.sin(U.time.value * 60); this.kick = Math.max(0, this.kick - dt * 3); }
    if (this.shakeT > 0) { this.shakeT -= dt; camera.rotation.z += (Math.random() - 0.5) * 0.03; camera.position.y += (Math.random() - 0.5) * 0.03; }
    if (this.dashT > 0) camera.fov = 68 + this.dashT * 20; else if (player.binoc < 0.3) camera.fov = lerp(camera.fov, 68, Math.min(1, dt * 8));
    // resting by a fire sets where you wake
    if (typeof CAMPFIRES !== 'undefined') for (const c of CAMPFIRES) if ((c.x - player.pos.x) ** 2 + (c.z - player.pos.z) ** 2 < 36) { this.respawn = { x: c.x + 2, z: c.z + 2 }; break; }
    if (this.dead) { this.deadT += dt; if (this.deadT > 2.4) this.doRespawn(); }
    Sparks.update(dt);
    this.hud();
  },
  hud() {
    const key = Math.ceil(this.hp) + '|' + this.maxHp + '|' + this.gold + '|' + (typeof Loot !== 'undefined' ? Loot.version : 0); if (key === this._hk) return; this._hk = key;
    $('hpfill').style.width = (100 * clamp(this.hp / this.maxHp, 0, 1)) + '%'; $('hptxt').textContent = `HEALTH  ${Math.max(0, Math.ceil(this.hp))} / ${this.maxHp}`;
    if (typeof Loot !== 'undefined') $('gearl').innerHTML = Loot.hudHtml();
  },
};

// small centered dialog used by the inn's dice table and mystery crates
const Modal = {
  open: false,
  show(html) { this.open = true; $('modal').firstChild.innerHTML = html; $('modal').style.display = 'flex'; if (document.pointerLockElement) document.exitPointerLock(); },
  hide() { this.open = false; $('modal').style.display = 'none'; if (started) renderer.domElement.requestPointerLock(); },
};

// sounds for fighting, in the same synthesized style as the rest of the game
function installCombatAudio() { Object.assign(Audio_, {
  swoosh(v = 1) { if (!this.ctx) return; this.burst(this.master, 1800, 0.7, 0.16, 0.35 * v, 'bandpass'); },
  hit() { if (!this.ctx) return; const t = this.ctx.currentTime; this.tone(this.master, t, 180, 60, 0.18, 0.45, 'triangle'); this.burst(this.master, 2800, 1.2, 0.08, 0.5, 'highpass'); },
  hurt() { if (!this.ctx) return; const t = this.ctx.currentTime; this.tone(this.master, t, 120, 40, 0.3, 0.5, 'sawtooth'); this.burst(this.master, 400, 0.8, 0.2, 0.5, 'lowpass'); },
  roar(big = 1) { if (!this.ctx) return; const t = this.ctx.currentTime; this.tone(this.master, t, 90 / big, 50 / big, 0.9, 0.5, 'sawtooth'); this.tone(this.master, t + 0.05, 135 / big, 70 / big, 0.8, 0.3, 'square'); this.burst(this.master, 300, 0.6, 0.8, 0.5, 'lowpass'); },
  slam() { if (!this.ctx) return; const t = this.ctx.currentTime; this.tone(this.master, t, 70, 28, 0.6, 0.7, 'sine'); this.burst(this.master, 200, 0.8, 0.5, 0.6, 'lowpass'); },
  fanfare(tier = 0) { if (!this.ctx) return; const t = this.ctx.currentTime, base = [392, 440, 523, 587, 659, 784][Math.min(5, tier)]; for (let i = 0; i < 3 + tier; i++) this.tone(this.master, t + i * 0.09, base * Math.pow(1.26, i), base * Math.pow(1.26, i), 0.35, 0.25, 'triangle'); if (tier >= 4) this.tone(this.master, t, base / 2, base / 2, 1.2, 0.3, 'sawtooth'); },
  victory() { if (!this.ctx) return; const t = this.ctx.currentTime; [392, 523, 659, 784, 1046].forEach((f, i) => this.tone(this.master, t + i * 0.16, f, f, 0.7, 0.3, 'triangle')); },
}); }
