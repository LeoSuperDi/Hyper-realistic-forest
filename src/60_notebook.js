// ============================================================================
//  The field notebook: a 3D leather journal held up in front of you, with
//  hand-lettered canvas pages, pencil "sketches" made from your binocular view,
//  study drawings rendered from each animal's 3D model, and page turning.
// ============================================================================
const HAND = '"Caveat", "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive';
const PW = 900, PH = 1260, PSC = 1.6; // drawn in 900×1260 units, rasterised at 1.6× for sharp text
const Notebook = {
  data: {}, cookie: { found: false, sketch: null, first: null }, spread: 0, group: null, pages: {}, flipping: null, openT: 0, isOpen: false, studies: {},
  init() {
    for (const k of Object.keys(SPECIES)) this.data[k] = { count: 0, first: null, closest: Infinity, sketch: null };
    this.build();
    this.refresh();
  },
  build() {
    const g = new THREE.Group();
    const W = 0.15, H = 0.21, T = 0.005;
    // pages bow up from the gutter then flatten toward the fore-edge
    const pageY = (x) => T + 0.006 + 0.014 * (x < 0.03 ? Math.sin((x / 0.03) * Math.PI / 2) : 1) * (1 - 0.62 * (x / W));
    this.pageY = pageY; this.W = W;
    // pebbled leather normal map
    const lt = paintTexture(256, 256, (u, v, c) => { const n = pfbm(u, v, 24, 24, 3, 61); const k = 0.85 + 0.3 * pfbm(u, v, 4, 4, 2, 62); c[0] = 92 * k; c[1] = 54 * k; c[2] = 30 * k; return n; }, 4);
    lt.map.repeat.set(2, 2); lt.normalMap.repeat.set(2, 2);
    const leather = new THREE.MeshStandardMaterial({ map: lt.map, normalMap: lt.normalMap, roughness: 0.5, fog: false });
    // stacked page edges
    const ec = document.createElement('canvas'); ec.width = 4; ec.height = 128;
    const ex = ec.getContext('2d');
    for (let y = 0; y < 128; y++) { const k = 205 + (y % 3 === 0 ? -35 : 0) + Math.floor(Math.random() * 14); ex.fillStyle = `rgb(${k},${k - 10},${k - 32})`; ex.fillRect(0, y, 4, 1); }
    const et = new THREE.CanvasTexture(ec); et.colorSpace = THREE.SRGBColorSpace; et.wrapS = et.wrapT = THREE.RepeatWrapping;
    const edge = new THREE.MeshStandardMaterial({ map: et, roughness: 0.9, fog: false });
    for (const s of [-1, 1]) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(W + 0.012, T, H + 0.014), leather); c.position.set(s * (W / 2 + 0.006), T / 2 - 0.0005, 0); g.add(c);
      // page block side walls following the page curve
      const pos = [], uv = [], idx = [];
      const N = 24;
      const wall = (z) => {
        const base = pos.length / 3;
        for (let i = 0; i <= N; i++) {
          const x = (i / N) * (W - 0.002) + 0.001, y = pageY(x);
          pos.push(s * x, T, z, s * x, y, z); uv.push(i / N, 0, i / N, (y - T) / 0.004);
        }
        for (let i = 0; i < N; i++) { const a = base + i * 2; (z > 0) === (s > 0) ? idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) : idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      };
      wall(H / 2 - 0.001); wall(-H / 2 + 0.001);
      const xo = s * (W - 0.001), yo = pageY(W - 0.001), b0 = pos.length / 3;
      pos.push(xo, T, -H / 2, xo, T, H / 2, xo, yo, H / 2, xo, yo, -H / 2); uv.push(0, 0, 1, 0, 1, (yo - T) / 0.004, 0, (yo - T) / 0.004);
      s > 0 ? idx.push(b0, b0 + 2, b0 + 1, b0, b0 + 3, b0 + 2) : idx.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3);
      const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wg.setIndex(idx); wg.computeVertexNormals();
      g.add(new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ map: et, roughness: 0.9, fog: false, side: THREE.DoubleSide })));
    }
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, H + 0.014, 16, 1, true, Math.PI / 2, Math.PI), leather);
    spine.rotation.x = Math.PI / 2; spine.position.y = 0.0; g.add(spine);
    for (const z of [-1, 1]) { const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.012, 8), new THREE.MeshStandardMaterial({ color: 0x8a1c1c, roughness: 0.6, fog: false })); hb.rotation.z = Math.PI / 2; hb.position.set(0, T + 0.004, z * (H / 2 - 0.002)); g.add(hb); }
    const pageGeo = (side) => {
      const geo = new THREE.PlaneGeometry(W, H, 32, 1); geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) { const x = pos.getX(i) + W / 2; pos.setX(i, side * x); pos.setY(i, pageY(x) + 0.0003); }
      if (side < 0) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); geo.index.array.reverse(); }
      geo.computeVertexNormals();
      return geo;
    };
    this.canv = {};
    for (const name of ['L', 'R', 'FL', 'FR']) {
      const c = document.createElement('canvas'); c.width = PW * PSC; c.height = PH * PSC;
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      this.canv[name] = { c, t };
    }
    const pm = (t, side = THREE.FrontSide) => new THREE.MeshBasicMaterial({ map: t, color: 0xece6da, fog: false, side }); // unlit: always readable
    this.pages.L = new THREE.Mesh(pageGeo(-1), pm(this.canv.L.t)); g.add(this.pages.L);
    this.pages.R = new THREE.Mesh(pageGeo(1), pm(this.canv.R.t)); g.add(this.pages.R);
    // flipping leaf: front = old right page, back = new left page
    const flip = new THREE.Group(); flip.visible = false; flip.position.y = T + 0.018; g.add(flip);
    const fg = new THREE.PlaneGeometry(W, H, 16, 1); fg.rotateX(-Math.PI / 2); fg.translate(W / 2, 0, 0);
    this.flipFront = new THREE.Mesh(fg, pm(this.canv.FR.t));
    const bg = fg.clone(); const uv = bg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
    this.flipBack = new THREE.Mesh(bg, pm(this.canv.FL.t, THREE.BackSide));
    flip.add(this.flipFront, this.flipBack); this.flipGroup = flip;
    // hexagonal pencil with ferrule & eraser, tucked against the right page
    const pen = new THREE.Group();
    const pm2 = (c, r = 0.5, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, fog: false });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.0037, 0.0037, 0.14, 6), pm2(0x2f5a3a, 0.4)); pen.add(body);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0037, 0.018, 6), pm2(0xd8b48a, 0.8)); tip.position.y = -0.079; tip.rotation.x = Math.PI; pen.add(tip);
    const lead = new THREE.Mesh(new THREE.ConeGeometry(0.0012, 0.005, 6), pm2(0x222222, 0.3, 0.4)); lead.position.y = -0.0865; lead.rotation.x = Math.PI; pen.add(lead);
    const fer = new THREE.Mesh(new THREE.CylinderGeometry(0.0039, 0.0039, 0.008, 12), pm2(0xb8a060, 0.3, 0.9)); fer.position.y = 0.074; pen.add(fer);
    const er = new THREE.Mesh(new THREE.CylinderGeometry(0.0037, 0.0037, 0.007, 12), pm2(0xc86a6a, 0.8)); er.position.y = 0.0815; pen.add(er);
    pen.rotation.set(Math.PI / 2, 0, -0.14); pen.position.set(W * 0.82, pageY(W * 0.82) + 0.004, 0.0); g.add(pen);
    // silk ribbon draped down the gutter
    const rg = new THREE.PlaneGeometry(0.0065, 0.29, 1, 24); rg.rotateX(-Math.PI / 2);
    const rp = rg.attributes.position;
    for (let i = 0; i < rp.count; i++) { const z = rp.getZ(i), t = (z + 0.145) / 0.29; rp.setX(i, rp.getX(i) + 0.004 + 0.012 * t); rp.setY(i, z < H / 2 ? pageY(0.006 + 0.012 * t) + 0.0006 : pageY(0.01) - (z - H / 2) * 1.6); }
    rg.computeVertexNormals();
    g.add(new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ color: 0x8a1414, roughness: 0.35, side: THREE.DoubleSide, fog: false })));
    g.traverse((o) => { if (o.isMesh) { o.renderOrder = 10; o.castShadow = false; o.receiveShadow = false; } });
    g.visible = false;
    camera.add(g);
    this.group = g;
  },
  // render every animal model to a small image for the "study drawing"
  study(key) { if (this.studies[key]) return this.studies[key]; this._studyKeys = [key]; this.renderStudies(); return this.studies[key]; },
  renderStudies() {
    const rt = new THREE.WebGLRenderTarget(512, 320);
    const sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight(0xffffff, 0x666666, 2.2));
    const dl = new THREE.DirectionalLight(0xffffff, 2.5); dl.position.set(2, 3, 4); sc.add(dl);
    const cam = new THREE.PerspectiveCamera(30, 512 / 320, 0.01, 100);
    const buf = new Uint8Array(512 * 320 * 4);
    for (const key of (this._studyKeys || [])) {
      const { root } = buildAnimal(key);
      root.rotation.y = -Math.PI / 2 - 0.35;
      sc.add(root);
      const box = new THREE.Box3().setFromObject(root), c = box.getCenter(new V3()), sz = box.getSize(new V3());
      const R = Math.max(sz.x, sz.y * 1.4, sz.z) * 0.62;
      cam.position.set(c.x + R * 0.3, c.y + R * 0.35, c.z + R / Math.tan(THREE.MathUtils.degToRad(15)));
      cam.lookAt(c);
      renderer.setRenderTarget(rt); renderer.setClearColor(0xffffff, 0); renderer.clear(); renderer.render(sc, cam);
      renderer.readRenderTargetPixels(rt, 0, 0, 512, 320, buf);
      renderer.setRenderTarget(null);
      sc.remove(root);
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 320;
      const ctx = cv.getContext('2d'), img = ctx.createImageData(512, 320);
      for (let y = 0; y < 320; y++) for (let x = 0; x < 512; x++) {
        const i = ((319 - y) * 512 + x) * 4, o = (y * 512 + x) * 4;
        for (let k = 0; k < 4; k++) img.data[o + k] = buf[i + k];
      }
      ctx.putImageData(img, 0, 0);
      this.studies[key] = { color: cv, sketch: pencilize(cv, true), shadow: silhouette(cv) };
    }
    rt.dispose();
  },
  open() { this.isOpen = true; this.group.visible = true; this.refresh(); },
  close() { this.isOpen = false; },
  spreads() { return 2 + Object.keys(SPECIES).length + (this.cookie.found ? 1 : 0); },
  flip(dir) {
    if (this.flipping) return;
    const n = this.spread + dir;
    if (n < 0 || n >= this.spreads()) return;
    Audio_.page();
    // prepare textures
    if (dir > 0) {
      this.drawPage(this.canv.FR, this.spread, 'R'); this.drawPage(this.canv.FL, n, 'L');
      this.drawPage(this.canv.R, n, 'R'); // revealed underneath
    } else {
      this.drawPage(this.canv.FR, n, 'R'); this.drawPage(this.canv.FL, this.spread, 'L');
      this.drawPage(this.canv.L, n, 'L');
    }
    this.flipping = { dir, t: 0, to: n };
    this.flipGroup.visible = true;
  },
  update(dt) {
    const target = this.isOpen ? 1 : 0;
    this.openT = clamp(this.openT + (target ? dt * 2.5 : -dt * 3), 0, 1);
    const e = this.openT * this.openT * (3 - 2 * this.openT);
    this.group.visible = this.openT > 0.001;
    this.read = lerp(this.read || 0, this.isOpen && player.binocHeld ? 1 : 0, clamp(dt * 6, 0, 1));
    const r = this.read * this.read * (3 - 2 * this.read), tt = performance.now() * 0.001;
    this.group.position.set(lerp(0.012, 0, r) + Math.sin(tt * 0.7) * 0.0015, lerp(-0.095, -0.07, r) - 0.45 * (1 - e) + Math.sin(tt * 1.1) * 0.001, lerp(-0.385, -0.29, r));
    this.group.rotation.set(lerp(0.97, 0.9, r) + 0.6 * (1 - e), lerp(-0.05, 0, r), lerp(0.025, 0, r));
    if (this.flipping) {
      const f = this.flipping;
      f.t = Math.min(1, f.t + dt * 2.4);
      const s = f.t * f.t * (3 - 2 * f.t);
      this.flipGroup.rotation.z = f.dir > 0 ? s * Math.PI : (1 - s) * Math.PI;
      // bend the leaf as it turns
      const pos = this.flipFront.geometry.attributes.position, pb = this.flipBack.geometry.attributes.position;
      const bend = Math.sin(s * Math.PI) * 0.35 * (f.dir > 0 ? 1 : -1);
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = bend * x * x * 2.5;
        pos.setY(i, y); pb.setY(i, y);
      }
      pos.needsUpdate = pb.needsUpdate = true;
      if (f.t >= 1) {
        this.spread = f.to; this.flipping = null; this.flipGroup.visible = false; this.refresh();
      }
    }
  },
  refresh() { this.drawPage(this.canv.L, this.spread, 'L'); this.drawPage(this.canv.R, this.spread, 'R'); },
  record(a, dist) {
    const d = this.data[a.key];
    const first = d.count === 0;
    d.count++; d.closest = Math.min(d.closest, dist);
    if (first) {
      d.first = new Date();
      this.spread = Object.keys(SPECIES).indexOf(a.key) + 2;
      Cutscene.start(a); // the cinematic grabs the sketch at its best moment
      Tutorial.event('drawn'); Guide.progress();
    } else toast(`${SPECIES[a.key].name} · sighting #${d.count} logged`, 2200);
    if (this.isOpen) this.refresh();
  },
  drawPage(slot, spread, side) {
    const ctx = slot.c.getContext('2d');
    ctx.setTransform(PSC, 0, 0, PSC, 0, 0);
    paper(ctx, side);
    const keysArr = Object.keys(SPECIES);
    if (spread === 0) side === 'L' ? this.drawIntro(ctx) : this.drawChecklist(ctx);
    else if (spread === 1) side === 'L' ? this.drawMap(ctx) : this.drawPlaces(ctx);
    else {
      if (spread - 1 > keysArr.length) { side === 'L' ? this.drawCookieLeft(ctx) : this.drawCookieRight(ctx); slot.t.needsUpdate = true; return; }
      const key = keysArr[spread - 2];
      side === 'L' ? this.drawSpeciesLeft(ctx, key) : this.drawSpeciesRight(ctx, key);
    }
    ctx.fillStyle = 'rgba(60,50,40,0.55)'; ctx.font = `34px ${HAND}`; ctx.textAlign = 'center';
    ctx.fillText(`— ${spread * 2 + (side === 'L' ? 1 : 2)} —`, PW / 2, PH - 40); ctx.textAlign = 'left';
    slot.t.needsUpdate = true;
  },
  drawIntro(ctx) {
    if (!Tutorial.finished) {
      ink(ctx, 80, '#2d2418'); ctx.fillText('First things', 110, 185);
      ctx.strokeStyle = 'rgba(90,60,30,0.5)'; ctx.lineWidth = 3; scribbleLine(ctx, 110, 212, 640);
      ink(ctx, 36, '#5a3a20'); ctx.fillText('I woke by the fire on the knoll. Before I go anywhere:', 112, 290);
      Tutorial.steps.forEach((st, i) => {
        const y = 380 + i * 92, done = Tutorial.done[st.k];
        ctx.strokeStyle = '#3a2c1c'; ctx.lineWidth = 3; ctx.strokeRect(112, y - 36, 36, 36);
        if (done) { ctx.strokeStyle = '#1d4a2a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(116, y - 18); ctx.lineTo(128, y - 4); ctx.lineTo(156, y - 46); ctx.stroke(); }
        const [main, hint] = st.text.split('  ');
        ink(ctx, 42, done ? 'rgba(45,36,24,0.45)' : '#2d2418'); ctx.fillText(main, 170, y - 4);
        if (hint) { ink(ctx, 30, done ? 'rgba(90,70,50,0.4)' : '#7a5a3a'); ctx.fillText(hint, 176, y + 34); }
        if (done) { ctx.strokeStyle = 'rgba(45,36,24,0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(168, y - 16); ctx.lineTo(170 + ctx.measureText(main).width * 1.15, y - 18); ctx.stroke(); }
      });
      return;
    }
    ink(ctx, 92, '#2d2418'); ctx.fillText('Field Journal', 110, 190);
    ink(ctx, 46, '#5a3a20'); ctx.fillText('Whisperwood — mixed old forest', 115, 255);
    ctx.strokeStyle = 'rgba(90,60,30,0.5)'; ctx.lineWidth = 3; scribbleLine(ctx, 110, 280, 760);
    ink(ctx, 40, '#2d2418');
    const lines = ['I came to Whisperwood with a pencil', 'and a pair of binoculars.', '', 'Something in these woods keeps', 'calling me deeper in. A little robin', 'seems to know the way.', '', 'Hold still, look through the glasses,', 'and draw whatever I find.', '', '(right mouse: binoculars · C: sneak)'];
    lines.forEach((l, i) => ctx.fillText(l, 115, 370 + i * 56));
    const mins = Math.floor((performance.now() - player.startTime) / 60000);
    ink(ctx, 40, '#5a3a20');
    ctx.fillText(`Walked ${(player.walked / 1000).toFixed(2)} km  ·  ${mins} min in the woods`, 115, 1010);
    const n = Object.values(this.data).filter((x) => x.count > 0).length;
    ctx.fillText(n ? `Creatures drawn: ${n}` : 'Nothing drawn yet.', 115, 1070);
    drawFern(ctx, 650, 1150, 0.8);
  },
  // a sketched map of the valley, revealed only where you have walked
  drawMap(ctx) {
    ink(ctx, 64, '#2d2418'); ctx.fillText('The valley', 100, 150);
    const X0 = 70, Y0 = 200, SZ = 760, N = 190;
    if (!this.mapBase) {
      const img = new ImageData(N, N);
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
        const x = -HALF + (j + 0.5) / N * WORLD, z = -HALF + (i + 0.5) / N * WORLD, h = heightFast(x, z), o = (i * N + j) * 4;
        const shade = clamp(0.75 + (heightFast(x - 3, z - 3) - h) * 0.12, 0.35, 1.15);
        let c = [222, 208, 172];
        const wet = wm(WM.c, WM.cn, x, z, 2), forest = wm(WM.a, WM.n, x, z, 1), al = wm(WM.b, WM.n, x, z, 3);
        if (forest > 0.42) c = [190, 192, 150];
        if (al > 0.5) c = h > 92 ? [238, 236, 228] : [200, 194, 182];
        if (wet > 0.6) c = [150, 176, 182];
        img.data[o] = c[0] * shade; img.data[o + 1] = c[1] * shade; img.data[o + 2] = c[2] * shade; img.data[o + 3] = 255;
      }
      const cv = document.createElement('canvas'); cv.width = cv.height = N; cv.getContext('2d').putImageData(img, 0, 0); this.mapBase = cv;
    }
    // fog of war: reveal around everywhere you have been
    const fog = document.createElement('canvas'); fog.width = fog.height = SZ; const fx = fog.getContext('2d');
    const k = SZ / WORLD;
    const mask = document.createElement('canvas'); mask.width = mask.height = SZ; const mx = mask.getContext('2d');
    for (const key of Discovery.visited) { const [a, b] = key.split(',').map(Number), cx = (a * 25 + 12 + HALF) * k, cy = (b * 25 + 12 + HALF) * k; const g = mx.createRadialGradient(cx, cy, 0, cx, cy, 110 * k); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.6, 'rgba(0,0,0,0.9)'); g.addColorStop(1, 'rgba(0,0,0,0)'); mx.fillStyle = g; mx.fillRect(cx - 110 * k, cy - 110 * k, 220 * k, 220 * k); }
    fx.drawImage(this.mapBase, 0, 0, SZ, SZ);
    fx.globalCompositeOperation = 'destination-in'; fx.drawImage(mask, 0, 0);
    ctx.globalAlpha = 0.9; ctx.drawImage(fog, X0, Y0); ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(60,45,30,0.6)'; ctx.lineWidth = 3; ctx.strokeRect(X0, Y0, SZ, SZ);
    for (const key in SITES) {
      const st = SITES[key]; if (!Discovery.found[key]) continue;
      const px = X0 + (st.x + HALF) * k, py = Y0 + (st.z + HALF) * k;
      ctx.fillStyle = '#7a1e14'; ctx.beginPath(); ctx.arc(px, py, 7, 0, TAU); ctx.fill();
      ink(ctx, 26, '#3a2414'); ctx.fillText(st.name.replace(/^The /, ''), px + 10, py - 8);
    }
    // you are here
    const px = X0 + (player.pos.x + HALF) * k, py = Y0 + (player.pos.z + HALF) * k;
    ctx.save(); ctx.translate(px, py); ctx.rotate(-player.yaw + Math.PI); ctx.fillStyle = '#1d3a6a'; ctx.beginPath(); ctx.moveTo(0, 16); ctx.lineTo(9, -10); ctx.lineTo(0, -4); ctx.lineTo(-9, -10); ctx.closePath(); ctx.fill(); ctx.restore();
    ink(ctx, 30, '#5a3a20'); ctx.fillText(`${DayNight.label()}  ·  ${Discovery.region || ''}`, 100, 1015);
    ctx.fillText('N ↑', 770, 190);
  },
  drawPlaces(ctx) {
    ink(ctx, 64, '#2d2418'); ctx.fillText('Places', 100, 150); scribbleLine(ctx, 100, 175, 460);
    let y = 250;
    for (const key in SITES) {
      const st = SITES[key]; if (key === 'camp') continue;
      if (Discovery.found[key]) { ink(ctx, 38, '#2d2418'); ctx.fillText('· ' + st.name, 110, y); }
      else { ink(ctx, 38, 'rgba(60,50,40,0.3)'); ctx.fillText('·  ·  ·', 110, y); }
      y += 62;
    }
    y += 30; ink(ctx, 44, '#3a2a1a'); ctx.fillText('Carvings', 100, y); y += 56;
    for (const c of Challenges.list) { ink(ctx, 32, c.state === 'done' ? '#1d4a2a' : c.state === 'active' ? '#5a3a20' : 'rgba(60,50,40,0.3)'); ctx.fillText(`${c.state === 'done' ? '✓' : c.state === 'active' ? '◇' : '·'}  ${c.state === 'idle' ? '. . .' : c.name}`, 110, y); y += 44; }
  },
  drawChecklist(ctx) {
    ink(ctx, 64, '#2d2418'); ctx.fillText('Seen so far', 110, 180);
    scribbleLine(ctx, 110, 205, 520);
    const keysL = Object.keys(SPECIES), rows = Math.ceil(keysL.length / 2);
    const n = Object.values(this.data).filter((x) => x.count > 0).length;
    ink(ctx, 36, '#6a5a44'); ctx.fillText(`${n} drawn`, 600, 180);
    keysL.forEach((k, i) => {
      const col = i < rows ? 0 : 1, row = i % rows, x = 96 + col * 390, y = 290 + row * 66, d = this.data[k], sp = SPECIES[k];
      ctx.strokeStyle = '#3a2c1c'; ctx.lineWidth = 2.5; ctx.strokeRect(x, y - 30, 30, 30);
      if (d.count > 0) {
        ctx.strokeStyle = '#1d4a2a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x + 3, y - 14); ctx.lineTo(x + 13, y - 2); ctx.lineTo(x + 36, y - 40); ctx.stroke();
        ink(ctx, 34, '#2d2418'); ctx.fillText(sp.name, x + 44, y - 4);
      } else { ink(ctx, 34, 'rgba(60,50,40,0.3)'); ctx.fillText('·  ·  ·', x + 44, y - 4); }
    });
    if (this.cookie.found) { ink(ctx, 38, '#8a2a2a'); ctx.fillText('♥  Cookie  (secret)', 140, 1170); }
  },
  drawCookieLeft(ctx) {
    const c = this.cookie, st = this.study('cookie');
    if (c.sketch) {
      ctx.save(); ctx.translate(PW / 2, 400); ctx.rotate(0.03);
      ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(-352, -232, 712, 472);
      ctx.drawImage(c.sketch, -360, -240, 720, 470); tape(ctx, -330, -250, -0.4); tape(ctx, 330, -250, 0.4); ctx.restore();
    }
    ctx.drawImage(st.sketch, 150, 740, 600, 375);
    ink(ctx, 60, '#8a2a2a'); ctx.fillText('♥', 120, 1150);
  },
  drawCookieRight(ctx) {
    ink(ctx, 84, '#2d2418'); ctx.fillText('Cookie', 100, 190);
    ink(ctx, 40, '#6a4a2a'); ctx.fillText('Canis lupus familiaris — cockapoo', 104, 245);
    ink(ctx, 38, '#8a6a2a'); ctx.fillText('rarity: one of a kind', 104, 300);
    scribbleLine(ctx, 100, 325, 700);
    let y = 410; ink(ctx, 40, '#2d2418');
    for (const t of ['Not a wild animal at all. Found her behind the strange paw-print stone near the start of the trail, next to her green plush toy in its Santa hat — she never goes anywhere without it.',
      'Curly apricot coat, floppy ears, tail that never stops. Weighs 25 lb — about 11 kg of fluff.', 'Diet: anything, but especially cookies.',
      'Behaviour: follows me everywhere, sits when I stop, barks at nothing in particular.', 'Verdict: very good girl.']) y = wrap(ctx, '– ' + t, 110, y, 690, 52) + 16;
    if (this.cookie.first) { ink(ctx, 34, '#5a3a20'); ctx.fillText(`met ${this.cookie.first.toLocaleDateString()}`, 100, 1130); }
  },
  drawSpeciesLeft(ctx, key) {
    const d = this.data[key], st = d.count > 0 ? this.study(key) : null;
    // taped field sketch
    if (d.sketch) {
      ctx.save(); ctx.translate(PW / 2, 400); ctx.rotate(-0.025);
      ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(-352, -232, 712, 472);
      ctx.drawImage(d.sketch, -360, -240, 720, 470);
      tape(ctx, -330, -250, -0.4); tape(ctx, 330, -250, 0.4);
      ctx.restore();
      ink(ctx, 34, '#5a3a20'); ctx.fillText(`field sketch, ${d.first.toLocaleDateString()} ${d.first.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`, 120, 700);
      ctx.drawImage(st.sketch, 150, 760, 600, 375);
      ink(ctx, 30, '#6a5a44'); ctx.fillText('study', 120, 790);
    } else {

      ink(ctx, 150, 'rgba(60,40,20,0.35)'); ctx.textAlign = 'center'; ctx.fillText('?', PW / 2, 580); ctx.textAlign = 'left';
      ink(ctx, 40, '#6a5a44'); ctx.fillText('Not yet observed.', 120, 900);
      ctx.fillText('Find it with the binoculars.', 120, 955);
    }
  },
  drawSpeciesRight(ctx, key) {
    const sp = SPECIES[key], d = this.data[key], known = d.count > 0;
    ink(ctx, 74, '#2d2418'); ctx.fillText(known ? sp.name : '— unknown —', 100, 180);
    ink(ctx, 42, '#6a4a2a'); ctx.fillText(known ? sp.latin : '', 104, 235);
    ink(ctx, 38, '#8a6a2a'); ctx.fillText('rarity ' + '★'.repeat(sp.rarity) + '☆'.repeat(5 - sp.rarity), 104, 295);
    scribbleLine(ctx, 100, 320, 700);
    let y = 400;
    const para = (title, text) => { ink(ctx, 44, '#3a2a1a'); ctx.fillText(title, 100, y); y += 56; ink(ctx, 38, '#2d2418'); y = wrap(ctx, known ? text : '…', 120, y, 680, 50) + 26; };
    para('Habitat', sp.habitat);
    para('Diet', sp.diet);
    ink(ctx, 44, '#3a2a1a'); ctx.fillText('Notes', 100, y); y += 56; ink(ctx, 38, '#2d2418');
    for (const n of sp.notes) { if (!known) break; y = wrap(ctx, '– ' + n, 120, y, 680, 50) + 10; }
    if (known) {
      ink(ctx, 40, '#5a3a20');
      ctx.fillText(`Sightings: ${d.count}     closest: ${d.closest.toFixed(0)} m`, 100, 1130);
    }
  },
};

function paper(ctx, side) {
  ctx.fillStyle = '#efe5cc'; ctx.fillRect(0, 0, PW, PH);
  const g = ctx.createRadialGradient(PW / 2, PH / 2, 200, PW / 2, PH / 2, 900);
  g.addColorStop(0, 'rgba(255,250,235,0.25)'); g.addColorStop(1, 'rgba(120,90,50,0.22)'); ctx.fillStyle = g; ctx.fillRect(0, 0, PW, PH);
  // gutter shadow
  const gx = side === 'L' ? PW : 0, gg = ctx.createLinearGradient(gx, 0, side === 'L' ? PW - 120 : 120, 0);
  gg.addColorStop(0, 'rgba(60,40,20,0.35)'); gg.addColorStop(1, 'rgba(60,40,20,0)'); ctx.fillStyle = gg; ctx.fillRect(0, 0, PW, PH);
  const rng = mulberry32(side === 'L' ? 3 : 4);
  ctx.strokeStyle = 'rgba(120,100,70,0.08)'; ctx.lineWidth = 1;
  for (let i = 0; i < 500; i++) { const x = rng() * PW, y = rng() * PH, a = rng() * TAU, l = 4 + rng() * 14; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(90,120,160,0.16)';
  for (let y = 150; y < PH - 80; y += 50) { ctx.beginPath(); ctx.moveTo(60, y + 0.5); ctx.lineTo(PW - 60, y + 0.5); ctx.stroke(); }
}
function ink(ctx, size, col) { ctx.font = `600 ${Math.round(size * 1.06)}px ${HAND}`; ctx.fillStyle = col; }
function wrap(ctx, text, x, y, w, lh) {
  let line = '';
  for (const word of text.split(' ')) {
    const t = line ? line + ' ' + word : word;
    if (ctx.measureText(t).width > w && line) { ctx.fillText(line, x, y); line = word; y += lh; } else line = t;
  }
  ctx.fillText(line, x, y); return y + lh;
}
function scribbleLine(ctx, x0, y, x1) {
  ctx.beginPath(); ctx.moveTo(x0, y);
  for (let x = x0; x < x1; x += 20) ctx.lineTo(x, y + Math.sin(x * 0.07) * 1.5);
  ctx.stroke();
}
function tape(ctx, x, y, a) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.fillStyle = 'rgba(235,225,190,0.75)'; ctx.fillRect(-60, -18, 120, 36);
  ctx.restore();
}
function drawFern(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.strokeStyle = 'rgba(60,70,40,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(30, -150, 120, -280); ctx.stroke();
  for (let i = 1; i < 16; i++) { const t = i / 16, px = 120 * t * t + 30 * t * (1 - t) * 2, py = -280 * t; const l = 70 * (1 - t) + 10; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - l, py - l * 0.3); ctx.moveTo(px, py); ctx.lineTo(px + l * 0.8, py + l * 0.2); ctx.stroke(); }
  ctx.restore();
}
// Turn an RGB image into a graphite pencil drawing (luma + Sobel edges + hatching)
function pencilize(src, transparentBg = false) {
  const w = src.width, h = src.height, cx = src.getContext('2d');
  const d = cx.getImageData(0, 0, w, h).data;
  const L = new Float32Array(w * h), A = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) { L[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255; A[i] = d[i * 4 + 3] / 255; }
  const out = document.createElement('canvas'); out.width = w; out.height = h;
  const oc = out.getContext('2d'), img = oc.createImageData(w, h);
  const rng = mulberry32(1);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    const gx = L[i + 1 - w] + 2 * L[i + 1] + L[i + 1 + w] - L[i - 1 - w] - 2 * L[i - 1] - L[i - 1 + w];
    const gy = L[i + w - 1] + 2 * L[i + w] + L[i + w + 1] - L[i - w - 1] - 2 * L[i - w] - L[i - w + 1];
    const ga = Math.abs(A[i + 1] - A[i - 1]) + Math.abs(A[i + w] - A[i - w]);
    const edge = clamp(Math.hypot(gx, gy) * 2.2 + ga * 1.5, 0, 1);
    const tone = Math.pow(L[i], 0.8);
    const hatch = ((x + y) % 7 < 1.2 ? 1 : 0) * smoothstep(0.55, 0.15, tone) + ((x - y + 700) % 9 < 1.2 ? 1 : 0) * smoothstep(0.3, 0.05, tone);
    let g = 1 - clamp(edge * 0.9 + (1 - tone) * 0.35 + hatch * 0.35 + (rng() - 0.5) * 0.06, 0, 1);
    const o = i * 4;
    img.data[o] = 40 + 200 * g; img.data[o + 1] = 34 + 196 * g; img.data[o + 2] = 28 + 180 * g;
    img.data[o + 3] = transparentBg ? 255 * clamp(A[i] * 1.2 + edge, 0, 1) * (1 - g * 0.6) + 0 : 255;
  }
  oc.putImageData(img, 0, 0);
  return out;
}
function silhouette(src) {
  const w = src.width, h = src.height, d = src.getContext('2d').getImageData(0, 0, w, h);
  for (let i = 0; i < w * h; i++) { d.data[i * 4] = 70; d.data[i * 4 + 1] = 55; d.data[i * 4 + 2] = 40; d.data[i * 4 + 3] *= 0.7; }
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(d, 0, 0); return c;
}
// grab what the binoculars see right now (called straight after a frame is drawn)
let pendingCapture = null;
function captureSketch() {
  const src = renderer.domElement, w = src.width, h = src.height;
  const cw = Math.min(w, h) * 0.9, c = document.createElement('canvas'); c.width = 640; c.height = 420;
  c.getContext('2d').drawImage(src, (w - cw * 1.52) / 2, (h - cw) / 2, cw * 1.52, cw, 0, 0, 640, 420);
  return pencilize(c);
}
