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
let locked = false;

function setupInput() {
  addEventListener('keydown', (e) => {
    keys.add(e.code);
    if (e.code === 'Tab' || e.code === 'KeyN') { e.preventDefault(); toggleNotebook(); }
    if (player.notebook && (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'KeyE')) Notebook.flip(1);
    if (player.notebook && (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'KeyQ')) Notebook.flip(-1);
    if (e.code === 'KeyF') player.binocHeld = !player.binocHeld;
    if (e.code === 'KeyC') player.crouch = !player.crouch;
    if (e.code === 'KeyE') SecretStone.press();
    if (e.code === 'KeyM') Audio_.toggleMute();
    if (e.code === 'BracketRight' || e.code === 'BracketLeft') {
      player.sens = clamp(player.sens * (e.code === 'BracketRight' ? 1.15 : 1 / 1.15), 0.3, 6);
      try { localStorage.setItem('ww-sens', player.sens); } catch (_) {}
      toast(`Mouse sensitivity ${player.sens.toFixed(2)}  <span class="k">[</span> <span class="k">]</span>`, 1400);
    }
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
  document.addEventListener('pointerlockchange', () => {
    locked = document.pointerLockElement === renderer.domElement;
    $('pause').style.display = locked || !started ? 'none' : 'flex';
  });
}
function toggleNotebook() {
  player.notebook = !player.notebook;
  if (player.notebook) { player.binocHeld = false; Notebook.open(); Audio_.page(); } else Notebook.close();
}

function updatePlayer(dt) {
  const p = player;
  const f = new V3(-Math.sin(p.yaw), 0, -Math.cos(p.yaw)), r = new V3(-f.z, 0, f.x);
  const wish = new V3();
  if (!p.notebook) {
    if (keys.has('KeyW') || keys.has('ArrowUp')) wish.add(f);
    if (keys.has('KeyS') || keys.has('ArrowDown')) wish.sub(f);
    if (keys.has('KeyD') || keys.has('ArrowRight')) wish.add(r);
    if (keys.has('KeyA') || keys.has('ArrowLeft')) wish.sub(r);
  }
  p.moving = wish.lengthSq() > 0;
  p.running = p.moving && (keys.has('ShiftLeft') || keys.has('ShiftRight')) && !p.crouch && p.binoc < 0.3;
  const inWater = Math.hypot(p.pos.x - POND.x, p.pos.z - POND.z) < POND.r && height(p.pos.x, p.pos.z) < POND.level;
  let speed = p.running ? 5.6 : p.crouch ? 1.3 : 2.5;
  if (p.binoc > 0.5) speed *= 0.4;
  if (inWater) speed *= 0.5;
  if (p.moving) wish.normalize().multiplyScalar(speed);
  const k = clamp(dt * (p.onGround ? 10 : 2), 0, 1);
  p.vel.x = lerp(p.vel.x, wish.x, k); p.vel.z = lerp(p.vel.z, wish.z, k);
  if (keys.has('Space') && p.onGround && !p.notebook) { p.vel.y = 4.6; p.onGround = false; }
  p.vel.y -= 13 * dt;
  const nx = p.pos.x + p.vel.x * dt, nz = p.pos.z + p.vel.z * dt;
  p.pos.x = clamp(nx, -PLAY, PLAY); p.pos.z = clamp(nz, -PLAY, PLAY);
  // keep out of deep water
  if (Math.hypot(p.pos.x - POND.x, p.pos.z - POND.z) < POND.r && height(p.pos.x, p.pos.z) < POND.level - 1.0) { p.pos.x -= p.vel.x * dt; p.pos.z -= p.vel.z * dt; }
  p.pos.y += p.vel.y * dt;
  // collide with trunks, rocks, logs
  for (const o of obstaclesNear(p.pos.x, p.pos.z, 1)) {
    const top = height(o.x, o.z) + o.h;
    if (p.pos.y > top - 0.3) { if (o.kind !== 'tree' && Math.hypot(p.pos.x - o.x, p.pos.z - o.z) < o.r && p.vel.y <= 0) { p.pos.y = Math.max(p.pos.y, top - 0.3); } continue; }
    const dx = p.pos.x - o.x, dz = p.pos.z - o.z, d = Math.hypot(dx, dz), R = o.r + 0.3;
    if (d < R && d > 1e-4) { p.pos.x = o.x + dx / d * R; p.pos.z = o.z + dz / d * R; }
  }
  const gy = height(p.pos.x, p.pos.z);
  if (p.pos.y <= gy) { if (!p.onGround && p.vel.y < -6) Audio_.step(1.5, inWater); p.pos.y = gy; p.vel.y = 0; p.onGround = true; }
  else if (p.pos.y > gy + 0.05) p.onGround = false;
  // head bob & footsteps
  const hs = Math.hypot(p.vel.x, p.vel.z);
  p.walked += hs * dt;
  if (p.onGround && hs > 0.3) {
    const prev = Math.sin(p.stepPhase);
    p.stepPhase += dt * hs * 2.1;
    if (prev < 0 && Math.sin(p.stepPhase) >= 0 || prev > 0 && Math.sin(p.stepPhase) <= 0) Audio_.step(p.running ? 1 : p.crouch ? 0.35 : 0.65, inWater, pathDist(p.pos.x, p.pos.z) < 1.6);
  }
  p.bob = lerp(p.bob, p.onGround && hs > 0.3 ? 1 : 0, dt * 5);
  const eye = lerp(p.eye, p.crouch ? 1.0 : 1.68, dt * 8);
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
  camera.rotation.set(p.pitch, p.yaw, Math.cos(p.stepPhase) * 0.004 * p.bob);
  U.playerPos.value.copy(p.pos);
}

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
function updateBinoculars(dt) {
  const p = player;
  if (Cutscene.active || Intro.active) { binocModel.visible = false; $('binoc').style.opacity = 0; $('spot').style.opacity = 0; return; }
  const want = p.binocHeld && !p.notebook ? 1 : 0;
  p.binoc = clamp(p.binoc + (want ? dt * 2.6 : -dt * 3.5), 0, 1);
  const e = p.binoc * p.binoc * (3 - 2 * p.binoc);
  binocModel.visible = p.binoc > 0.01 && p.binoc < 0.93;
  binocModel.position.set(0.0 + 0.12 * (1 - e), -0.32 * (1 - e) - 0.005, -0.12 - 0.2 * (1 - e));
  binocModel.rotation.set(0.6 * (1 - e), -0.3 * (1 - e), 0.25 * (1 - e));
  const fov = lerp(68, 68 / p.zoom, smoothstep(0.85, 1, p.binoc));
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  $('binoc').style.opacity = p.binoc > 0.93 ? 1 : 0;
  // spotting
  const ui = $('spot');
  if (p.binoc < 0.95) { ui.style.opacity = 0; spotState.progress = 0; return; }
  const fwd = new V3(0, 0, -1).applyQuaternion(camera.quaternion);
  let best = null, bestAng = 1e9;
  for (const a of ANIMALS) {
    if (!a.root.visible) continue;
    const c = a.root.position.clone().add(new V3(0, a.sp.size * 0.45, 0));
    const to = c.clone().sub(camera.position), d = to.length();
    if (d > 320) continue;
    const ang = to.normalize().angleTo(fwd);
    const thr = Math.atan(a.sp.size * 0.7 / d) + THREE.MathUtils.degToRad(camera.fov) * 0.05;
    if (ang < thr && ang < bestAng && !lineBlocked(camera.position, c)) { best = a; bestAng = ang; }
  }
  if (best !== spotState.target) { spotState.target = best; spotState.progress = 0; }
  ui.style.opacity = 1;
  const ring = $('spotring');
  if (best) {
    const d = best.root.position.distanceTo(camera.position);
    const known = Notebook.data[best.key].count > 0;
    spotState.progress = Math.min(1, spotState.progress + dt / (known ? 0.6 : 1.4));
    ring.style.strokeDashoffset = 226 * (1 - spotState.progress);
    $('spotlabel').textContent = (spotState.progress >= 1 || known ? SPECIES[best.key].name : 'Identifying…') + ` · ${d.toFixed(0)} m`;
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
