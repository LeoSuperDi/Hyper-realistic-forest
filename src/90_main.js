// ============================================================================
//  Boot & main loop
// ============================================================================
let started = false;
async function boot() {
  setupRenderer();
  await progress('Growing bark…');
  const tex = { oak: barkOak(), birch: barkBirch(), pine: barkPine() };
  await progress('Scattering leaf litter…');
  tex.ground = groundLitter();
  await progress('Drawing leaves, needles and fronds…');
  tex.atlas = foliageAtlas();
  tex.water = waterNormals();
  makeMaterials(tex);
  await progress('Shaping the land…');
  bakeHeightGrid();
  bakeWorldMap();
  scene.add(makeSky());
  makeEnvironment();
  makeTerrain(tex);
  makeWater(tex);
  await progress('Growing the forest…');
  populate(tex);
  makeGrass();
  await progress('Littering the forest floor…');
  makeClutter();
  makeMotes();
  await progress('Waking the animals…');
  spawnAnimals();
  SecretStone.init();
  Adventure.init();
  makeBinoculars();
  await (document.fonts ? document.fonts.ready : Promise.resolve());
  Notebook.init();
  Post.init();
  setupInput();
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); Post.resize(); });
  await progress('');
  $('loading').classList.add('done');
  $('start').classList.add('ready');
  const go = () => {
    renderer.domElement.requestPointerLock();
    if (!started) { started = true; player.startTime = performance.now(); $('start').style.display = 'none'; $('hud').style.display = 'block'; Audio_.start(); Intro.start();  }
  };
  $('start').addEventListener('click', go);
  $('pause').addEventListener('click', go);
  // allow headless screenshots / debugging: #auto starts without pointer lock
  if (location.hash.includes('auto')) { started = true; $('start').style.display = 'none'; $('hud').style.display = 'block'; if (location.hash.includes('intro')) Intro.start(); }
  requestAnimationFrame(loop);
}

let last = performance.now(), frame = 0;
const frustum = new THREE.Frustum(), pvm = new THREE.Matrix4();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; frame++;
  U.time.value += dt;
  if (Intro.active) Intro.update(dt);
  else if (Cutscene.active) Cutscene.update(dt);
  else if (started && (locked || location.hash.includes('auto'))) updatePlayer(dt);
  else updatePlayer(0);
  updateBinoculars(dt);
  Notebook.update(dt);
  updateSun(player.pos);
  camera.updateMatrixWorld();
  pvm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(pvm);
  const fov0 = camera.fov;
  // cull with a slightly wider frustum so shadows of off-screen trees survive
  if (frame % 2 === 0 || player.binoc > 0.5) for (const f of FIELDS) f.update(camera.position, frustum);
  updateGrass(player.pos);
  updateClutter(player.pos);
  updateAnimals(dt, player);
  updateCalls(dt);
  SecretStone.update(dt);
  Cookie.update(dt);
  Adventure.update(dt);
  motes.material.uniforms.shadowMap.value = sun.shadow.map ? sun.shadow.map.texture : null;
  motes.material.uniforms.shadowMatrix.value.copy(sun.shadow.matrix);
  water.material.normalMap.offset.set(U.time.value * 0.004, U.time.value * 0.0025);
  Audio_.update();
  Post.render();
  if (pendingCapture) { (pendingCapture === 'cookie' ? Notebook.cookie : Notebook.data[pendingCapture]).sketch = captureSketch(); pendingCapture = null; Notebook.refresh(); }
}
window.__wd = { Intro, Adventure, Robin, Cookie, SecretStone, Cutscene, player, Notebook, ANIMALS, toggleNotebook, camera, SPECIES, keys };
boot().catch((e) => { $('loadmsg').textContent = 'Error: ' + e.message; console.error(e); });
