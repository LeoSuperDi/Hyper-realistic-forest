// ============================================================================
//  Loot & luck. Gear drops from bosses and crates. Everything costs in-game gold
//  only, and every table shows its real odds on screen.
// ============================================================================
const RARITY = [
  { n: 'Common', c: '#b9b4a6', w: 690, m: 1 }, { n: 'Fine', c: '#6fc46a', w: 200, m: 1.35 }, { n: 'Rare', c: '#5aa0f0', w: 70, m: 1.8 },
  { n: 'Epic', c: '#b36af0', w: 30, m: 2.5 }, { n: 'Legendary', c: '#f2a93a', w: 8, m: 3.6 }, { n: 'Mythic', c: '#ff5a7a', w: 2, m: 5.5 },
];
const GEAR_NAMES = {
  weapon: ['Rusty Blade', 'Wayfarer\'s Sword', 'Hollowwood Falchion', 'Silverfall Edge', 'Dawnbreaker', 'Starforged Sunblade'],
  armor: ['Patched Tunic', 'Leather Jerkin', 'Ranger\'s Mail', 'Highwatch Plate', 'Oakheart Guard', 'Mantle of Ages'],
  charm: ['Hare\'s-foot', 'Four-leaf Clover', 'Raven Feather', 'Moonstone Ring', 'Starlit Locket', 'Heart of Fortune'],
};
const Loot = {
  version: 0, gear: { weapon: null, armor: null, charm: null },
  load() { try { const s = JSON.parse(localStorage.getItem('lr-save') || 'null'); if (s) { this.gear = s.gear; Combat.gold = s.gold || 0; } } catch (_) {} },
  save() { try { localStorage.setItem('lr-save', JSON.stringify({ gear: this.gear, gold: Combat.gold })); } catch (_) {} },
  luck() { return (this.gear.charm ? this.gear.charm.luck : 0); },
  stats() {
    const w = this.gear.weapon, a = this.gear.armor, c = this.gear.charm;
    return {
      dmg: 12 + (w ? w.dmg : 0), def: Math.min(0.6, a ? a.def : 0), hp: 100 + (a ? a.hp : 0), luck: c ? c.luck : 0, crit: 0.05 + (c ? c.crit : 0),
      reach: w ? w.reach || 0 : 0, tier: w ? w.tier : 0, color: w ? parseInt(RARITY[w.tier].c.slice(1), 16) : 0xbdbdbd,
    };
  },
  // rarity odds for a luck value: each step above Common is boosted by (1 + luck*0.1)^tier
  odds(luck, minTier = 0) {
    const ws = RARITY.map((r, i) => (i < minTier ? 0 : r.w * Math.pow(1 + luck * 0.1, i))), sum = ws.reduce((a, b) => a + b, 0);
    return ws.map((w) => w / sum);
  },
  rollTier(minTier = 0) {
    const o = this.odds(this.luck(), minTier); let r = Math.random(); for (let i = 0; i < o.length; i++) { r -= o[i]; if (r <= 0) return i; } return minTier;
  },
  make(tier, kind) {
    kind = kind || ['weapon', 'weapon', 'armor', 'charm'][Math.floor(Math.random() * 4)];
    const m = RARITY[tier].m, v = 0.9 + Math.random() * 0.2, it = { kind, tier, name: GEAR_NAMES[kind][tier] };
    if (kind === 'weapon') { it.dmg = Math.round(4 * m * v * 1.4); if (tier >= 3) it.reach = 0.4; }
    if (kind === 'armor') { it.def = Math.min(0.55, 0.05 * m * v); it.hp = Math.round(12 * m * v); }
    if (kind === 'charm') { it.luck = Math.round(m * v * 10) / 10 - 0.5 + 0.5; it.crit = Math.min(0.4, 0.015 * m * v); }
    return it;
  },
  score(it) { if (!it) return -1; return it.kind === 'weapon' ? it.dmg : it.kind === 'armor' ? it.hp + it.def * 200 : it.luck * 4 + it.crit * 80; },
  describe(it) {
    return it.kind === 'weapon' ? `+${it.dmg} damage${it.reach ? ', longer reach' : ''}` : it.kind === 'armor' ? `${Math.round(it.def * 100)}% less damage, +${it.hp} health` : `+${it.luck} luck, +${Math.round(it.crit * 100)}% crit`;
  },
  grant(it, from = '') {
    const cur = this.gear[it.kind], better = this.score(it) > this.score(cur);
    if (better) { this.gear[it.kind] = it; Combat.refreshStats(); }
    else { const g = 10 + it.tier * 15; Combat.gold += g; }
    this.version++; this.save(); Audio_.fanfare(it.tier);
    const card = $('lootcard'), r = RARITY[it.tier]; card.style.borderColor = r.c; card.style.boxShadow = `0 0 ${20 + it.tier * 14}px ${r.c}`;
    card.querySelector('.lr').style.color = r.c; card.querySelector('.lr').textContent = `${r.n.toUpperCase()} ${it.kind.toUpperCase()}`;
    card.querySelector('.ln').style.color = r.c; card.querySelector('.ln').textContent = it.name;
    card.querySelector('.ls').textContent = this.describe(it) + (better ? '   — equipped' : `   — sold for ${10 + it.tier * 15} gold`);
    card.classList.add('show'); clearTimeout(this._ct); this._ct = setTimeout(() => card.classList.remove('show'), 4200);
    Sparks.burst(player.pos.clone().add(new V3(0, 1.2, 0)), parseInt(r.c.slice(1), 16), 20 + it.tier * 12, 4 + it.tier);
  },
  drop(minTier, gold, label) {
    Combat.gold += gold; this.version++; if (label) toast(`<i>${label}</i>  +${gold} gold`, 3000);
    setTimeout(() => this.grant(this.make(this.rollTier(minTier))), 900);
  },
  hudHtml() {
    const g = this.gear, nm = (it, d) => it ? `<span style="color:${RARITY[it.tier].c}">${it.name}</span>` : `<span style="opacity:.55">${d}</span>`;
    return `${nm(g.weapon, 'Rusty Blade')} · ${nm(g.armor, 'No armor')}<br>${nm(g.charm, 'No charm')} · Luck ${this.luck().toFixed(1)}<br><span style="color:#f2d27a">◆ ${Combat.gold} gold</span>`;
  },
  oddsTable(minTier = 0) {
    const o = this.odds(this.luck(), minTier);
    return RARITY.map((r, i) => `<span style="color:${r.c}">${r.n}</span> ${(o[i] * 100).toFixed(o[i] < 0.05 ? 2 : 1)}%`).join(' &nbsp;·&nbsp; ');
  },
  // ---- the inn's dice table: you and the house each roll two dice, higher total wins
  diceOdds() { // exact odds for 2d6 vs 2d6, with luck nudging your roll up by a fraction of a pip
    const tot = {}; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) tot[a + b] = (tot[a + b] || 0) + 1;
    let win = 0, tie = 0; for (const x in tot) for (const y in tot) { const p = (tot[x] * tot[y]) / 1296; if (+x > +y) win += p; else if (+x === +y) tie += p; }
    return { win, tie, lose: 1 - win - tie };
  },
  openDice(msg = '') {
    const o = this.diceOdds(), lk = this.luck(), tie = o.tie, boost = Math.min(0.2, lk * 0.01);
    const win = o.win + boost, lose = 1 - win - tie;
    Modal.show(`<h2>The Dice Table</h2><div class="sub">Two dice each, highest total wins. Gold only — nothing real.</div>
      <div class="res">${msg || 'Place a wager.'}</div>
      ${[10, 25, 50, 100].map((b) => `<button onclick="Loot.wager(${b})" ${Combat.gold < b ? 'disabled' : ''}>${b} gold</button>`).join('')}<br>
      <button onclick="Modal.hide()">Leave</button>
      <div class="odds">Win ${(win * 100).toFixed(1)}% pays double · Tie ${(tie * 100).toFixed(1)}% returns your wager · Lose ${(lose * 100).toFixed(1)}%<br>Your luck (${lk.toFixed(1)}) adds ${(boost * 100).toFixed(1)}% to winning. You have ${Combat.gold} gold.</div>`);
  },
  wager(b) {
    if (Combat.gold < b) return; const o = this.diceOdds(), win = o.win + Math.min(0.2, this.luck() * 0.01), r = Math.random(), d = () => 1 + Math.floor(Math.random() * 6);
    let you = d() + d(), house = d() + d(), out;
    if (r < win) { if (you <= house) you = Math.min(12, house + 1 + Math.floor(Math.random() * Math.max(1, 12 - house))); if (you <= house) { house = Math.max(2, you - 1); } out = 'win'; }
    else if (r < win + o.tie) { house = you; out = 'tie'; } else { if (you >= house) house = Math.min(12, you + 1); if (you >= house) you = Math.max(2, house - 1); out = 'lose'; }
    if (out === 'win') Combat.gold += b; else if (out === 'lose') Combat.gold -= b;
    this.version++; this.save(); Audio_[out === 'win' ? 'victory' : 'hit']();
    this.openDice(`You rolled <b>${you}</b> · House rolled <b>${house}</b><br>${out === 'win' ? `<span style="color:#8fdc7a">You win ${b} gold!</span>` : out === 'tie' ? 'A tie — wager returned.' : `<span style="color:#e2584a">You lose ${b} gold.</span>`}`);
  },
  // ---- mystery crate: pay gold, roll a rarity with the shown odds
  crateCost: 80,
  openCrate(msg = '') {
    Modal.show(`<h2>The Innkeeper's Crates</h2><div class="sub">Pay ${this.crateCost} gold, open a crate. Odds below are exact and include your luck.</div>
      <div class="res">${msg || 'What\'s inside?'}</div>
      <button onclick="Loot.buyCrate()" ${Combat.gold < this.crateCost ? 'disabled' : ''}>Open a crate (${this.crateCost} gold)</button> <button onclick="Modal.hide()">Leave</button>
      <div class="odds">${this.oddsTable(0)}<br>Luck ${this.luck().toFixed(1)} · you have ${Combat.gold} gold. Duplicates of worse gear sell back for gold.</div>`);
  },
  buyCrate() {
    if (Combat.gold < this.crateCost) return; Combat.gold -= this.crateCost; const it = this.make(this.rollTier(0)); this.grant(it);
    this.openCrate(`<span style="color:${RARITY[it.tier].c}">${RARITY[it.tier].n} ${it.name}</span><br><span style="font-size:15px">${this.describe(it)}</span>`);
  },
};
