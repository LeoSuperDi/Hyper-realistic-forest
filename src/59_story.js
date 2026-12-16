// ============================================================================
//  GHOST LENS — the story and the Index. Keeper Ilse's letters, five chapters, three clues,
//  and a book of every spirit you have laid to rest (J).
// ============================================================================
const Story = {
  KEY: 'gl-save2', save: { album: {}, clues: {}, ch: 0, letters: [], rides: 0 },
  INTRO: { t: 'The Lens', from: 'Ilse Marrow, Keeper', text: 'To whoever finds this lens: the great fire took more than the trees. It took the quiet. The animals that burned did not leave. They linger where they were happiest, and they cannot rest until someone sees them truly. The lens sees them. Raise it, keep one in the ring until it clears, and let it go. Begin at the pond. I will leave you notes along the way.' },
  CH: [
    { t: 'First Light', goals: [{ txt: 'Lay 3 spirits to rest at Orchard Pond', n: 3, val: () => Story.cnt('pond') }],
      done: { t: 'The House on the Hill', text: 'You are gentler than I feared. Thank you. The house up the road was mine, Marrow House. Something in the upstairs window still burns. I cannot bring myself to look at it. Will you?' } },
    { t: 'Marrow House', goals: [{ txt: 'Lay 2 spirits to rest at Marrow House', n: 2, val: () => Story.cnt('house') }, { txt: "Photograph Ilse's Lamp", n: 1, val: () => Story.save.clues.lamp ? 1 : 0 }],
      done: { t: 'The Lamp', text: 'That lamp. I lit it every night for my brother Edric, who went out into the smoke and did not come home. I never found where the fire took him. We had no body to bury, but I raised a stone anyway. Hollow Rest, past the house. Look for the one that is always a little brighter.' } },
    { t: 'Hollow Rest', goals: [{ txt: 'Lay 2 spirits to rest at Hollow Rest', n: 2, val: () => Story.cnt('grave') }, { txt: "Photograph Edric's Stone", n: 1, val: () => Story.save.clues.stone ? 1 : 0 }],
      done: { t: 'The Mountain Hums', text: 'He used to say the mountain hums when the valley dreams. He wanted to listen. I think he went into the Deep Hollow and the stone closed behind him. The road runs straight through it. Do not be afraid of the dark. The crystals light it.' } },
    { t: 'The Deep Hollow', goals: [{ txt: 'Lay 2 spirits to rest in the Deep Hollow', n: 2, val: () => Story.cnt('cave') }, { txt: 'Photograph the Stag Carving', n: 1, val: () => Story.save.clues.carving ? 1 : 0 }],
      done: { t: 'Edric’s Stag', text: 'A white stag, with a circle of light between its antlers. Edric drew it for me when we were children and I told him it was only a story. He saw it, Ilse. It comes when every secret is found and the valley is quiet. It will be at the pond, where the road begins. Ride one more time and look.' } },
    { t: 'The White Stag', goals: [{ txt: 'Lay the White Stag to rest', n: 1, val: () => Story.save.album.whitestag ? 1 : 0 }],
      done: { t: 'Quiet', text: 'The lamp in the window has gone out. At last. Fifty years, and it only wanted to be seen. Thank you, Keeper. The valley is quiet now. Ride whenever you like. They will be here, and they are not afraid.' } },
  ],
  load() { try { const s = JSON.parse(localStorage.getItem(this.KEY) || 'null'); if (s) this.save = Object.assign(this.save, s); } catch (_) {} },
  store() { try { localStorage.setItem(this.KEY, JSON.stringify(this.save)); } catch (_) {} },
  cnt(site) { return Object.values(this.save.album).filter((e) => e.site === site && !e.clue).length; },
  total() { return Object.values(this.save.album).filter((e) => !e.clue).length; },
  stagOpen() { return !!(this.save.clues.lamp && this.save.clues.stone && this.save.clues.carving); },
  done() { return Math.min(this.save.ch, this.CH.length); },
  init() {
    this.load();
    const st = document.createElement('style');
    st.textContent = `
      #glq { position: absolute; left: 24px; top: 104px; max-width: 200px; padding-left: 12px; border-left: 2px solid #ffd84a88; font-size: 15px; font-size: 16px; line-height: 1.5; text-shadow: 0 1px 8px #000; }
      #glq h4 { margin: 0 0 3px; font-family: Fredoka, Cinzel, sans-serif; font-weight: 500; font-size: 12px; letter-spacing: .24em; color: #ffd84a; } #glq div { opacity: .88; } #glq .ok { color: #a8ffc8; opacity: 1; }
      #glletter { position: fixed; left: 50%; bottom: 96px; transform: translate(-50%, 14px); width: min(560px, 88vw); padding: 16px 24px 14px; background: linear-gradient(#0e1420ee, #0a0e17ee); color: #e9dfc8; border: 1px solid #ffd84a55; border-left: 3px solid #ffd84a; border-radius: 3px; box-shadow: 0 10px 40px rgba(0,0,0,.55); opacity: 0; transition: opacity .8s, transform .8s; pointer-events: none; z-index: 21; font-size: 16px; line-height: 1.5; }
      #glletter.show { opacity: 1; transform: translate(-50%, 0); } #glletter h3 { margin: 0 0 6px; font-family: Fredoka, Cinzel, sans-serif; font-weight: 500; letter-spacing: .24em; font-size: 12px; color: #ffd84a; } #glletter .fr { margin-top: 8px; text-align: right; font-style: italic; font-size: 14px; color: #ffd84a; opacity: .85; }
      #glindex { position: fixed; inset: 0; z-index: 27; display: none; flex-direction: column; align-items: center; background: radial-gradient(ellipse at 50% 20%, #232a2e, #0b0e10 85%); overflow: auto; padding: 24px 16px 40px; box-sizing: border-box; }
      #glindex h2 { margin: 0; font-family: Fredoka, Cinzel, sans-serif; font-weight: 500; letter-spacing: .3em; font-size: 24px; color: #bff7ff; } #glindex .sub { opacity: .7; margin: 4px 0 16px; } #glindex h5 { margin: 22px 0 8px; font-family: Fredoka, Cinzel, sans-serif; font-weight: 500; letter-spacing: .26em; font-size: 13px; color: #ffd84a; width: 100%; max-width: 1000px; }
      .glg { display: flex; flex-wrap: wrap; gap: 12px; max-width: 1000px; width: 100%; } .glx { width: 150px; padding: 6px 6px 8px; background: rgba(20,26,30,.8); border: 1px solid var(--tc, #456); cursor: pointer; text-align: center; font-size: 15px; } .glx:hover { background: rgba(40,52,60,.9); }
      .glx .im { height: 100px; display: flex; align-items: center; justify-content: center; background: #0a0d0f; overflow: hidden; font-size: 38px; color: #34424a; } .glx .im img { width: 100%; height: 100%; object-fit: cover; } .glx b { display: block; margin-top: 5px; font-weight: 500; } .glx small { display: block; opacity: .6; letter-spacing: .1em; color: var(--tc); }
      #gldet { max-width: 1000px; width: 100%; min-height: 150px; display: flex; gap: 18px; align-items: center; background: rgba(20,26,30,.7); border: 1px solid rgba(191,247,255,.25); padding: 14px; box-sizing: border-box; margin-bottom: 6px; } #gldet img { width: 200px; border: 4px solid #efe6d2; } #gldet h3 { margin: 0; font-family: Fredoka, Cinzel, sans-serif; font-weight: 500; letter-spacing: .12em; } #gldet i { opacity: .85; }
      #glindex button { margin-top: 24px; padding: 12px 36px; font-family: Fredoka, Cinzel, sans-serif; font-size: 16px; letter-spacing: .24em; color: #1a1208; background: linear-gradient(180deg, #f3d791, #c99a45); border: 0; border-radius: 3px; cursor: pointer; }
      .jl { max-width: 1000px; width: 100%; background: rgba(239,227,198,.07); border-left: 3px solid #ffd84a; padding: 10px 16px; margin: 8px 0; } .jl b { font-family: Fredoka, Cinzel, sans-serif; font-weight: 500; letter-spacing: .1em; color: #ffd84a; }
    `;
    document.head.appendChild(st);
    const q = document.createElement('div'); q.id = 'glq'; $('wf').appendChild(q); this.q = q;
    const l = document.createElement('div'); l.id = 'glletter'; document.body.appendChild(l); this.letter = l;
    const ix = document.createElement('div'); ix.id = 'glindex'; document.body.appendChild(ix); this.ix = ix;
    ix.addEventListener('click', (e) => { const x = e.target.closest('.glx'); if (x) this.detail(x.dataset.id); if (e.target.id === 'glxclose') this.close(); });
    addEventListener('keydown', (e) => { if (!started || (Snap.results && !this.open)) return; if (e.code === 'KeyJ' && !e.repeat) this.open ? this.close() : this.show(); if (e.code === 'Escape' && this.open) this.close(); });
    this.hud();
  },
  // chapter state shown top-left
  hud() {
    const c = this.CH[this.save.ch];
    if (!c) { this.q.innerHTML = '<h4>THE VALLEY IS QUIET</h4><div>Every secret is found. Ride whenever you like.</div>'; return; }
    this.q.innerHTML = `<h4>CHAPTER ${this.save.ch + 1} · ${c.t.toUpperCase()}</h4>` + c.goals.map((g) => { const v = Math.min(g.n, g.val()); return `<div class="${v >= g.n ? 'ok' : ''}">${v >= g.n ? '✓' : '·'} ${g.txt}${g.n > 1 ? ` (${v}/${g.n})` : ''}</div>`; }).join('');
  },
  letterCard(L, secs = 16) { this.letter.innerHTML = `<h3>${L.t.toUpperCase()}</h3>${L.text}<div class="fr">— ${L.from || 'Ilse'}</div>`; this.letter.classList.add('show'); clearTimeout(this._lt); this._lt = setTimeout(() => this.letter.classList.remove('show'), secs * 1000); },
  onRide() {
    this.save.rides++; this.store();
    if (!this.save.letters.includes(-1)) { this.save.letters.push(-1); this.store(); const w = setInterval(() => { if (started) { clearInterval(w); setTimeout(() => this.intro(), 500); } }, 300); } else { const c = this.CH[this.save.ch]; if (c) this.letterCard({ t: 'Chapter ' + (this.save.ch + 1) + ': ' + c.t, text: c.goals.map((g) => '• ' + g.txt).join('<br>'), from: 'the lens' }, 7); }
    this.hud();
  },
  record(r) {
    const A = this.save.album, id = r.isClue ? r.key.slice(5) : r.gid || r.key;
    if (r.isClue) { if (!this.save.clues[id]) { this.save.clues[id] = true; A['clue:' + id] = { id, clue: 1, name: r.name, site: r.site, img: r.img, epi: r.epi, pts: r.pts, stars: 3 }; } }
    else { const old = A[id]; if (!old || r.pts > old.pts) A[id] = { id, name: r.name, site: r.site, tier: r.tier, pts: r.pts, stars: r.stars, img: r.img, epi: r.epi, note: r.note }; }
    this.store(); this.check();
  },
  check() {
    let adv = false;
    while (this.save.ch < this.CH.length && this.CH[this.save.ch].goals.every((g) => g.val() >= g.n)) { const c = this.CH[this.save.ch]; this.save.ch++; this.save.letters.push(this.save.ch - 1); adv = true; this.store(); setTimeout(() => { Audio_.ctx && Audio_.victory && Audio_.victory(); this.letterCard(c.done, 24); }, 2600); }
    this.hud(); return adv;
  },
  // ---- the Index
  show() {
    this.open = true; Snap.paused = true; if (document.pointerLockElement) document.exitPointerLock(); document.body.classList.add('calmpanel');
    const A = this.save.album, tot = Ghost.CASTDEF.length, have = this.total();
    const card = (id, e, def) => { const t = def.tier != null ? Ghost.TIERS[def.tier] : { n: 'Clue', c: '#ffe9a8' }; return `<div class="glx" data-id="${id}" style="--tc:${t.c}"><div class="im">${e ? `<img src="${e.img}">` : '?'}</div><b>${e ? e.name : (def.stag ? '???' : '? ? ?')}</b><small>${t.n.toUpperCase()}</small></div>`; };
    const sites = ['pond', 'house', 'grave', 'cave'];
    this.ix.innerHTML = `<h2>THE INDEX</h2><div class="sub">${have} of ${tot} spirits laid to rest · ${Object.keys(this.save.clues).length} of 3 clues · best ride ${(+localStorage.getItem('gl-hi') || 0).toLocaleString()}</div><div id="gldet"><i>Tap a card to read it.</i></div>` +
      sites.map((s) => `<h5>${Ghost.SITES[s].toUpperCase()}</h5><div class="glg">${Ghost.CASTDEF.filter((d) => d.site === s).map((d) => card(d.id, A[d.id], d)).join('')}${Ghost.CLUES.filter((c) => c.site === s).map((c) => card('clue:' + c.id, A['clue:' + c.id], { tier: null })).join('')}</div>`).join('') +
      `<h5>KEEPER ILSE'S LETTERS</h5>` + [this.INTRO, ...this.CH.map((c) => c.done)].filter((_, i) => this.save.letters.includes(i - 1)).map((L) => `<div class="jl"><b>${L.t}</b><br>${L.text}</div>`).join('') + `<button id="glxclose">BACK TO THE RIDE</button>`;
    this.ix.style.display = 'flex';
  },
  detail(id) {
    const e = this.save.album[id], def = Ghost.CASTDEF.find((d) => d.id === id), cl = Ghost.CLUES.find((c) => 'clue:' + c.id === id), el = $('gldet'), t = def ? Ghost.TIERS[def.tier] : null;
    if (!e) { el.innerHTML = `<div><h3>${def && def.stag ? 'A legend' : 'Not yet seen'}</h3><i>${def && def.stag ? 'Find every clue, then look for it where the road begins.' : 'Found near ' + Ghost.SITES[(def || cl).site] + '. Raise the lens and look.'}</i></div>`; return; }
    el.innerHTML = `<img src="${e.img}"><div><h3>${e.name}</h3><span style="color:${t ? t.c : '#ffe9a8'}">${t ? t.n : 'Clue'}</span> · ${Ghost.SITES[e.site]} · ${'★'.repeat(e.stars)}${'☆'.repeat(4 - e.stars)} · ${e.pts.toLocaleString()} pts<br><i>“${e.epi || ''}”</i></div>`;
  },
  // ---------------------------------------------------------------- the old map + story intro
  mapSvg() {
    const pts = []; for (let i = 0; i <= 140; i++) pts.push(Sites.curve.getPointAt(i / 140));
    const ring = []; for (let i = 0; i < 72; i++) { const an = i / 72 * TAU, d = valleyRim(an) - 10; ring.push({ x: POND.x + Math.cos(an) * d, z: POND.z + Math.sin(an) * d, an }); }
    const all = [...pts, ...ring, ...Object.values(Sites.S).filter((q) => q && q.p).map((q) => q.p)], x0 = Math.min(...all.map((q) => q.x)) - 30, x1 = Math.max(...all.map((q) => q.x)) + 30, z0 = Math.min(...all.map((q) => q.z)) - 30, z1 = Math.max(...all.map((q) => q.z)) + 30;
    const W = 640, H = Math.round(W * (z1 - z0) / (x1 - x0)), X = (x) => ((x - x0) / (x1 - x0) * W).toFixed(1), Z = (z) => ((z - z0) / (z1 - z0) * H).toFixed(1);
    const path = pts.map((q, i) => (i ? 'L' : 'M') + X(q.x) + ' ' + Z(q.z)).join(' ') + 'Z';
    const mark = (k, label, draw) => { const q = Sites.S[k]; if (!q || !q.p) return ''; const x = X(q.p.x), z = Z(q.p.z); return `<g transform="translate(${x} ${z}) scale(1.7)">${draw}<text y="34" text-anchor="middle" class="ml">${label}</text></g>`; };
    const trees = []; const rr = mulberry32(5); for (let i = 0; i < 70; i++) { const a = rr() * TAU, d = 40 + rr() * 260, x = POND.x + Math.cos(a) * d, z = POND.z + Math.sin(a) * d; if (x < x0 + 6 || x > x1 - 6 || z < z0 + 6 || z > z1 - 6 || d > valleyRim(a) - 30) continue; trees.push(`<path d="M${X(x)} ${+Z(z) - 9} l6 12 h-12z" fill="#5b4a2a" opacity=".35"/>`); }
    const hills = ring.map((q, i) => { const x = +X(q.x), z = +Z(q.z), ox = Math.cos(q.an) * 9, oz = Math.sin(q.an) * 9; return `<path d="M${(x - oz * 0.9).toFixed(1)} ${(z + ox * 0.9).toFixed(1)} L${(x + ox).toFixed(1)} ${(z + oz).toFixed(1)} L${(x + oz * 0.9).toFixed(1)} ${(z - ox * 0.9).toFixed(1)}" fill="none" stroke="#5b4a2a" stroke-width="1.6" opacity=".7"/>`; }).join('');
    const start = pts[0];
    return `<svg viewBox="0 0 ${W} ${H}" style="display:block;margin:0 auto;max-height:60vh;width:auto;max-width:100%"><defs><filter id="rough"><feTurbulence baseFrequency=".035" numOctaves="3" seed="4"/><feDisplacementMap in="SourceGraphic" scale="3"/></filter></defs>
      <g filter="url(#rough)" font-family="Caveat, cursive">${hills}${trees.join('')}
      <ellipse cx="${X(POND.x)}" cy="${Z(POND.z)}" rx="${(POND.r / (x1 - x0) * W).toFixed(1)}" ry="${(POND.r / (z1 - z0) * H).toFixed(1)}" fill="#7d9aa0" opacity=".55" stroke="#4d6a72" stroke-width="2"/>
      <text x="${X(POND.x)}" y="${+Z(POND.z) + 10}" text-anchor="middle" class="ml" style="font-size:30px" fill="#2d4a52">Orchard Pond</text>
      <path d="${path}" fill="none" stroke="#7a2d1c" stroke-width="2.4" stroke-dasharray="7 6" stroke-linecap="round"/>
      ${mark('house', 'Marrow House', '<path d="M-13 8 v-14 l13-10 l13 10 v14z" fill="#3a2a16"/><rect x="-3" y="0" width="6" height="8" fill="#e9d9a8"/>')}
      ${mark('grave', 'Hollow Rest', '<path d="M-3 12 v-24 M-10 -5 h14" stroke="#3a2a16" stroke-width="4" fill="none" stroke-linecap="round"/>')}
      ${mark('cave', 'The Deep Hollow', '<path d="M-16 10 q0 -26 16 -26 q16 0 16 26z" fill="#3a2a16"/><path d="M-7 10 q0 -13 7 -13 q7 0 7 13z" fill="#e9d9a8"/>')}
      <g transform="translate(${X(start.x)} ${Z(start.z)}) scale(1.6)"><circle r="6" fill="#c0392b"/><text x="10" y="6" text-anchor="start" class="ml" style="text-anchor:start">start</text></g>
      <g transform="translate(${W - 50} 54)"><circle r="28" fill="none" stroke="#3a2a16" stroke-width="2"/><path d="M0 -26 L6 0 L0 26 L-6 0z" fill="#3a2a16"/><text y="-32" text-anchor="middle" class="ml">N</text></g></g></svg>`;
  },
  intro(onlyMap) {
    if (!this.introEl) {
      const st = document.createElement('style');
      st.textContent = `#glintro { position: fixed; inset: 0; z-index: 30; display: none; align-items: center; justify-content: center; background: rgba(6,8,14,.82); }
        #glintro .pg { position: relative; width: min(760px, 94vw); max-height: 92vh; overflow: auto; padding: 30px 38px 24px; color: #3a2a16; background: radial-gradient(ellipse at 30% 20%, #f1dfae, #dcc388 70%, #c9a96a); box-shadow: 0 20px 70px #000, inset 0 0 90px rgba(120,80,20,.45); border-radius: 4px 12px 5px 9px; font-family: "Cormorant Garamond", Georgia, serif; font-size: 21px; line-height: 1.55; }
        #glintro h2 { margin: 0 0 10px; font-family: Fredoka, Cinzel, sans-serif; font-weight: 600; letter-spacing: .12em; font-size: 22px; color: #7a2d1c; text-align: center; } #glintro .ml { font-size: 20px; font-weight: 700; fill: #3a2a16; text-anchor: middle; font-family: Caveat, cursive; }
        #glintro .sig { text-align: right; font-style: italic; margin-top: 8px; } #glintro button { display: block; margin: 16px auto 0; padding: 10px 34px; font-family: Fredoka, sans-serif; font-weight: 600; font-size: 17px; letter-spacing: .14em; color: #fff; background: #7a2d1c; border: 0; border-radius: 22px; cursor: pointer; } #glintro .dots { text-align: center; opacity: .5; letter-spacing: .3em; margin-top: 8px; font-size: 14px; }`;
      document.head.appendChild(st);
      this.introEl = document.createElement('div'); this.introEl.id = 'glintro'; document.body.appendChild(this.introEl);
      addEventListener('keydown', (e) => { if (e.code === 'KeyM' && started && !this.open && !Snap.results) this.introEl.style.display === 'flex' ? this.endIntro() : this.intro(true); });
    }
    const PAGES = onlyMap ? [{ t: "The Keeper's Map", map: 1, b: 'Close' }] : [
      { t: 'The Great Fire', x: 'Three summers ago the fire came down the valley and took the orchard, the old house and half the wood. It took the quiet, too. The animals that burned did not go. They stayed where they had been happiest, and they cannot rest.', b: 'Next' },
      { t: 'The Lens', x: 'I am Ilse Marrow, the last Keeper. I made this lens from my mother\'s spectacles and a lantern glass. Through it you can see them. Raise it, hold one in the ring until it clears, and let it go. That is all rest is: being seen.', b: 'Next' },
      { t: "The Keeper's Map", map: 1, x: 'My old map of Ashvale. The ridges shut it in on every side. The red line is the road round the pond. The house, the graveyard and the cave are where the lost things gather. Press M any time to read it again.', b: 'Begin the ride' }];
    let i = 0; const el = this.introEl, draw = () => { const P = PAGES[i]; el.innerHTML = `<div class="pg"><h2>${P.t.toUpperCase()}</h2>${P.map ? this.mapSvg() : ''}${P.x ? `<div>${P.x}</div>` : ''}${i === 0 && !onlyMap ? '<div class="sig">— Ilse Marrow, Keeper</div>' : ''}<button>${P.b}</button><div class="dots">${PAGES.map((_, k) => (k === i ? '●' : '○')).join(' ')}</div></div>`; el.querySelector('button').onclick = () => { if (i < PAGES.length - 1) { i++; draw(); } else this.endIntro(); }; };
    this._wasPaused = Snap.paused; Snap.paused = true; if (document.pointerLockElement) document.exitPointerLock(); el.style.display = 'flex'; draw();
  },
  endIntro() { this.introEl.style.display = 'none'; Snap.paused = this.open ? true : false; if (!Snap.results && started) renderer.domElement.requestPointerLock && renderer.domElement.requestPointerLock(); },
  close() { this.open = false; this.ix.style.display = 'none'; document.body.classList.remove('calmpanel'); Snap.paused = false; if (!Snap.results && started) renderer.domElement.requestPointerLock(); },
};
