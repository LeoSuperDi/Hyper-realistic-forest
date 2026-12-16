// ============================================================================
//  Procedural textures: bark (3 species), leaf-litter ground, foliage atlas,
//  water ripples. Height fields are turned into tangent-space normal maps.
// ============================================================================
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

function heightToNormal(hgt, w, h, strength) {
  const out = new Uint8Array(w * h * 4);
  // wrapped row / column offsets once, instead of a modulo per tap
  const xm = new Int32Array(w), xp = new Int32Array(w), rm = new Int32Array(h), r0 = new Int32Array(h), rp = new Int32Array(h);
  for (let x = 0; x < w; x++) { xm[x] = (x - 1 + w) % w; xp[x] = (x + 1) % w; }
  for (let y = 0; y < h; y++) { rm[y] = ((y - 1 + h) % h) * w; r0[y] = y * w; rp[y] = ((y + 1 + h) % h) * w; }
  for (let y = 0; y < h; y++) {
    const a = rm[y], b = r0[y], c = rp[y];
    for (let x = 0; x < w; x++) {
      const l = xm[x], r = xp[x];
      const dx = (hgt[r + a] + 2 * hgt[r + b] + hgt[r + c]) - (hgt[l + a] + 2 * hgt[l + b] + hgt[l + c]);
      const dy = (hgt[l + c] + 2 * hgt[x + c] + hgt[r + c]) - (hgt[l + a] + 2 * hgt[x + a] + hgt[r + a]);
      let nx = -dx * strength, ny = dy * strength, nz = 1;
      const len = Math.hypot(nx, ny, nz); nx /= len; ny /= len; nz /= len;
      const i = ((h - 1 - y) * w + x) * 4; // flip rows: canvas top -> v = 1
      out[i] = (nx * 0.5 + 0.5) * 255; out[i + 1] = (ny * 0.5 + 0.5) * 255; out[i + 2] = (nz * 0.5 + 0.5) * 255; out[i + 3] = 255;
    }
  }
  return dataTex(out, w, h, false);
}
function dataTex(arr, w, h, srgb) {
  const t = new THREE.DataTexture(arr, w, h, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  t.onUpdate = () => { t.onUpdate = null; t.image.data = null; }; // pixels live on the GPU now: free the CPU copy
  return t;
}
// per-pixel painter -> {map, normalMap}
function paintTexture(w, h, fn, normalStrength = 2.0, withHeight = false) {
  const col = new Uint8Array(w * h * 4), hgt = new Float32Array(w * h);
  const c = [0, 0, 0];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const hv = fn(x / w, y / h, c);
    hgt[y * w + x] = hv;
    const i = ((h - 1 - y) * w + x) * 4;
    col[i] = clamp(c[0], 0, 255); col[i + 1] = clamp(c[1], 0, 255); col[i + 2] = clamp(c[2], 0, 255); col[i + 3] = 255;
  }
  let height = null; // only the rock shader reads a height map
  if (withHeight) {
    const hb = new Uint8Array(w * h * 4);
    let mn = 1e9, mx = -1e9; for (const v of hgt) { mn = Math.min(mn, v); mx = Math.max(mx, v); }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((h - 1 - y) * w + x) * 4, v = (hgt[y * w + x] - mn) / (mx - mn || 1) * 255; hb[i] = hb[i + 1] = hb[i + 2] = v; hb[i + 3] = 255; }
    height = dataTex(hb, w, h, false);
  }
  return { map: dataTex(col, w, h, true), normalMap: heightToNormal(hgt, w, h, normalStrength), height };
}

// ---------------------------------------------------------------- bark
function barkOak() {
  return paintTexture(256, 512, (u, v, c) => {
    const n1 = pfbm(u, v, 9, 3, 5, 1);
    const n2 = pfbm(u, v, 36, 18, 4, 2);
    const crack = smoothstep(0.0, 0.11, Math.abs(n1 - 0.5) + (n2 - 0.5) * 0.06);
    const plate = 0.35 + 0.65 * crack;
    const tone = 0.75 + 0.5 * n2;
    let r = 92 * tone, g = 80 * tone, b = 68 * tone;
    const moss = smoothstep(0.58, 0.72, pfbm(u, v, 3, 2, 3, 3)) * (0.4 + 0.6 * (1 - crack));
    r = lerp(r, 58, moss); g = lerp(g, 74, moss); b = lerp(b, 26, moss);
    const lich = smoothstep(0.7, 0.78, pfbm(u, v, 14, 7, 3, 4));
    r = lerp(r, 150, lich * 0.6); g = lerp(g, 155, lich * 0.6); b = lerp(b, 128, lich * 0.6);
    c[0] = r * plate; c[1] = g * plate; c[2] = b * plate;
    return crack * 0.8 + n2 * 0.4;
  }, 3.0);
}
function barkBirch() {
  return paintTexture(256, 512, (u, v, c) => {
    const n = pfbm(u, v, 4, 6, 4, 5);
    const len = pfbm(u, v, 3, 70, 3, 6);
    const lent = smoothstep(0.66, 0.72, len) * smoothstep(0.35, 0.6, pfbm(u, v, 10, 10, 2, 7));
    const patch = smoothstep(0.62, 0.7, pfbm(u, v, 5, 3, 4, 8));
    let k = 215 + 30 * (n - 0.5);
    let r = k, g = k * 0.985, b = k * 0.93;
    const peel = smoothstep(0.55, 0.6, pfbm(u, v, 6, 30, 3, 9)) * 0.25;
    r = lerp(r, 200, peel); g = lerp(g, 170, peel); b = lerp(b, 140, peel);
    const dark = Math.max(lent, patch);
    c[0] = lerp(r, 34, dark); c[1] = lerp(g, 31, dark); c[2] = lerp(b, 30, dark);
    return n * 0.3 - lent * 0.6 - patch * 0.8;
  }, 2.0);
}
function barkPine() {
  return paintTexture(256, 512, (u, v, c) => {
    const n1 = pfbm(u, v, 6, 3, 4, 11);
    const n2 = pfbm(u, v, 14, 9, 3, 12);
    const n3 = pfbm(u, v, 40, 30, 3, 13);
    const crack = smoothstep(0.0, 0.07, Math.abs(n1 - 0.5)) * smoothstep(0.0, 0.05, Math.abs(n2 - 0.5));
    const plateTone = pfbm(u, v, 6, 3, 2, 14);
    let r = lerp(120, 165, plateTone) * (0.8 + 0.4 * n3), g = lerp(66, 96, plateTone) * (0.8 + 0.4 * n3), b = lerp(44, 62, plateTone) * (0.85 + 0.3 * n3);
    const grey = smoothstep(0.55, 0.75, n3);
    r = lerp(r, 110, grey * 0.5); g = lerp(g, 100, grey * 0.5); b = lerp(b, 92, grey * 0.5);
    const k = 0.25 + 0.75 * crack;
    c[0] = r * k; c[1] = g * k; c[2] = b * k;
    return crack + n3 * 0.35;
  }, 3.0);
}

// ---------------------------------------------------------------- leaf-litter ground
function groundLitter(S = 1024) {
  const cv = canvas(S, S), ctx = cv.getContext('2d');
  const hc = canvas(S, S), hx = hc.getContext('2d');
  const rng = mulberry32(42);
  // soil base
  const img = ctx.createImageData(S, S), himg = hx.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const n = pfbm(x / S, y / S, 16, 16, 4, 21), m = pfbm(x / S, y / S, 64, 64, 2, 22);
    const i = (y * S + x) * 4, k = 0.75 + 0.5 * n + 0.12 * (m - 0.5);
    img.data[i] = 58 * k; img.data[i + 1] = 46 * k; img.data[i + 2] = 30 * k; img.data[i + 3] = 255;
    himg.data[i] = himg.data[i + 1] = himg.data[i + 2] = 30 * n; himg.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0); hx.putImageData(himg, 0, 0);
  const wrapDraw = (x, y, r, draw) => {
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
      if (x + dx < -r || x + dx > S + r || y + dy < -r || y + dy > S + r) continue;
      draw(x + dx, y + dy);
    }
  };
  const leafShape = (c, L, W, lobed) => {
    c.beginPath(); c.moveTo(0, 0);
    if (lobed) {
      const n = 4;
      for (let i = 1; i <= n; i++) { const t = i / (n + 1); const w = W * Math.sin(Math.PI * t) * 1.1; c.quadraticCurveTo(w * 1.25, L * (t - 0.08), w * 0.75, L * t); }
      c.quadraticCurveTo(W * 0.3, L * 0.95, 0, L);
      for (let i = n; i >= 1; i--) { const t = i / (n + 1); const w = W * Math.sin(Math.PI * t) * 1.1; c.quadraticCurveTo(-w * 0.75, L * (t + 0.08), -w * 1.25, L * (t - 0.08)); }
      c.quadraticCurveTo(-W * 0.3, L * 0.05, 0, 0);
    } else {
      c.bezierCurveTo(W, L * 0.2, W * 0.9, L * 0.75, 0, L);
      c.bezierCurveTo(-W * 0.9, L * 0.75, -W, L * 0.2, 0, 0);
    }
    c.closePath();
  };
  const N = 2600;
  for (let i = 0; i < N; i++) {
    const x = rng() * S, y = rng() * S, rot = rng() * TAU;
    const L = 16 + rng() * 26, W = L * (0.28 + rng() * 0.2), lobed = rng() < 0.35;
    const hue = 26 + rng() * 26, sat = 16 + rng() * 22, lig = 19 + rng() * 15 + (rng() < 0.06 ? 8 : 0);
    const curl = 0.7 + rng() * 0.3;
    const hv = 70 + (i / N) * 120;
    wrapDraw(x, y, L, (px, py) => {
      for (const [c, isH] of [[ctx, false], [hx, true]]) {
        c.save(); c.translate(px, py); c.rotate(rot); c.scale(curl, 1);
        if (!isH) {
          c.fillStyle = 'rgba(20,14,6,0.14)'; c.save(); c.translate(1, 1.5); leafShape(c, L, W, lobed); c.fill(); c.restore();
          const g = c.createLinearGradient(-W, 0, W, L);
          g.addColorStop(0, `hsl(${hue},${sat}%,${lig * 0.8}%)`); g.addColorStop(1, `hsl(${hue + 6},${sat}%,${lig * 1.15}%)`);
          c.fillStyle = g; leafShape(c, L, W, lobed); c.fill();
          c.strokeStyle = `hsla(${hue},${sat}%,${lig * 0.8}%,0.4)`; c.lineWidth = 0.8;
          c.beginPath(); c.moveTo(0, -3); c.lineTo(0, L * 0.92); c.stroke();
          c.lineWidth = 0.4; c.strokeStyle = `hsla(${hue},${sat}%,${lig * 0.85}%,0.25)`;
          for (let k = 1; k < 5; k++) { const t = k / 5; c.beginPath(); c.moveTo(0, L * t); c.lineTo(W * 0.6, L * (t + 0.1)); c.moveTo(0, L * t); c.lineTo(-W * 0.6, L * (t + 0.1)); c.stroke(); }
        } else {
          c.fillStyle = `rgb(${hv},${hv},${hv})`; leafShape(c, L, W, lobed); c.fill();
          c.fillStyle = `rgba(255,255,255,0.15)`; c.beginPath(); c.ellipse(0, L * 0.5, W * 0.4, L * 0.35, 0, 0, TAU); c.fill();
        }
        c.restore();
      }
    });
    if (i % 9 === 0) { // twigs and conifer needles
      const tl = 20 + rng() * 60, a = rng() * TAU;
      wrapDraw(x, y, tl, (px, py) => {
        for (const [c, isH] of [[ctx, false], [hx, true]]) {
          c.strokeStyle = isH ? `rgb(${hv + 20},${hv + 20},${hv + 20})` : `rgb(${50 + rng() * 30},${36 + rng() * 20},${24})`;
          c.lineWidth = 1.5 + (i % 3);
          c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(px + Math.cos(a) * tl * 0.5 + 4, py + Math.sin(a) * tl * 0.5, px + Math.cos(a) * tl, py + Math.sin(a) * tl); c.stroke();
        }
      });
    }
  }
  // tiny pebbles
  for (let i = 0; i < 0; i++) {
    const x = rng() * S, y = rng() * S, r = 1.5 + rng() * 3;
    const k = 70 + rng() * 60;
    ctx.fillStyle = `rgb(${k},${k * 0.95},${k * 0.9})`; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    hx.fillStyle = '#fff'; hx.beginPath(); hx.arc(x, y, r, 0, TAU); hx.fill();
  }
  const col = ctx.getImageData(0, 0, S, S).data, hd = hx.getImageData(0, 0, S, S).data;
  const hgt = new Float32Array(S * S), out = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, o = ((S - 1 - y) * S + x) * 4;
    hgt[i] = hd[i * 4] / 255;
    out[o] = col[i * 4]; out[o + 1] = col[i * 4 + 1]; out[o + 2] = col[i * 4 + 2]; out[o + 3] = 255;
  }
  return { map: dataTex(out, S, S, true), normalMap: heightToNormal(hgt, S, S, 0.9) };
}

// ---------------------------------------------------------------- foliage atlas (4 tiles)
// tile 0: broadleaf spray, 1: birch spray, 2: spruce sprig, 3: fern frond. Drawn with
// the base of the spray at the bottom-centre of each tile.
function foliageAtlas(S = 1024) {
  const T = S / 2;
  const cv = canvas(S, S), ctx = cv.getContext('2d');
  const hcv = canvas(S, S), hx = hcv.getContext('2d');
  hx.fillStyle = '#000'; hx.fillRect(0, 0, S, S);
  const rng = mulberry32(7);
  const leaf = (x, y, ang, L, W, hue, sat, lig, serr) => {
    // height: cupped blade (edges raised), sunken midrib, ridged side veins
    hx.save(); hx.translate(x, y); hx.rotate(ang);
    hx.beginPath(); hx.moveTo(0, 0);
    hx.bezierCurveTo(W * 1.2, -L * 0.25, W * 0.9, -L * 0.8, 0, -L); hx.bezierCurveTo(-W * 0.9, -L * 0.8, -W * 1.2, -L * 0.25, 0, 0);
    const hg = hx.createLinearGradient(-W, 0, W, 0);
    hg.addColorStop(0, '#d8d8d8'); hg.addColorStop(0.42, '#7a7a7a'); hg.addColorStop(0.5, '#555'); hg.addColorStop(0.58, '#7a7a7a'); hg.addColorStop(1, '#d8d8d8');
    hx.fillStyle = hg; hx.fill();
    hx.strokeStyle = 'rgba(150,150,150,0.8)'; hx.lineWidth = Math.max(0.5, W * 0.05);
    for (let k = 1; k < 6; k++) { const t = k / 6.5; hx.beginPath(); hx.moveTo(0, -L * t); hx.lineTo(W * 0.7, -L * (t + 0.12)); hx.moveTo(0, -L * t); hx.lineTo(-W * 0.7, -L * (t + 0.12)); hx.stroke(); }
    hx.restore();
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.beginPath(); ctx.moveTo(0, 0);
    const steps = serr ? 9 : 1;
    if (serr) {
      for (let i = 1; i <= steps; i++) { const t = i / steps; const w = W * Math.sin(Math.PI * Math.pow(t, 0.8)) * (i % 2 ? 1.08 : 0.95); ctx.lineTo(w, -L * t); }
      for (let i = steps; i >= 1; i--) { const t = i / steps; const w = W * Math.sin(Math.PI * Math.pow(t, 0.8)) * (i % 2 ? 1.08 : 0.95); ctx.lineTo(-w, -L * t); }
    } else {
      ctx.bezierCurveTo(W * 1.2, -L * 0.25, W * 0.9, -L * 0.8, 0, -L);
      ctx.bezierCurveTo(-W * 0.9, -L * 0.8, -W * 1.2, -L * 0.25, 0, 0);
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(-W, 0, W * 0.6, -L);
    g.addColorStop(0, `hsl(${hue},${sat}%,${lig * 0.7}%)`);
    g.addColorStop(0.6, `hsl(${hue + 4},${sat}%,${lig}%)`);
    g.addColorStop(1, `hsl(${hue + 10},${sat + 5}%,${lig * 1.25}%)`);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = `hsla(${hue + 8},${sat}%,${lig * 1.5}%,0.55)`; ctx.lineWidth = Math.max(0.6, W * 0.08);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -L * 0.95); ctx.stroke();
    ctx.lineWidth = Math.max(0.4, W * 0.04);
    for (let k = 1; k < 6; k++) { const t = k / 6.5; ctx.beginPath(); ctx.moveTo(0, -L * t); ctx.lineTo(W * 0.7, -L * (t + 0.12)); ctx.moveTo(0, -L * t); ctx.lineTo(-W * 0.7, -L * (t + 0.12)); ctx.stroke(); }
    ctx.restore();
  };
  const stem = (pts, w, color) => {
    for (const [c, col] of [[ctx, color], [hx, '#eee']]) {
      c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round';
      c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
      c.stroke();
    }
  };
  const spray = (ox, oy, count, Lr, Wr, hue, satBase, ligBase, serr) => {
    ctx.save(); ctx.beginPath(); ctx.rect(ox, oy, T, T); ctx.clip();
    const bx = ox + T / 2, by = oy + T - 6;
    for (let b = 0; b < 7; b++) {
      const a = -Math.PI / 2 + (b - 3) * 0.3 + (rng() - 0.5) * 0.15;
      const len = T * (0.62 + rng() * 0.3) * (b === 3 ? 1.05 : 0.9);
      const pts = [];
      for (let k = 0; k <= 6; k++) { const t = k / 6; pts.push([bx + Math.cos(a) * len * t + Math.sin(t * 3 + b) * 6, by + Math.sin(a) * len * t]); }
      stem(pts, 3 - b * 0.1, '#4a3a2a');
      for (let k = 0; k < count; k++) {
        const t = 0.15 + 0.85 * (k / count) + rng() * 0.05;
        const px = bx + Math.cos(a) * len * t, py = by + Math.sin(a) * len * t;
        const side = k % 2 ? 1 : -1;
        const ang = a + Math.PI / 2 + side * (0.6 + rng() * 0.6);
        const s = (0.75 + rng() * 0.5) * (1 - 0.3 * t);
        leaf(px, py, ang, Lr * s, Wr * s, hue + (rng() - 0.5) * 14, satBase + rng() * 20, ligBase + rng() * 14, serr);
      }
      const tx = bx + Math.cos(a) * len, ty = by + Math.sin(a) * len;
      leaf(tx, ty, a + Math.PI / 2, Lr * 0.9, Wr * 0.9, hue, satBase + 10, ligBase + 8, serr);
    }
    ctx.restore();
  };
  spray(0, 0, 9, 64, 26, 88, 40, 20, false);   // broadleaf (beech/oak)
  spray(T, 0, 11, 40, 22, 78, 45, 27, true);   // birch: smaller, serrated, yellower
  // spruce sprig
  {
    const ox = 0, oy = T; ctx.save(); ctx.beginPath(); ctx.rect(ox, oy, T, T); ctx.clip();
    const bx = ox + T / 2, by = oy + T - 4;
    const twigs = [[bx, by, -Math.PI / 2, T * 0.95]];
    for (let k = 0; k < 9; k++) {
      const t = 0.08 + k * 0.1, side = k % 2 ? 1 : -1;
      twigs.push([bx, by - T * 0.95 * t, -Math.PI / 2 + side * (0.75 + rng() * 0.2), T * (0.42 - 0.3 * t)]);
    }
    for (const [x0, y0, a, len] of twigs) {
      stem([[x0, y0], [x0 + Math.cos(a) * len, y0 + Math.sin(a) * len]], 3, '#5a4030');
      const n = Math.floor(len / 2.2);
      for (let i = 0; i < n; i++) {
        const t = i / n, px = x0 + Math.cos(a) * len * t, py = y0 + Math.sin(a) * len * t;
        for (const side of [-1, 1]) {
          const na = a + side * (0.9 + rng() * 0.5), nl = (16 + rng() * 8) * (1 - 0.35 * t);
          const lig = 16 + rng() * 14;
          ctx.strokeStyle = `hsl(${140 + rng() * 20},${30 + rng() * 15}%,${lig}%)`; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(na) * nl, py + Math.sin(na) * nl); ctx.stroke();
          hx.strokeStyle = '#ccc'; hx.lineWidth = 2.2; hx.beginPath(); hx.moveTo(px, py); hx.lineTo(px + Math.cos(na) * nl, py + Math.sin(na) * nl); hx.stroke();
          ctx.strokeStyle = `hsla(${120},${35}%,${lig + 18}%,0.6)`; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(px + Math.cos(na) * nl * 0.6, py + Math.sin(na) * nl * 0.6); ctx.lineTo(px + Math.cos(na) * nl, py + Math.sin(na) * nl); ctx.stroke();
        }
      }
    }
    ctx.restore();
  }
  // fern frond
  {
    const ox = T, oy = T; ctx.save(); ctx.beginPath(); ctx.rect(ox, oy, T, T); ctx.clip();
    const bx = ox + T / 2, by = oy + T - 4;
    const n = 30;
    stem([[bx, by], [bx + 4, by - T * 0.5], [bx + 10, by - T * 0.97]], 3, '#5f7a2a');
    for (let i = 0; i < n; i++) {
      const t = i / n, y = by - T * 0.06 - T * 0.9 * t, x = bx + 10 * t * t;
      const plen = T * 0.44 * Math.sin(Math.PI * (0.12 + 0.88 * t)) * (1 - 0.55 * t) + 6;
      for (const side of [-1, 1]) {
        const a = -Math.PI / 2 + side * (1.25 - 0.35 * t);
        const m = Math.max(3, Math.floor(plen / 7));
        ctx.strokeStyle = '#5a7a26'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * plen, y + Math.sin(a) * plen); ctx.stroke();
        for (let j = 0; j < m; j++) {
          const u = j / m, px = x + Math.cos(a) * plen * u, py = y + Math.sin(a) * plen * u;
          const s = (1 - u * 0.7);
          for (const ps of [-1, 1]) leaf(px, py, a + Math.PI / 2 + ps * 1.1, 11 * s + 2, 4.5 * s + 1, 92 + rng() * 10, 45 + rng() * 15, 26 + rng() * 10, false);
        }
      }
    }
    ctx.restore();
  }
  // dilate colour into transparent texels so mip-maps don't get dark halos
  const d = ctx.getImageData(0, 0, S, S).data;
  const out = new Uint8Array(S * S * 4);
  // soften the alpha edge (two 3x3 box passes, per tile so tiles don't bleed) so the cut-out
  // resolves to a clean ~2px anti-aliased edge instead of a crunchy stipple
  let A = new Float32Array(S * S), B = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) A[i] = d[i * 4 + 3];
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const tx = x < T ? 0 : T, ty = y < T ? 0 : T; let sum = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = Math.min(tx + T - 1, Math.max(tx, x + dx)), yy = Math.min(ty + T - 1, Math.max(ty, y + dy));
        sum += A[yy * S + xx];
      }
      B[y * S + x] = sum / 9;
    }
    const t = A; A = B; B = t;
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4, o = ((S - 1 - y) * S + x) * 4;
    const a = A[y * S + x];
    if (d[i + 3] > 8) { out[o] = d[i]; out[o + 1] = d[i + 1]; out[o + 2] = d[i + 2]; }
    else {
      // halo texel: borrow the colour of nearby opaque texels so the soft edge isn't dark-fringed
      let r = 0, g = 0, b = 0, n = 0;
      if (a > 1) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= S || yy >= S) continue;
        const k = (yy * S + xx) * 4; if (d[k + 3] > 8) { r += d[k]; g += d[k + 1]; b += d[k + 2]; n++; }
      }
      if (n) { out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; } else { out[o] = 52; out[o + 1] = 76; out[o + 2] = 28; }
    }
    out[o + 3] = Math.round(a);
  }
  return dataTex(out, S, S, true);
}
// atlas tile uv rects (u0,v0,u1,v1) with v up
const TILE = [[0, 0.5, 0.5, 1], [0.5, 0.5, 1, 1], [0, 0, 0.5, 0.5], [0.5, 0, 1, 0.5]];

// tileable cellular noise: distance to nearest and second-nearest feature point
function vor2(u, v, gx, gy, seed) {
  const x = u * gx, y = v * gy, xi = Math.floor(x), yi = Math.floor(y);
  let f1 = 9, f2 = 9;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = xi + i, cy = yi + j, wx = ((cx % gx) + gx) % gx, wy = ((cy % gy) + gy) % gy;
    const px = cx + hash2(wx + seed * 13, wy) * 0.9 + 0.05, py = cy + hash2(wy - seed * 7, wx + 3) * 0.9 + 0.05;
    const d = Math.hypot((px - x) / gx * 6, (py - y) / gy * 6);
    if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
  }
  return [f1, f2];
}
// real-looking stone: fine mineral grain and speckle, irregular bedding layers,
// straight-ish joint cracks between blocks, water-stain streaks, crusty lichen
function rockTexture() {
  const S = 512;
  return paintTexture(S, S, (u, v, c) => {
    const grain = pfbm(u, v, 64, 64, 2, 61), speck = hash2(Math.floor(u * S * 1.0), Math.floor(v * S * 1.0) + 77);
    const n = pfbm(u, v, 5, 5, 5, 52);
    // bedding: layers of varying thickness, edges wandering a little
    const layerCoord = v * 7 + 0.35 * pfbm(u, v, 3, 2, 3, 51);
    const layer = Math.floor(layerCoord), lf = layerCoord - layer;
    const layerTone = hash2(((layer % 7) + 7) % 7, 11) - 0.5;
    const ledge = smoothstep(0.0, 0.06, lf) * smoothstep(1.0, 0.9, lf);
    // joints between blocks (cells stretched across the bedding)
    const [f1, f2] = vor2(u, v, 3, 5, 5);
    const jmask = smoothstep(0.42, 0.58, pfbm(u, v, 6, 6, 3, 67));          // not every edge cracks open
    const joint = 1 - (1 - smoothstep(0.0, 0.05, f2 - f1 + (grain - 0.5) * 0.04)) * jmask;
    // vertical water stains
    const stain = smoothstep(0.5, 0.8, pfbm(u, v, 12, 1, 3, 63)) * 0.35;
    let tone = 0.72 + 0.32 * (n - 0.5) * 2 + 0.16 * layerTone + 0.1 * (grain - 0.5);
    tone *= 1 - stain;
    let R = 138 * tone, G = 131 * tone, B = 120 * tone;
    if (speck > 0.985) { R += 55; G += 55; B += 50; } else if (speck < 0.012) { R *= 0.55; G *= 0.55; B *= 0.55; }
    // small crusty lichen rosettes (pale grey-green, the odd orange)
    const lp = pfbm(u, v, 30, 30, 2, 64), lich = smoothstep(0.72, 0.75, lp) * smoothstep(0.5, 0.65, pfbm(u, v, 4, 4, 2, 65)) * 0.7;
    const orange = pfbm(u, v, 3, 3, 2, 66) > 0.62;
    if (lich > 0) { const L = orange ? [168, 120, 60] : [158, 162, 136]; R = lerp(R, L[0], lich * 0.8); G = lerp(G, L[1], lich * 0.8); B = lerp(B, L[2], lich * 0.8); }
    const dark = (0.45 + 0.55 * joint) * (0.86 + 0.14 * ledge);
    c[0] = R * dark; c[1] = G * dark; c[2] = B * dark;
    return n * 0.5 + grain * 0.25 + ledge * 0.25 - (1 - joint) * 0.9 + lich * 0.05;
  }, 4.0, true);
}
function waterNormals() {
  const S = 256, hgt = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) hgt[y * S + x] = pfbm(x / S, y / S, 8, 8, 4, 33);
  return heightToNormal(hgt, S, S, 1.5);
}
