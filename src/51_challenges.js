// ============================================================================
//  Challenges: carved marker posts around the valley. Press E to read one; it
//  stays in the corner of your eye until you do it. Each earns a carved token,
//  and every token makes you a little stronger (more stamina).
// ============================================================================
const Challenges = {
  list: [], active: [],
  def() {
    const S = SITES, near = (s, d) => Math.hypot(player.pos.x - s.x, player.pos.z - s.z) < d;
    const fp = RIVER.pts.find((q) => q.s > RIVER.fallS + 40);
    const lakeFar = { x: LAKE.x + Math.cos(0.35) * (LAKE.r + 6), z: LAKE.z + Math.sin(0.35) * (LAKE.r + 6) };
    return [
      { id: 'summit', name: 'Before the Sun Goes Down', text: 'Stand by the cairn on Frostgap Summit within six hours.', post: { x: S.cairn.x - 60, z: S.cairn.z + 120 },
        start(c) { c.deadline = DayNight.total + 6; }, check: () => near(S.cairn, 8), fail: (c) => DayNight.total > c.deadline },
      { id: 'tower', name: 'Watchtower Run', text: 'From the Standing Stones, reach the top of the Old Watchtower in four minutes.', post: { x: S.circle.x + 12, z: S.circle.z + 4 },
        start(c) { c.t0 = performance.now(); }, check: () => near(S.tower, 4) && player.pos.y > S.tower.top - 0.5, fail: (c) => performance.now() - c.t0 > 240000, timer: (c) => 240 - (performance.now() - c.t0) / 1000 },
      { id: 'swim', name: 'Across Glassmere', text: 'Swim from the cabin to the marker post on the far shore.', post: { x: S.cabin.door.x + 4, z: S.cabin.door.z + 4 }, marker: lakeFar,
        check: () => near(lakeFar, 6) },
      { id: 'falls', name: 'The Hidden Door', text: '"The river keeps a room behind its loudest voice." Find it.', post: { x: S.bridge.x + 8, z: S.bridge.z + 8 },
        check: () => Math.hypot(player.pos.x - CAVES[1].room.c.x, player.pos.z - CAVES[1].room.c.z) < CAVES[1].room.r && player.inCave },
      { id: 'night', name: 'Night Watch', text: 'Between dusk and dawn, spot both an owl and a bat.', post: { x: S.elder.x - 14, z: S.elder.z + 14 },
        start(c) { c.seen = {}; }, spot(c, a) { if ((DayNight.hour > 19 || DayNight.hour < 6) && (a.key === 'owl' || a.key === 'bat')) c.seen[a.key] = true; }, check: (c) => c.seen && c.seen.owl && c.seen.bat },
      { id: 'dawn', name: 'Dawn Chorus', text: 'Spot the grey heron before eight in the morning.', post: { x: MARSH.x + 140, z: MARSH.z - 86 },
        start(c) { c.ok = false; }, spot(c, a) { if (a.key === 'heron' && DayNight.hour > 3 && DayNight.hour < 8) c.ok = true; }, check: (c) => c.ok },
      { id: 'forage', name: 'Forager', text: 'Gather five chanterelles for the long walk.', post: { x: START.x + 30, z: START.z - 12 },
        check: () => (Inventory.items.chanterelle || 0) >= 5 },
      { id: 'deep', name: 'Light in the Deep', text: 'Reach the heart of the Deepdelve at night, by lantern light.', post: { x: CAVES[0].entrance.x + 6, z: CAVES[0].entrance.z - 6 },
        check: () => player.lantern && (DayNight.hour > 20 || DayNight.hour < 5) && Math.hypot(player.pos.x - CAVES[0].room.c.x, player.pos.z - CAVES[0].room.c.z) < CAVES[0].room.r && player.inCave },
      { id: 'noon', name: 'Noon at the Stones', text: 'Stand on the altar stone at midday.', post: { x: S.circle.x - 12, z: S.circle.z - 6 },
        check: () => near(S.circle, 1.4) && player.pos.y > height(S.circle.x, S.circle.z) + 0.3 && DayNight.hour > 11.5 && DayNight.hour < 12.5 },
    ];
  },
  init() {
    for (const c of this.def()) {
      const x = c.post.x, z = c.post.z, y = height(x, z);
      const g = new Geo();
      addTube(g, [new V3(0, -0.3, 0), new V3(0, 1.1, 0), new V3(0.02, 1.4, 0)], [0.08, 0.075, 0.05], 7, 1, 0.5, null, () => [0.55, 0.45, 0.33]);
      addBox(g, new V3(0, 1.15, 0.08), new V3(0.22, 0.3, 0.04), 0, [0.7, 0.56, 0.38]);                         // carved board
      for (let k = 0; k < 5; k++) { const a = k * 1.3; addBox(g, new V3(Math.cos(a) * 0.3, 0.05, Math.sin(a) * 0.3), new V3(0.22, 0.14, 0.18), a, [0.7, 0.68, 0.64]); }
      const m = place(new THREE.Mesh(g.build(true), woodMat()), x, y, z, Math.random() * 6);
      const tok = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 16), new THREE.MeshStandardMaterial({ color: 0xc8a060, emissive: 0x553310, emissiveIntensity: 0.6, roughness: 0.4 }));
      tok.rotation.x = Math.PI / 2; tok.position.set(x, y + 0.9, z); scene.add(tok);
      c.tok = tok; c.state = 'idle';
      addObstacle(x, z, 0.12, 1.3, 'post');
      addInteract({ pos: new V3(x, y + 1.1, z), r: 2.8, label: () => c.state === 'done' ? `${c.name} — done` : c.state === 'active' ? `${c.name} — in progress` : `Read the carving: ${c.name}`,
        act: () => this.accept(c) });
      if (c.marker) { const mk = place(new THREE.Mesh(g.build(true), woodMat()), c.marker.x, Math.max(height(c.marker.x, c.marker.z), LAKE.level), c.marker.z); }
      this.list.push(c);
    }
  },
  accept(c) {
    if (c.state !== 'idle') { toast(`<b>${c.name}</b><br><i>${c.text}</i>`, 3500); return; }
    c.state = 'active'; if (c.start) c.start(c);
    this.active.push(c); this.render();
    Audio_.scribble();
    toast(`<b>${c.name}</b><br><i>${c.text}</i>`, 6000);
  },
  onSpot(a) { for (const c of this.active) if (c.spot) c.spot(c, a); },
  update(dt) {
    this.t = (this.t || 0) + dt;
    for (const c of this.list) if (c.tok && c.state !== 'done') { c.tok.rotation.z += dt * 1.2; c.tok.material.emissiveIntensity = 0.4 + 0.3 * Math.sin(this.t * 2); }
    if (this.t < 0.25) return; this.t = 0;
    for (const c of [...this.active]) {
      if (c.check(c)) this.complete(c);
      else if (c.fail && c.fail(c)) { c.state = 'idle'; this.active.splice(this.active.indexOf(c), 1); toast(`<i>${c.name} — not this time. The post is still there.</i>`, 3500); }
    }
    this.render();
  },
  complete(c) {
    c.state = 'done'; this.active.splice(this.active.indexOf(c), 1);
    if (c.tok) c.tok.visible = false;
    Inventory.add('token', 1, true);
    player.maxStamina += 12; player.stamina = player.maxStamina;
    Discovery.title(c.name, 'challenge complete · stamina grows');
    Audio_.chord();
    this.render();
  },
  render() {
    const el = $('quests');
    el.innerHTML = this.active.map((c) => `<div>◇ ${c.name}${c.timer ? ` <span class="qt">${Math.max(0, Math.ceil(c.timer(c)))}s</span>` : ''}</div>`).join('');
  },
};
