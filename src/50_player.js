// ============================================================================
//  First-person explorer: walking, crouch-sneaking, binoculars & spotting.
// ============================================================================
const keys = new Set();
const player = {
  pos: new V3(START.x, 0, START.z), vel: new V3(), yaw: -Math.PI / 2, pitch: 0.02,
  onGround: true, crouch: false, running: false, moving: false, eye: 1.68, bob: 0, stepPhase: 0, walked: 0,
  binoc: 0, binocHeld: false, zoom: 8, notebook: false, startTime: 0, sens: 1.6,
};
player.pos.y = height(player.pos.x, player.pos.z);
try { const v = parseFloat(localStorage.getItem('ww-sens')); if (v > 0) player.sens = v; } catch (_) {}
let locked = false, lockErr = false;

function setupInput() {
  addEventListener('keydown', (e) => {
    keys.add(e.code);
    if (e.code === 'Tab' || e.code === 'KeyN') { e.preventDefault(); toggleNotebook(); }
    if (player.notebook && (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'KeyE')) Notebook.flip(1);
    if (player.notebook && (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'KeyQ')) Notebook.flip(-1);
    if (e.code === 'KeyF') player.binocHeld = !player.binocHeld;
    if (e.code === 'KeyC') player.crouch = !player.crouch;
    if (e.code === 'KeyL') Lantern.toggle();
    if (e.code === 'KeyE') Interact.use();
    if (e.code === 'KeyI') Satchel.toggle();
    if (Sleep.open && /^Digit[1-4]$/.test(e.code)) Sleep.choose(+e.code.slice(5) - 1);
    if (Satchel.open && /^Digit[1-9]$/.test(e.code)) Satchel.useSlot(+e.code.slice(5) - 1);
    if (e.code === 'KeyM') Audio_.toggleMute();
    if (e.code === 'BracketRight' || e.code === 'BracketLeft') {
      player.sens = clamp(player.sens * (e.code === 'BracketRight' ? 1.15 : 1 / 1.15), 0.3, 6);
      try { localStorage.setItem('ww-sens', player.sens); } catch (_) {}
      toast(`Mouse sensitivity ${player.sens.toFixed(2)}  <span class="k">[</span> <span class="k">]</span>`, 1400);
    }
    if (e.code === 'KeyP') Post.toggleGrade();
    if (e.code === 'KeyG') { QUALITY.auto = false; applyQuality((QUALITY.level + 1) % 3, true); }
    if (e.code === 'Space') { e.preventDefault(); Cutscene.skip(); Intro.skip(); }
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('mousedown', (e) => {
    if (!locked) return;
    if (Cutscene.active || Intro.active) { Cutscene.skip(); Intro.skip(); return; }
    if (e.button === 2) player.binocHeld = true;
    if (e.button === 0 && player.notebook) Notebook.flip(e.clientX > innerWidth / 2 ? 1 : -1);
  });
  addEventListener('mouseup', (e) => { if (e.button === 2) player.binocHeld = false; });
  addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('wheel', (e) => { if (player.binoc > 0.5) player.zoom = clamp(player.zoom * (e.deltaY > 0 ? 0.9 : 1.1), 3, 14); }, { passive: true });
  addEventListener('mousemove', (e) => {
    if (!locked || player.notebook || Cutscene.active || Intro.active) return;
    const k = 0.0022 * player.sens * (camera.fov / 68);
    player.yaw -= e.movementX * k; player.pitch = clamp(player.pitch - e.movementY * k, -1.45, 1.45);
  });
  document.addEventListener('pointerlockerror', () => { lockErr = true; $('pause').style.display = 'none'; toast('Mouse capture is blocked here, so keyboard only. Open the game in its own tab for mouse look.', 5000); });
  document.addEventListener('pointerlockchange', () => {
    locked = document.pointerLockElement === renderer.domElement;
    $('pause').style.display = locked || !started ? 'none' : 'flex';
  });
}
function toggleNotebook() {
  if (!player.hasNotebook) return;
  player.notebook = !player.notebook;
  if (player.notebook) { player.binocHeld = false; Notebook.open(); Audio_.page(); } else Notebook.close();
}

// walkable things above the terrain: landmark floors, decks, boardwalks (boxes)
const PLATFORMS = [];
function addPlatform(x, z, hw, hd, rot, top, opt = {}) { PLATFORMS.push(Object.assign({ x, z, hw, hd, rot, top, cs: Math.cos(rot), sn: Math.sin(rot) }, opt)); }
function inPlat(pl, x, z, pad = 0) { const dx = x - pl.x, dz = z - pl.z, lx = dx * pl.cs + dz * pl.sn, lz = -dx * pl.sn + dz * pl.cs; return Math.abs(lx) < pl.hw + pad && Math.abs(lz) < pl.hd + pad; }
// what you'd stand on at (x, z) given your current height
function groundAt(x, z, y) {
  const cf = caveFloorAt(x, y + 0.6, z);
  let g = cf !== null ? cf : height(x, z);
  for (const pl of PLATFORMS) if (pl.top <= y + 0.55 && pl.top > g && inPlat(pl, x, z)) g = pl.top;
  for (const o of obstaclesNear(x, z, 0)) if (o.kind !== 'tree' && o.kind !== 'oak' && o.kind !== 'birch' && o.kind !== 'spruce' && o.kind !== 'snag') {
    const top = height(o.x, o.z) + o.h;
    if (top <= y + 0.55 && top > g && Math.hypot(x - o.x, z - o.z) < o.r * 0.85) g = top;
  }
  return g;
}
Object.assign(player, { maxStamina: 100, stamina: 100, exhausted: false, climbing: null, swimming: false, lastDry: player.pos.clone(), dryT: 0, dashT: 0, staminaT: 0, inCave: false, lantern: false, hasLantern: false });

function updatePlayer(dt) {
  const p = player;
  const f = new V3(-Math.sin(p.yaw), 0, -Math.cos(p.yaw)), r = new V3(-f.z, 0, f.x);
  const wish = new V3();
  const fwd = !p.notebook && (keys.has('KeyW') || keys.has('ArrowUp')), back = !p.notebook && (keys.has('KeyS') || keys.has('ArrowDown'));
  if (!p.notebook) {
    if (fwd) wish.add(f);
    if (back) wish.sub(f);
    if (keys.has('KeyD') || keys.has('ArrowRight')) wish.add(r);
    if (keys.has('KeyA') || keys.has('ArrowLeft')) wish.sub(r);
  }
  p.moving = wish.lengthSq() > 0;
  const wantRun = (keys.has('ShiftLeft') || keys.has('ShiftRight')) && !p.crouch && p.binoc < 0.3 && !p.exhausted;
  p.running = p.moving && wantRun && !p.climbing;
  // ---- water
  const wl = waterAt(p.pos.x, p.pos.z), gHere = groundAt(p.pos.x, p.pos.z, p.pos.y), depth = wl - gHere;
  p.swimming = depth > 1.3 && p.pos.y < wl - 0.9 && !p.inCave;
  const inWater = depth > 0.1 && p.pos.y < wl;
  let speed = p.running ? 5.6 : p.crouch ? 1.3 : 2.5;
  if (p.binoc > 0.5) speed *= 0.4;
  if (inWater && !p.swimming) speed *= lerp(0.8, 0.45, clamp(depth / 1.3, 0, 1));
  if (p.swimming) speed = p.running ? 2.8 : 1.7;
  // ---- climbing
  if (p.climbing) {
    const c = p.climbing;
    p.vel.set(0, 0, 0);
    let up = fwd ? 1 : back ? -1 : 0;
    if (p.stamina <= 0) { p.climbing = null; p.exhausted = true; toast('<i>…my arms give out.</i>', 1500); }
    else if (keys.has('Space')) { p.climbing = null; p.vel.copy(f).multiplyScalar(-3); p.vel.y = 4; }
    else {
      const side = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
      if (c.type === 'terrain') {
        // scale the slope: move into it, the ground lifts you
        const dir = c.dir.clone().multiplyScalar(up * 1.3).addScaledVector(new V3(-c.dir.z, 0, c.dir.x), side * 1.0);
        p.pos.x += dir.x * dt; p.pos.z += dir.z * dt;
        p.pos.y = height(p.pos.x, p.pos.z);
        const ahead = height(p.pos.x + c.dir.x * 0.7, p.pos.z + c.dir.z * 0.7);
        if ((ahead - p.pos.y) / 0.7 < 0.8) p.climbing = null;       // reached a ledge you can stand on
      } else {
        p.pos.y += up * 1.5 * dt;
        const ang = Math.atan2(p.pos.z - c.z, p.pos.x - c.x) + side * dt * 1.2 / Math.max(c.r, 0.5);
        p.pos.x = c.x + Math.cos(ang) * (c.r + 0.32); p.pos.z = c.z + Math.sin(ang) * (c.r + 0.32);
        if (p.pos.y >= c.top - 0.05 && c.standable) { // mantle onto the top
          p.pos.x = c.x + Math.cos(ang) * c.r * 0.4; p.pos.z = c.z + Math.sin(ang) * c.r * 0.4; p.pos.y = c.top; p.climbing = null; Audio_.step(0.8, false);
        }
        if (p.pos.y >= c.top - 0.6 && !c.standable) p.pos.y = c.top - 0.6;
        const g0 = groundAt(p.pos.x, p.pos.z, p.pos.y);
        if (up < 0 && p.pos.y <= g0) { p.pos.y = g0; p.climbing = null; }
      }
      if (up !== 0 || side !== 0) p.stamina -= 11 * dt; else p.stamina -= 2.5 * dt;
    }
  } else {
    if (p.moving) wish.normalize().multiplyScalar(speed);
    if (p.dashT > 0) { wish.copy(Combat.dashDir).multiplyScalar(11); }
    const k = clamp(dt * (p.onGround || p.swimming ? 10 : 2), 0, 1);
    p.vel.x = lerp(p.vel.x, wish.x, k); p.vel.z = lerp(p.vel.z, wish.z, k);
    if (keys.has('Space') && p.onGround && !p.notebook && !p.swimming) { p.vel.y = 4.6; p.onGround = false; }
    if (p.swimming) { p.vel.y = 0; p.pos.y = lerp(p.pos.y, wl - 1.25, clamp(dt * 4, 0, 1)); }
    else p.vel.y -= 13 * dt;
    const ox = p.pos.x, oz = p.pos.z;
    p.pos.x = clamp(p.pos.x + p.vel.x * dt, -PLAY, PLAY); p.pos.z = clamp(p.pos.z + p.vel.z * dt, -PLAY, PLAY);
    p.pos.y += p.vel.y * dt;
    // cave walls: don't walk out through the rock
    const cf = caveFloorAt(p.pos.x, p.pos.y + 0.6, p.pos.z);
    if (p.inCave && cf === null && height(p.pos.x, p.pos.z) > p.pos.y + 1.5) { p.pos.x = ox; p.pos.z = oz; }
    p.inCave = caveFloorAt(p.pos.x, p.pos.y + 0.6, p.pos.z) !== null;
    // trunks, boulders, walls: bump into them, or climb if you push on
    for (const o of obstaclesNear(p.pos.x, p.pos.z, 1)) {
      const isTree = o.kind === 'oak' || o.kind === 'birch' || o.kind === 'spruce' || o.kind === 'snag' || o.kind === 'tree';
      const top = height(o.x, o.z) + (isTree ? Math.min(o.h * 0.42, 9) : o.h);
      if (p.pos.y > top - 0.45 && !isTree) continue;
      const dx = p.pos.x - o.x, dz = p.pos.z - o.z, d = Math.hypot(dx, dz), R = o.r + 0.3;
      if (d < R && d > 1e-4) {
        p.pos.x = o.x + dx / d * R; p.pos.z = o.z + dz / d * R;
        if (fwd && p.stamina > 5 && top - p.pos.y > 0.7 && f.dot(new V3(-dx, 0, -dz).normalize()) > 0.6 && !p.swimming)
          p.climbing = { type: 'wall', x: o.x, z: o.z, r: o.r, top, standable: !isTree };
      }
    }
    for (const pl of PLATFORMS) if (pl.solid && p.pos.y < pl.top - 0.45 && inPlat(pl, p.pos.x, p.pos.z, 0.3)) {
      p.pos.x = ox; p.pos.z = oz;
      if (fwd && p.stamina > 5 && pl.climb) p.climbing = { type: 'wall', x: pl.x, z: pl.z, r: Math.max(pl.hw, pl.hd), top: pl.top, standable: true };
    }
    // steep ground: climb it if you push forward, otherwise slide
    const gy = groundAt(p.pos.x, p.pos.z, p.pos.y);
    if (p.onGround && !p.swimming && !p.inCave) {
      const ahead = height(p.pos.x + f.x * 0.7, p.pos.z + f.z * 0.7);
      if (fwd && (ahead - gy) / 0.7 > 1.0 && Math.abs(gy - height(p.pos.x, p.pos.z)) < 0.2) {
        if (p.stamina > 5) p.climbing = { type: 'terrain', dir: f.clone() };
      } else {
        const n = groundNormal(p.pos.x, p.pos.z);
        if (n.y < 0.62 && Math.abs(gy - height(p.pos.x, p.pos.z)) < 0.2) { p.vel.x += n.x * 14 * dt; p.vel.z += n.z * 14 * dt; } // slide
      }
    }
    if (p.pos.y <= gy) { if (!p.onGround && p.vel.y < -6) Audio_.step(1.5, inWater); p.pos.y = gy; p.vel.y = 0; p.onGround = true; }
    else if (p.pos.y > gy + 0.05) p.onGround = p.swimming;
  }
  // ---- stamina: sprinting, swimming and climbing cost it; rest restores it
  const spending = p.climbing || (p.running && p.moving) || p.swimming;
  if (p.running && p.moving) p.stamina -= (p.swimming ? 12 : 8) * dt;
  else if (p.swimming) p.stamina -= (p.moving ? 3 : 1) * dt;
  if (spending) p.staminaT = 0; else { p.staminaT += dt; if (p.staminaT > 0.6) p.stamina += 32 * dt; }
  p.stamina = clamp(p.stamina, 0, p.maxStamina);
  if (p.stamina <= 0) p.exhausted = true; if (p.exhausted && p.stamina > 35) p.exhausted = false;
  if (p.swimming && p.stamina <= 0) { // too tired to swim: wash up where you last stood on dry land
    p.pos.copy(p.lastDry); p.vel.set(0, 0, 0); p.stamina = 40; toast('<i>…I dragged myself back to the shore.</i>', 2500);
  }
  if (p.onGround && !inWater && !p.climbing) { p.dryT += dt; if (p.dryT > 1) { p.dryT = 0; p.lastDry.copy(p.pos); } }
  const sw = $('stamina');
  if (sw) {
    const show = p.stamina < p.maxStamina - 0.5 || p.climbing;
    sw.style.opacity = show ? 1 : 0;
    $('staminaRing').style.strokeDashoffset = 151 * (1 - p.stamina / p.maxStamina);
    sw.style.transform = `scale(${0.9 + p.maxStamina / 1000})`;
    $('staminaRing').style.stroke = p.exhausted ? '#d0603a' : '#c8e68a';
  }
  // ---- head bob & footsteps
  const hs = Math.hypot(p.vel.x, p.vel.z);
  p.walked += hs * dt;
  if ((p.onGround || p.swimming) && hs > 0.3) {
    const prev = Math.sin(p.stepPhase);
    p.stepPhase += dt * hs * (p.swimming ? 1.2 : 2.1);
    if (prev < 0 && Math.sin(p.stepPhase) >= 0 || prev > 0 && Math.sin(p.stepPhase) <= 0) Audio_.step(p.running ? 1 : p.crouch ? 0.35 : 0.65, inWater, pathDist(p.pos.x, p.pos.z) < 1.6);
  }
  if (p.climbing) { p.stepPhase += dt * 5 * ((keys.has('KeyW') || keys.has('KeyS')) ? 1 : 0); }
  p.bob = lerp(p.bob, (p.onGround || p.climbing) && (hs > 0.3 || p.climbing) ? 1 : 0, dt * 5);
  const eye = lerp(p.eye, p.crouch ? 1.0 : p.swimming ? 1.65 : 1.68, dt * 8);
  p.eye = p.crouch ? Math.max(1.0, eye) : eye;
  const bobY = Math.sin(p.stepPhase * 2) * 0.035 * p.bob * (1 - p.binoc), bobX = Math.cos(p.stepPhase) * 0.025 * p.bob * (1 - p.binoc);
  camera.position.set(p.pos.x + r.x * bobX, p.pos.y + p.eye + bobY, p.pos.z + r.z * bobX);
  if (p.forceLook) { // something caught your attention: your head turns toward it
    const f2 = p.forceLook; f2.t += dt;
    const d = Math.atan2(Math.sin(f2.yaw - p.yaw), Math.cos(f2.yaw - p.yaw));
    p.yaw += d * Math.min(1, dt * 3.2); p.pitch = lerp(p.pitch, 0.08, Math.min(1, dt * 2));
    if (f2.t > 1.6 || Math.abs(d) < 0.01) p.forceLook = null;
  }
  camera.rotation.order = 'YXZ';
  camera.rotation.set(p.pitch, p.yaw, Math.cos(p.stepPhase) * 0.004 * p.bob + (p.swimming ? Math.sin(U.time.value * 1.3) * 0.02 : 0));
  U.playerPos.value.copy(p.pos);
  // ---- lantern
  if (Lantern.light) { Lantern.light.intensity = lerp(Lantern.light.intensity, p.lantern ? 14 * (0.92 + 0.08 * Math.sin(U.time.value * 13) * Math.sin(U.time.value * 7.1)) : 0, dt * 8); }
}
const Lantern = {
  light: null,
  init() { this.light = new THREE.PointLight(0xffb060, 0, 16, 1.6); this.light.position.set(0.25, -0.25, -0.2); camera.add(this.light); },
  toggle() {
    if (!player.hasLantern) return;
    player.lantern = !player.lantern; Audio_.page();
  },
};

// ---------------------------------------------------------------- binoculars
let binocModel;
function makeBinoculars() {
  const g = new THREE.Group();
  const rubber = new THREE.MeshStandardMaterial({ color: 0x1b211b, roughness: 0.75, fog: false });
  const metal = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.3, metalness: 0.8, fog: false });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x223355, roughness: 0.02, metalness: 0.3, iridescence: 1, iridescenceIOR: 1.6, envMapIntensity: 2, fog: false });
  const prof = [[0.0195, 0], [0.021, 0.008], [0.0215, 0.03], [0.021, 0.07], [0.023, 0.1], [0.0245, 0.13], [0.0245, 0.145]].map(([r, y]) => new THREE.Vector2(r, y));
  for (const s of [-1, 1]) {
    const barrel = new THREE.Mesh(new THREE.LatheGeometry(prof, 32), rubber);
    barrel.rotation.x = -Math.PI / 2; barrel.position.set(0.034 * s, 0, 0); g.add(barrel);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.018, 0.022, 32, 1, true), metal);
    cup.rotation.x = Math.PI / 2; cup.position.set(0.034 * s, 0, 0.008); g.add(cup);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.0255, 0.0255, 0.012, 32, 1, true), metal);
    ring.rotation.x = Math.PI / 2; ring.position.set(0.034 * s, 0, -0.145); g.add(ring);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.023, 32), glass);
    lens.position.set(0.034 * s, 0, -0.142); g.add(lens);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.014, 0.05), metal); bridge.position.set(0, 0.002, -0.03); g.add(bridge);
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.026, 24), rubber); wheel.rotation.z = Math.PI / 2; wheel.position.set(0, 0.014, -0.02); g.add(wheel);
  g.traverse((o) => { if (o.isMesh) o.renderOrder = 10; });
  camera.add(g);
  binocModel = g;
}
const spotState = { target: null, progress: 0 };
// write an element's opacity only when it changes (style writes every frame dirty the page for nothing)
function setOp(el, v) { if (el._op !== v) { el._op = v; el.style.opacity = v; } }
function updateBinoculars(dt) {
  const p = player;
  if (Cutscene.active || Intro.active) { binocModel.visible = false; setOp($('binoc'), 0); setOp($('spot'), 0); return; }
  const want = p.binocHeld && !p.notebook && p.hasBinoc ? 1 : 0;
  p.binoc = clamp(p.binoc + (want ? dt * 2.6 : -dt * 3.5), 0, 1);
  const e = p.binoc * p.binoc * (3 - 2 * p.binoc);
  binocModel.visible = p.binoc > 0.01 && p.binoc < 0.93;
  binocModel.position.set(0.0 + 0.12 * (1 - e), -0.32 * (1 - e) - 0.005, -0.12 - 0.2 * (1 - e));
  binocModel.rotation.set(0.6 * (1 - e), -0.3 * (1 - e), 0.25 * (1 - e));
  const fov = lerp(68, 68 / p.zoom, smoothstep(0.85, 1, p.binoc));
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  setOp($('binoc'), p.binoc > 0.93 ? 1 : 0);
  // spotting
  const ui = $('spot');
  if (p.binoc < 0.95) { setOp(ui, 0); spotState.progress = 0; return; }
  const fwd = new V3(0, 0, -1).applyQuaternion(camera.quaternion);
  let best = null, bestAng = 1e9;
  for (const a of ANIMALS) {
    if (!a.root.visible || !a.built || !a.awake) continue;
    const c = a.root.position.clone().add(new V3(0, a.sp.size * 0.45, 0));
    const to = c.clone().sub(camera.position), d = to.length();
    if (d > 320) continue;
    const ang = to.normalize().angleTo(fwd);
    const thr = Math.atan(a.sp.size * 0.7 / d) + THREE.MathUtils.degToRad(camera.fov) * 0.05;
    if (ang < thr && ang < bestAng && !lineBlocked(camera.position, c)) { best = a; bestAng = ang; }
  }
  if (best !== spotState.target) { spotState.target = best; spotState.progress = 0; }
  setOp(ui, 1);
  const ring = $('spotring');
  if (best) {
    const d = best.root.position.distanceTo(camera.position);
    const known = Notebook.data[best.key].count > 0;
    spotState.progress = Math.min(1, spotState.progress + dt / (known ? 0.6 : 1.4));
    ring.style.strokeDashoffset = 226 * (1 - spotState.progress);
    $('spotlabel').textContent = (spotState.progress >= 1 || known ? SPECIES[best.key].name : 'Identifying…') + ` · ${d.toFixed(0)} m`;
    if (spotState.progress >= 1 && spotState.reported !== best) { spotState.reported = best; Challenges.onSpot(best); }
    if (spotState.progress >= 1 && !best.seenOnce) {
      best.seenOnce = true;
      Notebook.record(best, d);
    }
  } else {
    spotState.progress = 0; ring.style.strokeDashoffset = 226;
    $('spotlabel').textContent = `${player.zoom.toFixed(0)}×  ·  hold steady on an animal`;
  }
}

function toast(html, ms = 4200) {
  const t = $('toast'); t.innerHTML = html; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), ms);
}
