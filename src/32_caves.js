// ============================================================================
//  Caves: hollow tunnels meshed from a signed-distance field (Surface Nets),
//  clipped to stay under the land, darkening with depth. Glow-worms light the
//  Hollow Hill chamber; crystals glitter in the cave behind the falls.
// ============================================================================
const GLSL_HEIGHT = () => `uniform sampler2D hgTex; float landH(vec2 p){ return texture2D(hgTex, (p + ${HALF.toFixed(1)}) / ${WORLD.toFixed(1)} + 0.5 / ${HG.n.toFixed(1)}).r; }`;
function makeCaves(tex) {
  if (SNAP) return; // both cave systems are far from the pond; their mouths are masked out of the terrain instead (see caveUniforms)
  for (const c of CAVES) {
    const pts = c.segs.flatMap((s) => [s.a, s.b]).concat([c.room.c]);
    const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (const p of pts) { const r = 12; mn[0] = Math.min(mn[0], p.x - r); mn[1] = Math.min(mn[1], p.y - r); mn[2] = Math.min(mn[2], p.z - r); mx[0] = Math.max(mx[0], p.x + r); mx[1] = Math.max(mx[1], p.y + r); mx[2] = Math.max(mx[2], p.z + r); }
    const only = (x, y, z) => { let d = 1e9; for (const s of c.segs) d = smin(d, sdRoundCone(x, y, z, [s.a.x, s.a.y, s.a.z], [s.b.x, s.b.y, s.b.z], s.r, s.r), 2.0); return smin(d, Math.hypot(x - c.room.c.x, (y - c.room.c.y) * 1.5, z - c.room.c.z) - c.room.r, 3.0); };
    const field = (x, y, z) => -(only(x, y, z) + 0.45 * (noise3(x * 0.4, y * 0.4, z * 0.4) - 0.5) + 0.15 * (noise3(x * 1.3, y * 1.3, z * 1.3) - 0.5));
    const e = c.entrance;
    const geo = surfaceNets(field, mn, mx, 0.4, (q, n) => {
      const depth = Math.hypot(q.x - e.x, q.z - e.z);
      const k = lerp(1, 0.12, smoothstep(4, 28, depth));
      const wet = n.y > 0.5 ? 0.75 : 1;
      return [k * wet, k * wet, k * wet * 1.02];
    });
    const mat = stonePatch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.FrontSide }), tex, 0.4, 0.09);
    const base = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, r) => {
      base(sh, r);
      sh.uniforms.hgTex = { value: HG.tex };
      sh.vertexShader = 'varying vec3 vCW;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vCW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = 'varying vec3 vCW;\n' + GLSL_HEIGHT() + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if (vCW.y > landH(vCW.xz) + 0.15) discard;');
    };
    mat.customProgramCacheKey = () => 'cave';
    const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.castShadow = true;
    scene.add(m); c.mesh = m;
    // lights of the deep: glow-worms or crystals
    const rng = mulberry32(c.name.length * 31);
    if (!c.fall) {
      const N = 500, P = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) { const d = randUnit(rng); d.y = Math.abs(d.y) * 0.6 + 0.4; d.normalize(); P.set([c.room.c.x + d.x * c.room.r * 0.9, c.room.c.y + d.y * c.room.r * 0.6, c.room.c.z + d.z * c.room.r * 0.9], i * 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3));
      const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0x7affd8, size: 0.12, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      scene.add(pts);
    } else {
      const cg = new Geo();
      for (let i = 0; i < 26; i++) {
        const d = randUnit(rng); d.y = -Math.abs(d.y) * 0.5;
        const b = c.room.c.clone().add(new V3(d.x * c.room.r * 0.75, -c.room.r * 0.45, d.z * c.room.r * 0.75));
        b.y = c.room.c.y - c.room.r * 0.62;
        for (let k = 0; k < 4; k++) { const dir = new V3(rng() - 0.5, 1.2, rng() - 0.5).normalize(), L = 0.4 + rng() * 1.2; addTube(cg, [b, b.clone().addScaledVector(dir, L * 0.8), b.clone().addScaledVector(dir, L)], [0.12 * L, 0.1 * L, 0.01], 6, 1, 1, null, () => [0.5, 0.85, 1.0]); }
      }
      const cm = new THREE.Mesh(cg.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.1, metalness: 0.2, emissive: 0x2a9fc8, emissiveIntensity: 1.6, transparent: true, opacity: 0.85 }));
      scene.add(cm);
    }
  }
}
// standing inside a cave? returns floor height or null
function caveFloorAt(x, y, z) {
  for (const c of CAVES) {
    if (!c.segs) continue;
    const rm = c.room;
    if (Math.hypot(x - rm.c.x, z - rm.c.z) < rm.r * 0.85 && y < rm.c.y + rm.r * 0.6 && y > rm.c.y - rm.r * 1.2) return rm.c.y - rm.r * 0.62 + 0.25;
    for (const s of c.segs) {
      const ax = s.b.x - s.a.x, az = s.b.z - s.a.z, L2 = ax * ax + az * az;
      const t = clamp(((x - s.a.x) * ax + (z - s.a.z) * az) / L2, 0, 1);
      const px = s.a.x + ax * t, pz = s.a.z + az * t, cy = lerp(s.a.y, s.b.y, t);
      if (Math.hypot(x - px, z - pz) < s.r * 0.8 && y < cy + s.r && y > cy - s.r * 1.8) {
        const floor = cy - s.r * 0.72;
        if (floor < height(x, z) - 0.3) return floor;
      }
    }
  }
  return null;
}
