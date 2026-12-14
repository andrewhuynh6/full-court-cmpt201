// FULL COURT — the training centre: a floor of real rooms around a practice court.
// It starts with one court; each part you buy builds its room. The first six rooms are here,
// the other six are in arena-rooms.js. `owned` says which to build.

const ArenaTraining = (() => {
  // Where everything goes: [left, right, back, front]. The back row of rooms stands against the
  // back wall, a hallway runs in front of it, then the courts, the wet rooms, the lab and the track.
  const PLAN = {
    locker: [-22, -14.7, -14.5, -6.4], physio: [-14.7, -7.35, -14.5, -6.4], nutrition: [-7.35, 0, -14.5, -6.4],
    weights: [0, 7.35, -14.5, -6.4], film: [7.35, 14.7, -14.5, -6.4], analytics: [14.7, 22, -14.5, -6.4],
    court2: [-22, -10.8, -4, 10], machine: [0.6, 8, -4, 10], ice: [8, 15, -4, 3], hydro: [8, 15, 3, 10], lab: [15, 22, -4, 10],
    track: [-22, 22, 10.4, 13.6],
  };
  const COURT = -5.1, COURT2 = -16.4, COURT_Z = 3;   // middle of each practice court

  // ── Shared pieces ────────────────────────────────────────────────
  const arc = (a, b, k, peak) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + peak * 4 * k * (1 - k), a[2] + (b[2] - a[2]) * k];
  const clamp = v => Math.max(0, Math.min(1, v));
  const ease = v => { const k = clamp(v); return k * k * (3 - 2 * k); };
  const TRACK = { shirt: '#c2410c', trim: '#f8fafc', shorts: '#111827', shoes: '#111827' };
  const STAFF = { shirt: '#1f2937', trim: '#e5e7eb', pants: true, sleeves: true, shoes: '#18181b', plain: true };
  const font = size => `bold ${size}px 'Bebas Neue', Impact, sans-serif`;
  const screenOf = map => new THREE.MeshBasicMaterial({ map, toneMapped: false });

  function who(group, opts, x, z, turn = 0, y = 0) {
    const p = ArenaKit.person(opts);
    group.add(p.root);
    p.root.position.set(x, y, z);
    p.root.rotation.y = turn;
    return p;
  }
  const face = (p, x, z) => { p.root.rotation.y = Math.atan2(x - p.root.position.x, z - p.root.position.z); };
  // A point in front of someone: where their hands are.
  const ahead = (p, reach, y) => [p.root.position.x + Math.sin(p.root.rotation.y) * reach, y, p.root.position.z + Math.cos(p.root.rotation.y) * reach];
  function sub(parent, x, z, turn = 0) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = turn;
    parent.add(g);
    return g;
  }
  // Keeps the feet still while the hips travel back and forth (squats, deadlifts).
  function hinge(p, hip, knee, lean) {
    p.legs.forEach(l => { l.hip.rotation.x = -hip; l.knee.rotation.x = knee; });
    p.spine.rotation.x = lean;
    p.head.rotation.x = -lean * 0.6;
    ArenaKit.plant(p);
    p.body.position.z = -(0.44 * Math.sin(hip) - 0.46 * Math.sin(knee - hip));
  }

  // A flat patch on the floor that marks out an area.
  function mat(group, x, z, w, d, hex, y = 0.008) {
    const m = ArenaKit.mesh(group, new THREE.PlaneGeometry(w, d), ArenaKit.std(hex, 0.9), x, y, z);
    m.rotation.x = -Math.PI / 2;
    m.receiveShadow = true;
    return m;
  }
  function sign(group, text, note, x, y, z, w = 3.4) {
    const map = ArenaKit.texture(512, 144, (ctx, W, H) => {
      ctx.fillStyle = '#0b1228'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#fb923c'; ctx.fillRect(0, H - 10, W, 10);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff'; ctx.font = font(note ? 68 : 84); ctx.fillText(text, W / 2, H * (note ? 0.36 : 0.5), W - 24);
      if (note) { ctx.fillStyle = '#fdba74'; ctx.font = font(34); ctx.fillText(note, W / 2, H * 0.74, W - 24); }
    });
    return ArenaKit.mesh(group, new THREE.PlaneGeometry(w, w * 144 / 512), screenOf(map), x, y, z);
  }

  const glass = () => ArenaKit.once('pane', () => new THREE.MeshStandardMaterial({ color: ArenaKit.color('#cfe8ff'), roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.14, depthWrite: false }));
  const tiles = () => ArenaKit.once('wet tiles', () => ArenaKit.texture(384, 384, (ctx, W, H) => {
    ctx.fillStyle = '#9fc0cc'; ctx.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 48) for (let y = 0; y < H; y += 48) { ctx.fillStyle = (x + y) / 48 % 2 ? '#b5d0da' : '#a9c8d3'; ctx.fillRect(x + 2, y + 2, 44, 44); }
  }));

  // A run of partition: a low solid base, glass above it and a rail on top. along: 'x' or 'z'.
  function partition(g, along, from, to, at, base, top, tone) {
    const { solid, bit, G, mesh } = ArenaKit;
    const length = to - from, mid = (from + to) / 2, where = y => along === 'x' ? [mid, y, at] : [at, y, mid];
    const size = (h, thick) => along === 'x' ? G.box(length, h, thick) : G.box(thick, h, length);
    const bits = [bit(size(base, 0.12), tone, where(base / 2))];
    if (top > base) {
      bits.push(bit(size(0.05, 0.1), '#94a3b8', where(top)));
      for (let d = from; d <= to + 0.01; d += length / Math.max(1, Math.round(length / 1.8))) bits.push(bit(G.box(0.07, top, 0.07), '#94a3b8', along === 'x' ? [d, top / 2, at] : [at, top / 2, d]));
      const pane = mesh(g, along === 'x' ? G.box(length, top - base, 0.02) : G.box(0.02, top - base, length), glass(), ...where((top + base) / 2));
      pane.renderOrder = 3;
    }
    solid(g, bits, false, 0.8);
  }

  // One room: its floor, side walls, a front wall with a doorway and its sign.
  // look: floor colour (or 'tile'), sign text and note, and dark = closed walls (the film room).
  function shell(g, id, { floor, name, note, dark = false, tone = '#334155' }) {
    const [x0, x1, z0, z1] = PLAN[id], w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    if (floor === 'tile') {
      const map = tiles();
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      const m = ArenaKit.mesh(g, new THREE.PlaneGeometry(w - 0.1, d - 0.1), new THREE.MeshStandardMaterial({ map, roughness: 0.25 }), cx, 0.006, cz);
      m.rotation.x = -Math.PI / 2;
      m.material.map.repeat.set(2, 2);
      m.receiveShadow = true;
    } else mat(g, cx, cz, w - 0.1, d - 0.1, floor, 0.006);
    const side = dark ? 2.3 : 1.8, low = dark ? side : 0.4;
    partition(g, 'z', z0, z1, x0 + 0.08, low, side, tone);
    partition(g, 'z', z0, z1, x1 - 0.08, low, side, tone);
    const door = Math.min(1.9, w * 0.3);
    for (const [from, to] of [[x0, cx - door / 2], [cx + door / 2, x1]]) partition(g, 'x', from, to, z1 - 0.08, dark ? 0.6 : 0.3, dark ? 0.6 : 1.05, tone);
    if (z0 <= -14.5) {              // the back row hangs its sign high on the building's back wall
      ArenaKit.solid(g, [ArenaKit.bit(ArenaKit.G.box(w - 0.5, 0.16, 0.06), '#ea580c', [cx, 3.95, -14.47])]);
      sign(g, name, note, cx, 4.5, -14.42, 3.6);
    } else {                        // the others have their own low back wall
      partition(g, 'x', x0, x1, z0 + 0.1, 1.35, 1.35, tone);
      sign(g, name, note, cx, 0.82, z0 + 0.18, 2.9);
    }
    return { cx, cz, x0, x1, z0, z1 };
  }

  const woodFloor = (key, w, d, lines) => ArenaKit.once(key, () => ArenaKit.texture(w, d, (ctx, W, H) => {
    for (let y = 0; y < H; y += 12) { const tone = ((y * 7919) % 97) / 97; ctx.fillStyle = `rgb(${198 + tone * 30}, ${142 + tone * 28}, ${84 + tone * 22})`; ctx.fillRect(0, y, W, 12); ctx.fillStyle = 'rgba(80,44,16,.3)'; ctx.fillRect((y * 53) % W, y, 2, 12); }
    ctx.strokeStyle = '#fbf7ee'; ctx.lineWidth = 8; ctx.strokeRect(6, 6, W - 12, H - 12);
    lines(ctx, W, H);
  }));
  function laid(group, map, w, d, x, z) {
    const floor = ArenaKit.mesh(group, new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map, roughness: 0.3 }), x, 0.014, z);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
  }
  const courtWood = () => woodFloor('half court', 768, 768, (ctx, W, H) => {
    ctx.fillStyle = 'rgba(178,58,22,.85)'; ctx.fillRect(0, H * 0.34, W * 0.5, H * 0.32); ctx.strokeRect(0, H * 0.34, W * 0.5, H * 0.32);
    ctx.beginPath(); ctx.arc(W * 0.5, H / 2, H * 0.16, -Math.PI / 2, Math.PI / 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(W * 0.14, H / 2, H * 0.42, -Math.PI / 2, Math.PI / 2); ctx.stroke();
  });
  // side = 1: the post stands to the left of the rim. side = -1: to the right.
  function hoop(group, x, z, side = 1) {
    const { solid, bit, G, mesh, std } = ArenaKit;
    const at = d => x - d * side;
    solid(group, [bit(G.box(0.9, 0.35, 0.9), '#1d2a6b', [at(1.1), 0.18, z]), bit(G.cyl(0.1, 0.1, 3.4), '#374151', [at(1.1), 1.7, z]),
      bit(G.box(0.8, 0.12, 0.12), '#374151', [at(0.7), 3.3, z]), bit(G.box(0.07, 1.05, 1.8), '#f8fafc', [at(0.3), 3.45, z]),
      bit(G.box(0.02, 0.45, 0.6), '#c2410c', [at(0.255), 3.3, z]), bit(G.box(0.02, 0.35, 0.5), '#f8fafc', [at(0.25), 3.3, z])], true);
    mesh(group, new THREE.TorusGeometry(0.23, 0.018, 8, 28), std('#ff5a0a', 0.35, 0.6), x, 3.05, z).rotation.x = Math.PI / 2;
    mesh(group, new THREE.CylinderGeometry(0.22, 0.14, 0.42, 14, 3, true), new THREE.MeshBasicMaterial({ color: '#ffffff', wireframe: true }), x, 2.83, z);
  }
  function ballRack(group, x, z, turn = 0) {
    const { solid, bit, G, basketball } = ArenaKit;
    const g = sub(group, x, z, turn), rack = [];
    [-0.9, 0.9].forEach(dx => rack.push(bit(G.box(0.07, 1.25, 0.5), '#9ca3af', [dx, 0.63, 0])));
    [0.4, 1.0].forEach(y => rack.push(bit(G.box(1.9, 0.05, 0.5), '#6b7280', [0, y, 0])));
    solid(g, rack, true);
    [0.56, 1.16].forEach(y => { for (let i = 0; i < 6; i++) basketball(g).position.set(-0.72 + i * 0.29, y, 0); });
  }

  // ── The building ─────────────────────────────────────────────────
  // Floor, hallway, back wall with windows and the centre's sign, and low outer walls.
  function building(group) {
    const { mesh, solid, bit, G, texture, lit } = ArenaKit;
    const rubber = ArenaKit.once('rubber', () => texture(512, 512, (ctx, W, H) => {
      ctx.fillStyle = '#272b34'; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 5000; i++) { ctx.fillStyle = ['#3a404c', '#1d2027', '#59606e'][i % 3]; ctx.fillRect((i * 193) % W, (i * 389 + i * i) % H, 2, 2); }
      ctx.strokeStyle = '#1a1d24'; ctx.lineWidth = 3; ctx.strokeRect(0, 0, W, H);
    }));
    rubber.wrapS = rubber.wrapT = THREE.RepeatWrapping;
    rubber.repeat.set(10, 7);
    const floor = mesh(group, new THREE.PlaneGeometry(45.2, 29.4), new THREE.MeshStandardMaterial({ map: rubber, roughness: 0.85 }), 0, 0, -0.3);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    mat(group, 0, -5.2, 44.4, 2.3, '#6b7280', 0.004);
    for (const z of [-6.3, -4.1]) mat(group, 0, z, 44.4, 0.09, '#ea580c', 0.007);

    const bits = [bit(G.box(45.2, 5.2, 0.35), '#d5d8de', [0, 2.6, -14.7]), bit(G.box(45.2, 1.0, 0.05), '#1d2a6b', [0, 0.5, -14.5]),
      bit(G.box(45.2, 0.2, 0.5), '#475569', [0, 5.25, -14.65]),
      bit(G.box(0.3, 2.2, 29.2), '#c3c7cf', [-22.45, 1.1, -0.3]), bit(G.box(0.3, 1.0, 29.2), '#c3c7cf', [22.45, 0.5, -0.3]),
      bit(G.box(45.2, 0.3, 0.3), '#475569', [0, 0.15, 14.3])];
    for (const x of [-22, -14.7, -7.35, 0, 7.35, 14.7, 22]) bits.push(bit(G.box(0.3, 5.2, 0.3), '#475569', [x, 2.6, -14.45]));
    bits.push(bit(G.box(10.4, 1.9, 0.3), '#d5d8de', [0, 6.2, -14.75]));
    solid(group, bits, false, 0.9);
    for (const x of [-18.35, -11, 18.35]) for (const dx of [-1.9, 1.9]) mesh(group, G.box(1.6, 0.8, 0.05), lit('#bfe0ff'), x + dx, 3.3, -14.48);
    sign(group, 'CMPT201 PERFORMANCE CENTRE', 'PUT IN THE REPS', 0, 6.15, -14.55, 7.6);

    // wall clock that runs
    const clock = texture(128, 128, (ctx, W, H, t = 0) => {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(64, 64, 62, 0, 7); ctx.fill();
      ctx.strokeStyle = '#111827'; ctx.lineWidth = 6; ctx.stroke();
      const hand = (turn, len, width, tone) => { ctx.strokeStyle = tone; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(64, 64); ctx.lineTo(64 + Math.sin(turn) * len, 64 - Math.cos(turn) * len); ctx.stroke(); };
      hand(t * 0.02 + 5, 30, 7, '#111827'); hand(t * 0.2, 44, 5, '#111827'); hand(t * Math.PI / 3, 48, 2, '#dc2626');
    });
    const dial = mesh(group, new THREE.CircleGeometry(0.55, 32), new THREE.MeshBasicMaterial({ map: clock, transparent: true, toneMapped: false }), 4.7, 6.15, -14.55);
    dial.raycast = () => {};
    let ticked = -1;
    return t => { if (Math.abs(t - ticked) > 0.5) { ticked = t; clock.userData.redraw(t); } };
  }

  // What you start with: a practice court running three real drills, a coach and two players in the hallway.
  function base(g) {
    const { person, pose, plant, basketball, solid, bit, G, mesh, std } = ArenaKit;
    const hx = COURT - 3.8, hz = COURT_Z;
    laid(g, courtWood(), 11, 11, COURT, COURT_Z);
    hoop(g, hx, hz);

    // Shooting drill: the shooter works around five spots, a rebounder catches, a passer feeds.
    const SPOTS = [-68, -34, 0, 34, 68].map(a => [hx + 5.2 * Math.cos(a * Math.PI / 180), hz + 5.2 * Math.sin(a * Math.PI / 180)]);
    SPOTS.forEach(([x, z]) => mesh(g, new THREE.RingGeometry(0.22, 0.32, 24), std('#f8fafc'), x, 0.022, z).rotation.x = -Math.PI / 2);
    const ORDER = [0, 1, 2, 3, 4, 3, 2, 1], CYCLE = 3.4;
    const shooter = who(g, { ...TRACK, number: 7, club: 'CMPT201', seed: 4 }, ...SPOTS[0]);
    const rebounder = who(g, { ...TRACK, shirt: '#334155', number: 12, club: 'CMPT201', seed: 1 }, hx + 0.9, hz - 0.7);
    const passer = who(g, { ...TRACK, shirt: '#f8fafc', trim: '#c2410c', number: 4, club: 'CMPT201', seed: 6 }, hx + 2.3, hz + 0.2);
    const ball = basketball(g);

    // Dribbling through cones, changing hands at each one.
    [0, 1, 2, 3, 4].forEach(i => {
      mesh(g, G.cyl(0.03, 0.2, 0.5), std('#f97316', 0.6), -9.2 + i * 2, 0.26, 9.25, true);
      mesh(g, G.box(0.42, 0.04, 0.42), std('#111827'), -9.2 + i * 2, 0.02, 9.25);
    });
    const dribbler = who(g, { ...TRACK, number: 23, club: 'CMPT201', seed: 3 }, -9, 9.2), dribble = basketball(g);

    // Defensive slides along the baseline behind the court.
    mat(g, -5.6, -3.2, 7.6, 0.06, '#facc15', 0.012);
    const slider = who(g, { ...TRACK, shirt: '#1d4ed8', number: 21, club: 'CMPT201', seed: 8 }, -5, -3.2);

    // Coach with a clipboard, a ball rack, water and a towel bench.
    const coach = who(g, { ...STAFF, seed: 2 }, -1.5, 6.1);
    face(coach, hx + 3, hz);
    solid(coach.arms[0].elbow, [bit(G.box(0.24, 0.32, 0.03), '#f8fafc', [0, -0.34, 0.06])]);
    ballRack(g, 0, -0.4, Math.PI / 2);
    solid(g, [bit(G.box(0.55, 0.1, 2.6), '#a16207', [0, 0.46, 8.1]), ...[6.9, 9.3].map(z => bit(G.box(0.4, 0.42, 0.1), '#374151', [0, 0.21, z])),
      bit(G.box(0.55, 0.9, 0.9), '#f8fafc', [0, 0.45, 5.0]), bit(G.cyl(0.2, 0.2, 0.5), '#38bdf8', [0, 1.15, 4.8]), bit(G.cyl(0.2, 0.2, 0.5), '#f97316', [0, 1.15, 5.22]),
      bit(G.box(0.4, 0.16, 0.5), '#e2e8f0', [0, 0.59, 7.4]), bit(G.box(0.4, 0.16, 0.5), '#fdba74', [0, 0.59, 8.6])], true);

    // Two players walking the hallway with their bags.
    const walkers = [[0, 9, '#475569'], [2.6, 11, '#0f766e']].map(([offset, seed, shirt]) => {
      const p = who(g, { ...TRACK, shirt, plain: true, seed }, 0, -5.2);
      solid(p.arms[1].elbow, [bit(G.box(0.24, 0.3, 0.55), '#111827', [0.02, -0.5, 0])]);
      return { p, offset };
    });

    return t => {
      const n = Math.floor(t / CYCLE), p = t - n * CYCLE, spot = SPOTS[ORDER[n % 8]], before = SPOTS[ORDER[(n + 7) % 8]];
      const move = ease(p / 0.9), moving = p < 0.9;
      shooter.root.position.set(before[0] + (spot[0] - before[0]) * move, 0, before[1] + (spot[1] - before[1]) * move);
      face(shooter, ...(moving && Math.abs(spot[1] - before[1]) > 0.5 ? [hx + 2, hz] : [hx, hz]));
      const set = ease((p - 1.7) / 0.3), release = ease((p - 1.95) / 0.15), rest = ease((p - 2.85) / 0.45);
      const dip = p > 1.2 && p < 1.95 ? Math.sin((p - 1.2) / 0.75 * Math.PI) * 0.75 : 0;
      pose(shooter, {
        stride: moving ? 0.45 * Math.sin(p / 0.9 * Math.PI) : 0, phase: t * 9, crouch: moving ? 0.25 : dip + 0.12,
        reach: p < 1.7 ? (p > 0.85 ? 0.9 : 0.3) : 0, up: set * (1 - rest),
        lift: p > 1.85 && p < 2.45 ? Math.sin((p - 1.85) / 0.6 * Math.PI) * 0.28 : 0,
      });
      if (release && rest < 1) shooter.arms[1].elbow.rotation.x = -0.1;   // follow through: held until the ball lands
      face(rebounder, hx, hz);
      face(passer, ...(p < 0.9 ? [rebounder.root.position.x, rebounder.root.position.z] : spot));
      pose(rebounder, { crouch: 0.3, up: p > 2.55 && p < 2.95 ? 1 : 0, reach: p < 0.2 || p >= 2.95 ? 1 : 0.35, lift: p > 2.6 && p < 3.0 ? Math.sin((p - 2.6) / 0.4 * Math.PI) * 0.25 : 0 });
      pose(passer, { crouch: 0.25, reach: (p > 0.3 && p < 1.2) ? 1 : 0.3 });
      const rim = [hx, 3.12, hz];
      let at;
      if (p < 0.45) at = arc(ahead(rebounder, 0.34, 1.3), ahead(passer, 0.34, 1.3), p / 0.45, 0.25);
      else if (p < 0.9) at = ahead(passer, 0.34, 1.3);
      else if (p < 1.25) at = arc(ahead(passer, 0.34, 1.3), ahead(shooter, 0.34, 1.35), (p - 0.9) / 0.35, 0.15);
      else if (p < 1.95) at = ahead(shooter, 0.34 - set * 0.16, 1.35 - dip * 0.2 + set * 0.98);
      else if (p < 2.7) at = arc(ahead(shooter, 0.2, 2.35), rim, (p - 1.95) / 0.75, 1.45);
      else if (p < 2.95) at = arc(rim, ahead(rebounder, 0.3, 2.2), (p - 2.7) / 0.25, 0);
      else at = ahead(rebounder, 0.34, 2.2 - ease((p - 2.95) / 0.35) * 0.9);
      ball.position.set(...at);

      const u = (t * 0.11) % 2, forward = u < 1, x = -9.9 + 9 * (forward ? u : 2 - u), weave = Math.sin((x + 9.2) * Math.PI / 2);
      dribbler.root.position.set(x, 0, 9.25 + weave * 0.5);
      const turn = Math.atan2(forward ? 1 : -1, Math.cos((x + 9.2) * Math.PI / 2) * (forward ? 0.78 : -0.78));
      dribbler.root.rotation.y = turn;
      const hand = (weave > 0) === forward ? 1 : 0, bounce = Math.abs(Math.sin(t * 7)), out = (hand ? 1 : -1) * 0.34;
      pose(dribbler, { stride: 0.5, phase: t * 8, crouch: 0.45, dribble: bounce, hand });
      dribble.position.set(x + Math.cos(turn) * out + Math.sin(turn) * 0.28, 0.12 + (1 - bounce) * 0.75, dribbler.root.position.z - Math.sin(turn) * out + Math.cos(turn) * 0.28);

      const sweep = Math.abs((t * 0.28) % 2 - 1) * 2 - 1;                  // -1 to 1 and back
      slider.root.position.x = -5.6 + sweep * 3.3;
      const gather = Math.abs(Math.sin(t * 6));
      pose(slider, { crouch: 1.05, wide: 0.85, lean: 0.12 });
      slider.legs.forEach((leg, i) => { leg.hip.rotation.z = (i ? 1 : -1) * (0.14 + gather * 0.26); });
      plant(slider, 0);
      pose(coach, { reach: 0.25 + 0.2 * Math.max(0, Math.sin(t * 0.8)), nod: Math.sin(t * 1.3) * 0.08 });
      walkers.forEach(({ p: walker, offset }) => {
        const k = ((t * 0.07 + offset * 0.19) % 2), going = k < 1;
        walker.root.position.x = -20 + 40 * (going ? k : 2 - k);
        walker.root.position.z = going ? -4.75 : -5.65;
        walker.root.rotation.y = going ? Math.PI / 2 : -Math.PI / 2;
        pose(walker, { stride: 0.34, phase: t * 5 + offset });
      });
    };
  }

  // ── The first six parts ──────────────────────────────────────────
  const PARTS = {
    weights(g) {
      const { solid, bit, G, mesh, person, pose, plant } = ArenaKit;
      const room = shell(g, 'weights', { floor: '#3f1a14', name: 'STRENGTH ROOM', note: 'LIFT · SPOT · REPEAT' });
      const plate = (x, y, z, r = 0.34) => [bit(G.cyl(r, r, 0.09, 24), '#111827', [x, y, z], [0, 0, Math.PI / 2]), bit(G.cyl(0.07, 0.07, 0.1), '#dc2626', [x, y, z], [0, 0, Math.PI / 2])];
      const barbell = r => {
        const bar = new THREE.Group();
        solid(bar, [bit(G.cyl(0.025, 0.025, 1.9), '#d1d5db', [0, 0, 0], [0, 0, Math.PI / 2]), ...[-0.82, -0.72, 0.72, 0.82].flatMap(x => plate(x, 0, 0, r))], true);
        g.add(bar);
        return bar;
      };
      const SQUAT = [1.45, -11], BENCH = [3.75, -10.9], DEAD = [6, -11];
      const gear = [];
      // squat rack on a wooden platform, with safety arms
      [-0.7, 0.7].forEach(dx => [-0.55, 0.55].forEach(dz => gear.push(bit(G.box(0.09, 2.5, 0.09), '#b91c1c', [SQUAT[0] + dx, 1.25, SQUAT[1] + dz]))));
      [-0.55, 0.55].forEach(dz => gear.push(bit(G.box(1.5, 0.08, 0.08), '#b91c1c', [SQUAT[0], 2.5, SQUAT[1] + dz])));
      [-0.7, 0.7].forEach(dx => gear.push(bit(G.box(0.08, 0.08, 1.1), '#d1d5db', [SQUAT[0] + dx, 0.75, SQUAT[1]])));
      gear.push(bit(G.box(2, 0.06, 2.1), '#6b4a2b', [SQUAT[0], 0.03, SQUAT[1]]));
      // bench press with uprights at the head
      gear.push(bit(G.box(0.45, 0.16, 1.3), '#111827', [BENCH[0], 0.52, BENCH[1]]), bit(G.box(0.3, 0.45, 0.2), '#374151', [BENCH[0], 0.23, BENCH[1] - 0.5]), bit(G.box(0.3, 0.45, 0.2), '#374151', [BENCH[0], 0.23, BENCH[1] + 0.5]),
        ...[-0.55, 0.55].map(dx => bit(G.box(0.08, 1.2, 0.08), '#9ca3af', [BENCH[0] + dx, 0.6, BENCH[1] - 0.55])));
      // deadlift platform
      gear.push(bit(G.box(2.1, 0.07, 2.1), '#6b4a2b', [DEAD[0], 0.035, DEAD[1]]), bit(G.box(1.1, 0.085, 2.1), '#8b5a2b', [DEAD[0], 0.043, DEAD[1]]));
      // dumbbell rack, kettlebells and medicine balls along the back
      for (let i = 0; i < 7; i++) {
        const x = 0.75 + i * 0.55, r = 0.11 + i * 0.012;
        gear.push(bit(G.cyl(0.035, 0.035, 0.45), '#9ca3af', [x, 0.98, -13.85], [Math.PI / 2, 0, 0]),
          ...[-0.22, 0.22].map(dz => bit(G.cyl(r, r, 0.13, 16), '#1f2937', [x, 0.98, -13.85 + dz], [Math.PI / 2, 0, 0])));
      }
      gear.push(bit(G.box(4.1, 0.08, 0.7), '#4b5563', [2.4, 0.78, -13.85]), ...[0.5, 4.3].map(x => bit(G.box(0.08, 0.78, 0.6), '#4b5563', [x, 0.39, -13.85])));
      ['#dc2626', '#eab308', '#2563eb', '#16a34a'].forEach((tone, i) => gear.push(bit(G.ball(0.19), tone, [4.9 + i * 0.42, 0.19, -14]),
        bit(new THREE.TorusGeometry(0.1, 0.028, 6, 14), '#111827', [4.9 + i * 0.42, 0.4, -14]),
        bit(G.ball(0.23), '#7c2d12', [4.95 + i * 0.5, 0.24, -13.35])));
      solid(g, gear, true, 0.45);
      mesh(g, G.box(5.2, 1.7, 0.04), ArenaKit.std('#8ea3b8', 0.08, 0.95), room.cx, 2.2, -14.45);      // mirror

      const squatter = who(g, { ...TRACK, shirt: '#111827', trim: '#ea580c', plain: true, seed: 0, height: 1.04 }, SQUAT[0], SQUAT[1], 0, 0.06);
      const squatSpot = who(g, { ...STAFF, seed: 7 }, SQUAT[0], SQUAT[1] - 0.95);
      const presser = who(g, { ...TRACK, shirt: '#475569', plain: true, seed: 5 }, BENCH[0], BENCH[1] + 0.95, 0, 0.75);
      presser.root.rotation.x = -Math.PI / 2;                                // lying on the bench
      const benchSpot = who(g, { ...STAFF, seed: 9 }, BENCH[0], BENCH[1] - 1.45);
      const lifter = who(g, { ...TRACK, shirt: '#1d4ed8', number: 33, club: 'CMPT201', seed: 8, height: 1.04 }, DEAD[0], DEAD[1] - 0.3, 0, 0.08);
      const curler = who(g, { ...TRACK, shirt: '#0f766e', plain: true, seed: 2 }, 2.4, -8.1, 0.5);
      const bells = curler.arms.map(arm => solid(arm.elbow, [bit(G.cyl(0.03, 0.03, 0.34), '#9ca3af', [0, -0.33, 0.03], [0, 0, Math.PI / 2]),
        ...[-0.17, 0.17].map(dx => bit(G.cyl(0.09, 0.09, 0.09, 14), '#111827', [dx, -0.33, 0.03], [0, 0, Math.PI / 2]))]));
      const trainer = who(g, { ...STAFF, seed: 3 }, 4.9, -8, -1.9);
      solid(trainer.arms[0].elbow, [bit(G.box(0.24, 0.3, 0.03), '#f8fafc', [0, -0.34, 0.06])]);
      const bar = barbell(0.3), press = barbell(0.26), dead = barbell(0.33);
      return t => {
        // Back squat: hips go back and down, chest stays up, feet stay put.
        const down = ease((Math.sin(t * 1.7) + 1) / 2);
        hinge(squatter, down * 1.45, down * 2.05, 0.12 + down * 0.55);
        squatter.legs.forEach((l, i) => { l.hip.rotation.z = (i ? 1 : -1) * 0.14; });
        squatter.arms.forEach((a, i) => { a.shoulder.rotation.set(0.55, 0, (i ? 1 : -1) * 0.55); a.elbow.rotation.x = -2.35; });
        const h = squatter.height, lean = squatter.spine.rotation.x;
        bar.position.set(SQUAT[0], 0.06 + h * (1.02 + squatter.body.position.y + 0.47 * Math.cos(lean) + 0.15 * Math.sin(lean)),
          SQUAT[1] + h * (squatter.body.position.z + 0.47 * Math.sin(lean) - 0.15 * Math.cos(lean)));
        hinge(squatSpot, down * 0.6, down * 0.9, down * 0.35);
        squatSpot.arms.forEach(a => { a.shoulder.rotation.set(-0.9, 0, 0); a.elbow.rotation.x = -0.6; });
        // Bench press: lower to the chest, drive up, spotter's hands stay under the bar.
        const push = ease((Math.sin(t * 2.1 + 2) + 1) / 2);
        pose(presser, {});
        presser.body.position.set(0, 0, 0);
        presser.legs.forEach(l => { l.hip.rotation.x = -0.35; l.knee.rotation.x = 1.55; l.ankle.rotation.x = 0.35; });
        presser.arms.forEach((a, i) => { a.shoulder.rotation.set(-1.55 + (1 - push) * 0.8, 0, (i ? 1 : -1) * (0.1 + (1 - push) * 0.6)); a.elbow.rotation.x = -(1 - push) * 1.6; });
        press.position.set(BENCH[0], 1.05 + push * 0.36, BENCH[1] - 0.25);
        pose(benchSpot, { lean: 0.3 });
        benchSpot.arms.forEach(a => { a.shoulder.rotation.set(-1.0 - push * 0.25, 0, 0); a.elbow.rotation.x = -0.25; });
        // Deadlift: flat back, arms straight, bar close to the legs.
        const pull = ease(Math.sin(t * 1.3) * 1.3 + 0.5);
        hinge(lifter, (1 - pull) * 1.15, (1 - pull) * 1.5, (1 - pull) * 1.0);
        lifter.arms.forEach(a => { a.shoulder.rotation.set(-lifter.spine.rotation.x, 0, 0); a.elbow.rotation.x = 0; });
        const hinged = lifter.spine.rotation.x;
        dead.position.set(DEAD[0], 0.08 + 1.04 * (1.02 + lifter.body.position.y + 0.475 * Math.cos(hinged) - 0.62),
          DEAD[1] - 0.3 + 1.04 * (lifter.body.position.z + 0.475 * Math.sin(hinged) + 0.02));
        const curl = (Math.sin(t * 2.6) + 1) / 2;
        pose(curler, { wide: 0.1 });
        curler.arms.forEach((a, i) => { a.elbow.rotation.x = -0.2 - (i ? curl : 1 - curl) * 1.9; });
        pose(trainer, { reach: 0.3, nod: Math.sin(t * 0.9) * 0.1 });
      };
    },

    machine(g) {
      const { solid, bit, G, mesh, person, pose, basketball, texture, lit, std } = ArenaKit;
      const room = shell(g, 'machine', { floor: '#2a2f3a', name: 'SHOOTING LAB', note: 'EVERY SHOT COUNTED' });
      const wood = woodFloor('shooting bay', 370, 690, (ctx, W, H) => {
        ctx.fillStyle = 'rgba(178,58,22,.85)'; ctx.fillRect(W * 0.34, 0, W * 0.32, H * 0.3); ctx.strokeRect(W * 0.34, 0, W * 0.32, H * 0.3);
        ctx.beginPath(); ctx.arc(W / 2, H * 0.3, W * 0.16, 0, Math.PI); ctx.stroke();
        ctx.beginPath(); ctx.arc(W / 2, H * 0.09, W * 0.45, 0, Math.PI); ctx.stroke();
      });
      laid(g, wood, 7, 13.2, room.cx, 3.15);
      // Built sideways and turned, so the hoop is at the back of the room.
      const rig = sub(sub(g, room.cx, -2.2, -Math.PI / 2), -0.4, 3.2);
      hoop(rig, 0.4, -3.2);
      solid(rig, [bit(G.box(1.2, 0.45, 1.2), '#c2410c', [4.6, 0.23, -3.2]), bit(G.cyl(0.12, 0.12, 1.8), '#374151', [4.6, 1.3, -3.2]),
        bit(G.box(0.45, 0.35, 0.4), '#111827', [4.5, 2.2, -3.2]), bit(G.cyl(0.14, 0.14, 0.35), '#111827', [4.25, 2.3, -3.2], [0, 0, Math.PI / 2]),
        ...[-1.4, 1.4].flatMap(dz => [bit(G.cyl(0.05, 0.05, 4.4), '#64748b', [0.2, 2.2, -3.2 + dz]), bit(G.cyl(0.05, 0.05, 2.9), '#64748b', [4.9, 1.45, -3.2 + dz * 0.5])]),
        bit(G.box(3.4, 0.05, 0.6), '#475569', [2.5, 0.55, -4.2], [0, 0, 0.12])], true);              // ball return
      mesh(rig, new THREE.CylinderGeometry(1.5, 0.35, 1.6, 20, 4, true), new THREE.MeshBasicMaterial({ color: '#cbd5e1', wireframe: true, transparent: true, opacity: 0.45 }), 4.6, 3.6, -3.2);
      mesh(rig, new THREE.PlaneGeometry(2.8, 2, 14, 10), new THREE.MeshBasicMaterial({ color: '#94a3b8', wireframe: true, transparent: true, opacity: 0.3 }), 0.2, 3.3, -3.2).rotation.y = Math.PI / 2;
      [-1.25, -0.62, 0, 0.62, 1.25].forEach(a => {
        mesh(rig, new THREE.RingGeometry(0.24, 0.36, 24), lit('#facc15'), 0.4 + Math.cos(a) * 2.9, 0.025, -3.2 + Math.sin(a) * 2.9).rotation.x = -Math.PI / 2;
      });
      const stats = texture(256, 160, (ctx, W, H, made = 0, shots = 0) => {
        ctx.fillStyle = '#04120d'; ctx.fillRect(0, 0, W, H); ctx.textAlign = 'center';
        ctx.fillStyle = '#86efac'; ctx.font = font(30); ctx.fillText('MADE', W / 2, 34);
        ctx.fillStyle = '#fff'; ctx.font = font(84); ctx.fillText(`${made}/${shots}`, W / 2, 108);
        ctx.fillStyle = '#fde047'; ctx.font = font(30); ctx.fillText(`${shots ? Math.round(made / shots * 100) : 0}%`, W / 2, 148);
      });
      solid(g, [bit(G.cyl(0.05, 0.05, 1.4), '#374151', [6.8, 0.7, 3.2]), bit(G.box(1.5, 0.95, 0.12), '#0b0f19', [6.8, 1.8, 3.2])], true);
      mesh(g, new THREE.PlaneGeometry(1.4, 0.86), screenOf(stats), 6.8, 1.8, 3.27);
      const catcher = person({ ...TRACK, number: 30, club: 'CMPT201', seed: 2 }), ball = basketball(rig);
      rig.add(catcher.root);
      catcher.root.position.set(2.7, 0, -0.6);
      catcher.root.rotation.y = -2.2;

      // Two-ball handling on mats at the front of the room.
      const handlers = [[2.6, 5.6, 14, 11], [5.6, 7.4, 3, 5]].map(([x, z, number, seed]) => {
        mat(g, x, z, 1.8, 1.8, '#1f2937', 0.02);
        const p = who(g, { ...TRACK, number, club: 'CMPT201', seed }, x, z, 0.2);
        return { p, balls: [basketball(g), basketball(g)] };
      });
      ballRack(g, 4.4, 9.2);
      let last = -1;
      return t => {
        const p = t % 2.6, shot = 20 + Math.floor((t + 0.5) / 2.6) % 60;
        pose(catcher, { crouch: p < 0.9 ? 0.4 : 0.1, reach: p < 0.9 ? 1 : 0, up: p > 0.9 && p < 1.9 ? 1 : 0, lift: p > 1 && p < 1.6 ? Math.sin((p - 1) / 0.6 * Math.PI) * 0.3 : 0 });
        let at;
        if (p < 0.8) at = arc([4.2, 2.3, -3.2], [2.5, 1.5, -0.8], p / 0.8, 0.5);
        else if (p < 1.2) at = [2.45, 1.5 + (p - 0.8) * 2.4, -0.85];
        else if (p < 2.1) at = arc([2.4, 2.46, -0.9], [0.4, 3.1, -3.2], (p - 1.2) / 0.9, 1.6);
        else at = arc([0.4, 3.1, -3.2], [0.5, 0.15, -2.6], (p - 2.1) / 0.5, 0);
        ball.position.set(...at);
        if (shot !== last) { last = shot; stats.userData.redraw(Math.round(shot * 0.78), shot); }
        handlers.forEach(({ p: man, balls }, i) => {
          pose(man, { crouch: 0.6, wide: 0.35 });
          man.arms.forEach((arm, side) => {
            const bounce = Math.abs(Math.sin(t * 6 + i + side * 1.6)), s = side ? 1 : -1, turn = man.root.rotation.y;
            arm.shoulder.rotation.set(-0.45 - bounce * 0.25, 0, s * 0.3);
            arm.elbow.rotation.x = -0.55 - (1 - bounce) * 0.55;
            balls[side].position.set(man.root.position.x + Math.cos(turn) * s * 0.42 + Math.sin(turn) * 0.3, 0.12 + (1 - bounce) * 0.6,
              man.root.position.z - Math.sin(turn) * s * 0.42 + Math.cos(turn) * 0.3);
          });
        });
      };
    },

    ice(g) {
      const { solid, bit, G, mesh, pose, color, std, texture } = ArenaKit;
      shell(g, 'ice', { floor: 'tile', name: 'RECOVERY', note: 'COLD PLUNGE · 4 °C', tone: '#155e75' });
      const x = 11.2, z = -0.9;
      solid(g, [bit(G.box(4.6, 0.7, 0.25), '#e5e7eb', [x, 0.35, z - 1.7]), bit(G.box(4.6, 0.7, 0.25), '#e5e7eb', [x, 0.35, z + 1.7]),
        bit(G.box(0.25, 0.7, 3.2), '#e5e7eb', [x - 2.2, 0.35, z]), bit(G.box(0.25, 0.7, 3.2), '#e5e7eb', [x + 2.2, 0.35, z]), bit(G.box(4.2, 0.08, 3.2), '#0e5f77', [x, 0.06, z]),
        bit(G.box(0.5, 0.16, 0.7), '#94a3b8', [x - 2.55, 0.08, z + 0.9]), bit(G.box(0.25, 0.34, 0.7), '#94a3b8', [x - 2.45, 0.17, z + 0.9]),
        ...[-0.3, 0.3].map(dz => bit(G.cyl(0.03, 0.03, 1), '#d1d5db', [x - 2.2, 1.1, z + 0.9 + dz]))], true, 0.3);
      const water = mesh(g, new THREE.PlaneGeometry(4.2, 3.2, 24, 18), new THREE.MeshStandardMaterial({ color: color('#38bdf8'), roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.68 }), x, 0.52, z);
      water.rotation.x = -Math.PI / 2;
      const ice = Array.from({ length: 16 }, (_, i) => mesh(g, G.box(0.2, 0.14, 0.2), std('#e0f7ff', 0.15, 0.1), x - 1.8 + (i * 1.37) % 3.6, 0.53, z - 1.3 + (i * 0.83) % 2.6));
      const soakers = [[-0.8, 4], [0.9, 2]].map(([dx, seed]) => who(g, { ...TRACK, shirt: '#0f172a', plain: true, seed }, x + dx, z + 0.2, 0, -0.05));
      const mist = texture(64, 64, ctx => {
        const fade = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
        fade.addColorStop(0, 'rgba(230,248,255,.9)'); fade.addColorStop(1, 'rgba(230,248,255,0)');
        ctx.fillStyle = fade; ctx.fillRect(0, 0, 64, 64);
      });
      const clouds = Array.from({ length: 14 }, () => {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mist, transparent: true, depthWrite: false }));
        s.raycast = () => {};
        g.add(s);
        return s;
      });
      // compression boots, towel shelf and a therapist timing the soak
      const gear = [bit(G.box(0.8, 0.2, 0.9), '#111827', [14.1, 0.5, 0.9]), bit(G.box(0.8, 1, 0.2), '#111827', [14.1, 0.95, 0.35], [-0.35, 0, 0]), bit(G.box(0.8, 0.4, 0.8), '#374151', [14.1, 0.2, 0.9]),
        bit(G.box(0.55, 0.3, 1.1), '#111827', [14.1, 0.45, 1.85]), bit(G.box(0.4, 1.5, 1.4), '#7c4a24', [14.55, 0.75, -2.4])];
      for (let i = 0; i < 9; i++) gear.push(bit(G.cyl(0.13, 0.13, 0.42, 10), i % 2 ? '#f8fafc' : '#fdba74', [14.33, 0.3 + Math.floor(i / 3) * 0.5, -2.85 + (i % 3) * 0.45], [0, 0, Math.PI / 2]));
      solid(g, gear, true);
      const therapist = who(g, { ...STAFF, shirt: '#0f766e', seed: 1 }, 9.3, 2.1, 2.4);
      solid(therapist.arms[0].elbow, [bit(G.cyl(0.07, 0.07, 0.03, 14), '#f8fafc', [0, -0.33, 0.06], [Math.PI / 2, 0, 0])]);
      const booted = who(g, { ...TRACK, number: 14, club: 'CMPT201', seed: 5 }, 14.1, 0.82, 0, 0.06);
      booted.legs.forEach(l => solid(l.knee, [bit(G.cyl(0.11, 0.1, 0.42, 12), '#2563eb', [0, -0.2, 0])]));
      const points = water.geometry.attributes.position;
      return t => {
        for (let i = 0; i < points.count; i++) points.setZ(i, Math.sin(points.getX(i) * 3 + t * 2.2) * 0.018 + Math.cos(points.getY(i) * 4 + t * 1.7) * 0.014);
        points.needsUpdate = true;
        water.geometry.computeVertexNormals();
        ice.forEach((cube, i) => { cube.position.y = 0.53 + Math.sin(t * 1.6 + i) * 0.025; cube.rotation.y = t * 0.15 + i; });
        soakers.forEach((man, i) => pose(man, { sit: 1, wide: 0.7, nod: Math.sin(t * 0.5 + i * 2) * 0.12 }));
        clouds.forEach((s, i) => {
          const p = (t * 0.18 + i / clouds.length) % 1;
          s.position.set(x - 1.9 + (i * 1.1) % 3.8 + Math.sin(t + i) * 0.2, 0.6 + p * 1.1, z - 1.3 + (i * 0.7) % 2.6);
          s.scale.setScalar(0.5 + p);
          s.material.opacity = 0.3 * (1 - p) * Math.min(1, p * 5);
        });
        pose(therapist, { reach: 0.35, nod: 0.2 + Math.sin(t * 0.7) * 0.1 });
        const squeeze = (Math.sin(t * 1.8) + 1) / 2;
        pose(booted, { sit: 1, lean: -0.3 });
        booted.legs.forEach((l, i) => { l.knee.rotation.x = 0.25; l.knee.scale.x = l.knee.scale.z = 1 + 0.18 * (i ? squeeze : 1 - squeeze); });
      };
    },

    film(g) {
      const { solid, bit, G, mesh, pose, statue, texture } = ArenaKit;
      shell(g, 'film', { floor: '#2a1a3f', name: 'FILM ROOM', note: 'STUDY THE TAPE', dark: true, tone: '#1e1b2e' });
      const r = sub(g, -0.2, -4.55);                        // the screen ends up against the back wall
      const bits = [bit(G.box(5.5, 3.3, 0.18), '#111827', [11.2, 2.2, -9.82]),
        bit(G.box(0.6, 0.3, 0.6), '#27272a', [11.2, 1.55, -4.75]), bit(G.cyl(0.05, 0.05, 1.4), '#52525b', [11.2, 0.7, -4.75]), bit(G.cyl(0.11, 0.11, 0.16), '#a5f3fc', [11.2, 1.55, -5.1], [Math.PI / 2, 0, 0])];
      const seats = [];
      [-7.3, -5.9].forEach(z => [9.5, 10.6, 11.7, 12.8].forEach(x => {
        bits.push(bit(G.box(0.75, 0.1, 0.65), '#7f1d1d', [x, 0.52, z]), bit(G.box(0.75, 0.7, 0.12), '#991b1b', [x, 0.92, z + 0.34]), bit(G.box(0.62, 0.45, 0.4), '#1f2937', [x, 0.24, z]));
        seats.push([x, z]);
      }));
      solid(r, bits, true);
      seats.forEach(([x, z], i) => { if (i !== 5) statue(r, { ...TRACK, shirt: i % 2 ? '#334155' : '#c2410c', seed: i + 3 }, { sit: 1, nod: (i % 3) * 0.06, lean: i % 4 ? 0 : 0.2 }, x, z - 0.05, Math.PI); });
      const RUNS = [[[0.3, 0.75], [0.45, 0.45], [0.7, 0.35]], [[0.5, 0.8], [0.3, 0.6], [0.2, 0.3]], [[0.72, 0.72], [0.6, 0.55], [0.55, 0.25]]];
      const board = texture(640, 360, (ctx, W, H, t = 0) => {
        ctx.fillStyle = '#0d1b2e'; ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 4;
        ctx.strokeRect(30, 62, W - 60, H - 82); ctx.strokeRect(W / 2 - 70, H - 180, 140, 160);
        ctx.beginPath(); ctx.arc(W / 2, H - 180, 70, Math.PI, 0); ctx.stroke(); ctx.beginPath(); ctx.arc(W / 2, H - 20, 230, Math.PI, 0); ctx.stroke();
        ctx.fillStyle = '#fb923c'; ctx.font = font(44); ctx.textAlign = 'left'; ctx.fillText(`PLAY ${1 + Math.floor(t / 4) % 3} · PICK AND ROLL`, 30, 44);
        const p = Math.min(1, (t % 4) / 3);
        const at = path => { const s = p * (path.length - 1), i = Math.min(path.length - 2, Math.floor(s)), f = s - i; return [(path[i][0] + (path[i + 1][0] - path[i][0]) * f) * W, (path[i][1] + (path[i + 1][1] - path[i][1]) * f) * H]; };
        RUNS.forEach((path, n) => {
          ctx.setLineDash([10, 9]); ctx.lineWidth = 4; ctx.strokeStyle = '#fde047'; ctx.beginPath();
          path.forEach(([x, y], i) => i ? ctx.lineTo(x * W, y * H) : ctx.moveTo(x * W, y * H)); ctx.stroke(); ctx.setLineDash([]);
          const [x, y] = at(path);
          ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.arc(x, y, 17, 0, 7); ctx.fill();
          ctx.fillStyle = '#111827'; ctx.font = font(26); ctx.textAlign = 'center'; ctx.fillText(String(n + 1), x, y + 9);
          ctx.strokeStyle = '#60a5fa'; ctx.lineWidth = 6;
          const dx = x + 34 - p * 8, dy = y - 26;
          ctx.beginPath(); ctx.moveTo(dx - 11, dy - 11); ctx.lineTo(dx + 11, dy + 11); ctx.moveTo(dx + 11, dy - 11); ctx.lineTo(dx - 11, dy + 11); ctx.stroke();
        });
      });
      mesh(r, new THREE.PlaneGeometry(5.1, 2.87), screenOf(board), 11.2, 2.2, -9.71);
      const beam = mesh(r, new THREE.ConeGeometry(1.7, 4.6, 4, 1, true).rotateY(Math.PI / 4).rotateX(Math.PI / 2).scale(1.5, 0.85, 1),
        new THREE.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.07, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), 11.2, 1.8, -7.4);
      beam.raycast = () => {};
      const coach = who(r, { ...STAFF, seed: 4 }, 8.95, -8.6, 0.9);
      solid(coach.arms[1].elbow, [bit(G.cyl(0.012, 0.012, 0.9), '#f8fafc', [0, -0.75, 0])]);
      let drawn = -1;
      return t => {
        pose(coach, {});
        coach.arms[1].shoulder.rotation.set(-1.6 + Math.sin(t * 1.3) * 0.25, 0, 0.3);
        coach.arms[1].elbow.rotation.x = -0.2;
        if (Math.abs(t - drawn) > 0.08) { drawn = t; board.userData.redraw(t); }
      };
    },

    court2(g) {
      const { solid, bit, G, mesh, pose, statue, basketball, texture } = ArenaKit;
      const cx = COURT2, cz = COURT_Z, rim = cx - 3.8;
      mat(g, cx, cz, 11.1, 13.9, '#242833', 0.004);
      laid(g, courtWood(), 11, 11, cx, cz);
      hoop(g, rim, cz);
      const stand = [];
      for (let r = 0; r < 2; r++) stand.push(bit(G.box(8, 0.35 + r * 0.35, 0.6), r % 2 ? '#64748b' : '#94a3b8', [cx, (0.35 + r * 0.35) / 2, -2.95 - r * 0.6]));
      stand.push(...[-5, -3.1].map(dx => bit(G.box(0.1, 2.2, 0.1), '#374151', [cx + 0.9 + dx + 7.9, 1.1, -3.8])), bit(G.box(2.6, 1.15, 0.12), '#0b0f19', [cx + 3.85, 2.55, -3.8]));
      solid(g, stand, true);
      for (let i = 0; i < 8; i++) if (i % 4 !== 2) statue(g, { ...TRACK, shirt: ['#1d4ed8', '#f8fafc', '#c2410c'][i % 3], seed: i + 1 }, { sit: 1, up: i % 5 ? 0 : 1 }, cx - 3.6 + i * 0.95, -2.85 - (i % 2) * 0.6, 0, (i % 2) * 0.35);
      const score = texture(384, 160, (ctx, W, H, a = 0, b = 0) => {
        ctx.fillStyle = '#060a16'; ctx.fillRect(0, 0, W, H); ctx.textAlign = 'center';
        ctx.fillStyle = '#fdba74'; ctx.font = font(34); ctx.fillText('COURT 2 · SCRIMMAGE', W / 2, 38);
        ctx.fillStyle = '#fff'; ctx.font = font(92); ctx.fillText(`${a}  –  ${b}`, W / 2, 130);
      });
      mesh(g, new THREE.PlaneGeometry(2.4, 1), screenOf(score), cx + 3.85, 2.55, -3.73);
      // two against two, with a referee
      const SPOTS = [[cx - 1.3, cz - 3], [cx - 0.9, cz + 3], [cx + 1, cz - 0.4], [cx + 2.2, cz + 2]];
      const players = SPOTS.map((_, i) => who(g, { ...TRACK, shirt: i < 2 ? '#c2410c' : '#f8fafc', trim: i < 2 ? '#f8fafc' : '#1d4ed8', number: [11, 24, 3, 15][i], club: 'CMPT201', seed: i * 2 + 1 }, ...SPOTS[i]));
      const referee = who(g, { shirt: '#d4d4d8', trim: '#111827', shorts: '#111827', sleeves: true, shoes: '#111827', number: '', club: '| | |', seed: 3 }, cx, 9);
      const ball = basketball(g);
      let shown = -1;
      const where = (i, t) => [SPOTS[i][0] + Math.sin(t * 0.9 + i * 1.7) * 1.3, SPOTS[i][1] + Math.cos(t * 0.7 + i * 2.3) * 1.2];
      return t => {
        const play = Math.floor(t / 4), p = t % 4, shooter = play % 2;
        const spots = players.map((man, i) => {
          const [x, z] = where(i, t), [nx, nz] = where(i, t + 0.1);
          man.root.position.set(x, 0, z);
          man.root.rotation.y = i === shooter && p > 2.4 ? Math.atan2(rim - x, cz - z) : Math.atan2(nx - x, nz - z);
          const shooting = i === shooter && p > 2.4 && p < 3.2;
          pose(man, shooting ? { up: 1, lift: Math.sin((p - 2.4) / 0.8 * Math.PI) * 0.45 } : { stride: 0.55, phase: t * 8 + i, crouch: i >= 2 ? 0.45 : 0.15, wide: i >= 2 ? 0.5 : 0 });
          return [x, z];
        });
        const hand = (i, y) => [spots[i][0] - 0.3, y, spots[i][1]];
        const bounce = () => 0.15 + Math.abs(Math.sin(t * 6)) * 0.85;
        let at;
        if (p < 1.2) at = hand(1 - shooter, bounce());
        else if (p < 1.8) at = arc(hand(1 - shooter, 1.2), hand(shooter, 1.3), (p - 1.2) / 0.6, 0.4);
        else if (p < 2.6) at = hand(shooter, p < 2.4 ? bounce() : 2.4);
        else if (p < 3.4) at = arc([spots[shooter][0] - 0.3, 2.5, spots[shooter][1]], [rim, 3.1, cz], (p - 2.6) / 0.8, 1.7);
        else at = arc([rim, 3.1, cz], [rim + 0.8, 0.15, cz + 0.6], (p - 3.4) / 0.6, 0);
        ball.position.set(...at);
        referee.root.position.set(cx + Math.sin(t * 0.5) * 2.4, 0, 9);
        referee.root.rotation.y = Math.PI;
        pose(referee, { up: p > 3.4 ? 1 : 0 });
        const made = Math.floor((t + 0.6) / 4);
        if (made !== shown) { shown = made; score.userData.redraw(12 + (Math.ceil(made / 2) % 40) * 2, 10 + (Math.floor(made / 2) % 40) * 2); }
      };
    },

    lab(g) {
      const { solid, bit, G, mesh, pose, lit, texture } = ArenaKit;
      shell(g, 'lab', { floor: '#12324a', name: 'SPORTS SCIENCE', note: 'MEASURE · TEST · IMPROVE', tone: '#1e3a5f' });
      const CAMS = [[15.8, 0.6], [21.2, 0.6], [15.8, 4.6], [21.2, 4.6]];
      const gear = [], screens = [];
      const runners = [17.2, 19.8].map((x, i) => {
        gear.push(bit(G.box(1.1, 0.22, 2.2), '#111827', [x, 0.11, -1.4]), bit(G.box(0.8, 0.03, 1.8), '#374151', [x, 0.235, -1.3]),
          ...[-0.5, 0.5].map(dx => bit(G.box(0.08, 1.25, 0.08), '#9ca3af', [x + dx, 0.8, -2.45])), bit(G.box(1.1, 0.4, 0.12), '#1f2937', [x, 1.5, -2.5]),
          ...[-0.5, 0.5].map(dx => bit(G.box(0.06, 0.06, 0.8), '#9ca3af', [x + dx, 1.25, -2.1])));
        screens.push([x, 1.52, -2.43]);
        const runner = who(g, { ...TRACK, shirt: '#111827', trim: '#22d3ee', plain: true, seed: i + 6 }, x, -1.2, Math.PI, 0.25);
        // glowing markers on the joints for motion capture
        [runner.head, ...runner.arms.map(a => a.elbow), ...runner.legs.map(l => l.knee)].forEach((joint, n) => { mesh(joint, G.ball(0.04, 8, 6), lit('#67e8f9'), 0, n ? 0 : 0.33, n ? 0.06 : 0); });
        return runner;
      });
      // force plate, camera tripods, the data screen, a desk and a test bike
      gear.push(bit(G.box(1.5, 0.1, 1.5), '#475569', [18.5, 0.05, 2.6]), bit(G.box(1.3, 0.02, 1.3), '#0ea5e9', [18.5, 0.11, 2.6]));
      CAMS.forEach(([x, z]) => gear.push(bit(G.cyl(0.04, 0.04, 2.1), '#52525b', [x, 1.05, z]),
        ...[0, 2.1, 4.2].map(a => bit(G.cyl(0.025, 0.025, 0.8), '#52525b', [x + Math.sin(a) * 0.2, 0.35, z + Math.cos(a) * 0.2], [Math.cos(a) * -0.55, 0, Math.sin(a) * 0.55])),
        bit(G.box(0.36, 0.26, 0.3), '#18181b', [x, 2.2, z])));
      gear.push(bit(G.box(2.4, 0.08, 0.8), '#e2e8f0', [20.1, 0.82, 8.6]), ...[-1.1, 1.1].map(dx => bit(G.box(0.1, 0.8, 0.7), '#64748b', [20.1 + dx, 0.4, 8.6])),
        ...[-0.55, 0.55].flatMap(dx => [bit(G.box(0.75, 0.48, 0.06), '#0b0f19', [20.1 + dx, 1.28, 8.45]), bit(G.box(0.1, 0.2, 0.1), '#52525b', [20.1 + dx, 0.95, 8.45])]),
        bit(G.cyl(0.06, 0.06, 0.7), '#374151', [17.2, 0.35, 6.2]), bit(G.box(0.8, 0.08, 0.5), '#374151', [17.2, 0.04, 6.2]), bit(G.box(2.9, 1.8, 0.14), '#0b0f19', [17.2, 1.55, 6.2]),
        // test bike
        bit(new THREE.TorusGeometry(0.32, 0.05, 8, 24), '#111827', [17.3, 0.45, 8.55], [0, Math.PI / 2, 0]), bit(G.box(0.1, 0.7, 0.1), '#dc2626', [17.3, 0.6, 8.2], [0.25, 0, 0]),
        bit(G.box(0.22, 0.07, 0.34), '#111827', [17.3, 0.98, 8.1]), bit(G.box(0.1, 0.95, 0.1), '#dc2626', [17.3, 0.6, 8.95], [-0.2, 0, 0]),
        bit(G.box(0.62, 0.06, 0.06), '#111827', [17.3, 1.12, 9.05]), bit(G.box(0.5, 0.08, 1.2), '#374151', [17.3, 0.05, 8.55]));
      solid(g, gear, true);
      screens.forEach(([x, y, z]) => { mesh(g, new THREE.PlaneGeometry(0.8, 0.26), lit('#38bdf8'), x, y, z); });
      CAMS.forEach(([x, z]) => { mesh(g, G.ball(0.05, 8, 6), lit('#ef4444'), x, 2.2, z + 0.17); });
      [-0.55, 0.55].forEach(dx => { mesh(g, new THREE.PlaneGeometry(0.68, 0.4), lit(dx < 0 ? '#1d4ed8' : '#0f766e'), 20.1 + dx, 1.28, 8.49); });
      // live body data: skeleton, heart rate and jump height
      const data = texture(640, 384, (ctx, W, H, t = 0) => {
        ctx.fillStyle = '#04121d'; ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = '#123047'; ctx.lineWidth = 2;
        for (let x = 0; x < W; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
        ctx.strokeStyle = '#67e8f9'; ctx.lineWidth = 7;
        const s = Math.sin(t * 8), line = (...pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); };
        line([110, 100], [110, 200]); ctx.beginPath(); ctx.arc(110, 74, 24, 0, 7); ctx.stroke();
        line([110, 120], [110 + 45 * s, 160], [110 + 75 * s, 140]); line([110, 120], [110 - 45 * s, 160], [110 - 75 * s, 140]);
        line([110, 200], [110 + 50 * s, 260], [110 + 40 * s, 330]); line([110, 200], [110 - 50 * s, 260], [110 - 80 * s, 310]);
        ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 5; ctx.beginPath();
        for (let x = 230; x <= W - 20; x += 6) {
          const p = ((x + t * 190) % 180) / 180, y = 140 - (p > 0.42 && p < 0.49 ? 80 : p >= 0.49 && p < 0.56 ? -40 : 0);
          x > 230 ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
        ctx.textAlign = 'left'; ctx.fillStyle = '#d1fae5'; ctx.font = font(40); ctx.fillText(`HEART RATE ${152 + Math.round(Math.sin(t) * 6)}`, 232, 52);
        ctx.fillStyle = '#fff'; ctx.fillText('VERTICAL JUMP', 232, 240);
        ctx.fillStyle = '#fde047'; ctx.font = font(96); ctx.fillText(`${78 + Math.floor(t / 2.6) % 7} CM`, 232, 334);
      });
      mesh(g, new THREE.PlaneGeometry(2.7, 1.62), screenOf(data), 17.2, 1.55, 6.28);
      const jumper = who(g, { ...TRACK, number: 45, club: 'CMPT201', seed: 0, height: 1.05 }, 18.5, 2.6, 0, 0.1);
      const scientist = who(g, { ...STAFF, shirt: '#f8fafc', trim: '#0ea5e9', seed: 5 }, 20.7, 4.0, -2.3);
      solid(scientist.arms[0].elbow, [bit(G.box(0.3, 0.22, 0.03), '#111827', [0, -0.34, 0.07])]);
      const rider = who(g, { ...TRACK, shirt: '#475569', plain: true, seed: 8 }, 17.3, 8.25, 0, 0.12);
      let drawn = -1;
      return t => {
        runners.forEach((runner, i) => pose(runner, { stride: 0.8, phase: t * (8 + i) + i * 2, lean: 0.06 }));
        const p = t % 2.6, air = p > 0.7 && p < 1.5 ? Math.sin((p - 0.7) / 0.8 * Math.PI) : 0;
        pose(jumper, { crouch: p < 0.7 ? Math.sin(p / 0.7 * Math.PI) * 1.1 : p > 1.5 && p < 1.9 ? 0.6 : 0, up: air, lift: air * 0.85 });
        pose(scientist, { reach: 0.45, nod: Math.sin(t * 1.1) * 0.1 });
        pose(rider, { lean: 0.55 });
        rider.body.position.y = -0.05;
        rider.legs.forEach((leg, i) => { const a = t * 6 + i * Math.PI; leg.hip.rotation.x = -1.15 - Math.sin(a) * 0.3; leg.knee.rotation.x = 1.25 + Math.cos(a) * 0.45; leg.ankle.rotation.x = 0; });
        rider.arms.forEach(a => { a.shoulder.rotation.set(-1.35, 0, 0); a.elbow.rotation.x = -0.25; });
        if (Math.abs(t - drawn) > 0.09) { drawn = t; data.userData.redraw(t); }
      };
    },
  };

  // Where a part will go, drawn as a dashed plot until you build it.
  function plot(group, [x0, x1, z0, z1]) {
    const w = x1 - x0 - 0.5, d = z1 - z0 - 0.5;
    const map = ArenaKit.texture(Math.round(w * 40), Math.round(d * 40), (ctx, W, H) => {
      ctx.fillStyle = 'rgba(251,146,60,.07)'; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(251,146,60,.75)'; ctx.lineWidth = 5; ctx.setLineDash([18, 13]); ctx.strokeRect(6, 6, W - 12, H - 12);
      ctx.setLineDash([]); ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(W / 2 - 22, H / 2); ctx.lineTo(W / 2 + 22, H / 2); ctx.moveTo(W / 2, H / 2 - 22); ctx.lineTo(W / 2, H / 2 + 22); ctx.stroke();
    });
    const m = ArenaKit.mesh(group, new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }), (x0 + x1) / 2, 0.02, (z0 + z1) / 2);
    m.rotation.x = -Math.PI / 2;
  }

  function build(group, owned, registry) {
    const ticks = [building(group), base(group)];
    const makers = { ...PARTS, ...ArenaRooms };
    Object.entries(PLAN).forEach(([id, spot]) => {
      const g = new THREE.Group();
      g.userData.zone = `part:${id}`;    // tapping a room, or its empty plot, shows that part
      group.add(g);
      if (!owned.has(id)) { plot(g, spot); return; }
      (registry[id] ||= []).push(g);
      ticks.push(makers[id](g));
    });
    return { update: t => ticks.forEach(tick => tick(t)) };
  }

  const tools = { PLAN, TRACK, STAFF, font, screenOf, arc, ease, who, face, ahead, sub, hinge, mat, sign, shell };
  return { build, tools };
})();
