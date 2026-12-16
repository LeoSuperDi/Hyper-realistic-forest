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
    if (!this.save.letters.includes(-1)) { this.save.letters.push(-1); this.store(); this.letterCard(this.INTRO, 20); } else { const c = this.CH[this.save.ch]; if (c) this.letterCard({ t: 'Chapter ' + (this.save.ch + 1) + ': ' + c.t, text: c.goals.map((g) => '• ' + g.txt).join('<br>'), from: 'the lens' }, 7); }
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
  close() { this.open = false; this.ix.style.display = 'none'; document.body.classList.remove('calmpanel'); Snap.paused = false; if (!Snap.results && started) renderer.domElement.requestPointerLock(); },
};
