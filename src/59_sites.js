// ============================================================================
//  GHOST LENS — the places on the ride: Orchard Pond (start), Marrow House (haunted),
//  Hollow Rest (graveyard) and the Deep Hollow (a mountain cave you ride through).
//  Sites are found on dry, gentle ground around the pond, then the rail is routed through them.
// ============================================================================
const Sites = {
  S: {}, win: [], t: 0, mist: [],
  plan() {
    if (this.curve) return this.curve;   // deterministic: boot plans early so trees keep clear of the sites
    const C = POND, rad = Math.PI / 180, pol = (a, d) => new V3(C.x + Math.cos(a * rad) * d, 0, C.z + Math.sin(a * rad) * d);
    const wet = (x, z) => height(x, z) < waterAt(x, z) + 0.7;
    const slope = (x, z, r) => { let m = 0; const h0 = height(x, z); for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) m = Math.max(m, Math.abs(height(x + dx, z + dz) - h0)); return m / r; };
    const okSpot = (x, z, r) => { for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r * 0.7, r * 0.7], [-r * 0.7, -r * 0.7]]) if (wet(x + dx, z + dz)) return false; return slope(x, z, r * 0.6) < 0.22; };
    const find = (a, d, r, avoid) => { const c = []; for (let da = -60; da <= 60; da += 5) for (let dd = -40; dd <= 50; dd += 6) c.push([Math.abs(da) * 1.6 + Math.abs(dd) * 0.8, a + da, d + dd]); c.sort((p, q) => p[0] - q[0]);
      for (const [, aa, dd] of c) { const p = pol(aa, dd); if (okSpot(p.x, p.z, r) && !avoid.some((q) => q.distanceTo(p) < 70)) { p.y = height(p.x, p.z); return p; } } const p = pol(a, d); p.y = height(p.x, p.z); return p; };
    const taken = []; const house = find(85, 125, 15, taken); taken.push(house); const grave = find(190, 135, 20, taken); taken.push(grave); const cave = find(292, 150, 24, taken);
    const ang = (p) => ((Math.atan2(p.z - C.z, p.x - C.x) / rad) + 360) % 360, tan = (p) => { const a = ang(p) * rad; return new V3(-Math.sin(a), 0, Math.cos(a)); };
    this.S = { house: { p: house, t: tan(house), a: ang(house) }, grave: { p: grave, t: tan(grave), a: ang(grave) }, cave: { p: cave, t: tan(cave), a: ang(cave) } };
    const pts = [pol(352, 52), pol(22, 56)], trip = (s, L) => [s.p.clone().addScaledVector(s.t, -L), s.p.clone(), s.p.clone().addScaledVector(s.t, L)];
    const H = this.S.house, G = this.S.grave, K = this.S.cave, mid = (a, b) => pol((a.a + b.a) / 2, 102);
    pts.push(...trip(H, 24), mid(H, G), ...trip(G, 26), mid(G, K), ...trip(K, 36), pol(K.a + 32, 92), pol(K.a + 52, 62));
    for (const p of pts) p.y = 0;
    this.curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal'); this.L = this.curve.getLength();
    for (const k in this.S) { const s = this.S[k]; let bu = 0, bd = 1e9; for (let u = 0; u < 1; u += 0.001) { const q = this.curve.getPointAt(u); const d = Math.hypot(q.x - s.p.x, q.z - s.p.z); if (d < bd) { bd = d; bu = u; } } s.u = bu; const t = this.curve.getTangentAt(bu); t.y = 0; s.t = t.normalize(); }
    this.S.pond = { p: pol(0, 52), u: 0.0, t: new V3(0, 0, 1) };
    return this.curve;
  },
  build() { this.house(); this.grave(); this.cave(); },
  // called before the trees go in: keep the house, the graveyard and the cave hill clear
  clearings() {
    this.plan(); const S = this.S, out = new V3(S.house.p.x - POND.x, 0, S.house.p.z - POND.z).normalize(), hp = S.house.p.clone().addScaledVector(out, 14).addScaledVector(S.house.t, 7);
    CLEARINGS.push({ x: hp.x, z: hp.z, r: 17 }, { x: S.grave.p.x, z: S.grave.p.z, r: 25 }, { x: S.cave.p.x, z: S.cave.p.z, r: 36 });
  },
  // ---------------------------------------------------------------- shared bits
  rock() { if (this._rock) return this._rock; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#6f6c66'; g.fillRect(0, 0, 256, 256); const r = mulberry32(7);
    for (let i = 0; i < 900; i++) { const v = 70 + r() * 70 | 0; g.fillStyle = `rgba(${v},${v - 2},${v - 6},${0.15 + r() * 0.3})`; g.beginPath(); g.ellipse(r() * 256, r() * 256, 2 + r() * 16, 1 + r() * 9, r() * 3, 0, TAU); g.fill(); }
    for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(20,20,22,${0.12 + r() * 0.2})`; g.lineWidth = 1 + r() * 2; g.beginPath(); const x = r() * 256, y = r() * 256; g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 60); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return (this._rock = t); },
  glowTex() { if (this._glow) return this._glow; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(0.4, 'rgba(255,255,255,.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); return (this._glow = t); },
  snag(x, z, h, seed) { const r = mulberry32(seed), g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x2c2723, roughness: 1 }), y = height(x, z);
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.34, h, 7), m); tr.position.y = h / 2; g.add(tr);
    for (let i = 0; i < 5; i++) { const L = 1.2 + r() * 2.2, b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.09, L, 5), m), a = r() * TAU, yy = h * (0.45 + r() * 0.5); b.position.set(Math.cos(a) * L * 0.35, yy + L * 0.3, Math.sin(a) * L * 0.35); b.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9); g.add(b); }
    g.position.set(x, y - 0.2, z); g.rotation.y = r() * TAU; g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(g); addObstacle(x, z, 0.5, h, 'snag'); return g; },
  mistSprites(p, n, spread, col = 0xbfd0e0, op = 0.2) { const mat = new THREE.SpriteMaterial({ map: this.glowTex(), color: col, transparent: true, opacity: op, depthWrite: false, fog: false }); for (let i = 0; i < n; i++) { const s = new THREE.Sprite(mat); const a = Math.random() * TAU, d = Math.random() * spread; s.position.set(p.x + Math.cos(a) * d, height(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d) + 1 + Math.random() * 1.2, p.z + Math.sin(a) * d); s.scale.set(11 + Math.random() * 8, 3.6 + Math.random() * 2, 1); s.userData = { b: s.position.clone(), ph: Math.random() * 6 }; scene.add(s); this.mist.push(s); } },
  // ---------------------------------------------------------------- Marrow House
  house() {
    const S = this.S.house, P = S.p, t = S.t, out = new V3(P.x - POND.x, 0, P.z - POND.z).normalize(), pos = P.clone().addScaledVector(out, 14).addScaledVector(t, 7);
    const yaw = Math.atan2(P.x - pos.x, P.z - pos.z), { g, y } = placeHouse(pos.x, pos.z, yaw, { w: 11, d: 8, floors: 2, fh: 3.1, jetty: 0.4, roof: 'slate', porch: true, chimney: true, shutters: 0x2a2f33, seed: 77 });
    g.traverse((o) => { if (!o.isMesh) return; const m = o.material.clone(); if (m.emissive && m.emissiveIntensity > 0.05 && m.emissive.getHex() !== 0) { m.emissive.setHex(0xffa83a); m.emissiveIntensity = 0.7; this.win.push(m); } else if (m.color) m.color.multiplyScalar(0.46); o.material = m; });
    g.rotation.z = 0.012; S.house = pos; S.y = y; S.front = P;
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.4, d = 10 + (i % 3) * 5; this.snag(pos.x + Math.cos(a) * d - out.x * 6, pos.z + Math.sin(a) * d - out.z * 6, 4 + (i % 4), 100 + i); }
    this.mistSprites(pos, 7, 18, 0xb6c8da, 0.17);
    // a gate and a leaning post at the road
    const gm = new THREE.MeshStandardMaterial({ color: 0x1f2326, roughness: 0.8 }); for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.2, 0.28), gm), x = P.x + out.x * 4 + t.x * s * 2.4, z = P.z + out.z * 4 + t.z * s * 2.4; p.position.set(x, height(x, z) + 1.1, z); scene.add(p); }
    // the lamp in the upstairs window is the first clue
    S.clue = new V3(pos.x - Math.sin(yaw) * 4.2, y + 5.2, pos.z - Math.cos(yaw) * 4.2);
  },
  // ---------------------------------------------------------------- Hollow Rest
  grave() {
    const S = this.S.grave, P = S.p, t = S.t, n = new V3(-t.z, 0, t.x), r = mulberry32(31), stone = new THREE.MeshStandardMaterial({ color: 0x8a8d90, roughness: 0.95, map: this.rock() });
    const sh = new THREE.Shape(); sh.moveTo(-0.45, 0); sh.lineTo(0.45, 0); sh.lineTo(0.45, 1.0); sh.absarc(0, 1.0, 0.45, 0, Math.PI, false); sh.lineTo(-0.45, 0);
    const gg = new THREE.ExtrudeGeometry(sh, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1 }), N = 34, IM = new THREE.InstancedMesh(gg, stone, N), d = new THREE.Object3D(); let k = 0;
    for (let i = 0; i < 6 && k < N; i++) for (let j = -3; j <= 3 && k < N; j++) { if (Math.abs(i * 4.4 - 11 + 2.2) < 3.1 && false) continue; const u = -11 + i * 4.6 + (r() - 0.5) * 1.2, v = j * 4.1 + (r() - 0.5) * 1.5; if (Math.abs(v) < 3.2) continue; const x = P.x + t.x * u + n.x * v, z = P.z + t.z * u + n.z * v; d.position.set(x, height(x, z) - 0.05, z); d.rotation.set((r() - 0.5) * 0.16, Math.atan2(n.x * -Math.sign(v), n.z * -Math.sign(v)) + (r() - 0.5) * 0.3, (r() - 0.5) * 0.2); const s = 0.8 + r() * 0.6; d.scale.set(s, s * (0.8 + r() * 0.5), 1); d.updateMatrix(); IM.setMatrixAt(k++, d.matrix); }
    IM.count = k; IM.castShadow = true; scene.add(IM);
    // crosses + iron fence + lychgates
    const dark = new THREE.MeshStandardMaterial({ color: 0x25282b, roughness: 0.7, metalness: 0.4 }), cb = new THREE.BoxGeometry(0.14, 1.3, 0.14), ch = new THREE.BoxGeometry(0.7, 0.14, 0.14), CI = new THREE.InstancedMesh(cb, stone, 10), CH = new THREE.InstancedMesh(ch, stone, 10);
    for (let i = 0; i < 10; i++) { const u = -10 + r() * 20, v = (r() < 0.5 ? -1 : 1) * (4.5 + r() * 9), x = P.x + t.x * u + n.x * v, z = P.z + t.z * u + n.z * v, y = height(x, z), a = r() * TAU; d.rotation.set((r() - 0.5) * 0.2, a, (r() - 0.5) * 0.2); d.scale.setScalar(0.9 + r() * 0.5); d.position.set(x, y + 0.6, z); d.updateMatrix(); CI.setMatrixAt(i, d.matrix); d.position.set(x, y + 0.95, z); d.updateMatrix(); CH.setMatrixAt(i, d.matrix); }
    scene.add(CI, CH);
    const fence = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az), m = Math.ceil(L / 2.2), dx = (bx - ax) / L, dz = (bz - az) / L; for (let i = 0; i <= m; i++) { const x = ax + dx * i * L / m, z = az + dz * i * L / m, p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.5, 0.1), dark); p.position.set(x, height(x, z) + 0.75, z); scene.add(p); const sp = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 4), dark); sp.position.set(x, height(x, z) + 1.6, z); scene.add(sp); } for (const hh of [0.5, 1.2]) { const mx = (ax + bx) / 2, mz = (az + bz) / 2, rl = new THREE.Mesh(new THREE.BoxGeometry(L, 0.06, 0.06), dark); rl.position.set(mx, (height(ax, az) + height(bx, bz)) / 2 + hh, mz); rl.rotation.y = -Math.atan2(dz, dx); scene.add(rl); } };
    const W = 17, D = 17.5, cr = (a, b) => [P.x + t.x * a + n.x * b, P.z + t.z * a + n.z * b];
    for (const sx of [-1, 1]) { const A = cr(sx * W, -D), B = cr(sx * W, -3), C = cr(sx * W, 3), E = cr(sx * W, D); fence(A[0], A[1], B[0], B[1]); fence(C[0], C[1], E[0], E[1]); }
    for (const sv of [-1, 1]) { const A = cr(-W, sv * D), B = cr(W, sv * D); fence(A[0], A[1], B[0], B[1]); }
    const roofM = new THREE.MeshStandardMaterial({ color: 0x3b2f27, roughness: 0.9 });
    for (const sx of [-1, 1]) { for (const sv of [-1, 1]) { const q = cr(sx * W, sv * 2.4), p = new THREE.Mesh(new THREE.BoxGeometry(0.34, 3.2, 0.34), roofM); p.position.set(q[0], height(q[0], q[1]) + 1.6, q[1]); scene.add(p); } const q = cr(sx * W, 0), rf = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 6.2), roofM); rf.position.set(q[0], height(q[0], q[1]) + 3.35, q[1]); rf.rotation.y = -Math.atan2(t.z, t.x) + Math.PI / 2 + Math.PI / 2 * 0; scene.add(rf); }
    // mausoleum off to one side
    const mq = cr(-4, D * 0.62), ms = new THREE.Group(), mm = new THREE.MeshStandardMaterial({ color: 0x9a9da0, roughness: 0.95, map: this.rock() });
    const body = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.6, 6.2), mm); body.position.y = 1.8; ms.add(body); const ped = new THREE.Mesh(new THREE.CylinderGeometry(3.7, 3.7, 5.4, 3, 1), mm); ped.rotation.set(0, Math.PI / 2, Math.PI / 2); ped.position.set(0, 4.6, 0); ped.scale.set(1, 1, 0.55); ped.rotation.y = 0; ms.add(ped);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.4), new THREE.MeshBasicMaterial({ color: 0x050607 })); door.position.set(0, 1.3, 3.12); ms.add(door);
    ms.position.set(mq[0], height(mq[0], mq[1]) - 0.2, mq[1]); ms.rotation.y = Math.atan2(P.x - mq[0] + t.x * 4, P.z - mq[1] + t.z * 4) * 0 + Math.atan2(-n.x, -n.z); ms.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); scene.add(ms); addObstacle(mq[0], mq[1], 3.6, 8, 'rock');
    for (let i = 0; i < 5; i++) { const a = r() * TAU, dd = 8 + r() * 9; this.snag(P.x + Math.cos(a) * dd, P.z + Math.sin(a) * dd, 4.5 + r() * 3, 300 + i); }
    this.mistSprites(P, 11, 17, 0xaec4d6, 0.2);
    // the clue: one stone that is always a little brighter
    const cq = cr(3, -8.4); S.clue = new V3(cq[0], height(cq[0], cq[1]) + 1.0, cq[1]); S.cq = cq;
    S.glow = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.3, 0.24), new THREE.MeshBasicMaterial({ color: 0xcfeaff, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false })); S.glow.position.copy(S.clue); S.glow.position.y += 0.1; scene.add(S.glow);
  },
  // ---------------------------------------------------------------- the Deep Hollow
  cave() {
    const S = this.S.cave, P = S.p, t = S.t; let fy = -1e9; for (let s = -36; s <= 36; s += 3) fy = Math.max(fy, height(P.x + t.x * s, P.z + t.z * s)); S.floor = fy + 0.15; S.c = P.clone();
    const g = new THREE.Group(); g.position.set(P.x, S.floor, P.z); g.rotation.y = Math.atan2(-t.z, t.x); const rock = this.rock(), r = mulberry32(55);
    const rm = new THREE.MeshStandardMaterial({ color: 0x77736c, roughness: 1, map: rock, emissive: 0x0d131a, emissiveIntensity: 0.6 }), geo = new THREE.SphereGeometry(1, 26, 16), pa = geo.attributes.position;
    for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), n = 1 + 0.12 * Math.sin(x * 5 + z * 3) + 0.08 * Math.sin(y * 7 + x * 2) + 0.06 * Math.sin(z * 9); pa.setXYZ(i, x * n, y * n, z * n); } geo.computeVertexNormals();
    rock.repeat.set(5, 2); const mound = new THREE.Mesh(geo, rm); mound.scale.set(30, 10.5, 17); mound.position.y = -0.6; g.add(mound);
    const tb = new THREE.MeshBasicMaterial({ color: 0x7a8794, map: rock, side: THREE.BackSide, fog: false }), tun = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 46, 18, 1, true), tb); tun.rotation.z = Math.PI / 2; tun.position.y = 1.7; g.add(tun);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(46, 6.2), new THREE.MeshBasicMaterial({ color: 0x4a525c, map: rock, fog: false })); fl.rotation.x = -Math.PI / 2; fl.position.y = 0.04; g.add(fl);
    // boulders framing both mouths
    for (const sx of [-1, 1]) for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI - 0.1, b = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), rm), s = 1.1 + r() * 1.5; b.scale.set(s * 1.1, s, s * 1.2); b.position.set(sx * (22.5 + r() * 2.2), 0.4 + Math.sin(a) * 4.2, Math.cos(a) * 4.6 + (r() - 0.5) * 1.5); b.rotation.set(r() * 3, r() * 3, r() * 3); g.add(b); }
    for (let i = 0; i < 16; i++) { const b = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), rm), s = 1 + r() * 2.4, a = r() * TAU; b.scale.set(s * 1.2, s * 0.8, s); b.position.set(Math.cos(a) * 24, 0.2 + r() * 3, Math.sin(a) * 13); b.rotation.set(r() * 3, r() * 3, r() * 3); g.add(b); }
    // glowing crystals along the walls
    const mk = (c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), cg = new THREE.OctahedronGeometry(0.28, 0), CA = new THREE.InstancedMesh(cg, mk(0x69f0e0), 34), CB = new THREE.InstancedMesh(cg, mk(0xb18cff), 30), d = new THREE.Object3D(); let a1 = 0, b1 = 0;
    for (let i = 0; i < 64; i++) { const x = -20 + r() * 40, ang = -0.5 + r() * 4.1, rr = 3.25, y = 1.7 + Math.sin(ang) * rr, z = Math.cos(ang) * rr; d.position.set(x, y, z); d.lookAt(x, 1.7, 0); d.rotateX(Math.PI / 2); const s = 0.3 + r() * 0.8; d.scale.set(s * 0.6, s * 1.6, s * 0.6); d.updateMatrix(); if (i % 2 === 0 && a1 < 34) CA.setMatrixAt(a1++, d.matrix); else if (b1 < 30) CB.setMatrixAt(b1++, d.matrix); }
    CA.count = a1; CB.count = b1; g.add(CA, CB);
    const gm = new THREE.SpriteMaterial({ map: this.glowTex(), color: 0x69f0e0, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), gm2 = gm.clone(); gm2.color.setHex(0xb18cff);
    for (let i = 0; i < 12; i++) { const s = new THREE.Sprite(i % 2 ? gm : gm2); s.scale.set(5, 5, 1); s.position.set(-18 + i * 3.3, 2.4 + r(), (r() - 0.5) * 5); g.add(s); }
    // the carving: the second clue's wall
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c2 = cv.getContext('2d'); c2.clearRect(0, 0, 256, 256); c2.strokeStyle = '#fff0b8'; c2.lineWidth = 6; c2.lineCap = 'round'; c2.beginPath(); c2.arc(128, 150, 60, 0.2, Math.PI * 2 - 0.2); c2.stroke(); c2.beginPath(); c2.moveTo(128, 90); c2.lineTo(98, 40); c2.lineTo(70, 56); c2.moveTo(98, 40); c2.lineTo(90, 14); c2.moveTo(128, 90); c2.lineTo(158, 40); c2.lineTo(186, 56); c2.moveTo(158, 40); c2.lineTo(166, 14); c2.stroke(); c2.beginPath(); c2.arc(112, 150, 5, 0, TAU); c2.arc(144, 150, 5, 0, TAU); c2.fill();
    const ct = new THREE.CanvasTexture(cv); ct.colorSpace = THREE.SRGBColorSpace; const car = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: ct, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })); car.position.set(5, 2.0, 3.38); car.rotation.y = Math.PI; g.add(car); S.car = car;
    scene.add(g); S.g = g; const cl = new V3(5, 2.0, 3.0).applyMatrix4(g.matrixWorld.clone().identity().makeRotationY(g.rotation.y)); S.clue = new V3(P.x + cl.x, S.floor + 2.0, P.z + cl.z);
    // a ring of obstacles so nothing walks through the hill
    addObstacle(P.x, P.z, 14, 12, 'rock');
  },
  // the rail's height: terrain/water, lifted to the cave floor inside the hill
  railY(p) {
    let y = Math.max(height(p.x, p.z), waterAt(p.x, p.z)); const K = this.S.cave; if (!K || K.floor === undefined) return y;
    const s = Math.abs((p.x - K.c.x) * K.t.x + (p.z - K.c.z) * K.t.z); if (s < 36) y = lerp(y, K.floor, smoothstep(36, 21, s)); return y;
  },
  update(dt) {
    this.t += dt; const t = this.t;
    for (const m of this.win) m.emissiveIntensity = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * 3.1) * Math.sin(t * 7.3 + 1)) * (Math.sin(t * 0.7) > -0.6 ? 1 : 0.1);
    for (const s of this.mist) { const u = s.userData; s.position.x = u.b.x + Math.sin(t * 0.07 + u.ph) * 3; s.position.z = u.b.z + Math.cos(t * 0.06 + u.ph) * 3; }
    const G = this.S.grave; if (G && G.glow) G.glow.material.opacity = 0.1 + 0.08 * Math.sin(t * 1.7);
    // keep grass out of the tunnel: the grass shader's clear zone sits on the cave while the camera is near it
    const K = this.S.cave; if (K && K.c && !Cutscene.active) { const cp = camera.position, near = (cp.x - K.c.x) ** 2 + (cp.z - K.c.z) ** 2 < 4900; U.clear.value.set(K.c.x, K.floor, K.c.z, near ? 26 : 0); }
  },
};
