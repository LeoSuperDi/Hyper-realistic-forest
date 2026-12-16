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
    // the sword in your hand: blade, guard, wrapped grip, a gloved hand and a sleeve
    const g = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: 0xb9bcc0, metalness: 0.55, roughness: 0.34, envMapIntensity: 0.3, emissive: 0x000000, fog: false }), gold = new THREE.MeshStandardMaterial({ color: 0xa88540, metalness: 0.6, roughness: 0.5, fog: false }), leather = new THREE.MeshStandardMaterial({ color: 0x3e2716, roughness: 0.9, fog: false }), cloth = new THREE.MeshStandardMaterial({ color: 0x3f4a35, roughness: 0.95, fog: false });
    const bl = new THREE.Shape(); bl.moveTo(-0.03, 0); bl.lineTo(0.03, 0); bl.lineTo(0.027, 0.74); bl.lineTo(0, 0.86); bl.lineTo(-0.027, 0.74); bl.closePath();
    const bladeGeo = new THREE.ExtrudeGeometry(bl, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 2 }); bladeGeo.translate(0, 0.05, -0.006);
    g.add(new THREE.Mesh(bladeGeo, steel));
    const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.6, 0.026), new THREE.MeshStandardMaterial({ color: 0x8a9099, metalness: 0.9, roughness: 0.35, fog: false })); fuller.position.set(0, 0.42, 0); g.add(fuller);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.032, 0.05), gold); guard.position.y = 0.04; g.add(guard);
    for (const sx of [-1, 1]) { const q = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), gold); q.position.set(sx * 0.125, 0.04, 0); g.add(q); }
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.19, 10), leather); grip.position.y = -0.07; g.add(grip);
    for (let i = 0; i < 5; i++) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.004, 5, 10), gold); w.rotation.x = Math.PI / 2; w.position.y = -0.14 + i * 0.04; g.add(w); }
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), gold); pom.position.y = -0.18; g.add(pom);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.043, 12, 10), leather); hand.scale.set(1.1, 1.25, 1.2); hand.position.set(0, -0.07, 0.01); g.add(hand);
    for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.03, 3, 6), leather); f.rotation.z = Math.PI / 2; f.position.set(-0.002, -0.025 - i * 0.026, 0.044); g.add(f); }
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.066, 0.7, 10), cloth); arm.position.set(0.1, -0.4, 0.3); arm.rotation.set(0.95, 0, -0.28); g.add(arm);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.04, 10), leather); cuff.position.set(0.016, -0.13, 0.075); cuff.rotation.copy(arm.rotation); g.add(cuff);
    g.traverse((o) => { if (o.isMesh) { o.renderOrder = 11; o.frustumCulled = false; } });
    g.userData.steel = steel; g.scale.setScalar(0.48); camera.add(g); this.sword = g; this.sx = 0; this.sy = 0; this.ly = player.yaw; this.lp = player.pitch;
    // slash trail: an arc ribbon in front of the lens that sweeps out as the blade moves
    const strip = (cx, cy, r0, r1, a0, a1) => { const N = 26, P = [], UV = [], I = []; for (let i = 0; i <= N; i++) { const u = i / N, an = lerp(a0, a1, u); for (const [k, r] of [[0, r0], [1, r1]]) { P.push(cx + Math.cos(an) * r, cy + Math.sin(an) * r, 0); UV.push(u, k); } if (i < N) { const j = i * 2; I.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); } } const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ge.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); ge.setIndex(I); return ge; };
    this.trailGeo = [strip(0.05, -0.85, 1.12, 1.3, 2.2, 0.35), strip(0.5, -0.05, 0.75, 0.9, 1.7, -0.9)];
    this.trailMat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, uniforms: { p: { value: 0 }, fade: { value: 0 }, col: { value: new THREE.Color(0xffffff) } },
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float p, fade; uniform vec3 col; varying vec2 vU; void main(){ float a = smoothstep(p - 0.5, p, vU.x) * step(vU.x, p) * sin(vU.y * 3.14159) * fade; gl_FragColor = vec4(col * 1.6, a * 0.75); }' });
    this.trail = new THREE.Mesh(this.trailGeo[0], this.trailMat); this.trail.position.z = -1.0; this.trail.renderOrder = 12; this.trail.frustumCulled = false; this.trail.visible = false; camera.add(this.trail);
    this.buildHotbar();
    addEventListener('mousedown', (e) => { if (e.button === 0 && locked && this.canAct()) this.attack(); });
    addEventListener('keydown', (e) => { if (e.code === 'KeyQ' && locked && this.canAct()) this.dodge(); });
    // resting at a fire or bed: remember it as where you wake, and heal
    const show = Sleep.show.bind(Sleep); Sleep.show = (where) => { this.setRespawn(); show(where); };
    const choose = Sleep.choose.bind(Sleep); Sleep.choose = (i) => { if (Sleep.open) this.heal(9999, true); choose(i); };
    this.refreshStats();
  },
  // ---- the hotbar: your three pieces of gear and three quick items
  buildHotbar() {
    const st = document.createElement('style'); st.textContent = `
      #hotbar { position: fixed; left: 50%; bottom: 20px; transform: translateX(-50%); display: flex; gap: 8px; pointer-events: none; z-index: 5; }
      #hotbar .sl { position: relative; width: 58px; height: 58px; border: 2px solid rgba(239,230,210,.35); border-radius: 8px; background: linear-gradient(160deg, rgba(34,29,22,.82), rgba(14,12,10,.82)); box-shadow: 0 2px 10px rgba(0,0,0,.5), inset 0 0 12px rgba(0,0,0,.5); text-align: center; text-shadow: 0 1px 4px #000; }
      #hotbar .sl.gap { margin-left: 14px; }
      #hotbar .ic { font-size: 28px; line-height: 54px; filter: drop-shadow(0 1px 3px #000); }
      #hotbar .kn { position: absolute; left: 5px; top: 2px; font-size: 12px; opacity: .7; }
      #hotbar .ct { position: absolute; right: 5px; bottom: 2px; font-size: 15px; }
      #hotbar .nm { position: absolute; left: -10px; right: -10px; top: -17px; font-size: 11px; letter-spacing: .08em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; opacity: 0; }
      #hotbar .sl.flash { animation: hbf .5s ease-out; } @keyframes hbf { 0% { transform: scale(1.18); box-shadow: 0 0 22px #fff; } 100% { transform: scale(1); } }
      #hotbar .cdv { position: absolute; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,.6); border-radius: 0 0 6px 6px; height: 0; }
    `; document.head.appendChild(st); const hb = document.createElement('div'); hb.id = 'hotbar'; $('hud').appendChild(hb); this.hb = hb;
    this.itemCd = 0; this.tonicT = 0;
    addEventListener('keydown', (e) => {
      if (typeof CALM !== 'undefined' && CALM) return;
      if (!/^Digit[1-6]$/.test(e.code) || Satchel.open || Sleep.open || Modal.open || player.notebook || !started || this.dead) return;
      const n = +e.code.slice(5), g = Loot.gear, say = (it, d) => toast(it ? `<span style="color:${RARITY[it.tier].c}">${it.name}</span> — ${Loot.describe(it)}` : `<i>${d}</i>`, 2600);
      if (n === 1) say(g.weapon, 'Just a rusty blade. Bosses drop better.'); else if (n === 2) say(g.armor, 'No armor yet.'); else if (n === 3) say(g.charm, 'No charm yet. Charms raise your luck.');
      else if (n === 4) this.useItem('potion'); else if (n === 5) this.useItem('tonic'); else if (n === 6) { Lantern.toggle(); }
      const el = this.hb.children[n - 1]; if (el) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
    });
  },
  useItem(k) {
    const I = Loot.items; if (this.itemCd > 0) return;
    if (!I[k]) { toast(`<i>No ${k === 'potion' ? 'healing potions' : 'tonics'} left. The Leaping Hare sells them.</i>`, 2200); return; }
    if (k === 'potion') { if (this.hp >= this.maxHp - 1) { toast('<i>I\'m not hurt.</i>', 1200); return; } this.heal(Math.round(this.maxHp * 0.55)); floatAt(player.pos.clone().add(new V3(0, 2.2, 0)), '+' + Math.round(this.maxHp * 0.55), '#7be08a', 28); Sparks.burst(player.pos.clone().add(new V3(0, 1, 0)), 0x7be08a, 24, 3); Audio_.fanfare(1); }
    else { player.stamina = player.maxStamina; player.exhausted = false; this.tonicT = 12; floatAt(player.pos.clone().add(new V3(0, 2.2, 0)), 'SECOND WIND', '#ffe27a', 24); Sparks.burst(player.pos.clone().add(new V3(0, 1, 0)), 0xffe27a, 20, 3); Audio_.fanfare(2); }
    I[k]--; this.itemCd = 1.0; Loot.version++; Loot.save();
  },
  hotbarHtml() {
    const g = Loot.gear, I = Loot.items, slot = (n, icon, it, count, extra = '') => `<div class="sl ${extra}" style="border-color:${it ? RARITY[it.tier].c : 'rgba(239,230,210,.35)'};${it ? 'box-shadow: 0 0 12px ' + RARITY[it.tier].c + '55, inset 0 0 12px rgba(0,0,0,.5)' : ''}"><span class="kn">${n}</span><div class="ic" style="opacity:${it || count !== null ? 1 : 0.35}">${icon}</div>${count !== null ? `<span class="ct" style="color:${count ? '#fff' : '#e2584a'}">${count}</span>` : ''}</div>`;
    return slot(1, '⚔️', g.weapon, null) + slot(2, '🛡️', g.armor, null) + slot(3, '🍀', g.charm, null) + slot(4, '🧪', null, I.potion, 'gap') + slot(5, '⚡', null, I.tonic) + slot(6, '🔦', null, null);
  },
  canAct() { return !this.dead && !player.notebook && !Cutscene.active && !Intro.active && !Satchel.open && !Sleep.open && !Modal.open && started; },
  stats() { return (typeof Loot !== 'undefined' && Loot.stats) ? Loot.stats() : { dmg: 12, def: 0, hp: 100, luck: 0, crit: 0.05, name: 'Rusty blade', color: 0xbdbdbd }; },
  refreshStats() {
    const s = this.stats(), frac = this.maxHp ? this.hp / this.maxHp : 1; this.maxHp = s.hp; this.hp = clamp(frac * this.maxHp, 1, this.maxHp);
    const c = new THREE.Color(s.color); this.sword.userData.steel.emissive.copy(c).multiplyScalar(s.tier ? 0.12 + s.tier * 0.08 : 0);
  },
  // swing keyframes: [x, y, z, rotX, rotY, rotZ]
  SW: {
    rest: [0.34, -0.3, -0.6, 0.15, 0.1, -0.45],
    slash: { wind: [0.55, -0.12, -0.42, 0.5, 0.35, -1.2], hit: [-0.04, -0.34, -0.76, -0.4, -0.6, 0.7], end: [-0.3, -0.46, -0.56, -0.6, -0.8, 1.1] },
    chop: { wind: [0.24, 0.16, -0.4, -1.2, 0.1, -0.3], hit: [0.14, -0.42, -0.84, 0.5, 0, -0.2], end: [0.2, -0.48, -0.68, 0.65, 0.05, -0.3] },
  },
  TSW: 0.44,
  poseSword(t, idle = 0) {
    const g = this.sword; if (!g) return; const R = this.SW.rest, K = this.alt ? this.SW.chop : this.SW.slash; let a, b, u;
    const ease = (x) => 1 - Math.pow(1 - x, 2.4), acc = (x) => x * x * x;
    if (t < 0) { a = b = R; u = 0; }
    else if (t < 0.11) { a = R; b = K.wind; u = ease(t / 0.11); }                 // draw back
    else if (t < 0.24) { a = K.wind; b = K.hit; u = acc((t - 0.11) / 0.13); }     // the cut
    else if (t < 0.32) { a = K.hit; b = K.end; u = ease((t - 0.24) / 0.08); }     // follow-through
    else { a = K.end; b = R; u = (t - 0.32) / 0.12; u = u * u * (3 - 2 * u); }    // recover
    const m = (i) => lerp(a[i], b[i], clamp(u, 0, 1)), T = U.time.value, mv = player.moving && player.onGround && t < 0 ? 1 : 0, run = player.running ? 1 : 0, still = t < 0 ? 1 : 0.35;
    g.position.set(m(0) + this.sx * still + Math.cos(T * (4 + run * 2)) * 0.007 * mv, m(1) + this.sy * still + Math.sin(T * (8 + run * 3)) * 0.01 * mv * (1 + run) + Math.sin(T * 1.9) * 0.004 * (1 - mv) - run * mv * 0.03, m(2));
    g.rotation.set(m(3) + run * mv * 0.18, m(4), m(5) - run * mv * 0.1);
  },
  attack() {
    if (this.cd > 0) { this.queued = 0.22; return; } const s = this.stats();
    if (player.stamina < 7) { toast('<i>…too winded to swing.</i>', 700); return; }
    player.stamina -= 7; player.staminaT = 0; this.cd = this.TSW; this.swing = 0; this.swingHit = false; this.alt = !this.alt; this.swoosh = false;
    const c = new THREE.Color(s.tier ? RARITY[s.tier].c : '#e8eef6'); this.trailMat.uniforms.col.value.copy(c); this.trail.geometry = this.trailGeo[this.alt ? 1 : 0];
    if (player.onGround && !player.climbing) { const f = new V3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw)); player.vel.x += f.x * 2.6; player.vel.z += f.z * 2.6; }   // a small lunge into the cut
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
    // sway: the blade lags a little behind your mouse
    { let dy = player.yaw - this.ly; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const dp = player.pitch - this.lp; this.ly = player.yaw; this.lp = player.pitch; const k = Math.min(1, dt * 9), D = Math.max(dt, 1e-3);
      this.sx = lerp(this.sx, clamp(dy / D * 0.02, -0.07, 0.07), k); this.sy = lerp(this.sy, clamp(-dp / D * 0.02, -0.06, 0.06), k); }
    this.queued = Math.max(0, (this.queued || 0) - dt); this.itemCd = Math.max(0, this.itemCd - dt); if (this.tonicT > 0) { this.tonicT -= dt; player.stamina = Math.min(player.maxStamina, player.stamina + 45 * dt); }
    if (this.freeze != null) { this.swing = this.freeze; this.swingHit = true; this.cd = 0.3; }
    if (this.swing >= 0) {
      this.swing += this.freeze != null ? 0 : dt; const t = this.swing;
      if (!this.swoosh && t > 0.1) { this.swoosh = true; Audio_.swoosh(1); }
      if (!this.swingHit && t > 0.17) { this.swingHit = true; this.hitTargets(); }
      const tu = this.trailMat.uniforms; this.trail.visible = t > 0.1 && t < 0.4; tu.p.value = clamp((t - 0.1) / 0.13, 0, 1.15); tu.fade.value = 1 - smoothstep(0.24, 0.38, t);
      if (t >= this.TSW) { this.swing = -1; this.trail.visible = false; this.poseSword(-1); } else this.poseSword(t);
    } else { this.poseSword(-1); if (this.queued > 0 && this.cd <= 0 && this.canAct()) { this.queued = 0; this.attack(); } }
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
    if (typeof Loot !== 'undefined') { $('gearl').innerHTML = Loot.hudHtml(); this.hb.innerHTML = this.hotbarHtml(); }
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
