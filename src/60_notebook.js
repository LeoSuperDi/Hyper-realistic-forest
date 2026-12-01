// ============================================================================
//  The field notebook: a 3D leather journal held up in front of you, with
//  hand-lettered canvas pages, pencil "sketches" made from your binocular view,
//  study drawings rendered from each animal's 3D model, and page turning.
// ============================================================================
const HAND = '"Caveat", "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive';
const PW = 900, PH = 1260;
const Notebook = {
  data: {}, spread: 0, group: null, pages: {}, flipping: null, openT: 0, isOpen: false, studies: {},
  init() {
    for (const k of Object.keys(SPECIES)) this.data[k] = { count: 0, first: null, closest: Infinity, sketch: null };
    this.build();
    this.renderStudies();
    this.refresh();
  },
  build() {
    const g = new THREE.Group();
    const W = 0.15, H = 0.21;
    const leather = new THREE.MeshStandardMaterial({ color: 0x4a2a16, roughness: 0.55, fog: false });
    const edge = new THREE.MeshStandardMaterial({ color: 0xd9cfb4, roughness: 0.9, fog: false });
    for (const s of [-1, 1]) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(W + 0.008, 0.003, H + 0.012), leather); c.position.set(s * (W / 2 + 0.004), -0.0015, 0); g.add(c);
      const b = new THREE.Mesh(new THREE.BoxGeometry(W - 0.002, 0.01, H - 0.002), edge); b.position.set(s * (W / 2 + 0.001), 0.005, 0); g.add(b);
    }
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, H + 0.012, 12, 1, true), leather); spine.rotation.x = Math.PI / 2; spine.position.y = -0.004; g.add(spine);
    const pageGeo = (side) => {
      const geo = new THREE.PlaneGeometry(W, H, 24, 1); geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i) + W / 2; // 0..W from spine
        pos.setX(i, side * x); pos.setY(i, 0.0105 + 0.007 * Math.pow(1 - x / W, 3));
      }
      if (side < 0) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); geo.index.array.reverse(); }
      geo.computeVertexNormals();
      return geo;
    };
    this.canv = {};
    for (const name of ['L', 'R', 'FL', 'FR']) {
      const c = document.createElement('canvas'); c.width = PW; c.height = PH;
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      this.canv[name] = { c, t };
    }
    const pm = (t) => new THREE.MeshBasicMaterial({ map: t, fog: false, color: 0xe6e2da });
    this.pages.L = new THREE.Mesh(pageGeo(-1), pm(this.canv.L.t)); g.add(this.pages.L);
    this.pages.R = new THREE.Mesh(pageGeo(1), pm(this.canv.R.t)); g.add(this.pages.R);
    // flipping leaf: front = old right page, back = new left page
    const flip = new THREE.Group(); flip.visible = false; g.add(flip);
    const fg = new THREE.PlaneGeometry(W, H, 16, 1); fg.rotateX(-Math.PI / 2); fg.translate(W / 2, 0.0112, 0);
    this.flipFront = new THREE.Mesh(fg, pm(this.canv.FR.t));
    const bg = fg.clone(); const uv = bg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
    this.flipBack = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ map: this.canv.FL.t, fog: false, color: 0xe6e2da, side: THREE.BackSide }));
    flip.add(this.flipFront, this.flipBack); this.flipGroup = flip;
    // pencil & ribbon
    const pencil = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, 0.15, 6), new THREE.MeshStandardMaterial({ color: 0xd8941a, roughness: 0.45, fog: false }));
    pencil.rotation.set(Math.PI / 2, 0, 0.12); pencil.position.set(W + 0.016, 0.004, 0.0); g.add(pencil);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0038, 0.02, 6), new THREE.MeshStandardMaterial({ color: 0xd8b48a, roughness: 0.8, fog: false }));
    tip.rotation.set(-Math.PI / 2, 0, 0); tip.position.set(W + 0.016 - 0.0089, 0.004, -0.085); g.add(tip);
    const rib = new THREE.Mesh(new THREE.PlaneGeometry(0.007, 0.26), new THREE.MeshStandardMaterial({ color: 0x7a1010, roughness: 0.5, side: THREE.DoubleSide, fog: false }));
    rib.rotation.x = -Math.PI / 2 + 0.05; rib.position.set(0.004, 0.0185, 0.03); g.add(rib);
    g.traverse((o) => { if (o.isMesh) o.renderOrder = 10; });
    g.visible = false;
    camera.add(g);
    this.group = g;
    const lamp = new THREE.PointLight(0xfff0dd, 0.25, 1.2); lamp.position.set(0, 0.25, 0.25); g.add(lamp);
  },
  // render every animal model to a small image for the "study drawing"
  renderStudies() {
    const rt = new THREE.WebGLRenderTarget(512, 320);
    const sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight(0xffffff, 0x666666, 2.2));
    const dl = new THREE.DirectionalLight(0xffffff, 2.5); dl.position.set(2, 3, 4); sc.add(dl);
    const cam = new THREE.PerspectiveCamera(30, 512 / 320, 0.01, 100);
    const buf = new Uint8Array(512 * 320 * 4);
    for (const key of Object.keys(SPECIES)) {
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
  spreads() { return 1 + Object.keys(SPECIES).length; },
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
    this.group.position.set(0, -0.06 - 0.4 * (1 - e), -0.34);
    this.group.rotation.set(0.95 + 0.6 * (1 - e), 0, 0);
    if (this.flipping) {
      const f = this.flipping;
      f.t = Math.min(1, f.t + dt * 2.4);
      const s = f.t * f.t * (3 - 2 * f.t);
      this.flipGroup.rotation.z = f.dir > 0 ? s * Math.PI : (1 - s) * Math.PI;
      // bend the leaf as it turns
      const pos = this.flipFront.geometry.attributes.position, pb = this.flipBack.geometry.attributes.position;
      const bend = Math.sin(s * Math.PI) * 0.35 * (f.dir > 0 ? 1 : -1);
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = 0.0112 + bend * x * x * 2.5;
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
      pendingCapture = a.key; // grabbed right after this frame renders
      const n = Object.values(this.data).filter((x) => x.count > 0).length;
      toast(`<b>New species spotted — ${SPECIES[a.key].name}</b><br><i>${SPECIES[a.key].latin}</i> · sketched into your notebook <span class="k">N</span><br>${n} / ${Object.keys(SPECIES).length} species`, 5500);
      Audio_.scribble();
      this.spread = Object.keys(SPECIES).indexOf(a.key) + 1;
    } else toast(`${SPECIES[a.key].name} · sighting #${d.count} logged`, 2200);
    $('tally').textContent = `${Object.values(this.data).filter((x) => x.count > 0).length} / ${Object.keys(SPECIES).length} species`;
    if (this.isOpen) this.refresh();
  },
  drawPage(slot, spread, side) {
    const ctx = slot.c.getContext('2d');
    paper(ctx, side);
    const keysArr = Object.keys(SPECIES);
    if (spread === 0) side === 'L' ? this.drawIntro(ctx) : this.drawChecklist(ctx);
    else {
      const key = keysArr[spread - 1];
      side === 'L' ? this.drawSpeciesLeft(ctx, key) : this.drawSpeciesRight(ctx, key);
    }
    ctx.fillStyle = 'rgba(60,50,40,0.55)'; ctx.font = `34px ${HAND}`; ctx.textAlign = 'center';
    ctx.fillText(`— ${spread * 2 + (side === 'L' ? 1 : 2)} —`, PW / 2, PH - 40); ctx.textAlign = 'left';
    slot.t.needsUpdate = true;
  },
  drawIntro(ctx) {
    ink(ctx, 92, '#2d2418'); ctx.fillText('Field Journal', 110, 190);
    ink(ctx, 46, '#5a3a20'); ctx.fillText('Whisperwood — mixed old forest', 115, 255);
    ctx.strokeStyle = 'rgba(90,60,30,0.5)'; ctx.lineWidth = 3; scribbleLine(ctx, 110, 280, 760);
    ink(ctx, 40, '#2d2418');
    const lines = ['Walk softly. Crouch (C) to sneak —', 'animals hear you running long before', 'you see them.', '', 'Raise the binoculars (right mouse / F),', 'hold an animal in the circle until it', 'is identified. Each new species is', 'sketched on its own page.', '', 'Scroll to zoom.  Turn pages: A / D.'];
    lines.forEach((l, i) => ctx.fillText(l, 115, 370 + i * 56));
    const mins = Math.floor((performance.now() - player.startTime) / 60000);
    ink(ctx, 40, '#5a3a20');
    ctx.fillText(`Walked ${(player.walked / 1000).toFixed(2)} km  ·  ${mins} min in the woods`, 115, 1010);
    const n = Object.values(this.data).filter((x) => x.count > 0).length;
    ctx.fillText(`Species recorded: ${n} of ${Object.keys(SPECIES).length}`, 115, 1070);
    drawFern(ctx, 650, 1150, 0.8);
  },
  drawChecklist(ctx) {
    ink(ctx, 64, '#2d2418'); ctx.fillText('Species list', 110, 180);
    scribbleLine(ctx, 110, 205, 520);
    Object.keys(SPECIES).forEach((k, i) => {
      const y = 300 + i * 84, d = this.data[k], sp = SPECIES[k];
      ctx.strokeStyle = '#3a2c1c'; ctx.lineWidth = 3; ctx.strokeRect(112, y - 38, 40, 40);
      if (d.count > 0) {
        ctx.strokeStyle = '#1d4a2a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(116, y - 18); ctx.lineTo(130, y - 2); ctx.lineTo(160, y - 50); ctx.stroke();
        ink(ctx, 46, '#2d2418'); ctx.fillText(sp.name, 180, y);
        ink(ctx, 34, '#6a5a44'); ctx.fillText(`×${d.count}`, 690, y);
      } else { ink(ctx, 46, 'rgba(60,50,40,0.35)'); ctx.fillText('? ? ?   ' + '★'.repeat(sp.rarity), 180, y); }
    });
  },
  drawSpeciesLeft(ctx, key) {
    const d = this.data[key], st = this.studies[key];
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
      ctx.globalAlpha = 0.5; ctx.drawImage(st.shadow, 90, 300, 720, 450); ctx.globalAlpha = 1;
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
function ink(ctx, size, col) { ctx.font = `${size}px ${HAND}`; ctx.fillStyle = col; }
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
