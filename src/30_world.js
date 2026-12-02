// ============================================================================
//  Renderer, sky, atmosphere, terrain, water, instanced vegetation, grass and
//  drifting motes.
// ============================================================================
const U = { time: { value: 0 }, playerPos: { value: new V3() }, clear: { value: new THREE.Vector4(0, 0, 0, 0) } }; // shared shader uniforms

// ---- atmospheric fog (exponential, sun-tinted in-scattering), patched into every material
THREE.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
  varying float vFogDepth; varying vec3 vFogWorld;
#endif`;
THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG
  vec4 fwp = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    fwp = instanceMatrix * fwp;
  #endif
  fwp = modelMatrix * fwp;
  vFogWorld = fwp.xyz;
  vFogDepth = - mvPosition.z;
#endif`;
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
  uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogWorld;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear; uniform float fogFar;
  #endif
#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  {
    vec3 fv = vFogWorld - cameraPosition; float fd = length(fv); vec3 fdir = fv / max(fd, 1e-3);
    #ifdef FOG_EXP2
      float hfac = mix(1.0, exp(-max(vFogWorld.y - cameraPosition.y, 0.0) * 0.04), 0.6);
      float ff = (1.0 - exp(-fogDensity * fd * hfac)) * 0.92;
    #else
      float ff = smoothstep(fogNear, fogFar, fd);
    #endif
    float sunAmt = pow(max(dot(fdir, ${vstr(SUN_DIR)}), 0.0), 5.0);
    vec3 fc = mix(fogColor, ${cstr(SUN_COLOR)} * 1.35, sunAmt * 0.65);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fc, ff);
  }
#endif`;

let renderer, scene, camera, sun, hemi, envTex;
const QSET = [
  { name: 'Low', ratio: 0.75, shadow: 1024, vol: 12, ao: 0, grassR: 15, clutter: 0.5, fur: false, shadowEvery: 2 },
  { name: 'Medium', ratio: 1.0, shadow: 2048, vol: 20, ao: 1, grassR: 21, clutter: 0.75, fur: true, shadowEvery: 2 },
  { name: 'High', ratio: 1.5, shadow: 4096, vol: 32, ao: 1, grassR: 27, clutter: 1.0, fur: true, shadowEvery: 1 },
];
const QUALITY = { level: 1, scale: 1, maxRatio: 1, ema: 16, auto: true };
U.grassR = { value: 21 }; U.clutterScale = { value: 0.75 };
function setRenderScale(sc) {
  QUALITY.scale = sc;
  renderer.setPixelRatio(QUALITY.maxRatio * sc); renderer.setSize(innerWidth, innerHeight);
  if (Post.rt) Post.resize();
}
function applyQuality(l, announce) {
  QUALITY.level = l; const q = QSET[l];
  QUALITY.maxRatio = Math.min(devicePixelRatio, q.ratio);
  setRenderScale(1);
  sun.shadow.mapSize.set(q.shadow, q.shadow);
  if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  if (Post.volMat) Post.volMat.uniforms.steps.value = q.vol;
  if (Post.compMat) Post.compMat.uniforms.aoAmt.value = q.ao ? 0.72 : 0;
  U.grassR.value = q.grassR; U.clutterScale.value = q.clutter;
  if (grass) grass.userData.last.set(1e9, 0, 1e9);
  CLUTTER.last.set(1e9, 0, 1e9);
  if (announce) toast(`Graphics: ${q.name}  <span class="k">G</span>`, 1800);
}

function setupRenderer() {
  renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  renderer.setPixelRatio(1);
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NoToneMapping; // done in post
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  document.body.prepend(renderer.domElement);
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(FOG_COLOR.clone(), 0.0042);
  camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 0.05, 1200);
  scene.add(camera);

  sun = new THREE.DirectionalLight(SUN_COLOR, 3.7);
  sun.castShadow = true;
  sun.shadow.intensity = 0.82; // shade keeps some light: sky and bounce
  sun.shadow.mapSize.set(2048, 2048);
  const S = 75;
  Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 400 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  hemi = new THREE.HemisphereLight(new THREE.Color(0.55, 0.66, 0.72), new THREE.Color(0.22, 0.19, 0.13), 0.8);
  scene.add(hemi);
}
function updateSun(p) {
  // keep the shadow frustum centred on the player, snapped to shadow texels
  const S = 150 / 4096;
  const c = p.clone();
  const lightView = new THREE.Matrix4().lookAt(new V3(), SUN_DIR.clone().negate(), new V3(0, 1, 0));
  const inv = lightView.clone().invert();
  c.applyMatrix4(inv); c.x = Math.round(c.x / S) * S; c.y = Math.round(c.y / S) * S; c.applyMatrix4(lightView);
  sun.target.position.copy(c);
  sun.position.copy(c).addScaledVector(SUN_DIR, 200);
  sun.target.updateMatrixWorld();
}

// ---------------------------------------------------------------- sky
function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { time: U.time },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize((modelMatrix*vec4(position,1.)).xyz - cameraPosition); vec4 p = projectionMatrix*viewMatrix*vec4((modelMatrix*vec4(position,1.)).xyz,1.); gl_Position = p.xyww; }`,
    fragmentShader: `${GLSL_WORLD}
      uniform float time; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir); vec3 s = ${vstr(SUN_DIR)};
        float h = max(d.y, 0.0);
        vec3 col = mix(${cstr(SKY_HORIZON)}, ${cstr(SKY_ZENITH)}, pow(h, 0.55));
        float sd = max(dot(d, s), 0.0);
        col += ${cstr(SUN_COLOR)} * (pow(sd, 6.0) * 0.5 + pow(sd, 60.0) * 1.2 + smoothstep(0.9993, 0.99965, sd) * 40.0);
        // soft cloud deck
        vec2 cp = d.xz / max(d.y, 0.08) * 1.6 + vec2(time * 0.004, 0.0);
        float cl = smoothstep(0.45, 0.85, fbm2(cp)) * smoothstep(0.0, 0.25, d.y);
        col = mix(col, vec3(1.0, 0.97, 0.92) * (0.9 + pow(sd, 4.0) * 1.2), cl * 0.6);
        // horizon haze == fog colour
        col = mix(col, ${cstr(FOG_COLOR)} * 1.05 + ${cstr(SUN_COLOR)} * pow(sd, 5.0) * 0.6, smoothstep(0.28, -0.02, d.y));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), mat);
  m.frustumCulled = false; m.renderOrder = -1;
  return m;
}

// ---------------------------------------------------------------- materials
function windPatch(mat, { flutter = 0, sway = 1, translucent = false, grassy = false } = {}) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.time;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      {
        vec3 ip = vec3(0.0);
        #ifdef USE_INSTANCING
          ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #endif
        float hgt = max(position.y - 1.2, 0.0);
        float ph = uTime * 0.9 + ip.x * 0.045 + ip.z * 0.063;
        float gust = 0.6 + 0.4 * sin(uTime * 0.23 + ip.x * 0.01);
        float sw = (sin(ph) + 0.35 * sin(ph * 2.7 + 1.0)) * ${(0.009 * sway).toFixed(4)} * hgt * gust;
        transformed.x += sw; transformed.z += sw * 0.6;
        transformed += objectNormal * sin(uTime * 5.0 + position.x * 3.1 + position.z * 2.7 + position.y * 1.7 + ip.x) * ${(0.04 * flutter).toFixed(4)} * gust;
      }`);
    if (translucent) {
      sh.vertexShader = 'varying vec3 vIP;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vIP = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #else
          vIP = vec3(0.0);
        #endif`);
      sh.fragmentShader = 'varying vec3 vIP;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        { float hv = fract(sin(dot(vIP.xz, vec2(12.9898, 78.233))) * 43758.5453);
          float hv2 = fract(hv * 17.31);
          diffuseColor.rgb *= mix(vec3(0.8, 0.95, 0.78), vec3(1.04, 1.1, 0.88), hv) * mix(0.85, 1.12, hv2); }`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      {
        float shd = 1.0;
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
          DirectionalLightShadow dls = directionalLightShadows[ 0 ];
          shd = getShadow( directionalShadowMap[ 0 ], dls.shadowMapSize, dls.shadowIntensity, dls.shadowBias, dls.shadowRadius, vDirectionalShadowCoord[ 0 ] );
        #endif
        float bl = pow( saturate( dot( -geometryViewDir, directionalLights[ 0 ].direction ) ), 3.0 );
        reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.0, 1.05, 0.55) * directionalLights[ 0 ].color * ( 0.12 + 1.4 * bl ) * shd * 0.55;
      }`);
    }
  };
  mat.customProgramCacheKey = () => `wind${flutter}${sway}${translucent}${grassy}`;
  return mat;
}

const MATS = {};
function makeMaterials(tex) {
  // waxy leaves with real surface relief (cupping, midrib, veins) instead of flat paper
  const leafN = tex.atlas.userData.normal, ns = new THREE.Vector2(1.6, 1.6);
  MATS.leaves = windPatch(new THREE.MeshStandardMaterial({ map: tex.atlas, normalMap: leafN, normalScale: ns, alphaTest: 0.45, side: THREE.DoubleSide, vertexColors: true, roughness: 0.5, alphaToCoverage: true }), { flutter: 1, translucent: true });
  MATS.leavesLow = windPatch(new THREE.MeshStandardMaterial({ map: tex.atlas, normalMap: leafN, normalScale: ns, alphaTest: 0.45, side: THREE.DoubleSide, vertexColors: true, roughness: 0.55, alphaToCoverage: true }), { flutter: 0, translucent: true });
  MATS.fern = windPatch(new THREE.MeshStandardMaterial({ map: tex.atlas, normalMap: leafN, normalScale: ns, alphaTest: 0.45, side: THREE.DoubleSide, vertexColors: true, roughness: 0.45, alphaToCoverage: true }), { flutter: 0.4, sway: 0, translucent: true });
  MATS.oak = windPatch(new THREE.MeshStandardMaterial({ map: tex.oak.map, normalMap: tex.oak.normalMap, normalScale: new THREE.Vector2(1.4, 1.4), roughness: 0.95, vertexColors: true }));
  MATS.birch = windPatch(new THREE.MeshStandardMaterial({ map: tex.birch.map, normalMap: tex.birch.normalMap, roughness: 0.8, vertexColors: true }));
  MATS.pine = windPatch(new THREE.MeshStandardMaterial({ map: tex.pine.map, normalMap: tex.pine.normalMap, normalScale: new THREE.Vector2(1.5, 1.5), roughness: 0.95, vertexColors: true }));
  MATS.deadwood = new THREE.MeshStandardMaterial({ map: tex.oak.map, normalMap: tex.oak.normalMap, normalScale: new THREE.Vector2(1.5, 1.5), roughness: 0.95, vertexColors: true, color: new THREE.Color(0.85, 0.82, 0.78) });
  MATS.rock = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, normalMap: tex.pine.normalMap, normalScale: new THREE.Vector2(1.2, 1.2) });
  MATS.plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  MATS.shroom = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 });
}

// ---------------------------------------------------------------- terrain
let terrain;
function makeTerrain(tex) {
  const SEG = 500;
  const geo = new THREE.PlaneGeometry(WORLD, WORLD, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, height(x, z));
    uv.setXY(i, x / 3.2, -z / 3.2);
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ map: tex.ground.map, normalMap: tex.ground.normalMap, normalScale: new THREE.Vector2(1.6, 1.6), roughness: 0.96 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.pondC = { value: new THREE.Vector3(POND.x, POND.level, POND.z) }; sh.uniforms.worldMap = { value: worldMap }; sh.uniforms.worldMap2 = { value: worldMap2 };
    sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'varying vec3 vWP; uniform vec3 pondC; uniform sampler2D worldMap, worldMap2;\n' + GLSL_WORLD + sh.fragmentShader.replace('#include <map_fragment>', `
      vec2 wp = vWP.xz;
      vec4 wm = texture2D(worldMap, (wp + ${HALF.toFixed(1)}) / ${WORLD.toFixed(1)});
      vec3 t1 = texture2D(map, vMapUv).rgb;
      vec3 t2 = texture2D(map, vMapUv * 0.37 + vec2(0.31, 0.17)).rgb;
      vec3 t3 = texture2D(map, mat2(0.6, -0.8, 0.8, 0.6) * vMapUv * 1.7 + vec2(0.7, 0.2)).rgb;
      float macro = fbm2(wp * 0.035);
      vec3 litter = mix(t1, t2, smoothstep(0.3, 0.7, vnoise2(wp * 0.11)));
      litter = mix(litter, t3, smoothstep(0.35, 0.65, vnoise2(wp * 0.23 + 7.0)) * 0.6);
      litter *= 0.7 + 0.6 * macro;
      // conifer needle bed: rusty, finer, flatter
      float needle = smoothstep(0.35, 0.75, wm.r);
      vec3 needleC = vec3(0.2, 0.11, 0.05) * (0.7 + 0.6 * vnoise2(wp * 6.0)) * (0.8 + 0.4 * vnoise2(wp * 40.0));
      litter = mix(litter, needleC, needle * 0.75);
      // damp hollows, darker under dense canopy, drier sunny patches
      litter *= mix(1.0, 0.72, smoothstep(0.5, 0.75, wm.g));
      litter *= mix(0.55, 1.05, smoothstep(0.25, 0.75, fbm2(wp * 0.09 + 3.0))) * 0.88;
      litter = mix(litter, litter * vec3(0.78, 0.82, 0.7), smoothstep(0.45, 0.7, vnoise2(wp * 0.05 + 9.0))); // damp, darker earth
      // moss carpets
      float moss = max(wm.a * (0.55 + 0.45 * vnoise2(wp * 0.9)) * smoothstep(0.2, 0.6, vnoise2(wp * 0.3)), smoothstep(0.62, 0.8, vnoise2(wp * 0.12 + 21.0)) * 0.7);
      vec3 mossC = mix(vec3(0.07, 0.11, 0.025), vec3(0.16, 0.22, 0.05), vnoise2(wp * 1.7));
      vec4 wm2 = texture2D(worldMap2, (wp + ${HALF.toFixed(1)}) / ${WORLD.toFixed(1)});
      moss = max(moss, wm2.g * (0.6 + 0.4 * vnoise2(wp * 0.7)));
      vec3 col = mix(litter, mossC * (0.8 + 0.4 * t1.g * 2.0), moss);
      // highlands: grey gravel, bare rock, heather
      float rk = wm2.r;
      vec3 gravel = vec3(0.2, 0.19, 0.17) * (0.55 + 0.6 * vnoise2(wp * 4.0) + 0.3 * vnoise2(wp * 23.0));
      vec3 heather = mix(vec3(0.13, 0.07, 0.1), vec3(0.2, 0.12, 0.15), vnoise2(wp * 2.0));
      col = mix(col, mix(gravel, heather, smoothstep(0.4, 0.7, vnoise2(wp * 0.25))), rk * 0.85);
      // grassy meadows (matches grass density)
      float meadow = wm.b;
      col = mix(col, vec3(0.12, 0.15, 0.05) * (0.8 + 0.4 * t1.r * 2.0), meadow * 0.65);
      // the trail
      float pd = pathDist(wp);
      // a faint, broken game trail: narrow, wandering, fading in and out under leaves and grass
      float wob = (vnoise2(wp * 0.35) - 0.5) * 1.6 + (vnoise2(wp * 1.7) - 0.5) * 0.5;
      float trail = smoothstep(0.95, 0.25, pd + wob * 0.5);
      trail *= smoothstep(0.3, 0.6, vnoise2(wp * vec2(0.09, 0.09) + 4.0));    // breaks in the trail
      trail *= smoothstep(0.35, 0.65, t1.r * 1.6 + vnoise2(wp * 2.5) * 0.5);  // litter drifts over it
      trail *= 0.85;
      vec3 soil = vec3(0.19, 0.135, 0.09) * (0.6 + 0.5 * vnoise2(wp * 3.0) + 0.35 * vnoise2(wp * 17.0)) * (0.8 + 0.5 * t1.r) * mix(0.75, 1.1, vnoise2(wp * 0.7));
      col = mix(col, soil, trail);
      // wet mud around the pond
      float dp = length(wp - pondC.xz);
      float wet = smoothstep(${(POND.r + 6).toFixed(1)}, ${(POND.r - 2).toFixed(1)}, dp);
      col = mix(col, col * 0.45 + vec3(0.02, 0.025, 0.01), wet);
      diffuseColor.rgb *= col;
    `).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, 0.35, smoothstep(${(POND.r + 3).toFixed(1)}, ${(POND.r - 2).toFixed(1)}, length(vWP.xz - pondC.xz)));`);
  };
  terrain = new THREE.Mesh(geo, mat);
  terrain.receiveShadow = true;
  scene.add(terrain);
}

let water;
function makeWater(tex) {
  const n = tex.water; n.repeat.set(10, 10);
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.02, 0.035, 0.03), roughness: 0.06, metalness: 0.0, normalMap: n, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 1.4, transparent: true, opacity: 0.92 });
  water = new THREE.Mesh(new THREE.CircleGeometry(POND.r + 14, 64), mat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(POND.x, POND.level, POND.z);
  water.receiveShadow = true;
  scene.add(water);
}

// ---------------------------------------------------------------- instanced fields with LOD + culling
class Field {
  // levels: [{ parts: [[geometry, material, castShadow]], dist }]
  constructor(levels, boundR) { this.levels = levels; this.boundR = boundR; this.m = []; this.n = 0; this.meshes = []; }
  add(x, y, z, rotY, s, sy = s, tilt = null) {
    const m = new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt ? tilt[0] : 0, rotY, tilt ? tilt[1] : 0)), new V3(s, sy, s));
    this.m.push(...m.elements); this.n++;
  }
  finalize() {
    this.mat = new Float32Array(this.m); this.m = null;
    for (const L of this.levels) {
      L.meshes = L.parts.map(([g, mat, cast]) => {
        const im = new THREE.InstancedMesh(g, mat, Math.max(1, this.n));
        im.count = 0; im.frustumCulled = false; im.castShadow = !!cast; im.receiveShadow = true;
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        scene.add(im); return im;
      });
    }
  }
  update(cam, frustum) {
    const a = this.mat, n = this.n, cx = cam.x, cy = cam.y, cz = cam.z;
    const counts = this.levels.map(() => 0);
    const sph = new THREE.Sphere(new V3(), 0);
    for (let i = 0; i < n; i++) {
      const o = i * 16, x = a[o + 12], y = a[o + 13], z = a[o + 14];
      const d2 = (x - cx) ** 2 + (z - cz) ** 2;
      let li = -1;
      for (let l = 0; l < this.levels.length; l++) if (d2 < this.levels[l].dist * this.levels[l].dist) { li = l; break; }
      if (li < 0) continue;
      const cl = U.clear.value;
      if (cl.w > 0 && this.boundR < 2 && (x - cl.x) ** 2 + (z - cl.z) ** 2 < cl.w * cl.w) continue;
      const s = Math.hypot(a[o], a[o + 1], a[o + 2]);
      sph.center.set(x, y + this.boundR * 0.5 * s, z); sph.radius = this.boundR * s + (li === 0 ? 12 : 0);
      if (!frustum.intersectsSphere(sph)) continue;
      const L = this.levels[li], c = counts[li]++;
      for (const im of L.meshes) im.instanceMatrix.array.set(a.subarray(o, o + 16), c * 16);
    }
    this.levels.forEach((L, li) => L.meshes.forEach((im) => { im.count = counts[li]; im.instanceMatrix.needsUpdate = true; }));
  }
}

// ---------------------------------------------------------------- obstacles (collision + line of sight)
const OB = new Map(); const OBC = 8;
function addObstacle(x, z, r, h = 20, kind = 'tree') {
  const k = `${Math.floor(x / OBC)},${Math.floor(z / OBC)}`;
  if (!OB.has(k)) OB.set(k, []);
  OB.get(k).push({ x, z, r, h, kind });
}
function obstaclesNear(x, z, rad = 1) {
  const out = [], cx = Math.floor(x / OBC), cz = Math.floor(z / OBC);
  for (let i = -rad; i <= rad; i++) for (let j = -rad; j <= rad; j++) { const l = OB.get(`${cx + i},${cz + j}`); if (l) out.push(...l); }
  return out;
}
function lineBlocked(a, b) {
  const d = b.clone().sub(a), L = d.length(); d.divideScalar(L);
  for (let t = 2; t < L - 1.5; t += 3) {
    const p = a.clone().addScaledVector(d, t);
    if (p.y < height(p.x, p.z) + 0.2) return true;
    for (const o of obstaclesNear(p.x, p.z, 0)) {
      if (p.y > height(o.x, o.z) + o.h) continue;
      // distance from trunk axis to the segment around p
      const dx = o.x - p.x, dz = o.z - p.z, along = dx * d.x + dz * d.z;
      const px = dx - d.x * along, pz = dz - d.z * along;
      if (Math.abs(along) < 1.6 && px * px + pz * pz < o.r * o.r) return true;
    }
  }
  return false;
}

// ---------------------------------------------------------------- populate the forest
const FIELDS = [];
const PERCHES = []; // owl perches
const TREES = [];
function populate(tex) {
  const rng = mulberry32(1234);
  const oaks = [11, 23, 37].map(makeOak), birches = [13, 29, 41].map(makeBirch), spruces = [17, 31, 43, 53].map(makeSpruce), snag = makeSnag(5);
  const treeField = (t, bark) => new Field([
    { parts: [[t.wood, bark, true], [t.leaves, MATS.leaves, true]], dist: 75 },
    { parts: [[t.woodLow, bark, false], [t.lowLeaves, MATS.leavesLow, false]], dist: 330 },
  ], t.height);
  const tf = {
    oak: oaks.map((t) => treeField(t, MATS.oak)), birch: birches.map((t) => treeField(t, MATS.birch)),
    spruce: spruces.map((t) => treeField(t, MATS.pine)),
    snag: [new Field([{ parts: [[snag.wood, MATS.deadwood, true]], dist: 75 }, { parts: [[snag.woodLow, MATS.deadwood, false]], dist: 330 }], snag.height)],
  };
  const models = { oak: oaks, birch: birches, spruce: spruces, snag: [snag] };
  const rootF = (list, mat, seed) => list.map((t, i) => new Field([{ parts: [[rootsGeo(seed + i, t.trunkR), mat, true]], dist: 90 }], 3));
  const roots = { oak: rootF(oaks, MATS.oak, 100), birch: rootF(birches, MATS.birch, 200), spruce: rootF(spruces, MATS.pine, 300), snag: rootF([snag], MATS.deadwood, 400) };
  for (const k in roots) roots[k].forEach((f) => FIELDS.push(f));
  const cell = 6.2;
  for (let gx = -HALF; gx < HALF; gx += cell) for (let gz = -HALF; gz < HALF; gz += cell) {
    const x = gx + rng() * cell, z = gz + rng() * cell;
    const dens = density(x, z), rk = rocky(x, z), og = oldgrowth(x, z);
    if (rng() > smoothstep(0.3, 0.55, dens + og * 0.2) * 0.95 * (1 - rk * 0.88)) continue;
    const pdist = pathDist(x, z);
    if (pdist < 2.0 + rng() * 1.2) continue;
    if (Math.hypot(x - POND.x, z - POND.z) < POND.r + 3) continue;
    const b = biome(x, z);
    let kind;
    const r = rng();
    if (r < 0.03) kind = 'snag';
    else if (rng() < b && pdist > 4.2) kind = 'spruce';
    else if (Math.hypot(x - POND.x, z - POND.z) < POND.r + 30 || rng() < 0.28) kind = 'birch';
    else kind = 'oak';
    const v = Math.floor(rng() * tf[kind].length);
    const s = (0.8 + rng() * 0.45) * (kind === 'oak' ? 1 + og * 0.6 : 1) * (1 - rk * 0.35);
    const y = height(x, z);
    const rot = rng() * TAU;
    tf[kind][v].add(x, y, z, rot, s);
    roots[kind][v].add(x, y - 0.05, z, rot, s);
    const tr = models[kind][v].trunkR * s;
    addObstacle(x, z, tr + 0.25, models[kind][v].height * s, kind);
    TREES.push({ x, z, r: tr, kind, h: models[kind][v].height * s });
    if (kind === 'snag') PERCHES.push(new V3(x, y + models.snag[0].height * s * 0.55, z));
  }
  for (const k in tf) tf[k].forEach((f) => FIELDS.push(f));

  // undergrowth
  const bushes = [19, 47].map(makeBush), ferns = [23, 61, 89].map(makeFern);
  const bf = bushes.map((b) => new Field([{ parts: [[b.wood, MATS.oak, false], [b.leaves, MATS.leaves, true]], dist: 120 }], 1.5));
  const ff = ferns.map((g) => new Field([{ parts: [[g, MATS.fern, false]], dist: 70 }], 1));
  for (let gx = -HALF; gx < HALF; gx += 2.4) for (let gz = -HALF; gz < HALF; gz += 2.4) {
    const x = gx + rng() * 2.4, z = gz + rng() * 2.4;
    if (pathDist(x, z) < 1.8 || Math.hypot(x - POND.x, z - POND.z) < POND.r + 1) continue;
    const dens = density(x, z), fernZone = fbm(x * 0.03 + 5, z * 0.03, 3);
    const y = height(x, z);
    const og2 = oldgrowth(x, z), rk2 = rocky(x, z);
    if (rng() < Math.max(smoothstep(0.45, 0.65, fernZone) * 0.75 * smoothstep(0.3, 0.5, dens), og2 * 0.8) * (1 - rk2 * 0.9)) ff[Math.floor(rng() * ff.length)].add(x, y - 0.05, z, rng() * TAU, 0.7 + rng() * 0.7);
    else if (rng() < 0.035 * smoothstep(0.3, 0.5, dens)) bf[Math.floor(rng() * bf.length)].add(x, y, z, rng() * TAU, 0.7 + rng() * 0.8, 0.6 + rng() * 0.6);
  }
  bf.concat(ff).forEach((f) => FIELDS.push(f));

  // rocks
  const rocks = [[1, 1.3, 0.7], [2, 0.7, 0.8], [3, 2.6, 0.55], [4, 0.4, 0.9], [5, 1.6, 0.6]].map(([s, sx, sy]) => ({ g: makeRock(s, sx, sy), r: sx * 1.1 }));
  const rf = rocks.map((r) => new Field([{ parts: [[r.g, MATS.rock, true]], dist: 230 }], r.r * 2));
  // boulder fields in the highlands
  for (let i = 0; i < 9000; i++) {
    const x = (rng() - 0.5) * WORLD * 0.92, z = (rng() - 0.5) * WORLD * 0.92;
    const rk = rocky(x, z);
    if (rk < 0.2 || rng() > rk * 0.35) continue;
    const k = rng() < 0.35 ? 2 : rng() < 0.5 ? 0 : 4, s = 0.7 + rng() * 1.3, n = groundNormal(x, z);
    rf[k].add(x, height(x, z) - 0.25 * s, z, rng() * TAU, s, s * (0.7 + rng() * 0.5), [n.z * 0.6, -n.x * 0.6]);
    if (rocks[k].r * s > 0.7) addObstacle(x, z, rocks[k].r * s * 0.9, rocks[k].r * s * 0.9, 'rock');
  }
  for (let i = 0; i < 520; i++) {
    const x = (rng() - 0.5) * WORLD * 0.92, z = (rng() - 0.5) * WORLD * 0.92;
    if (pathDist(x, z) < 2.5 || Math.hypot(x - POND.x, z - POND.z) < POND.r - 3) continue;
    const k = rng() < 0.12 ? 2 : Math.floor(rng() * rocks.length);
    const s = 0.6 + rng() * 0.9;
    const n = groundNormal(x, z);
    rf[k].add(x, height(x, z) - 0.15 * s, z, rng() * TAU, s, s, [n.z * 0.6, -n.x * 0.6]);
    if (rocks[k].r * s > 0.7) addObstacle(x, z, rocks[k].r * s * 0.9, rocks[k].r * s * 0.9, 'rock');
  }
  rf.forEach((f) => FIELDS.push(f));

  // fallen logs & stumps
  const logs = [37, 41, 71].map(makeLog);
  const lf = logs.map((l) => new Field([{ parts: [[l.bark, MATS.deadwood, true], [l.ends, MATS.plain, false]], dist: 200 }], l.len / 2));
  for (let i = 0; i < 90; i++) {
    const x = (rng() - 0.5) * WORLD * 0.9, z = (rng() - 0.5) * WORLD * 0.9;
    if (pathDist(x, z) < 5 || Math.hypot(x - POND.x, z - POND.z) < POND.r + 2 || density(x, z) < 0.35) continue;
    const k = Math.floor(rng() * logs.length), rot = rng() * TAU;
    lf[k].add(x, height(x, z) - 0.12, z, rot, 1);
    const L = logs[k].len;
    for (let t = -0.4; t <= 0.4; t += 0.2) addObstacle(x + Math.cos(rot) * L * t, z - Math.sin(rot) * L * t, logs[k].r + 0.2, 0.8, 'log');
  }
  const stumps = [43, 79].map(makeStump);
  const sf = stumps.map((s) => new Field([{ parts: [[s.bark, MATS.deadwood, true], [s.top, MATS.plain, false]], dist: 180 }], 1));
  for (let i = 0; i < 70; i++) {
    const x = (rng() - 0.5) * WORLD * 0.9, z = (rng() - 0.5) * WORLD * 0.9;
    if (pathDist(x, z) < 3 || Math.hypot(x - POND.x, z - POND.z) < POND.r + 2) continue;
    const k = Math.floor(rng() * stumps.length), y = height(x, z);
    sf[k].add(x, y, z, rng() * TAU, 1);
    addObstacle(x, z, stumps[k].r + 0.2, stumps[k].h, 'stump');
    PERCHES.push(new V3(x, y + stumps[k].h + 0.02, z));
  }
  lf.concat(sf).forEach((f) => FIELDS.push(f));

  // fungi & flowers
  const shrooms = [makeMushrooms(3, 0), makeMushrooms(5, 1), makeMushrooms(9, 0)];
  const mf = shrooms.map((g) => new Field([{ parts: [[g, MATS.shroom, false]], dist: 45 }], 0.4));
  for (const t of TREES) if (rng() < 0.12) { const a = rng() * TAU, d = t.r + 0.3 + rng() * 0.6; const x = t.x + Math.cos(a) * d, z = t.z + Math.sin(a) * d; mf[Math.floor(rng() * 3)].add(x, height(x, z) - 0.02, z, rng() * TAU, 0.8 + rng() * 0.6); }
  const flowers = [makeFlowers(2), makeFlowers(3)];
  const flf = flowers.map((g) => new Field([{ parts: [[g, MATS.plain, false]], dist: 50 }], 0.3));
  for (let i = 0; i < 2600; i++) {
    const x = (rng() - 0.5) * WORLD * 0.9, z = (rng() - 0.5) * WORLD * 0.9;
    if (rng() > meadow(x, z) + 0.08 || pathDist(x, z) < 1.2 || Math.hypot(x - POND.x, z - POND.z) < POND.r + 1) continue;
    flf[Math.floor(rng() * 2)].add(x, height(x, z) - 0.01, z, rng() * TAU, 0.8 + rng() * 0.7);
  }
  mf.concat(flf).forEach((f) => FIELDS.push(f));

  // cattails around the pond
  const reed = new Geo();
  for (let k = 0; k < 14; k++) {
    const r = mulberry32(k + 300), x = (r() - 0.5) * 0.8, z = (r() - 0.5) * 0.8, h = 1.2 + r() * 0.8;
    const tip = new V3(x + (r() - 0.5) * 0.15, h, z + (r() - 0.5) * 0.15);
    addTube(reed, [new V3(x, 0, z), new V3(x, h * 0.6, z), tip], [0.008, 0.006, 0.004], 4, 1, 1, null, () => [0.32, 0.4, 0.16], false);
    if (k % 2 === 0) addTube(reed, [tip.clone().add(new V3(0, -0.28, 0)), tip.clone().add(new V3(0, -0.06, 0))], [0.022, 0.022], 6, 1, 1, null, () => [0.27, 0.16, 0.08], true);
    else { const d = new V3(r() - 0.5, 1.6, r() - 0.5).normalize(); addCard(reed, new V3(x, 0, z), new V3(d.z, 0, -d.x).normalize(), d, 0.03, h * 0.9, [0.5, 0.5, 0.5, 0.5], 0.4, 3, null, [0.3, 0.42, 0.14]); }
  }
  const rg = reed.build();
  const reedF = new Field([{ parts: [[rg, windPatch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }), { sway: 3 }), false]], dist: 120 }], 1.5);
  for (let i = 0; i < 160; i++) {
    const a = rng() * TAU, d = POND.r * (0.75 + rng() * 0.32);
    const x = POND.x + Math.cos(a) * d, z = POND.z + Math.sin(a) * d;
    reedF.add(x, Math.max(height(x, z), POND.level - 0.3), z, rng() * TAU, 0.8 + rng() * 0.4);
  }
  FIELDS.push(reedF);
  // lily pads
  const pad = new Geo();
  const pc = pad.v(new V3(0, 0, 0), new V3(0, 1, 0), 0, 0, [0.16, 0.26, 0.07]); const ring = [];
  for (let s = 0; s <= 18; s++) { const a = 0.25 + (s / 18) * (TAU - 0.5); ring.push(pad.v(new V3(Math.cos(a) * 0.35, 0, Math.sin(a) * 0.35), new V3(0, 1, 0), 0, 0, [0.12, 0.22, 0.05])); }
  for (let s = 0; s < 18; s++) pad.tri(pc, ring[s + 1], ring[s]);
  const padF = new Field([{ parts: [[pad.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, side: THREE.DoubleSide }), false]], dist: 120 }], 0.4);
  for (let i = 0; i < 70; i++) { const a = rng() * TAU, d = Math.sqrt(rng()) * POND.r * 0.8; padF.add(POND.x + Math.cos(a) * d, POND.level + 0.02, POND.z + Math.sin(a) * d, rng() * TAU, 0.6 + rng() * 0.8); }
  FIELDS.push(padF);

  FIELDS.forEach((f) => f.finalize());
}

// ---------------------------------------------------------------- grass that follows the player
let grass;
function makeGrass() {
  const blades = new Geo(), rng = mulberry32(5);
  for (let b = 0; b < 9; b++) {
    const ox = (rng() - 0.5) * 0.45, oz = (rng() - 0.5) * 0.45, h = 0.18 + rng() * 0.42, w = 0.005 + rng() * 0.005;
    const a = rng() * TAU, dir = new V3(Math.cos(a), 0, Math.sin(a)), side = new V3(-dir.z, 0, dir.x);
    const lean = 0.1 + rng() * 0.25;
    let prev = null;
    const vr = rng();
    for (let s = 0; s <= 3; s++) {
      const t = s / 3, ww = w * (1 - t * 0.9);
      const c = new V3(ox, h * t, oz).addScaledVector(dir, lean * t * t * h);
      // folded along the midrib: centre vertex pushed back, edges forward -> V cross-section
      const up = new V3(0, 1, 0);
      const l = blades.v(c.clone().addScaledVector(side, -ww).addScaledVector(dir, ww * 0.5), up.clone().addScaledVector(side, -0.9).addScaledVector(dir, 0.5).normalize(), 0, t, [t, vr, 0]);
      const m = blades.v(c.clone(), up.clone().addScaledVector(dir, 0.8).normalize(), 0.5, t, [t, vr, 1]);
      const r = blades.v(c.clone().addScaledVector(side, ww).addScaledVector(dir, ww * 0.5), up.clone().addScaledVector(side, 0.9).addScaledVector(dir, 0.5).normalize(), 1, t, [t, vr, 0]);
      if (prev) { blades.quad(prev[0], prev[1], m, l); blades.quad(prev[1], prev[2], r, m); }
      prev = [l, m, r];
    }
  }
  const geo = blades.build();
  const R = 27, SP = 0.5;
  const N = Math.ceil((2 * R / SP) ** 2);
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.55, vertexColors: false });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.time; sh.uniforms.uPlayer = U.playerPos; sh.uniforms.uClear = U.clear; sh.uniforms.uR = U.grassR; sh.uniforms.worldMap2 = { value: worldMap2 };
    sh.vertexShader = 'uniform float uTime; uniform float uR; uniform vec3 uPlayer; uniform vec4 uClear; uniform sampler2D worldMap2; varying float vRk; attribute vec3 color; varying float vT; varying float vVar; varying float vFade; varying float vRib;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
      float t = color.x; vT = t; vRib = 1.0 - color.z; vVar = fract(sin(dot(ip.xz, vec2(12.9898, 78.233))) * 43758.5453 + color.y);
      float dist = length(ip.xz - cameraPosition.xz);
      vFade = smoothstep(uR, uR * 0.6, dist);
      vRk = texture2D(worldMap2, (ip.xz + ${HALF.toFixed(1)}) / ${WORLD.toFixed(1)}).r;
      transformed.y *= vFade * (1.0 - 0.45 * vRk);
      if (uClear.w > 0.0) transformed *= smoothstep(uClear.w * 0.85, uClear.w * 1.1, length(ip.xz - uClear.xz));
      float ph = uTime * 1.6 + ip.x * 0.15 + ip.z * 0.11;
      float w = (sin(ph) * 0.6 + sin(ph * 2.3 + color.y * 6.0) * 0.25 + 0.3) * t * t * 0.16;
      transformed.x += w; transformed.z += w * 0.5;
      vec3 away = ip - uPlayer; float pd = length(away.xz);
      transformed.xz += normalize(away.xz + 1e-4) * smoothstep(1.4, 0.0, pd) * t * t * 0.45;`);
    sh.fragmentShader = 'varying float vT; varying float vVar; varying float vFade; varying float vRib; varying float vRk;\n' + sh.fragmentShader.replace('#include <color_fragment>', `
      vec3 base = mix(vec3(0.02, 0.032, 0.008), vec3(0.05, 0.07, 0.015), vVar);
      vec3 tip = mix(vec3(0.1, 0.16, 0.035), vec3(0.2, 0.2, 0.07), vVar * vVar);
      diffuseColor.rgb = mix(base, tip, vT * vT);
      // a few dried, straw-tipped blades and a darker midrib
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.27, 0.14), smoothstep(0.86, 0.95, vVar) * smoothstep(0.5, 1.0, vT));
      diffuseColor.rgb *= 0.85 + 0.15 * vRib;
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.06, 0.05, 0.03), vec3(0.3, 0.12, 0.25), vT * (0.5 + 0.5 * vVar)), vRk * 0.9);`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { float bl = pow(saturate(dot(-geometryViewDir, directionalLights[0].direction)), 3.0);
        reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * bl * vT * 0.35; }`);
  };
  mat.customProgramCacheKey = () => 'grass';
  grass = new THREE.InstancedMesh(geo, mat, N);
  grass.frustumCulled = false; grass.receiveShadow = true; grass.count = 0;
  grass.userData = { R, SP, last: new V3(1e9, 0, 0) };
  scene.add(grass);
}
function updateGrass(p) {
  const u = grass.userData;
  if (Math.hypot(p.x - u.last.x, p.z - u.last.z) < 4) return;
  u.last.copy(p);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new V3(), pos = new V3();
  let c = 0;
  const R = U.grassR.value, SP = u.SP, x0 = Math.floor((p.x - R) / SP), x1 = Math.ceil((p.x + R) / SP), z0 = Math.floor((p.z - R) / SP), z1 = Math.ceil((p.z + R) / SP);
  const arr = grass.instanceMatrix.array;
  for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
    const h1 = hash2(i, j), h2 = hash2(j + 99, i), h3 = hash2(i - 7, j + 31);
    const x = (i + h1) * SP, z = (j + h2) * SP;
    if ((x - p.x) ** 2 + (z - p.z) ** 2 > R * R) continue;
    const dens = meadow(x, z) * 0.95 + 0.12 + rocky(x, z) * 0.45 + smoothstep(2.5, 1.2, pathDist(x, z)) * 0.35 - smoothstep(0.6, 0.2, pathDist(x, z)) * 0.6;
    const dp = Math.hypot(x - POND.x, z - POND.z);
    if (h3 > dens || dp < POND.r - 1) continue;
    const sc = 0.6 + h1 * 0.8;
    pos.set(x, heightFast(x, z) - 0.03, z); q.setFromAxisAngle(new V3(0, 1, 0), h2 * TAU); s.set(sc, sc * (0.65 + 0.45 * h3 + meadow(x, z) * 0.35), sc);
    m.compose(pos, q, s); m.toArray(arr, c * 16); c++;
    if (c >= grass.count && c >= arr.length / 16) break;
  }
  grass.count = c; grass.instanceMatrix.needsUpdate = true;
}

// ---------------------------------------------------------------- drifting motes / pollen, glowing in sunbeams
let motes;
function makeMotes() {
  const N = 6000, P = new Float32Array(N * 3), S = new Float32Array(N);
  const rng = mulberry32(77);
  for (let i = 0; i < N; i++) { P[i * 3] = rng() * 60; P[i * 3 + 1] = rng() * 24; P[i * 3 + 2] = rng() * 60; S[i] = rng(); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('seed', new THREE.BufferAttribute(S, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { time: U.time, shadowMap: { value: null }, shadowMatrix: { value: new THREE.Matrix4() }, groundY: { value: 0 } },
    vertexShader: `#include <packing>
      uniform float time; uniform sampler2D shadowMap; uniform mat4 shadowMatrix; uniform float groundY;
      attribute float seed; varying float vB;
      void main(){
        vec3 p = position;
        p += vec3(sin(time * 0.15 + seed * 40.0), sin(time * 0.1 + seed * 17.0) * 0.6 - time * 0.05 * seed, cos(time * 0.13 + seed * 23.0)) * 2.0;
        vec3 c = cameraPosition;
        p.xz = mod(p.xz - c.xz + 30.0, 60.0) - 30.0 + c.xz;
        p.y = mod(p.y - c.y + 8.0, 24.0) - 8.0 + c.y;
        vec4 sc = shadowMatrix * vec4(p, 1.0); sc.xyz /= sc.w;
        float lit = 1.0;
        if (sc.x > 0.0 && sc.x < 1.0 && sc.y > 0.0 && sc.y < 1.0) lit = step(sc.z - 0.001, unpackRGBAToDepth(texture2D(shadowMap, sc.xy)));
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float d = -mv.z;
        vB = (0.08 + lit) * smoothstep(0.5, 3.0, d) * smoothstep(40.0, 15.0, d) * (0.5 + 0.5 * sin(time * 2.0 + seed * 90.0));
        gl_PointSize = clamp((0.6 + seed * 1.6) * 90.0 / d, 1.0, 6.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying float vB; void main(){ float r = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, r); gl_FragColor = vec4(${cstr(SUN_COLOR)} * a * vB * 1.4, 1.0); }`,
  });
  motes = new THREE.Points(g, mat); motes.frustumCulled = false;
  scene.add(motes);
}

function makeEnvironment() {
  const pm = new THREE.PMREMGenerator(renderer);
  const sc = new THREE.Scene(); sc.add(makeSky());
  envTex = pm.fromScene(sc, 0, 0.1, 2000).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.38;
}
