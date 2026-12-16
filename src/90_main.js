// ============================================================================
//  Boot & main loop
// ============================================================================
let started = false;
const TEX = {};
async function boot() {
  setupRenderer();
  await progress('Growing bark…');
  const tex = TEX; Object.assign(tex, { oak: barkOak(), birch: barkBirch(), pine: barkPine(), rock: rockTexture() });
  await progress('Scattering leaf litter…');
  tex.ground = groundLitter();
  await progress('Drawing leaves, needles and fronds…');
  tex.atlas = foliageAtlas();
  tex.water = waterNormals();
  makeMaterials(tex);
  await progress('Shaping the land…');
  buildRiver();
  bakeHeightGrid();
  buildStillWater();
  bakeWorldMap();
  scene.add(makeSky());
  makeEnvironment();
  makeTerrain(tex);
  makeWater(tex);
  makeCaves(tex);
  await progress('Growing the forest…');
  computeSites();
  populate(tex);
  buildLandmarks();
  makeGrass();
  await progress('Littering the forest floor…');
  makeClutter();
  makeMotes();
  await progress('Waking the animals…');
  spawnAnimals();
  SecretStone.init();
  Adventure.init();

  makeBinoculars();
  Lantern.init();
  scatterPicks();
  placeCampGear();
  setupSleepSpots();
  Challenges.init();
  Combat.init();
  Loot.load(); Combat.refreshStats(); window.Loot = Loot; window.Modal = Modal; if (!CALM) { Journey.init(); HudX.init(); } Calm.init(); Snap.init();
  window.Sleep_choose = (i) => Sleep.choose(i); window.Sleep_cancel = () => { Sleep.hide(); if (started) renderer.domElement.requestPointerLock(); };
  await (document.fonts ? document.fonts.ready : Promise.resolve());
  Notebook.init();
  Post.init();
  applyQuality(1);
  DayNight.update(0, true);
  setupInput();
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); Post.resize(); });
  // build the animals near the ride now rather than one per frame mid-ride (each build is a multi-ms hitch)
  await progress('Settling the wildlife…');
  { const t0 = performance.now(); let nb = 0; for (const a of ANIMALS) { if (a.built || Math.hypot(a.pos.x - player.pos.x, a.pos.z - player.pos.z) >= 240) continue; buildInto(a); if (++nb % 4 === 0) await progress('Settling the wildlife…'); } PROF.prebuilt = nb; PROF.prebuildMs = performance.now() - t0; }
  await progress('');
  $('loading').classList.add('done');
  $('start').classList.add('ready');
  const go = () => {
    renderer.domElement.requestPointerLock();
    if (!started) { started = true; player.startTime = performance.now(); $('start').style.display = 'none'; $('hud').style.display = 'block'; Audio_.start(); if (!CALM) Intro.start(); }
  };
  $('start').addEventListener('click', go);
  $('pause').addEventListener('click', go);
  // allow headless screenshots / debugging: #auto starts without pointer lock
  if (location.hash.includes('auto')) { started = true; $('start').style.display = 'none'; $('hud').style.display = 'block'; if (location.hash.includes('intro')) Intro.start(); else { for (const k of ['notebook', 'binoculars', 'lantern']) Inventory.add(k, 1, true); } }
  requestAnimationFrame(loop);
}

let last = performance.now(), frame = 0;
const frustum = new THREE.Frustum(), pvm = new THREE.Matrix4();
const PROF = { on: false, acc: {}, max: {}, n: 0, m: 0, manual: false, step: false, noRender: false };
function pm(k) { if (!PROF.on) return; const t = performance.now(), d = t - PROF.m; PROF.m = t; PROF.acc[k] = (PROF.acc[k] || 0) + d; if (d > (PROF.max[k] || 0)) PROF.max[k] = d; }
function loop(now) {
  if (PROF.manual) { if (!PROF.step) return; PROF.step = false; } else requestAnimationFrame(loop);
  if (PROF.on) { PROF.m = performance.now(); PROF.n++; }
  const rawMs = now - last;
  // dtF: real elapsed time (capped at 0.25 s) drives the ride, animals and clocks so low fps is not slow motion; dt (0.08 cap) keeps the rest of the systems stable
  const dtF = Math.min(0.25, rawMs / 1000), dt = Math.min(0.08, dtF); last = now; frame++;
  // keep it smooth: adapt resolution, and pick a quality level once we know the machine
  if (started && rawMs < 250) {
    QUALITY.ema = lerp(QUALITY.ema, rawMs, 0.05);
    if (frame % 60 === 0) {
      const sc = QUALITY.scale;
      if (QUALITY.ema > 24 && sc > 0.55) setRenderScale(Math.max(0.55, sc * 0.85));
      else if (QUALITY.ema < 14 && sc < 1) setRenderScale(Math.min(1, sc * 1.12));
      if (QUALITY.auto && performance.now() - player.startTime > 8000) {
        if (QUALITY.ema > 26 && QUALITY.scale <= 0.75 && QUALITY.level > 0) applyQuality(QUALITY.level - 1, true);
        else if (QUALITY.ema < 12 && QUALITY.scale >= 1 && QUALITY.level < 2 && performance.now() - player.startTime < 40000) applyQuality(QUALITY.level + 1, true);
      }
    }
  }
  sun.shadow.autoUpdate = false; if (frame % QSET[QUALITY.level].shadowEvery === 0) sun.shadow.needsUpdate = true;
  U.time.value += dtF;
  Snap.pre(dtF); pm('pre');
  if (Intro.active) Intro.update(dt);
  else if (Cutscene.active) Cutscene.update(dt);
  else if (!SNAP && started && (locked || lockErr || location.hash.includes('auto'))) updatePlayer(dt);
  else { Snap.cam(); if (frame % 15 === 0) updatePlayer(0); }
  updateBinoculars(dt); pm('player');
  Notebook.update(dt);
  DayNight.update(dtF);
  updateSun(player.pos); pm('daynight');
  camera.updateMatrixWorld();
  pvm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(pvm); pm('cam');
  const fov0 = camera.fov;
  // cull with a slightly wider frustum so shadows of off-screen trees survive
  if (frame % 2 === 0 || player.binoc > 0.5) for (const f of FIELDS) f.update(camera.position, frustum); pm('fields');
  updateGrass(player.pos); pm('grass');
  updateClutter(player.pos); pm('clutter');
  if (dtF > 0.1) { updateAnimals(dtF / 2, player); updateAnimals(dtF / 2, player); } else updateAnimals(dtF, player); pm('animals');
  updateCalls(dt);
  SecretStone.update(dt);
  Cookie.update(dt);
  Adventure.update(dt);
  Discovery.update(dt);
  Interact.update();
  if (!CALM) Challenges.update(dt);
  if (!CALM) Guide.update();
  if (!CALM) Tutorial.update(); pm('misc');
  Combat.update(dt); Bosses.update(Combat.hitstop > 0 ? dt * 0.12 : dt); if (!CALM) { Journey.update(dt); HudX.update(dt); } Calm.update(dt); Snap.update(dt); pm('snap');
  updateCampfires(U.time.value);
  motes.visible = !player.inCave && U.night.value > 0.05;
  motes.material.uniforms.shadowMap.value = sun.shadow.map ? sun.shadow.map.texture : null;
  motes.material.uniforms.shadowMatrix.value.copy(sun.shadow.matrix);
  water.material.normalMap.offset.set(U.time.value * 0.004, U.time.value * 0.0025);
  Audio_.update(); pm('audio');
  Post.dt = dt; pm('misc2'); if (!PROF.noRender) Post.render(); pm('render'); if (Snap.pend) Snap.grab();
  if (pendingCapture) { (pendingCapture === 'cookie' ? Notebook.cookie : Notebook.data[pendingCapture]).sketch = captureSketch(); pendingCapture = null; Notebook.refresh(); }
}
window.__wd = { PROF, loop, cam: () => camera, groundAt, updateClutter, updateGrass, updateAnimals, FIELDS, CLUTTER, lineBlocked, updatePlayer, Interact, frustum, grass: () => grass, Snap, Audio_, Calm, Journey, Bosses, Loot, Modal, Combat, Sparks, regionAt: (x, z) => regionAt(x, z), caveFloorAt, height, POND, HG, Guide, Challenges, buildAnimal, scene: () => scene, Inventory, Satchel, Sleep, Tutorial, INTERACTS, SITES, Discovery, Lantern, DayNight, TEX, RIVER, CAVES, LAKE, MARSH, START, QUALITY, applyQuality, Intro, Adventure, Robin, Cookie, SecretStone, Cutscene, player, Notebook, ANIMALS, toggleNotebook, camera, SPECIES, keys };
boot().catch((e) => { $('loadmsg').textContent = 'Error: ' + e.message; console.error(e); });
