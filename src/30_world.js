// ============================================================================
//  Renderer, sky, atmosphere, terrain, water, instanced vegetation, grass and
//  drifting motes.
// ============================================================================
const U = { time: { value: 0 }, playerPos: { value: new V3() }, clear: { value: new THREE.Vector4(0, 0, 0, 0) } };
Object.assign(U, { sunDir: { value: SUN_DIR }, sunCol: { value: SUN_COLOR }, skyZ: { value: SKY_ZENITH }, skyH: { value: SKY_HORIZON }, fogC: { value: FOG_COLOR }, night: { value: 0 }, moonDir: { value: new V3(0, 1, 0) } });
THREE.ShaderChunk.lights_pars_begin += '\n#define HAS_LIGHT_PARS\n'; // shared shader uniforms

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
    vec3 fc = fogColor;
    #if defined( HAS_LIGHT_PARS ) && NUM_DIR_LIGHTS > 0
    { vec3 fdv = normalize((viewMatrix * vec4(fdir, 0.0)).xyz);
      float sunAmt = pow(max(dot(fdv, directionalLights[0].direction), 0.0), 5.0);
      vec3 lc = directionalLights[0].color; float li = max(lc.r, max(lc.g, lc.b));
      fc = mix(fogColor, lc / max(li, 1e-3) * 1.35 * min(li / 3.0, 1.0) + fogColor * 0.3, sunAmt * 0.65 * min(li, 1.0)); }
    #endif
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
  if (Post.compMat) { Post.compMat.uniforms.aoAmt.value = q.ao ? 0.72 : 0; Post.compMat.uniforms.sharp.value = l >= 1 ? 1 : 0; Post.compMat.uniforms.bloomAmt.value = l >= 1 ? 1 : 0; }
  U.grassR.value = q.grassR; U.clutterScale.value = q.clutter;
  if (grass) grass.userData.last.set(1e9, 0, 1e9);
  CLUTTER.last.set(1e9, 0, 1e9);
  if (announce) toast(`Graphics: ${q.name}  <span class="k">G</span>`, 1800);
}

function setupRenderer() {
  renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  // don't block on every program's compile/link status right after creating it: lets the driver build the ~60 shader programs in parallel (errors still surface in dev with #debug)
  renderer.debug.checkShaderErrors = location.hash.includes('debug');
  renderer.setPixelRatio(1);
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NoToneMapping; // done in post
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  document.body.prepend(renderer.domElement);
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(FOG_COLOR.clone(), 0.0013);
  camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 0.05, 1200);
  scene.add(camera);

  sun = new THREE.DirectionalLight(SUN_COLOR, 3.7);
  sun.castShadow = true;
  sun.shadow.intensity = 0.76; // shade keeps some light: sky and bounce
  sun.shadow.mapSize.set(2048, 2048);
  const S = 75;
  Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 400 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  hemi = new THREE.HemisphereLight(new THREE.Color(0.55, 0.66, 0.72), new THREE.Color(0.22, 0.19, 0.13), 0.8);
  scene.add(hemi);
}
const _sunC = new V3(), _sunO = new V3(), _sunN = new V3(), _sunUp = new V3(0, 1, 0), _sunLV = new THREE.Matrix4(), _sunInv = new THREE.Matrix4();
function updateSun(p) {
  // keep the shadow frustum centred on the player, snapped to shadow texels
  const S = 150 / 4096, c = _sunC.copy(p);
  const L = DayNight.lightDir || SUN_DIR;
  _sunLV.lookAt(_sunO.set(0, 0, 0), _sunN.copy(L).negate(), _sunUp);
  _sunInv.copy(_sunLV).invert();
  c.applyMatrix4(_sunInv); c.x = Math.round(c.x / S) * S; c.y = Math.round(c.y / S) * S; c.applyMatrix4(_sunLV);
  sun.target.position.copy(c);
  sun.position.copy(c).addScaledVector(L, 200);
  sun.target.updateMatrixWorld();
}

// ---------------------------------------------------------------- sky
function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { time: U.time, sunDir: U.sunDir, sunCol: U.sunCol, skyZ: U.skyZ, skyH: U.skyH, fogC: U.fogC, night: U.night, moonDir: U.moonDir },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize((modelMatrix*vec4(position,1.)).xyz - cameraPosition); vec4 p = projectionMatrix*viewMatrix*vec4((modelMatrix*vec4(position,1.)).xyz,1.); gl_Position = p.xyww; }`,
    fragmentShader: `${GLSL_WORLD}
      uniform float time, night; uniform vec3 sunDir, sunCol, skyZ, skyH, fogC, moonDir; varying vec3 vDir;
      float h13(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main(){
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.0);
        vec3 col = mix(skyH, skyZ, pow(h, 0.55));
        float sd = max(dot(d, sunDir), 0.0);
        float up = smoothstep(-0.12, 0.02, sunDir.y);
        col += sunCol * up * (pow(sd, 6.0) * 0.5 + pow(sd, 60.0) * 1.2 + smoothstep(0.9993, 0.99965, sd) * 40.0) * 0.35;
        // stars and the moon
        if (night > 0.01) {
          vec3 g = floor(d * ${NEWMAP ? '560.0' : '260.0'}); float st = step(${NEWMAP ? '0.9988' : '0.9965'}, h13(g)) * (0.6 + 0.4 * sin(time * 3.0 + h13(g + 7.0) * 40.0));
          col += vec3(0.85, 0.9, 1.0) * st * night * smoothstep(${NEWMAP ? '0.12, 0.45' : '0.0, 0.2'}, d.y) * ${NEWMAP ? '0.9' : '1.6'};
          float md = dot(d, moonDir);
          col += vec3(0.9, 0.92, 1.0) * (smoothstep(0.9996, 0.99975, md) * 6.0 + pow(max(md, 0.0), 80.0) * 0.25) * night;
        }
        // sun glow: a wide warm halo that swells as the sun sinks, and a bright band along the horizon under it
        float low = smoothstep(0.55, 0.0, sunDir.y);
        col += sunCol * up * (pow(sd, 2.5) * 0.07 * (0.5 + low) + pow(sd, 5.0) * smoothstep(0.4, 0.0, d.y) * low * 0.55);
        // clouds: lit on the sun side, grey-blue underneath, silver edges
        float dayK = smoothstep(0.12, 0.5, sunDir.y);
        if (d.y > 0.0) {
          vec2 cp = d.xz / (d.y + 0.14) * 1.25 + vec2(time * 0.004, time * 0.0011);
          float c0 = fbm2(cp);
          float cov = mix(0.5, 0.58, dayK);
          float cl = smoothstep(cov, cov + mix(0.3, 0.26, dayK), c0) * smoothstep(0.0, 0.2, d.y) * mix(1.0, 0.8, dayK);
          if (cl > 0.003) {
            float c1 = fbm2(cp + normalize(sunDir.xz + 1e-4) * 0.16);
            float lit = clamp(0.55 + (c0 - c1) * 4.5, 0.0, 1.0);
            vec3 lightC = mix(skyH * 1.15, vec3(1.0, 0.97, 0.9), smoothstep(0.0, 0.4, sunDir.y)) + sunCol * pow(sd, 4.0) * 0.5 * up;
            vec3 darkC = mix(skyH, skyZ, 0.5) * 0.85 + vec3(0.04, 0.045, 0.06);
            vec3 cloudC = mix(darkC, lightC, lit) * (1.0 - night * 0.85);
            cloudC += sunCol * up * pow(sd, 10.0) * (1.0 - cl) * 0.9;
            col = mix(col, cloudC, cl * 0.78);
          }
          // high thin cirrus streaks
          float ci = vnoise2(vec2(d.x, d.z) / (d.y + 0.3) * vec2(1.2, 6.0) + vec2(time * 0.003, 3.0));
          col = mix(col, mix(skyH, vec3(1.0), 0.55) * (1.0 - night * 0.85), smoothstep(0.55, 0.9, ci) * 0.16 * smoothstep(0.1, 0.5, d.y) * (1.0 - night));
        }
        col = mix(col, fogC * 1.05 + sunCol * pow(sd, 5.0) * 0.2 * up, smoothstep(0.28, -0.02, d.y));
        // far ridgelines: three hazy silhouettes, paler (more haze) the further they sit
        if (d.y < 0.16 && d.y > -0.03) {
          float az = atan(d.x, d.z);
          for (int i = 0; i < 3; i++) {   // i = 0 farthest and palest, 2 nearest
            float fi = float(i), k = fi * 0.5;
            float rh = 0.04 - k * 0.014 + 0.04 * vnoise2(vec2(az * (2.2 + fi * 1.3) + fi * 11.7, fi * 3.1)) + 0.016 * vnoise2(vec2(az * (9.0 + fi * 4.0), fi * 7.0));
            float inside = smoothstep(rh, rh - 0.004, d.y);
            vec3 mc = mix(fogC, skyZ * 0.9 + fogC * 0.15, 0.5);
            mc = mix(mc, fogC * 1.04, 0.66 - k * 0.42 + smoothstep(rh * 0.5, -0.02, d.y) * 0.3);
            col = mix(col, mc, inside * (0.55 + k * 0.3));
          }
        }
        col += (h13(floor(d * 1400.0)) - 0.5) / 128.0;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), mat);
  m.frustumCulled = false; m.renderOrder = 9999; // drawn last among opaques: depth-tested at the far plane, so covered pixels skip the sky shader
  return m;
}

// ---------------------------------------------------------------- day & night
// One game day lasts 24 minutes. You wake at dawn; nights are moonlit and full of fireflies.
const _dnTint = new THREE.Color(), _dnC1 = new THREE.Color(0.34, 0.26, 0.5), _dnC2 = new THREE.Color(1.0, 0.5, 0.24), _dnC3 = new THREE.Color(0.95, 0.52, 0.28);
const DayNight = {
  hour: 5.9, speed: 1 / 60, lastEnv: -99,
  total: 0,
  setHour(h) { const nh = ((h % 24) + 24) % 24; this.total += ((nh - this.hour) + 24) % 24; this.hour = nh; this.update(0, true); },
  update(dt, force) {
    this.hour = (this.hour + dt * this.speed) % 24; this.total += dt * this.speed;
    // the light only drifts slowly: recompute the colours/uniforms ~5x a second, not every frame
    this._acc = (this._acc || 0) + dt; if (!force && this._acc < 0.2) return; this._acc = 0;
    const t = this.hour, az = ((t - 6) / 12) * Math.PI, el = Math.sin(az) * THREE.MathUtils.degToRad(64);
    SUN_DIR.set(Math.cos(az) * Math.cos(el), Math.sin(el), 0.35 + Math.sin(az) * 0.45 * Math.cos(el)).normalize();
    const sy = SUN_DIR.y;
    const day = smoothstep(-0.08, 0.3, sy), twi = smoothstep(0.32, 0.0, Math.abs(sy - 0.04)), nightF = smoothstep(0.02, -0.16, sy);
    U.night.value = nightF;
    const moon = U.moonDir.value.set(-SUN_DIR.x, Math.max(0.25, -SUN_DIR.y), -SUN_DIR.z * 0.6 + 0.2).normalize();
    // the hour's colours
    const sunTint = _dnTint.setRGB(1.0, lerp(0.52, 0.93, smoothstep(0.02, 0.45, sy)), lerp(0.30, 0.84, smoothstep(0.02, 0.5, sy)));
    SUN_COLOR.copy(sunTint);
    SKY_ZENITH.setRGB(lerp(0.012, 0.13, day), lerp(0.018, 0.3, day), lerp(0.05, 0.66, day)).lerp(_dnC1, twi * 0.5);
    SKY_HORIZON.setRGB(lerp(0.03, 0.66, day), lerp(0.04, 0.76, day), lerp(0.08, 0.86, day)).lerp(_dnC2, twi * 0.78);
    FOG_COLOR.setRGB(lerp(0.025, 0.5, day), lerp(0.032, 0.6, day), lerp(0.06, 0.74, day)).lerp(_dnC3, twi * 0.5);
    if (scene && scene.fog) scene.fog.color.copy(FOG_COLOR);
    if (sun) {
      const sunI = 3.7 * smoothstep(-0.02, 0.22, sy), moonI = 0.42 * nightF;
      if (sunI >= moonI) { this.lightDir = SUN_DIR; sun.color.copy(sunTint); sun.intensity = sunI; }
      else { this.lightDir = moon; sun.color.setRGB(0.55, 0.66, 0.95); sun.intensity = moonI; }
      hemi.intensity = lerp(0.14, 0.8, day) + twi * 0.15;
      hemi.color.setRGB(lerp(0.12, 0.55, day), lerp(0.16, 0.66, day), lerp(0.3, 0.72, day));
      hemi.groundColor.setRGB(lerp(0.03, 0.22, day), lerp(0.03, 0.19, day), lerp(0.04, 0.13, day));
      scene.environmentIntensity = lerp(0.1, 0.38, day);
      if (Post.compMat) { Post.compMat.uniforms.exposure.value = lerp(2.4, 1.12, day); Post.compMat.uniforms.volGain.value = (2.4 + twi * 2.5) * Math.min(1, sun.intensity / 3.7) + nightF * 1.5; }
    }
    // refresh reflections now and then as the sky changes
    if (force || Math.abs(this.hour - this.lastEnv) > 1.5) { this.lastEnv = this.hour; if (envPM) refreshEnv(); }
  },
  label() { const h = Math.floor(this.hour), m = Math.floor((this.hour - h) * 60); return `${h}:${String(m).padStart(2, '0')}`; },
};

// ---------------------------------------------------------------- materials
function windPatch(mat, { flutter = 0, sway = 1, translucent = false, grassy = false, cover = false } = {}) {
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
    if (cover) {
      // true alpha-to-coverage: texture alpha (mip-averaged at range) becomes MSAA coverage, so distant foliage thins
      // smoothly instead of flipping between solid and gone around a hard threshold (the crunchy stipple)
      sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', 'diffuseColor.a = smoothstep(0.12, 0.7, diffuseColor.a); if (diffuseColor.a < 0.03) discard;');
    }
    if (translucent) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
      // leaf cards are thin double-sided sheets: push the shadow lookup out along the (crown) normal
      // so they don't shadow themselves in blocky acne patterns
      sh.vertexShader = sh.vertexShader.replace('#include <shadowmap_vertex>', THREE.ShaderChunk.shadowmap_vertex.replace(/shadowWorldNormal \* (\w+)\[ i \]\.shadowNormalBias/g, 'shadowWorldNormal * ($1[ i ].shadowNormalBias + 0.14)'));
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
  mat.customProgramCacheKey = () => `wind${flutter}${sway}${translucent}${grassy}${cover}`;
  return mat;
}

const MATS = {};
function makeMaterials(tex) {
  // leaves: no per-texel normal map (its high-frequency veins sparkled and crawled under MSAA/post and
  // cost a texture fetch); the smooth crown normals give a soft painterly shading instead
  const leafMat = (rough, o) => windPatch(new THREE.MeshStandardMaterial({ map: tex.atlas, side: THREE.DoubleSide, vertexColors: true, roughness: rough, alphaToCoverage: true }), Object.assign({ cover: true }, o));
  MATS.leaves = leafMat(0.62, { flutter: 1, translucent: true });
  MATS.leavesLow = leafMat(0.65, { flutter: 0, translucent: true });
  MATS.fern = leafMat(0.55, { flutter: 0.4, sway: 0, translucent: true });
  // shadow caster for foliage: sample the atlas a couple of mips blurrier so leaf shadows are soft clumps,
  // not a texel-scale stipple (the shadow map is ~7cm/texel, far coarser than the leaf detail)
  const leafDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex.atlas, alphaTest: 0.4 });
  leafDepth.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', 'vec4 sampledDiffuseColor = texture2D( map, vMapUv, 2.5 ); diffuseColor *= sampledDiffuseColor;'); };
  leafDepth.customProgramCacheKey = () => 'leafdepth';
  MATS.leaves.userData.depth = MATS.leavesLow.userData.depth = MATS.fern.userData.depth = leafDepth;
  MATS.oak = windPatch(new THREE.MeshStandardMaterial({ map: tex.oak.map, normalMap: tex.oak.normalMap, normalScale: new THREE.Vector2(1.4, 1.4), roughness: 0.95, vertexColors: true }));
  MATS.birch = windPatch(new THREE.MeshStandardMaterial({ map: tex.birch.map, normalMap: tex.birch.normalMap, roughness: 0.8, vertexColors: true }));
  MATS.pine = windPatch(new THREE.MeshStandardMaterial({ map: tex.pine.map, normalMap: tex.pine.normalMap, normalScale: new THREE.Vector2(1.5, 1.5), roughness: 0.95, vertexColors: true }));
  MATS.deadwood = new THREE.MeshStandardMaterial({ map: tex.oak.map, normalMap: tex.oak.normalMap, normalScale: new THREE.Vector2(1.5, 1.5), roughness: 0.95, vertexColors: true, color: new THREE.Color(0.85, 0.82, 0.78) });
  MATS.rock = stonePatch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 }), tex, 0.5, 0.07);
  MATS.plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  MATS.shroom = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 });
}

// ---------------------------------------------------------------- terrain
let terrain;
// cave openings: the terrain is cut away where it passes through a cave tunnel
function caveUniforms() {
  const A = [], B = [], Rm = [];
  for (const c of CAVES) { for (const sgm of c.segs) { A.push(new THREE.Vector4(sgm.a.x, sgm.a.y, sgm.a.z, sgm.r)); B.push(new THREE.Vector4(sgm.b.x, sgm.b.y, sgm.b.z, 0)); } Rm.push(new THREE.Vector4(c.room.c.x, c.room.c.y, c.room.c.z, c.room.r)); }
  if (SNAP) { A.length = 0; B.length = 0; Rm.length = 0; Rm.push(new THREE.Vector4(0, -999, 0, 0.01), new THREE.Vector4(0, -999, 0, 0.01)); } // no caves are built: nothing to cut out of the terrain
  while (A.length < 10) { A.push(new THREE.Vector4(0, -999, 0, 0.01)); B.push(new THREE.Vector4(0, -999, 0, 0)); }
  return { cA: { value: A }, cB: { value: B }, cRoom: { value: Rm } };
}
const GLSL_CAVE = `
uniform vec4 cA[10]; uniform vec4 cB[10]; uniform vec4 cRoom[2];
float capsuleD(vec3 p, vec3 a, vec3 b, float r){ vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - r; }
float caveD(vec3 p){ float d = 1e9; for (int i = 0; i < 10; i++) d = min(d, capsuleD(p, cA[i].xyz, cB[i].xyz, cA[i].w));
  for (int i = 0; i < 2; i++) d = min(d, length((p - cRoom[i].xyz) * vec3(1.0, 1.5, 1.0)) - cRoom[i].w); return d; }
`;
function makeTerrain(tex) {
  const SEG = HG.n - 1;
  const geo = new THREE.PlaneGeometry(WORLD, WORLD, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, HG.data[i]);
    uv.setXY(i, x / 3.2, -z / 3.2);
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ map: tex.ground.map, normalMap: tex.ground.normalMap, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.96 });
  const cu = caveUniforms();
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, cu);
    sh.uniforms.worldMap = { value: worldMap }; sh.uniforms.worldMap2 = { value: worldMap2 }; sh.uniforms.worldMap3 = { value: worldMap3 };
    sh.uniforms.U_t = U.time; sh.uniforms.rockMap = { value: tex.rock.map }; sh.uniforms.rockNrm = { value: tex.rock.normalMap };
    sh.uniforms.levels = { value: new THREE.Vector4(LAKE.level, MARSH.level, POND.level, 0) };
    sh.vertexShader = 'varying vec3 vWP; varying vec3 vWN;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(objectNormal);');
    sh.fragmentShader = 'varying vec3 vWP; varying vec3 vWN; uniform sampler2D worldMap, worldMap2, worldMap3, rockMap, rockNrm; uniform vec4 levels; float gEmber = 0.0; uniform float U_t;\n' + GLSL_WORLD + GLSL_CAVE + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      if (min(length(vWP.xz - cRoom[0].xz), length(vWP.xz - cRoom[1].xz)) < 60.0 && caveD(vWP) < 0.25) discard; // cave mouths`).replace('#include <map_fragment>', `
      vec2 wp = vWP.xz;
      vec2 muv = (wp + ${HALF.toFixed(1)}) / ${WORLD.toFixed(1)};
      vec4 wm = texture2D(worldMap, muv), wm2 = texture2D(worldMap2, muv), wm3 = texture2D(worldMap3, muv);
      vec3 t1 = texture2D(map, vMapUv).rgb;
      vec3 t2 = texture2D(map, vMapUv * 0.37 + vec2(0.31, 0.17)).rgb;
      vec3 t3 = texture2D(map, mat2(0.6, -0.8, 0.8, 0.6) * vMapUv * 1.7 + vec2(0.7, 0.2)).rgb;
      float macro = vnoise2(wp * 0.035) * 0.65 + vnoise2(wp * 0.08 + 3.0) * 0.35;
      vec3 litter = mix(t1, t2, smoothstep(0.3, 0.7, vnoise2(wp * 0.11)));
      litter = mix(litter, t3, smoothstep(0.35, 0.65, vnoise2(wp * 0.23 + 7.0)) * 0.6);
      litter *= 0.78 + 0.45 * macro;
      float needle = smoothstep(0.35, 0.75, wm.r);
      vec3 needleC = vec3(0.2, 0.11, 0.05) * (0.7 + 0.6 * vnoise2(wp * 6.0)) * (0.8 + 0.4 * vnoise2(wp * 40.0));
      litter = mix(litter, needleC, needle * 0.75);
      litter *= mix(1.0, 0.8, smoothstep(0.5, 0.75, wm.g));
      litter = mix(litter, litter * vec3(0.8, 0.84, 0.74), smoothstep(0.45, 0.7, vnoise2(wp * 0.05 + 9.0)));
      float moss = max(wm.a * (0.55 + 0.45 * vnoise2(wp * 0.9)) * smoothstep(0.2, 0.6, vnoise2(wp * 0.3)), smoothstep(0.62, 0.8, vnoise2(wp * 0.12 + 21.0)) * 0.6);
      moss = max(moss, wm2.g * (0.6 + 0.4 * vnoise2(wp * 0.7)));
      vec3 mossC = mix(vec3(0.07, 0.11, 0.025), vec3(0.16, 0.22, 0.05), vnoise2(wp * 1.7));
      vec3 col = mix(litter, mossC * (0.8 + 0.4 * t1.g * 2.0), moss);
      // highlands: gravel and heather
      vec3 gravel = vec3(0.2, 0.19, 0.17) * (0.55 + 0.6 * vnoise2(wp * 4.0) + 0.3 * vnoise2(wp * 23.0));
      vec3 heather = mix(vec3(0.1, 0.09, 0.045), vec3(0.2, 0.17, 0.08), vnoise2(wp * 2.0));
      col = mix(col, mix(gravel, heather, smoothstep(0.4, 0.7, vnoise2(wp * 0.25))), wm2.r * 0.85);
      // grassy turf under open canopy: the floor reads green where grass grows, brown only under dense trees
      vec3 turf = mix(vec3(0.085, 0.13, 0.035), vec3(0.15, 0.2, 0.06), vnoise2(wp * 0.7) * 0.6 + vnoise2(wp * 5.0) * 0.4) * (0.85 + 0.3 * t1.g);
      col = mix(col, turf, clamp(smoothstep(0.75, 0.3, wm.g) * 0.55 * (1.0 - wm.r * 0.7) + wm.b * 0.35, 0.0, 0.8));
      // meadows
      col = mix(col, vec3(0.12, 0.15, 0.05) * (0.8 + 0.4 * t1.r * 2.0), wm.b * 0.6);
      // alpine: scree and short turf
      col = mix(col, mix(gravel * 1.1, vec3(0.13, 0.15, 0.07), vnoise2(wp * 0.4)), wm2.a * 0.8);
      // marsh: dark peat and sphagnum
      vec3 peat = mix(vec3(0.06, 0.05, 0.03), vec3(0.18, 0.2, 0.06), smoothstep(0.4, 0.7, vnoise2(wp * 0.6)));
      col = mix(col, peat, wm2.b * 0.85);
      // a faint, broken game trail
      float pd = pathDist(wp);
      float wob = (vnoise2(wp * 0.35) - 0.5) * 1.6 + (vnoise2(wp * 1.7) - 0.5) * 0.5;
      float trail = smoothstep(0.95, 0.25, pd + wob * 0.5) * smoothstep(0.3, 0.6, vnoise2(wp * 0.09 + 4.0)) * smoothstep(0.35, 0.65, t1.r * 1.6 + vnoise2(wp * 2.5) * 0.5) * 0.85;
      vec3 soil = vec3(0.19, 0.135, 0.09) * (0.6 + 0.5 * vnoise2(wp * 3.0) + 0.35 * vnoise2(wp * 17.0)) * (0.8 + 0.5 * t1.r);
      col = mix(col, soil, trail * (1.0 - wm2.a));
      // river banks: pebbles and wet sand
      vec3 bank = mix(vec3(0.22, 0.2, 0.17), vec3(0.32, 0.3, 0.26), vnoise2(wp * 9.0)) * (0.7 + 0.4 * vnoise2(wp * 31.0));
      col = mix(col, bank, wm3.r * 0.9);
      // cliffs & steep ground become bare stratified rock (tri-planar)
      vec3 an = abs(normalize(vWN)); an = pow(an, vec3(4.0)); an /= (an.x + an.y + an.z);
      vec3 rk = texture2D(rockMap, vWP.zy * 0.11).rgb * an.x + texture2D(rockMap, vWP.xz * 0.11).rgb * an.y + texture2D(rockMap, vWP.xy * 0.11).rgb * an.z;
      float cliff = smoothstep(0.62, 0.42, normalize(vWN).y);
      col = mix(col, rk * mix(vec3(1.0), vec3(0.85, 0.9, 0.78), moss), cliff);
      // snow on the peaks
      float snow = smoothstep(92.0, 104.0, vWP.y + (vnoise2(wp * 0.05) - 0.5) * 22.0) * smoothstep(0.45, 0.7, normalize(vWN).y);
      col = mix(col, vec3(0.86, 0.88, 0.92) * (0.92 + 0.08 * vnoise2(wp * 3.0)), snow);
      // wet margins
      // wet margins only where real water is (baked from the same basin masks as the water surfaces)
      float wetL = max(wm3.b, smoothstep(levels.y + 0.4, levels.y, vWP.y) * wm2.b);
      wetL = max(wetL, wm3.g);
      col = mix(col, col * 0.5 + vec3(0.015, 0.02, 0.01), wetL);
      // the Cinderlands (east of the Iron Gate): black ash, scorched rock, glowing cracks
      float cin = smoothstep(335.0, 378.0, wp.x);
      if (cin > 0.0) {
        vec3 ash = mix(vec3(0.02, 0.018, 0.017), vec3(0.065, 0.055, 0.05), vnoise2(wp * 0.35)) * (0.55 + 0.7 * vnoise2(wp * 4.0) + 0.25 * vnoise2(wp * 19.0));
        ash = mix(ash, rk * vec3(0.32, 0.26, 0.24), cliff);
        float rn = abs(vnoise2(wp * 0.16 + 5.0) - 0.5) * 2.0, rn2 = abs(vnoise2(wp * 0.45 + 17.0) - 0.5) * 2.0;
        float crack = max(smoothstep(0.03, 0.0, rn), smoothstep(0.022, 0.0, rn2) * 0.7) * smoothstep(0.3, 0.55, vnoise2(wp * 0.04 + 2.0));
        gEmber = cin * crack * (0.8 + 0.4 * vnoise2(wp * 3.0 + U_t));
        col = mix(col, ash, cin * 0.97);
        col = mix(col, vec3(0.9, 0.3, 0.06), gEmber * 0.3);
      }
      diffuseColor.rgb *= col;
      float rockyness = max(cliff, snow * 0.4);`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(1.0, 0.34, 0.07) * gEmber * (0.85 + 0.3 * sin(U_t * 2.0 + wp.x * 0.3));`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, 0.3, wetL);
      roughnessFactor = mix(roughnessFactor, 0.6, snow);`);
  };
  mat.customProgramCacheKey = () => 'terrain4';
  terrain = new THREE.Mesh(geo, mat);
  terrain.receiveShadow = true; terrain.castShadow = false;
  scene.add(terrain);
}

// ---------------------------------------------------------------- water: lake, marsh, pond, river and falls
let water, waterMats = [];
function waterMaterial(tex, color, opacity, flow) {
  const n = tex.water;
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.05, metalness: 0.0, normalMap: n, normalScale: new THREE.Vector2(0.4, 0.4), envMapIntensity: 1.3, transparent: true, opacity, vertexColors: !!flow, depthWrite: false });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.time; sh.uniforms.wSkyH = U.skyH; sh.uniforms.wSkyZ = U.skyZ; sh.uniforms.wSunDir = U.sunDir; sh.uniforms.wSunCol = U.sunCol;
    sh.vertexShader = 'varying vec3 vWPw;\n' + (flow ? '' : 'attribute float aDepth; varying float vDep;\n') + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWPw = (modelMatrix * vec4(transformed, 1.0)).xyz;' + (flow ? '' : ' vDep = aDepth;'));
    sh.fragmentShader = 'uniform float uTime; uniform vec3 wSkyH, wSkyZ, wSunDir, wSunCol; varying vec3 vWPw;\n' + (flow ? '' : 'varying float vDep;\n') + sh.fragmentShader.replace('#include <normal_fragment_maps>', flow ? `
      vec2 fuv = vNormalMapUv;
      float spd = 0.35 + vColor.g * 1.8;
      vec3 n1 = texture2D(normalMap, fuv * vec2(1.0, 1.0) + vec2(0.0, -uTime * spd)).xyz * 2.0 - 1.0;
      vec3 n2 = texture2D(normalMap, fuv * vec2(1.7, 0.6) + vec2(0.31, -uTime * spd * 0.7)).xyz * 2.0 - 1.0;
      vec3 mapN = normalize(n1 + n2); mapN.xy *= normalScale * (1.0 + vColor.g * 2.0);
      normal = normalize(tbn * mapN);` : `
      vec2 fuv = vWPw.xz * 0.06;
      vec3 n1 = texture2D(normalMap, fuv + vec2(uTime * 0.012, uTime * 0.008)).xyz * 2.0 - 1.0;
      vec3 n2 = texture2D(normalMap, fuv * 1.9 + vec2(-uTime * 0.009, uTime * 0.014)).xyz * 2.0 - 1.0;
      vec3 n3 = texture2D(normalMap, fuv * 0.37 + vec2(uTime * 0.004, -uTime * 0.005)).xyz * 2.0 - 1.0;
      vec3 mapN = normalize(n1 + n2 + n3 * 0.8); mapN.xy *= normalScale;
      normal = normalize(tbn * mapN);`).replace('#include <color_fragment>', flow ? `#include <color_fragment>
      { float foam = vColor.g; float fn = texture2D(normalMap, vNormalMapUv * 2.0 + vec2(0.0, -uTime * (0.6 + foam * 2.5))).r;
        diffuseColor.rgb = mix(diffuse, vec3(0.92, 0.95, 0.96), clamp(foam * (0.55 + fn), 0.0, 1.0));
        diffuseColor.a = mix(opacity, 0.92, foam); }` : `#include <color_fragment>
      // still water: depth baked per vertex. clear green shallows, soft shore fade, a thin broken foam line
      float wEdgeN = texture2D(normalMap, vWPw.xz * 0.21 + vec2(uTime * 0.02, 0.0)).r - 0.5;
      float wD = vDep + wEdgeN * 0.16;
      float wSh = smoothstep(0.0, 1.6, vDep);
      diffuseColor.rgb = mix(vec3(0.16, 0.24, 0.15), diffuseColor.rgb, 0.3 + 0.7 * wSh);
      float wFoam = smoothstep(-0.04, 0.03, wD) * (1.0 - smoothstep(0.03, 0.2, wD)) * (0.55 + 0.45 * sin(uTime * 0.7 + vWPw.x * 0.9 + vWPw.z * 0.7));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.86, 0.8), wFoam * 0.4);
      diffuseColor.a = opacity * (0.5 + 0.5 * wSh) * smoothstep(-0.03, 0.22, wD);
      diffuseColor.a = max(diffuseColor.a, wFoam * 0.5);`).replace('#include <opaque_fragment>', flow ? '#include <opaque_fragment>' : `
      {
        // cheap mirror: fresnel mix of the sky's own colours, a dark bank/tree band near the horizon, sun glitter
        vec3 vdir = normalize(vViewPosition); float fr = 1.0 - clamp(dot(vdir, normal), 0.0, 1.0);
        float fres = fr * fr * fr * (0.35 + 0.65 * fr);
        vec3 rw = normalize((vec4(reflect(-vdir, normal), 0.0) * viewMatrix).xyz);
        float ry = max(rw.y, 0.0);
        vec3 skyR = mix(wSkyH, wSkyZ, pow(ry, 0.5));
        vec3 bank = wSkyH * vec3(0.2, 0.3, 0.17) * (0.7 + 0.5 * texture2D(normalMap, vWPw.xz * 0.31).r);
        skyR = mix(skyR, bank, smoothstep(0.2, 0.01, ry) * 0.55);
        float sd = max(dot(rw, wSunDir), 0.0); float up = smoothstep(-0.05, 0.1, wSunDir.y);
        vec3 gl = wSunCol * up * (pow(sd, 90.0) * 3.0 + pow(sd, 14.0) * 0.25);
        outgoingLight = mix(outgoingLight, skyR, fres * 0.75) + gl * (0.4 + 0.6 * fr);
        diffuseColor.a = max(diffuseColor.a, fres * 0.85 * smoothstep(0.02, 0.6, wD));
      }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'water2' + (flow ? 'f' : 's') + color.getHexString();
  waterMats.push(m);
  return m;
}
function makeWater(tex) {
  // surface built only over the cells of each basin's own mask
  const still = (B, color, op) => {
    const M = B.mask, h = M.st / 2, pos = [], uv = [], nrm = [], idx = [], dep = [];
    for (let j = 0; j < M.n; j++) for (let i = 0; i < M.n; i++) {
      if (!M.m[j * M.n + i]) continue;
      const x = M.x0 + i * M.st, z = M.z0 + j * M.st, k = pos.length / 3;
      const has = (ii, jj) => ii >= 0 && jj >= 0 && ii < M.n && jj < M.n && M.m[jj * M.n + ii];
      for (const [dx, dz] of [[-h, -h], [h, -h], [h, h], [-h, h]]) {
        const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, rim = !(has(i + sx, j) && has(i, j + sz) && has(i + sx, j + sz));
        pos.push(x + dx, B.level, z + dz); uv.push((x + dx) * 0.05, (z + dz) * 0.05); nrm.push(0, 1, 0); dep.push(Math.min(B.level - height(x + dx, z + dz), rim ? 0.01 : 9)); }
      idx.push(k, k + 2, k + 1, k, k + 3, k + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('aDepth', new THREE.Float32BufferAttribute(dep, 1));
    g.setIndex(idx); g.computeBoundingSphere();
    const w = new THREE.Mesh(g, waterMaterial(tex, color, op, false));
    w.receiveShadow = true; w.renderOrder = 2; scene.add(w); return w;
  };
  water = still(POND, new THREE.Color(0.02, 0.035, 0.03), 0.92);
  still(LAKE, new THREE.Color(0.015, 0.04, 0.05), 0.9);
  still(MARSH, new THREE.Color(0.03, 0.035, 0.02), 0.94);
  // river ribbon following the channel; steep stretches (the falls, rapids) turn white
  const P = RIVER.pts, pos = [], uv = [], col = [], idx = [];
  for (let i = 0; i < P.length; i++) {
    const q = P[i], a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
    let dx = b.x - a.x, dz = b.z - a.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const steep = clamp((a.L - b.L) / Math.max(0.5, Math.hypot(b.x - a.x, b.z - a.z)) * 2.5, 0, 1);
    const w = q.w + 0.8;
    // the river ends where it opens into the lake: tuck the last edge under the lake surface
    const inLake = i === RIVER.endI && i < P.length - 1;
    const y = inLake ? LAKE.level - 0.3 : RIVER.endI < P.length - 1 && i > RIVER.endI - 6 ? lerp(q.L + 0.05, LAKE.level + 0.03, (i - RIVER.endI + 6) / 6) : q.L + 0.05;
    for (const sd of [-1, 1]) {
      pos.push(q.x - dz * w * sd, y, q.z + dx * w * sd);
      uv.push(sd > 0 ? 1 : 0, q.s / 7);
      col.push(1, Math.max(steep, i > 0 && P[i - 1].L - q.L > 0.4 ? 1 : 0), 1);
    }
    if (i > 0) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
    if (i >= RIVER.endI) break;
  }
  // foam on the plunge pool below the falls
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
  const river = new THREE.Mesh(g, waterMaterial(tex, new THREE.Color(0.03, 0.06, 0.06), 0.82, true));
  river.renderOrder = 2; river.receiveShadow = true; river.frustumCulled = false; scene.add(river);
  // waterfall spray
  const F = RIVER.fall, N = 900, sp = new Float32Array(N * 3), sd = new Float32Array(N);
  for (let i = 0; i < N; i++) { sp[i * 3] = (Math.random() - 0.5) * 10; sp[i * 3 + 1] = Math.random(); sp[i * 3 + 2] = (Math.random() - 0.5) * 10; sd[i] = Math.random(); }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); mg.setAttribute('seed', new THREE.BufferAttribute(sd, 1));
  const mist = new THREE.Points(mg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { time: U.time },
    vertexShader: `uniform float time; attribute float seed; varying float vA;
      void main(){ float t = fract(seed + time * (0.12 + seed * 0.1)); vec3 p = position * (0.4 + t * 1.2); p.y = t * 9.0 * (0.4 + seed);
        vA = (1.0 - t) * 0.5; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = (40.0 + seed * 60.0) * (0.5 + t) * 10.0 / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA; void main(){ float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(0.9, 0.93, 0.95), smoothstep(0.5, 0.0, r) * vA * 0.35); }`,
  }));
  mist.position.set(F.x, F.bottom, F.z); mist.frustumCulled = false; scene.add(mist);
}

// ---------------------------------------------------------------- instanced fields with LOD + culling
// Snap mode never leaves the pond valley, and no field draws further than 240 m from the camera: anything beyond this range of the pond is never visible
const KEEP_R2 = 330 * 330;
const farFromPond = (x, z) => SNAP && (x - POND.x) ** 2 + (z - POND.z) ** 2 > KEEP_R2;
const _fSph = new THREE.Sphere(new V3(), 0);
class Field {
  // levels: [{ parts: [[geometry, material, castShadow]], dist }]
  constructor(levels, boundR) { this.levels = levels; this.boundR = boundR; this.m = []; this.n = 0; this.nv = 0; this.meshes = []; }
  add(x, y, z, rotY, s, sy = s, tilt = null) {
    this.nv++; if (farFromPond(x, z)) return;
    // scratch objects: tens of thousands of instances are added at load, keep the garbage collector out of it
    const S = Field._s || (Field._s = { m: new THREE.Matrix4(), p: new V3(), q: new THREE.Quaternion(), e: new THREE.Euler(), s: new V3() });
    S.e.set(tilt ? tilt[0] : 0, rotY, tilt ? tilt[1] : 0); S.q.setFromEuler(S.e);
    S.m.compose(S.p.set(x, y, z), S.q, S.s.set(s, sy, s));
    const el = S.m.elements, mm = this.m; for (let k = 0; k < 16; k++) mm.push(el[k]);
    this.n++;
  }
  finalize() {
    this.mat = new Float32Array(this.m); this.m = null;
    // bucket instances into 64 m map squares so updates only visit nearby ones
    this.cells = new Map();
    for (let i = 0; i < this.n; i++) { const k = `${Math.floor(this.mat[i * 16 + 12] / 64)},${Math.floor(this.mat[i * 16 + 14] / 64)}`; if (!this.cells.has(k)) this.cells.set(k, []); this.cells.get(k).push(i); }
    for (const [k, v] of this.cells) this.cells.set(k, Int32Array.from(v));
    this.cellsN = new Map();
    for (const [k, v] of this.cells) { const [gx, gz] = k.split(',').map(Number); this.cellsN.set((gx + 512) * 1024 + (gz + 512), v); }
    this.scl = new Float32Array(this.n);
    for (let i = 0; i < this.n; i++) this.scl[i] = Math.hypot(this.mat[i * 16], this.mat[i * 16 + 1], this.mat[i * 16 + 2]);
    this.d2 = this.levels.map((L) => L.dist * L.dist);
    for (const L of this.levels) {
      L.meshes = L.parts.map(([g, mat, cast]) => {
        const im = new THREE.InstancedMesh(g, mat, Math.max(1, this.n));
        im.count = 0; im.frustumCulled = false; im.castShadow = !!cast; im.receiveShadow = true; im.matrixAutoUpdate = false;
        if (cast && mat.userData.depth) im.customDepthMaterial = mat.userData.depth;
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        scene.add(im); return im;
      });
    }
  }
  update(cam, frustum) {
    const a = this.mat, cx = cam.x, cz = cam.z, levels = this.levels, nl = levels.length, d2s = this.d2, scl = this.scl, boundR = this.boundR;
    const counts = this._counts || (this._counts = levels.map(() => 0)); counts.fill(0);
    const meshArrs = this._ma || (this._ma = levels.map((L) => L.meshes.map((im) => im.instanceMatrix.array)));
    const sph = _fSph, cen = sph.center, cl = U.clear.value, clr = cl.w > 0 && boundR < 2;
    const maxD = levels[nl - 1].dist, c0x = Math.floor((cx - maxD) / 64), c1x = Math.floor((cx + maxD) / 64), c0z = Math.floor((cz - maxD) / 64), c1z = Math.floor((cz + maxD) / 64);
    for (let gx = c0x; gx <= c1x; gx++) for (let gz = c0z; gz <= c1z; gz++) {
      const list = this.cellsN.get((gx + 512) * 1024 + (gz + 512)); if (!list) continue;
      for (let li2 = 0; li2 < list.length; li2++) {
        const i = list[li2], o = i * 16, x = a[o + 12], y = a[o + 13], z = a[o + 14];
        const d2 = (x - cx) * (x - cx) + (z - cz) * (z - cz);
        let li = -1;
        for (let l = 0; l < nl; l++) if (d2 < d2s[l]) { li = l; break; }
        if (li < 0) continue;
        if (clr && (x - cl.x) ** 2 + (z - cl.z) ** 2 < cl.w * cl.w) continue;
        const s = scl[i];
        cen.set(x, y + boundR * 0.5 * s, z); sph.radius = boundR * s + (li === 0 ? 12 : 0);
        if (!frustum.intersectsSphere(sph)) continue;
        const c = counts[li]++, dst = c * 16, arrs = meshArrs[li];
        for (let m = 0; m < arrs.length; m++) { const d = arrs[m]; for (let k = 0; k < 16; k++) d[dst + k] = a[o + k]; }
      }
    }
    for (let li = 0; li < nl; li++) {
      const cnt = counts[li], ms = levels[li].meshes;
      for (let m = 0; m < ms.length; m++) {
        const im = ms[m], changed = im.count !== cnt || cnt > 0; im.count = cnt;
        if (changed) { const ia = im.instanceMatrix; ia.clearUpdateRanges(); ia.addUpdateRange(0, Math.max(16, cnt * 16)); ia.needsUpdate = true; }
      }
    }
  }
}

// ---------------------------------------------------------------- obstacles (collision + line of sight)
const OB = new Map(); const OBC = 8, OB_EMPTY = [];
const obKey = (cx, cz) => (cx + 2048) * 4096 + (cz + 2048);
function addObstacle(x, z, r, h = 20, kind = 'tree') {
  const k = obKey(Math.floor(x / OBC), Math.floor(z / OBC));
  if (!OB.has(k)) OB.set(k, []);
  OB.get(k).push({ x, z, r, h, kind, gy: NaN });
}
// callers only read the result (rad 0 returns the shared cell list itself, no allocation)
function obstaclesNear(x, z, rad = 1) {
  const cx = Math.floor(x / OBC), cz = Math.floor(z / OBC);
  if (rad === 0) return OB.get(obKey(cx, cz)) || OB_EMPTY;
  const out = [];
  for (let i = -rad; i <= rad; i++) for (let j = -rad; j <= rad; j++) { const l = OB.get(obKey(cx + i, cz + j)); if (l) for (let k = 0; k < l.length; k++) out.push(l[k]); }
  return out;
}
function lineBlocked(a, b) {
  const dx0 = b.x - a.x, dy0 = b.y - a.y, dz0 = b.z - a.z, L = Math.hypot(dx0, dy0, dz0), dx = dx0 / L, dy = dy0 / L, dz = dz0 / L;
  for (let t = 2; t < L - 1.5; t += 3) {
    const px0 = a.x + dx * t, py = a.y + dy * t, pz0 = a.z + dz * t;
    if (py < height(px0, pz0) + 0.2) return true;
    const list = obstaclesNear(px0, pz0, 0);
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      const ox = o.x - px0, oz = o.z - pz0, along = ox * dx + oz * dz;
      if (Math.abs(along) >= 1.6) continue;
      const px = ox - dx * along, pz = oz - dz * along;
      if (px * px + pz * pz >= o.r * o.r) continue;
      if (o.gy !== o.gy) o.gy = height(o.x, o.z);   // terrain is static: cache the base height
      if (py > o.gy + o.h) continue;
      return true;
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
    { parts: [[t.wood, bark, true], [t.leaves, MATS.leaves, true]], dist: 72 },
    { parts: [[t.woodLow, bark, false], [t.lowLeaves, MATS.leavesLow, false]], dist: 240 },
  ], t.height);
  const tf = {
    oak: oaks.map((t) => treeField(t, MATS.oak)), birch: birches.map((t) => treeField(t, MATS.birch)),
    spruce: spruces.map((t) => treeField(t, MATS.pine)),
    snag: [new Field([{ parts: [[snag.wood, MATS.deadwood, true]], dist: 62 }, { parts: [[snag.woodLow, MATS.deadwood, false]], dist: 240 }], snag.height)],
  };
  const models = { oak: oaks, birch: birches, spruce: spruces, snag: [snag] };
  const rootF = (list, mat, seed) => list.map((t, i) => new Field([{ parts: [[rootsGeo(seed + i, t.trunkR), mat, true]], dist: 90 }], 3));
  const roots = { oak: rootF(oaks, MATS.oak, 100), birch: rootF(birches, MATS.birch, 200), spruce: rootF(spruces, MATS.pine, 300), snag: rootF([snag], MATS.deadwood, 400) };
  for (const k in roots) roots[k].forEach((f) => FIELDS.push(f));
  tk('pop:models'); const cell = 6.2;
  for (let gx = -HALF; gx < HALF; gx += cell) for (let gz = -HALF; gz < HALF; gz += cell) {
    const x = gx + rng() * cell, z = gz + rng() * cell;
    const dens = density(x, z);
    const cin0 = smoothstep(335, 372, x); let forced = false;       // Cinderlands: only dead snags
    if (cin0 > 0.05) { if (rng() > 0.035 * cin0 || pathDist(x, z) < 3 || cleared(x, z)) continue; forced = true; }
    let rk = 0, og = 0, al = 0, mw = 0, gz2 = 0, y = 0, treeline = 1;
    if (!forced) {
      // same draw as before; a cheap upper bound on the keep-probability throws most cells out before the costly terrain/biome lookups
      const r1 = rng();
      if (r1 > smoothstep(0.3, 0.55, dens + elder(x, z) * 0.2) * 0.95 * (NEWMAP ? 0.32 : 1)) continue;
      rk = rocky(x, z); og = oldgrowth(x, z); mw = marshW(x, z); y = height(x, z); treeline = smoothstep(92, 62, y);
      if (r1 > smoothstep(0.3, 0.55, dens + og * 0.2) * 0.95 * (1 - rk * 0.88) * (1 - mw * 0.82) * treeline * (1 - startClear(x, z))) continue;
    } else { rk = rocky(x, z); og = oldgrowth(x, z); mw = marshW(x, z); y = height(x, z); treeline = smoothstep(92, 62, y); }
    al = alpine(x, z); gz2 = gorge(x, z);
    const pdist = pathDist(x, z);
    if (pdist < 2.0 + rng() * 1.2 || cleared(x, z)) continue;
    if (wetAt(x, z, 0.35) || groundNormal(x, z).y < 0.72) continue; // not in water, not on cliffs
    const b = Math.max(biome(x, z), al);
    let kind;
    const r = rng();
    if (forced || r < 0.03 + mw * 0.35) kind = 'snag';
    else if (rng() < b && pdist > 4.2) kind = 'spruce';
    else if (mw > 0.2 || Math.hypot(x - POND.x, z - POND.z) < POND.r + 30 || rng() < 0.28) kind = 'birch';
    else kind = 'oak';
    if (NEWMAP && kind !== 'snag' && rng() < 0.9) kind = 'snag';   // the fire took most of them
    const v = Math.floor(rng() * tf[kind].length);
    const s = (0.8 + rng() * 0.45) * (kind === 'oak' ? 1 + og * 0.6 : 1) * (1 - rk * 0.35) * lerp(0.55, 1, treeline) * (1 - gz2 * 0.15);
    const rot = rng() * TAU;
    tf[kind][v].add(x, y, z, rot, s);
    roots[kind][v].add(x, y - 0.05, z, rot, s);
    const tr = models[kind][v].trunkR * s;
    const far = farFromPond(x, z);
    if (!far) addObstacle(x, z, tr + 0.25, models[kind][v].height * s, kind);
    TREES.push({ x, z, r: tr, kind, h: models[kind][v].height * s }); // (kept for the exact random sequence of the mushroom pass)
    if (kind === 'snag' && !far) PERCHES.push(new V3(x, y + models.snag[0].height * s * 0.55, z));
  }
  for (const k in tf) tf[k].forEach((f) => FIELDS.push(f)); tk('pop:trees');

  // undergrowth
  const bushes = [19, 47].map(makeBush), ferns = [23, 61, 89].map(makeFern);
  const bf = bushes.map((b) => new Field([{ parts: [[b.wood, MATS.oak, false], [b.leaves, MATS.leaves, true]], dist: 120 }], 1.5));
  const ff = ferns.map((g) => new Field([{ parts: [[g, MATS.fern, false]], dist: 70 }], 1));
  for (let gx = -HALF; gx < HALF; gx += 2.4) for (let gz = -HALF; gz < HALF; gz += 2.4) {
    const x = gx + rng() * 2.4, z = gz + rng() * 2.4;
    if (x > 338 || pathDist(x, z) < 1.8 || alpine(x, z) > 0.6 || cleared(x, z) || wetAt(x, z, 0.15)) continue;
    const dens = density(x, z), fernZone = fbm(x * 0.03 + 5, z * 0.03, 3);
    const sd = smoothstep(0.3, 0.5, dens), fz = smoothstep(0.45, 0.65, fernZone) * 0.75 * sd;
    const r1 = rng();
    let fern = false;
    // upper bound first (og2 <= elder, 1 - rk2*0.9 <= 1); the exact value only for the few cells that could still be ferns
    if (r1 < Math.max(fz, elder(x, z) * 0.8)) { const og2 = oldgrowth(x, z), rk2 = rocky(x, z); fern = r1 < Math.max(fz, og2 * 0.8) * (1 - rk2 * 0.9); }
    if (fern && NEWMAP && rng() > 0.35) continue;   // Ashvale: the fire thinned the undergrowth
    if (fern) ff[Math.floor(rng() * ff.length)].add(x, height(x, z) - 0.05, z, rng() * TAU, 0.7 + rng() * 0.7);
    else if (rng() < 0.035 * sd * (NEWMAP ? 0.4 : 1)) bf[Math.floor(rng() * bf.length)].add(x, height(x, z), z, rng() * TAU, 0.7 + rng() * 0.8, 0.6 + rng() * 0.6);
  }
  bf.concat(ff).forEach((f) => FIELDS.push(f)); tk('pop:undergrowth');

  // rocks
  const rocks = [[1, 1.3, 0.7], [2, 0.7, 0.8], [3, 2.6, 0.55], [4, 0.4, 0.9], [5, 1.6, 0.6]].map(([s, sx, sy]) => ({ g: makeRock(s, sx, sy), r: sx * 1.1 }));
  const rf = rocks.map((r) => new Field([{ parts: [[r.g, MATS.rock, true]], dist: 230 }], r.r * 2));
  // boulder fields in the highlands
  for (let i = 0; i < 18000; i++) {
    const x = (rng() - 0.5) * WORLD * 0.92, z = (rng() - 0.5) * WORLD * 0.92;
    const rk = Math.max(rocky(x, z), alpine(x, z) * 0.8, gorge(x, z) * 0.7);
    if (rk < 0.2 || rng() > rk * 0.35 || wetAt(x, z, 0.1) || cleared(x, z)) continue;
    const k = rng() < 0.35 ? 2 : rng() < 0.5 ? 0 : 4, s = 0.7 + rng() * 1.3, n = groundNormal(x, z);
    rf[k].add(x, height(x, z) - 0.25 * s, z, rng() * TAU, s, s * (0.7 + rng() * 0.5), [n.z * 0.6, -n.x * 0.6]);
    if (rocks[k].r * s > 0.7 && !farFromPond(x, z)) addObstacle(x, z, rocks[k].r * s * 0.9, rocks[k].r * s * 0.9, 'rock');
  }
  for (let i = 0; i < 1000; i++) {
    const x = (rng() - 0.5) * WORLD * 0.92, z = (rng() - 0.5) * WORLD * 0.92;
    if (pathDist(x, z) < 2.5 || wetAt(x, z, -0.3) || cleared(x, z)) continue;
    const k = rng() < 0.12 ? 2 : Math.floor(rng() * rocks.length);
    const s = 0.6 + rng() * 0.9;
    const n = groundNormal(x, z);
    rf[k].add(x, height(x, z) - 0.15 * s, z, rng() * TAU, s, s, [n.z * 0.6, -n.x * 0.6]);
    if (rocks[k].r * s > 0.7 && !farFromPond(x, z)) addObstacle(x, z, rocks[k].r * s * 0.9, rocks[k].r * s * 0.9, 'rock');
  }
  rf.forEach((f) => FIELDS.push(f)); tk('pop:rocks');

  // fallen logs & stumps
  const logs = [37, 41, 71].map(makeLog);
  const lf = logs.map((l) => new Field([{ parts: [[l.bark, MATS.deadwood, true], [l.ends, MATS.plain, false]], dist: 200 }], l.len / 2));
  for (let i = 0; i < 180; i++) {
    const x = (rng() - 0.5) * WORLD * 0.9, z = (rng() - 0.5) * WORLD * 0.9;
    if (pathDist(x, z) < 5 || wetAt(x, z, 0.3) || density(x, z) < 0.35 || alpine(x, z) > 0.5 || cleared(x, z)) continue;
    const k = Math.floor(rng() * logs.length), rot = rng() * TAU;
    lf[k].add(x, height(x, z) - 0.12, z, rot, 1);
    const L = logs[k].len;
    if (!farFromPond(x, z)) for (let t = -0.4; t <= 0.4; t += 0.2) addObstacle(x + Math.cos(rot) * L * t, z - Math.sin(rot) * L * t, logs[k].r + 0.2, 0.8, 'log');
  }
  const stumps = [43, 79].map(makeStump);
  const sf = stumps.map((s) => new Field([{ parts: [[s.bark, MATS.deadwood, true], [s.top, MATS.plain, false]], dist: 180 }], 1));
  for (let i = 0; i < 140; i++) {
    const x = (rng() - 0.5) * WORLD * 0.9, z = (rng() - 0.5) * WORLD * 0.9;
    if (pathDist(x, z) < 3 || wetAt(x, z, 0.3) || alpine(x, z) > 0.5 || cleared(x, z)) continue;
    const k = Math.floor(rng() * stumps.length), y = height(x, z);
    sf[k].add(x, y, z, rng() * TAU, 1);
    if (farFromPond(x, z)) continue;
    addObstacle(x, z, stumps[k].r + 0.2, stumps[k].h, 'stump');
    PERCHES.push(new V3(x, y + stumps[k].h + 0.02, z));
  }
  lf.concat(sf).forEach((f) => FIELDS.push(f)); tk('pop:logs');

  // fungi & flowers
  const shrooms = [makeMushrooms(3, 0), makeMushrooms(5, 1), makeMushrooms(9, 0)];
  const mf = shrooms.map((g) => new Field([{ parts: [[g, MATS.shroom, false]], dist: 45 }], 0.4));
  for (const t of TREES) if (rng() < 0.12) { const a = rng() * TAU, d = t.r + 0.3 + rng() * 0.6; const x = t.x + Math.cos(a) * d, z = t.z + Math.sin(a) * d; mf[Math.floor(rng() * 3)].add(x, height(x, z) - 0.02, z, rng() * TAU, 0.8 + rng() * 0.6); }
  const flowers = [makeFlowers(2), makeFlowers(3)];
  const flf = flowers.map((g) => new Field([{ parts: [[g, MATS.plain, false]], dist: 50 }], 0.3));
  for (let i = 0; i < 6000; i++) {
    const x = (rng() - 0.5) * WORLD * 0.9, z = (rng() - 0.5) * WORLD * 0.9;
    if (rng() > meadow(x, z) + 0.08 || pathDist(x, z) < 1.2 || wetAt(x, z, 0.1)) continue;
    flf[Math.floor(rng() * 2)].add(x, height(x, z) - 0.01, z, rng() * TAU, 0.8 + rng() * 0.7);
  }
  mf.concat(flf).forEach((f) => FIELDS.push(f));

  // cattails around the pond
  const reed = new Geo();
  for (let k = 0; k < 14; k++) {
    const r = mulberry32(k + 300), x = (r() - 0.5) * 0.8, z = (r() - 0.5) * 0.8, h = 1.2 + r() * 0.8;
    const tip = new V3(x + (r() - 0.5) * 0.15, h, z + (r() - 0.5) * 0.15);
    const gr = (y, k) => { const t = clamp(y / h, 0, 1), v = 0.85 + 0.3 * r(); return [lerp(0.14, 0.3, t) * v * k, lerp(0.21, 0.4, t) * v * k, lerp(0.07, 0.14, t) * v * k]; };
    addTube(reed, [new V3(x, 0, z), new V3(x, h * 0.6, z), tip], [0.008, 0.006, 0.004], 4, 1, 1, null, (p) => gr(p.y, 1), false);
    if (k % 2 === 0) addTube(reed, [tip.clone().add(new V3(0, -0.28, 0)), tip.clone().add(new V3(0, -0.06, 0))], [0.022, 0.022], 6, 1, 1, null, () => [0.27, 0.16, 0.08], true);
    else { const d = new V3(r() - 0.5, 1.6, r() - 0.5).normalize(); addCard(reed, new V3(x, 0, z), new V3(d.z, 0, -d.x).normalize(), d, 0.045, h * 0.9, [0.5, 0.5, 0.5, 0.5], 0.4, 3, null, (p) => gr(p.y, 0.95)); }
  }
  const rg = reed.build();
  const reedF = new Field([{ parts: [[rg, windPatch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }), { sway: 3 }), false]], dist: 140 }], 1.5);
  for (let i = 0; i < 26000 && reedF.nv < 2400; i++) {
    const x = (rng() - 0.5) * WORLD * 0.94, z = (rng() - 0.5) * WORLD * 0.94;
    const w = waterAt(x, z); if (w === -Infinity) continue;
    const h = height(x, z), d = h - w;
    if (d < -0.5 || d > 0.25) continue;               // the shallows and the water's edge
    if (gorge(x, z) > 0.4) continue;
    reedF.add(x, Math.max(h, w - 0.35), z, rng() * TAU, 0.75 + rng() * 0.5);
  }
  FIELDS.push(reedF); tk('pop:flowers+reeds');
  // lily pads
  const pad = new Geo();
  const pc = pad.v(new V3(0, 0, 0), new V3(0, 1, 0), 0, 0, [0.16, 0.26, 0.07]); const ring = [];
  for (let s = 0; s <= 18; s++) { const a = 0.25 + (s / 18) * (TAU - 0.5); ring.push(pad.v(new V3(Math.cos(a) * 0.35, 0, Math.sin(a) * 0.35), new V3(0, 1, 0), 0, 0, [0.12, 0.22, 0.05])); }
  for (let s = 0; s < 18; s++) pad.tri(pc, ring[s + 1], ring[s]);
  const padF = new Field([{ parts: [[pad.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, side: THREE.DoubleSide }), false]], dist: 120 }], 0.4);
  for (let i = 0; i < 70; i++) { const a = rng() * TAU, d = Math.sqrt(rng()) * POND.r * 0.8; padF.add(POND.x + Math.cos(a) * d, POND.level + 0.02, POND.z + Math.sin(a) * d, rng() * TAU, 0.6 + rng() * 0.8); }
  for (let i = 0; i < 9000 && padF.nv < 900; i++) {
    const x = (rng() - 0.5) * WORLD * 0.94, z = (rng() - 0.5) * WORLD * 0.94;
    if (marshW(x, z) < 0.3 && Math.hypot(x - LAKE.x, z - LAKE.z) > LAKE.r + 20) continue;
    const w = waterAt(x, z), d = w - height(x, z);
    if (d < 0.25 || d > 1.6) continue;
    padF.add(x, w + 0.02, z, rng() * TAU, 0.6 + rng() * 0.8);
  }
  FIELDS.push(padF);

  tk('pop:pads'); FIELDS.forEach((f) => f.finalize()); tk('pop:finalize');
}

// ---------------------------------------------------------------- grass that follows the player
let grass;
function makeGrass() {
  const blades = new Geo(), rng = mulberry32(5);
  for (let b = 0; b < 9; b++) {
    const ox = (rng() - 0.5) * 0.45, oz = (rng() - 0.5) * 0.45, h = 0.18 + rng() * 0.42, w = 0.008 + rng() * 0.008;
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
      vec3 base = mix(vec3(0.035, 0.055, 0.012), vec3(0.07, 0.1, 0.02), vVar);
      vec3 tip = mix(vec3(0.14, 0.22, 0.05), vec3(0.26, 0.27, 0.09), vVar * vVar);
      diffuseColor.rgb = mix(base, tip, vT * vT);
      // a few dried, straw-tipped blades and a darker midrib
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.27, 0.14), smoothstep(0.86, 0.95, vVar) * smoothstep(0.5, 1.0, vT));
      diffuseColor.rgb *= 0.85 + 0.15 * vRib;
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.06, 0.05, 0.03), vec3(0.2, 0.17, 0.08), vT * (0.5 + 0.5 * vVar)), vRk * 0.8);`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { float bl = pow(saturate(dot(-geometryViewDir, directionalLights[0].direction)), 3.0);
        reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * bl * vT * 0.35; }`);
  };
  mat.customProgramCacheKey = () => 'grass';
  grass = new THREE.InstancedMesh(geo, mat, N);
  grass.frustumCulled = false; grass.receiveShadow = true; grass.count = 0; grass.matrixAutoUpdate = false;
  grass.userData = { R, SP, last: new V3(1e9, 0, 0) };
  scene.add(grass);
}
const _gm = new THREE.Matrix4(), _gq = new THREE.Quaternion(), _gs = new V3(), _gp = new V3(), _gUp = new V3(0, 1, 0);
// The scatter is rebuilt in row slices over a few frames (into a back buffer that is swapped in when complete)
// so crossing the 4 m threshold never costs one big hitch. A far jump / quality change rebuilds at once.
function updateGrass(p) {
  const u = grass.userData;
  if (!u.job) {
    const dd = Math.hypot(p.x - u.last.x, p.z - u.last.z);
    if (dd < 4) return;
    u.last.copy(p);
    const R = U.grassR.value, SP = u.SP;
    if (!u.buf || u.buf.length !== grass.instanceMatrix.array.length) u.buf = new Float32Array(grass.instanceMatrix.array.length);
    u.job = { px: p.x, pz: p.z, R, SP, i: Math.floor((p.x - R) / SP), x1: Math.ceil((p.x + R) / SP), z0: Math.floor((p.z - R) / SP), z1: Math.ceil((p.z + R) / SP), c: 0, sync: dd > 40 };
  }
  const job = u.job, t0 = performance.now(), arr = u.buf, cap = arr.length / 16, R = job.R, SP = job.SP, px = job.px, pz = job.pz;
  while (job.i <= job.x1) {
    const i = job.i++;
    for (let j = job.z0; j <= job.z1 && job.c < cap; j++) {
      const h1 = hash2(i, j), h2 = hash2(j + 99, i), h3 = hash2(i - 7, j + 31);
      const x = (i + h1) * SP, z = (j + h2) * SP;
      if ((x - px) ** 2 + (z - pz) ** 2 > R * R) continue;
      const al = wm(WM.b, WM.n, x, z, 3), mw = wm(WM.b, WM.n, x, z, 2);
      const dens = wm(WM.a, WM.n, x, z, 2) * 0.95 + 0.12 + wm(WM.b, WM.n, x, z, 0) * 0.45 + al * 0.3 + mw * 0.4 + smoothstep(2.5, 1.2, pathDist(x, z)) * 0.35 - smoothstep(0.6, 0.2, pathDist(x, z)) * 0.6;
      if (x > 336 + h3 * 30 || h3 > dens || wm(WM.c, WM.cn, x, z, 2) > 0.75 || heightFast(x, z) > 98) continue;
      const sc = 0.6 + h1 * 0.8;
      _gp.set(x, heightFast(x, z) - 0.03, z); _gq.setFromAxisAngle(_gUp, h2 * TAU); _gs.set(sc, sc * (0.65 + 0.45 * h3 + meadow(x, z) * 0.35), sc);
      _gm.compose(_gp, _gq, _gs); _gm.toArray(arr, job.c * 16); job.c++;
    }
    if (!job.sync && performance.now() - t0 > 1.0) break;
  }
  if (job.i > job.x1) {
    const old = grass.instanceMatrix.array; grass.instanceMatrix.array = arr; u.buf = old;
    const c = job.c; grass.count = c; grass.instanceMatrix.clearUpdateRanges(); grass.instanceMatrix.addUpdateRange(0, Math.max(16, c * 16)); grass.instanceMatrix.needsUpdate = true;
    u.job = null;
  }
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
    uniforms: { time: U.time, shadowMap: { value: null }, shadowMatrix: { value: new THREE.Matrix4() }, groundY: { value: 0 }, night: U.night, sunCol: U.sunCol },
    vertexShader: `#include <packing>
      uniform float time, night; uniform sampler2D shadowMap; uniform mat4 shadowMatrix; uniform float groundY;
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
        vB = 0.0;
        // fireflies: low over the ground, slow pulses
        float ff = night * step(0.55, seed) * smoothstep(0.6, 1.0, sin(time * (0.7 + seed) + seed * 50.0)) * smoothstep(30.0, 8.0, d);
        if (night > 0.0) { p.y = mix(p.y, c.y - 1.5 + fract(seed * 7.31 + position.x * 0.13) * 3.2 + sin(time * 0.5 + seed * 20.0) * 0.4, night); mv = viewMatrix * vec4(p, 1.0); d = -mv.z; }
        vB += ff * 3.0;
        gl_PointSize = clamp((0.6 + seed * 1.6) * 90.0 / d, 1.0, 6.0) * (1.0 + night * 1.2);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform vec3 sunCol; uniform float night; varying float vB; void main(){ float r = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, r); gl_FragColor = vec4(mix(sunCol * 0.45, vec3(0.55, 1.0, 0.18) * 1.4, night) * a * vB, 1.0); }`,
  });
  motes = new THREE.Points(g, mat); motes.frustumCulled = false;
  scene.add(motes);
}

let envPM, envScene;
function makeEnvironment() {
  envPM = new THREE.PMREMGenerator(renderer);
  envScene = new THREE.Scene(); envScene.add(makeSky());
  refreshEnv();
  scene.environmentIntensity = 0.38;
}
function refreshEnv() {
  const old = envTex;
  envTex = envPM.fromScene(envScene, 0, 0.1, 2000).texture;
  scene.environment = envTex;
  if (old) old.dispose();
}
