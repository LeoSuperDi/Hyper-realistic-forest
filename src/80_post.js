// ============================================================================
//  Post: ray-marched volumetric sun shafts through the canopy (using the sun's
//  shadow map), filmic tone-mapping, colour grade, binocular optics, grain.
// ============================================================================
const Post = {
  init() {
    const w = innerWidth * renderer.getPixelRatio(), h = innerHeight * renderer.getPixelRatio();
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(w, h, THREE.FloatType) });
    this.vol = new THREE.WebGLRenderTarget(Math.ceil(w / 2), Math.ceil(h / 2), { type: THREE.HalfFloatType });
    this.ao = new THREE.WebGLRenderTarget(Math.ceil(w / 2), Math.ceil(h / 2), { type: THREE.HalfFloatType });
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    this.volMat = new THREE.ShaderMaterial({
      uniforms: { tDepth: { value: this.rt.depthTexture }, shadowMap: { value: null }, shadowMatrix: { value: new THREE.Matrix4() },
        invProj: { value: new THREE.Matrix4() }, camWorld: { value: new THREE.Matrix4() }, time: U.time, density: { value: 0.009 }, camPos: { value: new V3() }, steps: { value: 20 }, lightDir: { value: new V3(0, 1, 0) } },
      vertexShader: vs,
      fragmentShader: `#include <packing>
        uniform sampler2D tDepth, shadowMap; uniform mat4 shadowMatrix, invProj, camWorld; uniform float time, density; uniform vec3 camPos, lightDir; uniform int steps; varying vec2 vUv;
        float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
        void main(){
          float z = texture2D(tDepth, vUv).x;
          vec4 v = invProj * vec4(vUv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0); v /= v.w;
          vec3 wp = (camWorld * v).xyz, ro = camPos;
          vec3 rd = wp - ro; float L = length(rd); rd /= L;
          float maxL = min(L, 110.0);
          float stepL = maxL / float(steps);
          float j = fract(ign(gl_FragCoord.xy) + time * 0.618);
          float acc = 0.0;
          for (int i = 0; i < 40; i++) {
            if (i >= steps) break;
            float t = (float(i) + j) * stepL;
            vec3 p = ro + rd * t;
            vec4 sc = shadowMatrix * vec4(p, 1.0); sc.xyz /= sc.w;
            float lit = 1.0;
            if (sc.x > 0.0 && sc.x < 1.0 && sc.y > 0.0 && sc.y < 1.0 && sc.z < 1.0) lit = step(sc.z - 0.0015, unpackRGBAToDepth(texture2D(shadowMap, sc.xy)));
            // denser haze low to the ground
            float hd = exp(-max(p.y - ro.y + 2.0, 0.0) * 0.05);
            acc += lit * hd * exp(-t * density) * stepL;
          }
          float c = dot(rd, lightDir);
          float g = 0.35, phase = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5) / 12.566;
          float iso = 0.03;
          gl_FragColor = vec4(acc * (phase + iso) * density, 0.0, 0.0, 1.0);
        }`,
    });
    // scalable ambient obscurance (contact shadows + broad occlusion) from the depth buffer
    this.aoMat = new THREE.ShaderMaterial({
      uniforms: { tDepth: { value: this.rt.depthTexture }, invProj: { value: new THREE.Matrix4() }, projY: { value: 1 }, res: { value: new THREE.Vector2(w / 2, h / 2) }, time: U.time },
      vertexShader: vs,
      fragmentShader: `
        uniform sampler2D tDepth; uniform mat4 invProj; uniform float projY, time; uniform vec2 res; varying vec2 vUv;
        vec3 vp(vec2 uv){ float z = texture2D(tDepth, uv).x; vec4 v = invProj * vec4(uv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0); return v.xyz / v.w; }
        float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
        void main(){
          vec3 P = vp(vUv);
          if (-P.z > 250.0) { gl_FragColor = vec4(1.0); return; }
          vec2 px = 1.0 / res;
          vec3 dx = vp(vUv + vec2(px.x, 0.0)) - P, dy = vp(vUv + vec2(0.0, px.y)) - P;
          vec3 dx2 = P - vp(vUv - vec2(px.x, 0.0)), dy2 = P - vp(vUv - vec2(0.0, px.y));
          if (dot(dx2, dx2) < dot(dx, dx)) dx = dx2; if (dot(dy2, dy2) < dot(dy, dy)) dy = dy2;
          vec3 N = normalize(cross(dx, dy)); if (dot(N, P) > 0.0) N = -N;
          float rnd = ign(gl_FragCoord.xy) * 6.2831 + time * 0.0;
          float occ = 0.0, wsum = 0.0;
          for (int i = 0; i < 12; i++) {
            float t = (float(i) + 0.5) / 12.0;
            float R = i < 7 ? 0.45 : 2.2;
            float w = i < 7 ? 1.0 : 0.6;
            float a = t * 6.2831 * 7.0 + rnd;
            float r = R * fract(t * 8.0 + 0.0625 + ign(gl_FragCoord.yx) * 0.5);
            vec2 suv = vUv + vec2(cos(a), sin(a)) * r * projY * 0.5 / -P.z * vec2(res.y / res.x, 1.0);
            vec3 v = vp(suv) - P; float d = length(v);
            occ += w * max(dot(N, v / max(d, 1e-4)) - 0.08, 0.0) * smoothstep(R * 1.6, R * 0.4, d);
            wsum += w;
          }
          float ao = clamp(1.0 - occ / wsum * 2.6, 0.0, 1.0);
          gl_FragColor = vec4(ao, ao, ao, 1.0);
        }`,
    });
    this.compMat = new THREE.ShaderMaterial({
      uniforms: { tColor: { value: this.rt.texture }, tVol: { value: this.vol.texture }, tAO: { value: this.ao.texture }, time: U.time, res: { value: new THREE.Vector2(w, h) },
        binoc: { value: 0 }, lightCol: { value: new THREE.Color() }, aoAmt: { value: 0.72 }, exposure: { value: location.hash.includes('vol') ? 100 : 1.12 }, notebook: { value: 0 }, volGain: { value: 4.0 }, tDepth: { value: this.rt.depthTexture }, camNear: { value: 0.1 }, camFar: { value: 2000 }, focus: { value: 30 }, dofAmt: { value: 1 }, grade: { value: 1 } },
      vertexShader: vs,
      fragmentShader: `
        uniform sampler2D tColor, tVol, tAO; uniform vec3 lightCol; uniform float aoAmt; uniform float time, binoc, exposure, notebook, volGain, camNear, camFar, focus, dofAmt, grade; uniform sampler2D tDepth; uniform vec2 res; varying vec2 vUv;
        float linD(vec2 uv){ float z = texture2D(tDepth, uv).x; return 2.0 * camNear * camFar / (camFar + camNear - (2.0 * z - 1.0) * (camFar - camNear)); }
        vec3 hdr(vec2 uv){ return texture2D(tColor, uv).rgb; }
        vec3 aces(vec3 x){ const float a=2.51,b=0.03,c=2.43,d=0.59,e=0.14; return clamp((x*(a*x+b))/(x*(c*x+d)+e),0.0,1.0); }
        float h12(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
        float volAt(vec2 uv){
          vec2 px = 2.0 / res; float s = 0.0;
          for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) s += texture2D(tVol, uv + vec2(x, y) * px * 1.5).r;
          return s / 9.0;
        }
        float aoAt(vec2 uv){
          vec2 px = 2.0 / res; float s = 0.0;
          for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) s += texture2D(tAO, uv + vec2(x, y) * px).r;
          return s / 9.0;
        }
        void main(){
          vec2 uv = vUv;
          // binocular optics: two overlapping circles, soft edge, chromatic fringe
          float mask = 1.0; vec3 col;
          if (binoc > 0.0) {
            vec2 q = (uv - 0.5) * vec2(res.x / res.y, 1.0);
            float d = min(length(q - vec2(-0.26, 0.0)), length(q - vec2(0.26, 0.0)));
            mask = smoothstep(0.47, 0.43, d);
            vec2 dir = (uv - 0.5) * smoothstep(0.25, 0.46, d) * 0.012;
            col = vec3(texture2D(tColor, uv + dir).r, texture2D(tColor, uv).g, texture2D(tColor, uv - dir).b);
            col = mix(texture2D(tColor, uv).rgb, col, binoc);
            mask = mix(1.0, mask, binoc);
          } else {
            vec2 p1 = 1.0 / res, asp = vec2(res.y / res.x, 1.0), cv = uv - 0.5;
            // lens: faint colour fringing toward the corners
            vec2 ca = cv * dot(cv, cv) * 0.010 * grade;
            vec3 c0 = vec3(texture2D(tColor, uv + ca).r, texture2D(tColor, uv).g, texture2D(tColor, uv - ca).b);
            vec3 nb = texture2D(tColor, uv + vec2(p1.x, 0.0)).rgb + texture2D(tColor, uv - vec2(p1.x, 0.0)).rgb + texture2D(tColor, uv + vec2(0.0, p1.y)).rgb + texture2D(tColor, uv - vec2(0.0, p1.y)).rgb;
            col = max(c0 + (c0 * 4.0 - nb) * 0.22, 0.0);
            // depth of field: sharp at the focus distance, creamy blur far behind it and right in front of the lens
            float dd = linD(uv);
            float coc = dd < 1.4 ? 0.0 : clamp(abs(1.0 - focus / dd), 0.0, 1.0) * 0.0065 * dofAmt;
            if (coc > 0.0006) {
              vec3 acc = vec3(0.0); float ws = 0.0;
              for (int i = 0; i < 16; i++) {
                float a = float(i) * 2.39996, r = sqrt((float(i) + 0.5) / 16.0) * coc;
                vec2 suv = uv + vec2(cos(a), sin(a)) * r * asp;
                vec3 sc = texture2D(tColor, suv).rgb; float sd = linD(suv);
                float w = (sd > dd * 0.8 || sd > focus * 0.9 ? 1.0 : 0.15) * (1.0 + dot(sc, vec3(0.33)) * 0.6);   // bright bokeh, no halos from the near ground
                acc += sc * w; ws += w;
              }
              col = mix(col, acc / ws, smoothstep(0.0006, 0.0022, coc));
            }
          }
          col *= mix(1.0, aoAt(uv), aoAmt);
          col += lightCol * volAt(uv) * volGain;
          if (exposure > 50.0) { gl_FragColor = vec4(vec3(volAt(uv) * 8.0), 1.0); return; }
          col *= exposure;
          // bloom + halation: bright skies and sun-struck leaves glow, warm at the edges like film
          if (binoc < 0.5) {
            vec2 asp = vec2(res.y / res.x, 1.0); vec3 b1 = vec3(0.0), b2 = vec3(0.0);
            for (int i = 0; i < 14; i++) {
              float a = float(i) * 2.39996, f = (float(i) + 0.5) / 14.0, r = sqrt(f);
              vec2 d = vec2(cos(a), sin(a)) * asp;
              b1 += max(hdr(uv + d * r * 0.012) * exposure - 0.95, 0.0);
              b2 += max(hdr(uv + d * r * 0.05) * exposure - 0.8, 0.0);
            }
            col += (b1 * 0.045 + b2 * 0.055) * vec3(1.0, 0.86, 0.68) * grade;
          }
          // gentle shoulder & toe: compress the brightest sun patches, lift the deep shade
          col = col / (1.0 + max(dot(col, vec3(0.333)) - 1.6, 0.0) * 0.35);
          col = aces(col);
          col = col + vec3(0.016, 0.02, 0.026) * (1.0 - col);
          float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
          // colour grade: teal-violet shadows, golden highlights, a touch more punch and saturation
          vec3 gr = col;
          gr = mix(gr, gr * vec3(0.84, 0.98, 1.12) + vec3(0.0, 0.004, 0.014), smoothstep(0.5, 0.0, l) * 0.8);
          gr = mix(gr, gr * vec3(1.22, 1.01, 0.72), smoothstep(0.25, 0.95, l) * 0.9);
          gr = mix(gr, gr * gr * (3.0 - 2.0 * gr), 0.55);                       // gentle S-curve
          float gl = dot(gr, vec3(0.2126, 0.7152, 0.0722));
          gr = mix(vec3(gl), gr, 1.4);                                         // saturation
          col = mix(col, gr, grade);
          vec2 v = uv - 0.5; col *= 1.0 - dot(v, v) * (0.95 + notebook * 0.6) * (0.7 + 0.3 * grade);
          col *= mask;
          col = pow(max(col, 0.0), vec3(1.0 / 2.2));
          float gn = h12(uv * res + fract(time * 13.1)) - 0.5; col += gn * 0.03 * (1.0 - l * 0.6);  // film grain, strongest in the shade
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.quad = new THREE.Mesh(tri, this.volMat); this.quad.frustumCulled = false;
    this.scene = new THREE.Scene(); this.scene.add(this.quad);
  },
  toggleGrade() { const u = this.compMat.uniforms; u.grade.value = u.grade.value ? 0 : 1; toast(u.grade.value ? '<i>Photo look on</i>' : '<i>Photo look off</i>', 1200); },
  resize() {
    const w = innerWidth * renderer.getPixelRatio(), h = innerHeight * renderer.getPixelRatio();
    this.rt.setSize(w, h); this.vol.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); this.ao.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); this.aoMat.uniforms.res.value.set(w / 2, h / 2); this.compMat.uniforms.res.value.set(w, h);
  },
  render() {
    renderer.setRenderTarget(this.rt); renderer.render(scene, camera);
    const sm = sun.shadow.map;
    if (sm) {
      const u = this.volMat.uniforms;
      u.shadowMap.value = sm.texture; u.shadowMatrix.value.copy(sun.shadow.matrix);
      u.lightDir.value.copy(DayNight.lightDir || SUN_DIR); this.compMat.uniforms.lightCol.value.copy(sun.color);
      u.camPos.value.copy(camera.position); u.invProj.value.copy(camera.projectionMatrixInverse); u.camWorld.value.copy(camera.matrixWorld);
      this.quad.material = this.volMat; renderer.setRenderTarget(this.vol); renderer.render(this.scene, this.cam);
    }
    this.aoMat.uniforms.invProj.value.copy(camera.projectionMatrixInverse); this.aoMat.uniforms.projY.value = camera.projectionMatrix.elements[5];
    if (this.compMat.uniforms.aoAmt.value > 0) { this.quad.material = this.aoMat; renderer.setRenderTarget(this.ao); renderer.render(this.scene, this.cam); }
    { // autofocus: find what the lens is pointing at, then ease the focus onto it
      const u = this.compMat.uniforms, o = camera.position, f = new V3(0, 0, -1).applyQuaternion(camera.quaternion); let d = 120;
      for (let t = 2; t < 120; t += t < 20 ? 1.5 : 6) { const q = o.clone().addScaledVector(f, t); if (q.y < height(q.x, q.z) + 0.3) { d = t; break; } }
      for (const t of Combat.targets) if (t.alive && t.state && t.state !== 'dormant') { const c = t.center().sub(o), dist = c.length(); if (dist < 90 && c.normalize().dot(f) > 0.85) d = dist; }   // a boss in view takes the focus
      this.focusD = lerp(this.focusD || 30, d, Math.min(1, (this.dt || 0.016) * 3.5)); u.focus.value = Math.max(4, this.focusD);
      u.camNear.value = camera.near; u.camFar.value = camera.far; u.dofAmt.value = player.binoc > 0.3 ? 0 : u.grade.value;
    }
    this.compMat.uniforms.binoc.value = player.binoc > 0.93 ? 1 : 0;
    this.compMat.uniforms.notebook.value = Notebook.openT;
    this.quad.material = this.compMat; renderer.setRenderTarget(null); renderer.render(this.scene, this.cam);
  },
};
