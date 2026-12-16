// ============================================================================
//  In-play screen. Borrowed conventions from action-RPGs (Souls/Elden Ring chip-damage
//  bars, Skyrim/Witcher compass strip, BotW "only show it when it matters" stamina,
//  low-health vignette) with no extra per-frame GPU cost: it is all DOM + one tiny canvas.
// ============================================================================
const HudX = {
  init() {
    const st = document.createElement('style');
    st.textContent = `
      #stamina { display: none !important; }
      #chud { left: 28px; bottom: 28px; width: 300px; }
      #hptxt { font-family: Cinzel, serif; font-size: 12px; letter-spacing: .3em; opacity: .75; margin-bottom: 5px; }
      #hpbar { position: relative; height: 12px; border-radius: 2px; background: rgba(8,6,5,.62); border: 1px solid rgba(232,196,122,.35); box-shadow: 0 2px 10px rgba(0,0,0,.5); }
      #hpghost { position: absolute; inset: 0 auto 0 0; width: 100%; background: #e8c47a; opacity: .85; }
      #hpfill { position: relative; background: linear-gradient(180deg, #e8584a, #9a2420); transition: none; }
      #stbar { height: 5px; margin-top: 5px; width: 78%; border-radius: 2px; background: rgba(8,6,5,.5); border: 1px solid rgba(200,230,138,.25); opacity: 0; transition: opacity .5s; overflow: hidden; }
      #stfill { height: 100%; width: 100%; background: linear-gradient(180deg, #d6f09a, #7ea84a); }
      #stbar.tired #stfill { background: linear-gradient(180deg, #e8b46a, #b0642a); }
      #gearl { font-size: 15px; margin-top: 9px; opacity: .85; }
      #compass { position: fixed; left: 50%; top: 14px; transform: translateX(-50%); width: min(760px, 74vw); height: 70px; pointer-events: none; z-index: 5; opacity: .92;
        -webkit-mask-image: linear-gradient(90deg, transparent, #000 22%, #000 78%, transparent); mask-image: linear-gradient(90deg, transparent, #000 22%, #000 78%, transparent); }
      #compass canvas { width: 100%; height: 100%; display: block; }
      #lowhp { position: fixed; inset: 0; pointer-events: none; z-index: 4; opacity: 0; background: radial-gradient(ellipse at center, transparent 45%, rgba(120,10,10,.6) 100%); }
      #bossbar { top: auto; bottom: 15%; }
      #bossname { font-family: Cinzel, serif; font-size: 22px; letter-spacing: .3em; }
      #bossback { position: relative; height: 14px; border-radius: 2px; border: 1px solid rgba(232,196,122,.5); background: rgba(8,6,5,.7); box-shadow: 0 0 18px rgba(0,0,0,.6); }
      #bossghost { position: absolute; inset: 0 auto 0 0; width: 100%; background: #e8c47a; opacity: .8; }
      #bossfill { position: relative; transition: none; }
      #quests { top: 76px; opacity: .8; }
      #cross { width: 3px; height: 3px; margin: -1.5px; opacity: .8; }
    `;
    document.head.appendChild(st);
    const hpb = $('hpbar'); const g = document.createElement('div'); g.id = 'hpghost'; hpb.insertBefore(g, $('hpfill'));
    const sb = document.createElement('div'); sb.id = 'stbar'; sb.innerHTML = '<div id="stfill"></div>'; hpb.after(sb);
    const bb = $('bossback'), bg = document.createElement('div'); bg.id = 'bossghost'; bb.insertBefore(bg, $('bossfill'));
    const c = document.createElement('div'); c.id = 'compass'; c.innerHTML = '<canvas width="1040" height="104"></canvas>'; $('hud').appendChild(c);
    const lh = document.createElement('div'); lh.id = 'lowhp'; document.body.appendChild(lh);
    this.cv = c.firstChild.getContext('2d'); this.gh = 100; this.bgh = 100; this.t = 0; this.ct = 0;
    this._d = new V3();
  },
  update(dt) {
    // chip damage: the gold sliver lingers, then drains (Souls style)
    const hp = 100 * clamp(Combat.hp / Combat.maxHp, 0, 1);
    this.gh = hp >= this.gh ? hp : Math.max(hp, this.gh - 28 * dt * (this.gh - hp > 0.2 ? 1 : 0) * (this.hold > 0 ? 0 : 1));
    if (hp < this._hp) this.hold = 0.55; this._hp = hp; if (this.hold > 0) this.hold -= dt;
    $('hpfill').style.width = hp + '%'; $('hpghost').style.width = this.gh + '%';
    const bw = parseFloat($('bossfill').style.width); if (!isNaN(bw)) {
      this.bgh = bw >= this.bgh ? bw : Math.max(bw, this.bgh - 22 * dt); if (bw < this._bw) this.bhold = 0.5; this._bw = bw; if (this.bhold > 0) { this.bhold -= dt; this.bgh = Math.max(this.bgh, this.bgh); }
      $('bossghost').style.width = this.bgh + '%';
    }
    // stamina only shows when it isn't full (BotW)
    const s = player.stamina / player.maxStamina, sb = $('stbar');
    sb.style.opacity = s < 0.995 ? 1 : 0; $('stfill').style.width = (100 * clamp(s, 0, 1)) + '%'; sb.classList.toggle('tired', !!player.exhausted);
    // danger: low health pulse
    const low = Combat.hp / Combat.maxHp; this.t += dt; $('lowhp').style.opacity = (!Combat.dead && low < 0.3) ? 0.45 + 0.35 * Math.sin(this.t * 5) * (1 - low / 0.3) + (1 - low / 0.3) * 0.3 : 0;
    this.ct -= dt; if (this.ct <= 0) { this.ct = 1 / 30; this.compass(); }
  },
  compass() {
    const c = this.cv, W = 1040, H = 104, mid = W / 2, ppr = W / (Math.PI * 1.15);
    camera.getWorldDirection(this._d); const head = Math.atan2(this._d.x, -this._d.z);
    c.clearRect(0, 0, W, H); c.textAlign = 'center'; c.fillStyle = c.strokeStyle = '#efe6d2'; c.shadowColor = 'rgba(0,0,0,.9)'; c.shadowBlur = 6;
    const rel = (b) => { let r = b - head; r = ((r + Math.PI) % TAU + TAU) % TAU - Math.PI; return r; };
    for (let d = 0; d < 360; d += 15) {
      const r = rel(d * Math.PI / 180), x = mid + r * ppr; if (Math.abs(r) > 1.0) continue;
      const card = d % 90 === 0, mid8 = d % 45 === 0; c.lineWidth = card ? 4 : 3;
      c.beginPath(); c.moveTo(x, H - 8); c.lineTo(x, H - (card ? 36 : mid8 ? 28 : 18)); c.stroke();
      if (mid8) { c.font = (card ? '700 44px' : '500 30px') + ' Cinzel, serif'; c.globalAlpha = card ? 1 : 0.7; c.fillText({ 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }[d], x, 38); c.globalAlpha = 1; }
    }
    const g = typeof Journey !== 'undefined' && Journey.goal && Journey.goal();
    if (g) { const b = Math.atan2(g.at.x - player.pos.x, -(g.at.z - player.pos.z)); let r = rel(b); const off = Math.abs(r) > 1.0; r = clamp(r, -1.0, 1.0); const x = mid + r * ppr;
      c.fillStyle = '#e8c47a'; c.shadowBlur = 10; c.beginPath(); c.moveTo(x, 52); c.lineTo(x + 12, 68); c.lineTo(x, 84); c.lineTo(x - 12, 68); c.closePath(); c.globalAlpha = off ? 0.55 : 1; c.fill(); c.globalAlpha = 1; }
    c.fillStyle = '#e8c47a'; c.beginPath(); c.moveTo(mid, H - 6); c.lineTo(mid - 9, H); c.lineTo(mid + 9, H); c.fill();
  },
};
