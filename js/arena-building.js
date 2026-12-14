// FULL COURT — the training centre building: two floors, a room with walls for every area, stairs,
// gallery and front desk. The overview is cut open like a dollhouse; inside a room you only see that
// room, with all four walls and a ceiling. What is in the rooms is in arena-training.js and arena-rooms.js.

const ArenaBuilding = (() => {
  const { PLAN, TRACK, STAFF, who, mat, sign } = ArenaTraining.tools;
  const UP = 5;          // height of the upstairs floor
  const WALL = 4.4;      // ceiling height inside a room

  // Every room: where it was drawn (box), how far it is moved to its place [x, floor, z], how high its
  // back wall stands in the cut-away view, and its wall paint. `face` turns the inside camera.
  const room = (box, move, back, paint, more) => ({ box, move, back, paint, ...more });
  const ROOMS = {
    // downstairs
    court2:    room(PLAN.court2, [0, 0, 0], 2.4, '#d8dbe2', { name: 'COURT 2', note: 'FIVE ON FIVE', tone: '#9a3412' }),
    court:     room([-10.8, 0.6, -4, 10], [0, 0, 0], 2.4, '#d8dbe2', { name: 'PRACTICE COURT', note: 'WHERE IT STARTS', tone: '#9a3412' }),
    machine:   room(PLAN.machine, [0, 0, 0], 2.4, '#c5cad6'),
    ice:       room(PLAN.ice, [0, 0, 0], 2.4, '#bfd8e2'),
    hydro:     room(PLAN.hydro, [0, 0, 0], 0.6, '#bfd8e2'),
    weights:   room(PLAN.weights, [15, 0, 10.5], 3.5, '#b9aeac'),
    locker:    room(PLAN.locker, [0, 0, 0], 3.6, '#e2cdb8'),
    track:     room([-22, 22, 10.05, 15.1], [0, 0, 0], 0.6, '#d8dbe2', { name: 'SPRINT HALL', note: '30 METRES', tone: '#991b1b', face: -Math.PI / 2, span: 6, banners: ['EXPLODE', 'ACCELERATE', 'TOP SPEED', 'FINISH STRONG'] }),
    // upstairs
    physio:    room(PLAN.physio, [0, UP, -3.9], 3.4, '#dbeae6'),
    nutrition: room(PLAN.nutrition, [0, UP, -3.9], 3.9, '#eee6d2'),
    film:      room(PLAN.film, [-7.35, UP, -3.9], 3.9, '#2b2340', { dark: true }),
    analytics: room(PLAN.analytics, [-7.35, UP, -3.9], 3.5, '#38425a'),
    lab:       room(PLAN.lab, [-0.3, UP, -14.4], 2.8, '#b9c9dc'),
  };

  // ── One room's walls ─────────────────────────────────────────────
  function walls(cut, full, { box, back, paint, dark, banners = [] }, { name, note, tone }) {
    const { mesh, solid, bit, G, lit } = ArenaKit;
    const [x0, x1, z0, z1] = box, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const door = Math.min(1.9, w * 0.26), flank = (w - door) / 2;
    const sides = [x0, x1];
    const fronts = [x0 + flank / 2, x1 - flank / 2];
    const jambs = [-1, 1].map(s => cx + s * door / 2);

    // cut away: full back wall, low sides and a knee-high front, so you can look in
    const low = Math.min(1.3, back);
    const stubs = [bit(G.box(w, back, 0.12), paint, [cx, back / 2, z0 - 0.04]), bit(G.box(w, 0.09, 0.18), tone, [cx, back, z0 - 0.04])];
    sides.forEach((x, i) => stubs.push(bit(G.box(0.1, low, d), paint, [x + (i ? -0.06 : 0.06), low / 2, cz]), bit(G.box(0.16, 0.07, d), tone, [x + (i ? -0.06 : 0.06), low, cz])));
    fronts.forEach(x => stubs.push(bit(G.box(flank, 0.4, 0.12), paint, [x, 0.2, z1 - 0.07]), bit(G.box(flank, 0.07, 0.17), tone, [x, 0.42, z1 - 0.07])));
    jambs.forEach(x => stubs.push(bit(G.box(0.14, 1.1, 0.18), tone, [x, 0.55, z1 - 0.07])));
    solid(cut, stubs, false, 0.9);
    sign(cut, name, '', fronts[0], 0.72, z1 + 0.02, Math.min(2.6, flank - 0.15));

    // inside: four full walls, windows, a door, a ceiling and its lights
    const trim = dark ? '#171226' : '#475569';
    const shell = [bit(G.box(w + 0.2, 0.04, d + 0.2), dark ? '#140f22' : '#2a2f3a', [cx, -0.035, cz]),
      bit(G.box(w, WALL, 0.1), paint, [cx, WALL / 2, z0 - 0.07]), bit(G.box(w, 0.2, 0.05), trim, [cx, 0.1, z0 - 0.01])];
    sides.forEach((x, i) => {
      const out = i ? 0.04 : -0.04;
      shell.push(bit(G.box(0.1, WALL, d + 0.1), paint, [x + out, WALL / 2, cz]), bit(G.box(0.13, 0.2, d), trim, [x + out, 0.1, cz]));
    });
    fronts.forEach(x => shell.push(bit(G.box(flank, WALL, 0.1), paint, [x, WALL / 2, z1 + 0.05]), bit(G.box(flank, 0.2, 0.13), trim, [x, 0.1, z1 + 0.05])));
    shell.push(bit(G.box(door, WALL - 2.75, 0.1), paint, [cx, (WALL + 2.75) / 2, z1 + 0.05]),
      // the door you came in by, and its frame
      bit(G.box(door, 0.14, 0.18), tone, [cx, 2.75, z1 + 0.05]), ...jambs.map(x => bit(G.box(0.14, 2.75, 0.18), tone, [x, 1.375, z1 + 0.05])),
      bit(G.box(door, 2.7, 0.07), '#8b5a2b', [cx, 1.35, z1 + 0.05]), bit(G.box(0.16, 0.05, 0.14), '#fbbf24', [cx + door * 0.32, 1.25, z1 - 0.03]));
    const glow = [];
    // a lit pane standing just proud of its frame on the room side; `into` points into the room
    const pane = (w_, h, pos, into) => {
      const side = !!into[0], box = (a, b, t) => side ? G.box(t, b, a) : G.box(a, b, t);
      shell.push(bit(box(w_ + 0.16, h + 0.16, 0.04), trim, pos));
      glow.push([box(w_, h, 0.04), [pos[0] + into[0] * 0.03, pos[1], pos[2] + into[2] * 0.03]]);
    };
    if (!dark) {
      const n = Math.max(1, Math.floor(d / 3.2));
      sides.forEach((x, i) => { for (let k = 0; k < n; k++) pane(1.5, 0.85, [x + (i ? -0.01 : 0.01), 3.3, z0 + (k + 0.5) * d / n], [i ? -1 : 1, 0, 0]); });
      if (flank > 2.2) fronts.forEach(x => pane(Math.min(2.4, flank * 0.6), 1.2, [x, 2.1, z1 - 0.01], [0, 0, -1]));
    }
    solid(full, shell, false, 0.92);
    glow.forEach(([geometry, pos]) => mesh(full, geometry, lit('#bfe0ff'), ...pos));
    mesh(full, G.box(w, 0.08, d), lit(dark ? '#120e1f' : '#3a4358'), cx, WALL + 0.04, cz);
    const across = Math.max(1, Math.round(w / 3.6)), along = Math.max(1, Math.round(d / 3.4));
    for (let i = 0; i < across; i++) for (let k = 0; k < along; k++)
      mesh(full, G.box(Math.min(1.5, w / across * 0.5), 0.05, 0.42), lit(dark ? '#6d5a9c' : '#fff4dd'), x0 + (i + 0.5) * w / across, WALL - 0.02, z0 + (k + 0.5) * d / along);
    sign(full, name, note, cx, 4.0, z0 + 0.03, Math.min(2.4, w * 0.36));
    // long halls get windows and banners all along the back wall
    banners.forEach((word, i) => {
      const x = x0 + (i + 0.5) * w / banners.length;
      sign(full, word, '', x - 2.6, 2.5, z0 + 0.03, 3.4);
      mesh(full, G.box(3.6, 1.3, 0.05), lit('#bfe0ff'), x + 2.6, 2.4, z0 - 0.015);
    });
  }

  // ── The building around the rooms ────────────────────────────────
  function frame(group) {
    const { mesh, solid, bit, G, texture, lit, pose, statue } = ArenaKit;
    const rubber = ArenaKit.once('rubber', () => texture(512, 512, (ctx, W, H) => {
      ctx.fillStyle = '#272b34'; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 5000; i++) { ctx.fillStyle = ['#3a404c', '#1d2027', '#59606e'][i % 3]; ctx.fillRect((i * 193) % W, (i * 389 + i * i) % H, 2, 2); }
      ctx.strokeStyle = '#1a1d24'; ctx.lineWidth = 3; ctx.strokeRect(0, 0, W, H);
    }));
    rubber.wrapS = rubber.wrapT = THREE.RepeatWrapping;
    rubber.repeat.set(10, 7);
    const ground = mesh(group, new THREE.PlaneGeometry(45.4, 34.4), new THREE.MeshStandardMaterial({ map: rubber, roughness: 0.85 }), 0.15, -0.004, -1.8);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;

    const L = -14.8, R = 22.2, BACK = -18.7, FRONT = -4.3, mid = (L + R) / 2, width = R - L;
    const bits = [
      // the upstairs floor, its orange edge and the ground floor wall under it
      bit(G.box(width, 0.34, FRONT - BACK), '#8b93a6', [mid, UP - 0.175, (BACK + FRONT) / 2]),
      bit(G.box(width, 0.36, 0.1), '#ea580c', [mid, UP - 0.18, FRONT + 0.03]), bit(G.box(0.1, 0.36, FRONT - BACK), '#ea580c', [L - 0.03, UP - 0.18, (BACK + FRONT) / 2]),
      bit(G.box(width, UP - 0.35, 0.2), '#c9ced8', [mid, (UP - 0.35) / 2, FRONT - 0.2]), bit(G.box(width, 1.0, 0.04), '#1d2a6b', [mid, 0.5, FRONT - 0.08]),
      // posts holding the upstairs floor over the lockers
      ...[[-14.65, -6.55], [-14.65, -14.4], [-14.65, -18.5]].map(([x, z]) => bit(G.box(0.3, UP - 0.3, 0.3), '#475569', [x, (UP - 0.3) / 2, z])),
      // outer kerb
      bit(G.box(45.6, 0.3, 0.25), '#475569', [0.15, 0.15, 15.3]), bit(G.box(0.25, 0.3, 34.4), '#475569', [-22.55, 0.15, -1.8]), bit(G.box(0.25, 0.3, 34.4), '#475569', [22.75, 0.15, -1.8]),
    ];
    // railing along the open edges upstairs
    const rail = (x0, z0, x1, z1) => {
      const along = x1 !== x0, length = along ? x1 - x0 : z1 - z0;
      bits.push(bit(along ? G.box(length, 0.08, 0.1) : G.box(0.1, 0.08, length), '#e2e8f0', [(x0 + x1) / 2, UP + 1.02, (z0 + z1) / 2]));
      const n = Math.round(Math.abs(length) / 1.1);
      for (let i = 0; i <= n; i++) bits.push(bit(G.box(0.05, 1.02, 0.05), '#94a3b8', [x0 + (x1 - x0) * i / n, UP + 0.51, z0 + (z1 - z0) * i / n]));
    };
    rail(L, FRONT, R, FRONT);
    rail(L, BACK, L, -6.4);
    // stairs from the ground floor up to the gallery
    const STEPS = 18, FOOT = -21.2, run = (L - FOOT) / STEPS, slope = Math.atan2(UP, L - FOOT), long = Math.hypot(UP, L - FOOT);
    for (let i = 0; i < STEPS; i++) {
      const top = (i + 1) * UP / STEPS;
      bits.push(bit(G.box(run + 0.04, 0.12, 1.7), '#cbd5e1', [FOOT + (i + 0.5) * run, top - 0.06, -5.3]),
        bit(G.box(0.06, 0.9, 0.06), '#94a3b8', [FOOT + (i + 0.5) * run, top + 0.45, -4.5]));
    }
    [-6.15, -4.45].forEach(z => bits.push(bit(G.box(long, 0.34, 0.1), '#374151', [(FOOT + L) / 2, UP / 2 - 0.2, z], [0, 0, slope])));
    bits.push(bit(G.box(long, 0.08, 0.1), '#e2e8f0', [(FOOT + L) / 2, UP / 2 + 0.95, -4.5], [0, 0, slope]));

    // gallery upstairs: benches and plants
    mat(group, -0.05, -7.35, 29.3, 5.9, '#59606e', UP + 0.002);
    [-11, -3.7, 3.7, 11].forEach(x => bits.push(bit(G.box(2.4, 0.12, 0.6), '#a16207', [x, UP + 0.45, -5.2]), ...[-1, 1].map(s => bit(G.box(0.12, 0.42, 0.5), '#374151', [x + s, UP + 0.21, -5.2]))));
    // front desk and trophy cabinet downstairs, in front of the strength room
    mat(group, 18.7, 7.1, 7.3, 5.8, '#4b5563', 0.004);
    bits.push(bit(G.box(3, 1.05, 0.8), '#1d2a6b', [18.2, 0.53, 6.2]), bit(G.box(3.2, 0.09, 1), '#e7e5e4', [18.2, 1.1, 6.2]),
      bit(G.box(0.6, 0.4, 0.05), '#0b0f19', [17.6, 1.4, 6.15]), bit(G.box(2.6, 2.1, 0.45), '#3f2a1c', [21.2, 1.05, 4.6]),
      ...[0.75, 1.45].map(y => bit(G.box(2.4, 0.06, 0.5), '#d6b25e', [21.2, y, 4.62])),
      ...[0, 1, 2, 3, 4, 5].flatMap(i => { const x = 20.3 + (i % 3) * 0.85, y = i < 3 ? 0.98 : 1.68; return [bit(G.cyl(0.13, 0.07, 0.24, 12), '#fbbf24', [x, y, 4.86]), bit(G.cyl(0.04, 0.09, 0.14, 8), '#d6b25e', [x, y - 0.17, 4.86])]; }),
      bit(G.box(2.6, 0.45, 0.9), '#c2410c', [18.4, 0.25, 9.1]), bit(G.box(2.6, 0.6, 0.25), '#c2410c', [18.4, 0.72, 9.45]));
    solid(group, bits, false, 0.85);
    [[-13.9, -5.2, UP], [13.6, -5.2, UP], [-7.3, -9.6, UP], [7.3, -9.6, UP], [15.8, 9.2, 0], [21.8, 9.2, 0]].forEach(([x, z, y]) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      group.add(g);
      solid(g, [bit(G.cyl(0.28, 0.2, 0.5, 14), '#b45309', [0, 0.25, 0]), bit(G.ball(0.34, 12, 10), '#166534', [0, 0.82, 0]), bit(G.ball(0.24, 10, 8), '#15803d', [0.14, 1.16, 0.05])], true);
    });
    // windows and the centre's name on the ground floor wall
    for (let x = 3; x <= 21; x += 3) mesh(group, G.box(1.8, 0.9, 0.05), lit('#bfe0ff'), x, 3.45, FRONT - 0.08);
    sign(group, 'CMPT201 PERFORMANCE CENTRE', 'PUT IN THE REPS', -6.5, 3.5, FRONT - 0.07, 7.6);

    // wall clock that runs
    const clock = texture(128, 128, (ctx, W, H, t = 0) => {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(64, 64, 62, 0, 7); ctx.fill();
      ctx.strokeStyle = '#111827'; ctx.lineWidth = 6; ctx.stroke();
      const hand = (turn, len, thick, tone) => { ctx.strokeStyle = tone; ctx.lineWidth = thick; ctx.beginPath(); ctx.moveTo(64, 64); ctx.lineTo(64 + Math.sin(turn) * len, 64 - Math.cos(turn) * len); ctx.stroke(); };
      hand(t * 0.02 + 5, 30, 7, '#111827'); hand(t * 0.2, 44, 5, '#111827'); hand(t * Math.PI / 3, 48, 2, '#dc2626');
    });
    mesh(group, new THREE.CircleGeometry(0.6, 32), new THREE.MeshBasicMaterial({ map: clock, transparent: true, toneMapped: false }), -0.8, 3.45, FRONT - 0.06).raycast = () => {};

    // the person at the desk, and two players walking the gallery with their bags
    statue(group, { ...STAFF, shirt: '#c2410c', seed: 4 }, { reach: 0.4, nod: 0.12 }, 18.6, 5.55, 0);
    const walkers = [[0, 9, '#475569'], [2.6, 11, '#0f766e']].map(([offset, seed, shirt]) => {
      const p = who(group, { ...TRACK, shirt, plain: true, seed }, 0, -7, 0, UP);
      solid(p.arms[1].elbow, [bit(G.box(0.24, 0.3, 0.55), '#111827', [0.02, -0.5, 0])]);
      return { p, offset };
    });
    let ticked = -1;
    return t => {
      if (Math.abs(t - ticked) > 0.5) { ticked = t; clock.userData.redraw(t); }
      walkers.forEach(({ p, offset }) => {
        const k = ((t * 0.07 + offset * 0.19) % 2), going = k < 1;
        p.root.position.set(-13 + 26 * (going ? k : 2 - k), p.root.position.y, going ? -6.4 : -7.6);
        p.root.rotation.y = going ? Math.PI / 2 : -Math.PI / 2;
        pose(p, { stride: 0.34, phase: t * 5 + offset });
      });
    };
  }

  // Builds the lot. `base` draws the first practice court, `makers` the rooms you buy, `plot` an empty one.
  function assemble(group, owned, registry, { base, makers, plot }) {
    const structure = new THREE.Group();
    group.add(structure);
    const ticks = [frame(structure)], rooms = {};
    Object.entries(ROOMS).forEach(([id, r]) => {
      const g = new THREE.Group(), cut = new THREE.Group(), full = new THREE.Group();
      g.position.set(...r.move);
      group.add(g);
      const bought = id !== 'court';
      if (bought) g.userData.zone = `part:${id}`;    // tapping a room, or its empty plot, shows that part
      rooms[id] = { g, cut, full };
      if (bought && !owned.has(id)) { plot(g, r.box); return; }
      if (bought) (registry[id] ||= []).push(g);
      ticks.push(bought ? makers[id](g) : base(g));
      g.add(cut, full);
      walls(cut, full, r, g.userData.label || r);
      full.visible = false;
    });
    return {
      // null shows the whole cut-away building; a room id shows just that room, closed in.
      focus(id) {
        structure.visible = !id;
        Object.entries(rooms).forEach(([key, { g, cut, full }]) => {
          g.visible = !id || key === id;
          cut.visible = !id;
          full.visible = key === id;
        });
      },
      update: t => ticks.forEach(tick => tick(t)),
    };
  }

  // Where a room's ＋ tag floats.
  function at(id) {
    const { box: [x0, x1, z0, z1], move: [x, y, z] } = ROOMS[id];
    return [(x0 + x1) / 2 + x, y + 2, (z0 + z1) / 2 + z];
  }
  // The camera standing inside a room, turned `turn` radians from its front wall.
  function inside(id, turn) {
    const { box: [x0, x1, z0, z1], move: [x, y, z], face = 0, span = 99 } = ROOMS[id];
    const cx = (x0 + x1) / 2 + x, cz = (z0 + z1) / 2 + z, rx = Math.min(span, (x1 - x0) / 2 - 0.5), rz = (z1 - z0) / 2 - 0.45;
    const s = Math.sin(turn + face), c = Math.cos(turn + face);
    return { eye: [cx + s * rx, y + 3.4, cz + c * rz], look: [cx - s * rx * 0.25, y + 1.45, cz - c * rz * 0.25] };
  }

  return { assemble, at, inside };
})();
