// FULL COURT — six more rooms for the training centre: lockers, physio, kitchen, sprint track,
// hydrotherapy pool and analytics. The building and the shared pieces are in arena-training.js.

const ArenaRooms = (() => {
  const { PLAN, TRACK, STAFF, font, screenOf, arc, ease, who, shell, mat, sign } = ArenaTraining.tools;

  // Someone lying on their back on a table or mat, head towards the back wall.
  function lie(p) {
    ArenaKit.pose(p, {});
    p.body.position.set(0, 0, 0);
    p.legs.forEach(l => { l.ankle.rotation.x = 0.3; });
  }

  function locker(g) {
    const { solid, bit, G, mesh, pose, statue, texture } = ArenaKit;
    const room = shell(g, 'locker', { floor: '#5b2a12', name: 'LOCKER ROOM', note: 'TEAM ONLY', tone: '#7c2d12' });
    const gear = [];
    const unit = (x, z, turned, i) => {
      const at = (dx, y, dz) => turned ? [x + dz, y, z - dx] : [x + dx, y, z + dz];
      const box = (w, h, d, tone, pos) => bit(turned ? G.box(d, h, w) : G.box(w, h, d), tone, pos);
      gear.push(box(0.78, 2.3, 0.55, '#7c4a24', at(0, 1.15, 0)), box(0.64, 1.7, 0.06, '#241307', at(0, 1.28, 0.27)),
        box(0.4, 0.62, 0.05, i % 2 ? '#f8fafc' : '#c2410c', at(0, 1.42, 0.31)), box(0.5, 0.07, 0.05, '#d1d5db', at(0, 1.8, 0.31)),
        box(0.34, 0.14, 0.18, '#f1f5f9', at(0, 0.55, 0.3)), box(0.6, 0.05, 0.05, '#fbbf24', at(0, 2.2, 0.3)));
    };
    for (let i = 0; i < 8; i++) unit(-21.1 + i * 0.83, -14.15, false, i);
    for (let i = 0; i < 6; i++) unit(-21.65, -12.9 + i * 0.83, true, i + 1);
    // benches in front of the lockers and down the middle
    const bench = (x, z, w, d) => gear.push(bit(G.box(w, 0.1, d), '#a16207', [x, 0.48, z]), bit(G.box(w * 0.85, 0.44, 0.1), '#374151', [x, 0.22, z - d * 0.3]), bit(G.box(w * 0.85, 0.44, 0.1), '#374151', [x, 0.22, z + d * 0.3]));
    bench(-18.2, -13.15, 6.4, 0.5);
    bench(-18, -9.6, 3.4, 0.6);
    // towel bin and water cooler
    gear.push(bit(G.cyl(0.42, 0.34, 0.8, 16), '#1d4ed8', [-15.5, 0.4, -7.6]), ...[0, 1, 2, 3].map(i => bit(G.ball(0.17), i % 2 ? '#f8fafc' : '#e2e8f0', [-15.66 + (i % 2) * 0.3, 0.83, -7.74 + Math.floor(i / 2) * 0.28], [], [1.1, 0.6, 1])),
      bit(G.box(0.5, 1, 0.5), '#f8fafc', [-15.4, 0.5, -9.2]), bit(G.cyl(0.2, 0.2, 0.5), '#38bdf8', [-15.4, 1.25, -9.2]));
    solid(g, gear, true);
    mat(g, -18.1, -10.9, 2.6, 2.6, '#c2410c', 0.012);
    sign(g, 'ONE TEAM', 'ONE GOAL', -18.1, 3.05, -14.4, 3.2);
    // players getting ready
    [[-20.3, 1], [-18.6, 6], [-16.6, 10]].forEach(([x, seed], i) => statue(g, { ...TRACK, seed }, { sit: 1, lean: i === 1 ? 0.55 : 0.15, reach: i === 1 ? 0.7 : 0.15, nod: 0.1 }, x, -13.0, 0));
    const tying = who(g, { ...TRACK, number: 8, club: 'CMPT201', seed: 4 }, -18.6, -9.6);
    const dressing = who(g, { ...TRACK, shirt: '#f8fafc', trim: '#c2410c', number: 10, club: 'CMPT201', seed: 2 }, -16.8, -11.4, -2.3);
    const manager = who(g, { ...STAFF, seed: 8 }, -20.2, -7.9, 2.2);
    solid(manager.arms[1].elbow, [bit(G.box(0.34, 0.2, 0.3), '#f8fafc', [0, -0.36, 0.08])]);
    const board = texture(384, 256, (ctx, W, H) => {
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, W, H); ctx.textAlign = 'center'; ctx.fillStyle = '#111827'; ctx.font = font(52); ctx.fillText('TODAY', W / 2, 56);
      ctx.textAlign = 'left'; ctx.font = font(34);
      ['3:00  FILM', '4:00  PRACTICE', '5:30  WEIGHTS', '6:30  ICE'].forEach((line, i) => ctx.fillText(line, 60, 110 + i * 40));
    });
    solid(g, [bit(G.box(2, 1.4, 0.08), '#475569', [-20.4, 1.45, -6.9]), ...[-0.8, 0.8].map(dx => bit(G.box(0.07, 0.8, 0.07), '#475569', [-20.4 + dx, 0.4, -6.9]))], true);
    mesh(g, new THREE.PlaneGeometry(1.85, 1.25), screenOf(board), -20.4, 1.45, -6.85);
    return t => {
      const k = (Math.sin(t * 1.4) + 1) / 2;
      pose(tying, { sit: 1, lean: 0.5 + k * 0.2, reach: 0.55 + k * 0.2, nod: 0.25 });
      pose(dressing, { up: ease(Math.sin(t * 0.9) * 2), crouch: 0.05 });
      pose(manager, { reach: 0.5, nod: Math.sin(t) * 0.1 });
      return room;
    };
  }

  function physio(g) {
    const { solid, bit, G, mesh, pose, texture } = ArenaKit;
    shell(g, 'physio', { floor: '#cbd5e1', name: 'PHYSIO CLINIC', note: 'TREAT · TAPE · RECOVER', tone: '#0f766e' });
    const A = -12.7, B = -9.6, Z = -11.3;
    const gear = [];
    [A, B].forEach(x => gear.push(bit(G.box(0.85, 0.14, 2.3), '#1d4ed8', [x, 0.8, Z]), bit(G.box(0.6, 0.12, 0.3), '#f8fafc', [x, 0.9, Z - 0.95]),
      ...[-0.32, 0.32].flatMap(dx => [-1, 1].map(dz => bit(G.box(0.08, 0.74, 0.08), '#6b7280', [x + dx, 0.37, Z + dz])))));
    // supply cabinet with bottles and rolls of tape
    gear.push(bit(G.box(3, 0.9, 0.6), '#f8fafc', [-9.6, 0.45, -14.05]), bit(G.box(3.1, 0.07, 0.66), '#64748b', [-9.6, 0.93, -14.05]));
    for (let i = 0; i < 8; i++) gear.push(bit(G.cyl(0.07, 0.07, 0.26, 10), ['#38bdf8', '#f97316', '#22c55e', '#e2e8f0'][i % 4], [-10.9 + i * 0.3, 1.1, -14]),
      bit(new THREE.TorusGeometry(0.07, 0.032, 8, 14), '#f8fafc', [-10.8 + i * 0.3, 1.0, -13.82], [Math.PI / 2, 0, 0]));
    // exercise ball, foam rollers and a stretching mat
    gear.push(bit(G.ball(0.46, 22, 16), '#7c3aed', [-13.9, 0.46, -7.7]), bit(G.cyl(0.13, 0.13, 0.7), '#111827', [-13.9, 0.14, -9], [0, 0, Math.PI / 2]),
      bit(G.box(1.1, 0.05, 2), '#0f766e', [-8.6, 0.03, -8.4]));
    solid(g, gear, true);
    const poster = texture(256, 384, (ctx, W, H) => {
      ctx.fillStyle = '#fefce8'; ctx.fillRect(0, 0, W, H); ctx.textAlign = 'center'; ctx.fillStyle = '#111827'; ctx.font = font(34); ctx.fillText('LOWER BODY', W / 2, 40);
      ctx.strokeStyle = '#b91c1c'; ctx.lineWidth = 9; ctx.lineCap = 'round';
      const line = (...pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); };
      ctx.beginPath(); ctx.arc(W / 2, 90, 24, 0, 7); ctx.stroke(); line([128, 118], [128, 220]); line([128, 140], [80, 196]); line([128, 140], [176, 196]);
      line([128, 220], [98, 290], [92, 360]); line([128, 220], [158, 290], [164, 360]);
      ctx.fillStyle = '#2563eb'; [[98, 290], [158, 290], [92, 352], [164, 352]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.fill(); });
    });
    mesh(g, new THREE.PlaneGeometry(1.2, 1.8), screenOf(poster), -13.2, 2.3, -14.42);
    // one player having a leg stretched, one getting an ankle taped
    const patient = who(g, { ...TRACK, shirt: '#334155', plain: true, seed: 7 }, A, Z + 0.9, 0, 0.98);
    patient.root.rotation.x = -Math.PI / 2;
    const physiotherapist = who(g, { ...STAFF, shirt: '#0f766e', seed: 1 }, A + 0.75, Z + 0.55, -Math.PI / 2);
    const taped = who(g, { ...TRACK, number: 14, club: 'CMPT201', seed: 5 }, B, Z + 0.85, 0, 0.44);
    const taper = who(g, { ...STAFF, shirt: '#0f766e', seed: 6 }, B + 0.15, Z + 1.75, Math.PI);
    const tape = solid(taper.arms[1].elbow, [bit(new THREE.TorusGeometry(0.06, 0.028, 8, 14), '#f8fafc', [0, -0.37, 0.05])]);
    const stretcher = who(g, { ...TRACK, shirt: '#475569', plain: true, seed: 3 }, -8.6, -8.6, 0, 0);
    return t => {
      const lift = ease((Math.sin(t * 0.9) + 1) / 2);
      lie(patient);
      patient.legs[1].hip.rotation.x = -0.15 - lift * 1.05;
      patient.legs[1].knee.rotation.x = 0.05;
      pose(physiotherapist, { lean: 0.12 });
      physiotherapist.arms.forEach(a => { a.shoulder.rotation.set(-0.8 - lift * 0.9, 0, 0); a.elbow.rotation.x = -0.45; });
      pose(taped, { sit: 1, lean: -0.15, nod: 0.3 });
      taped.body.position.y = -0.4;
      taped.legs[1].knee.rotation.x = 0.55;
      const wrap = t * 4;
      pose(taper, { crouch: 0.75, lean: 0.4 });
      taper.arms.forEach((a, i) => { a.shoulder.rotation.set(-1.05 + Math.sin(wrap + i * Math.PI) * 0.16, 0, (i ? -1 : 1) * 0.1 + Math.cos(wrap) * 0.08); a.elbow.rotation.x = -0.4; });
      tape.rotation.y = wrap;
      const fold = ease((Math.sin(t * 0.8) + 1) / 2);          // sitting hamstring stretch
      pose(stretcher, { lean: fold * 0.75, reach: 0.4 + fold * 0.6 });
      stretcher.legs.forEach((l, i) => { l.hip.rotation.x = -1.55; l.knee.rotation.x = 0.05; l.hip.rotation.z = (i ? 1 : -1) * 0.18; l.ankle.rotation.x = -0.2; });
      stretcher.body.position.y = -0.78;
    };
  }

  function nutrition(g) {
    const { solid, bit, G, mesh, pose, statue, std, texture } = ArenaKit;
    shell(g, 'nutrition', { floor: '#d6c7a8', name: 'NUTRITION KITCHEN', note: 'FUEL LIKE A PRO', tone: '#166534' });
    const gear = [bit(G.box(5.2, 0.9, 0.75), '#166534', [-4.4, 0.45, -13.9]), bit(G.box(5.35, 0.08, 0.85), '#e7e5e4', [-4.4, 0.94, -13.88]),
      // fridge
      bit(G.box(1.15, 2.3, 0.85), '#e2e8f0', [-0.95, 1.15, -13.85]), bit(G.box(0.04, 0.9, 0.05), '#64748b', [-1.1, 1.55, -13.4]), bit(G.box(1.1, 0.03, 0.03), '#94a3b8', [-0.95, 0.85, -13.42]),
      // hob, pans and hood
      bit(G.box(1.1, 0.04, 0.6), '#111827', [-5.6, 1.0, -13.88]), bit(G.cyl(0.24, 0.21, 0.14, 16), '#374151', [-5.85, 1.09, -13.9]), bit(G.cyl(0.19, 0.19, 0.24, 16), '#b91c1c', [-5.25, 1.14, -13.9]),
      bit(G.box(1.3, 0.35, 0.7), '#94a3b8', [-5.6, 2.45, -14.05]), bit(G.box(0.4, 1.2, 0.3), '#94a3b8', [-5.6, 3.2, -14.2]),
      // blender and boards
      bit(G.box(0.24, 0.16, 0.24), '#111827', [-2.3, 1.06, -13.85]), bit(G.cyl(0.13, 0.1, 0.34, 14), '#a78bfa', [-2.3, 1.31, -13.85]), bit(G.cyl(0.14, 0.14, 0.05, 14), '#111827', [-2.3, 1.5, -13.85]),
      bit(G.box(0.7, 0.04, 0.45), '#a16207', [-3.9, 1.0, -13.75])];
    for (let i = 0; i < 14; i++) gear.push(bit(G.ball(0.085, 10, 8), ['#ef4444', '#facc15', '#f97316', '#84cc16'][i % 4], [-3.25 + (i % 5) * 0.12 + Math.floor(i / 5) * 0.03, 1.07 + Math.floor(i / 5) * 0.1, -13.85 + (i % 2) * 0.08]));
    // two tables with chairs, plates and drinks
    const TABLES = [-5.2, -2.1], seats = [];
    TABLES.forEach(x => {
      gear.push(bit(G.cyl(0.85, 0.85, 0.07, 26), '#f8fafc', [x, 0.78, -9.3]), bit(G.cyl(0.08, 0.08, 0.76), '#64748b', [x, 0.38, -9.3]), bit(G.cyl(0.4, 0.4, 0.05), '#64748b', [x, 0.03, -9.3]));
      [[0, -1.05, 0], [-1.05, 0, Math.PI / 2], [1.05, 0, -Math.PI / 2]].forEach(([dx, dz, turn], i) => {
        const cz = -9.3 + dz;
        gear.push(bit(G.box(0.5, 0.08, 0.5), '#c2410c', [x + dx, 0.5, cz]), bit(G.cyl(0.04, 0.04, 0.5), '#64748b', [x + dx, 0.25, cz]),
          bit(G.cyl(0.19, 0.19, 0.025, 16), '#e2e8f0', [x + dx * 0.55, 0.83, -9.3 + dz * 0.55]), bit(G.ball(0.09, 10, 8), ['#a16207', '#16a34a', '#eab308'][i], [x + dx * 0.55, 0.86, -9.3 + dz * 0.55], [], [1.3, 0.55, 1.1]),
          bit(G.cyl(0.05, 0.04, 0.17, 10), i % 2 ? '#38bdf8' : '#fb923c', [x + dx * 0.55 + 0.25, 0.9, -9.3 + dz * 0.55]));
        seats.push([x + dx, cz, turn]);
      });
    });
    solid(g, gear, true);
    const menu = texture(512, 256, (ctx, W, H) => {
      ctx.fillStyle = '#052e16'; ctx.fillRect(0, 0, W, H); ctx.textAlign = 'center'; ctx.fillStyle = '#fde047'; ctx.font = font(58); ctx.fillText('GAME DAY PLATE', W / 2, 66);
      ctx.fillStyle = '#f8fafc'; ctx.font = font(40);
      ['HALF CARBS · RICE, PASTA', 'PROTEIN · CHICKEN, EGGS', 'COLOUR · FRUIT, GREENS'].forEach((line, i) => ctx.fillText(line, W / 2, 126 + i * 50, W - 30));
    });
    mesh(g, new THREE.PlaneGeometry(2.6, 1.3), screenOf(menu), -3.3, 2.5, -14.42);
    seats.forEach(([x, z, turn], i) => { if (i !== 1 && i !== 3) statue(g, { ...TRACK, shirt: i % 2 ? '#334155' : '#c2410c', seed: i + 2 }, { sit: 1, lean: 0.18, reach: 0.45, nod: 0.12 }, x, z, turn); });
    const eaters = [seats[1], seats[3]].map(([x, z, turn], i) => who(g, { ...TRACK, number: [9, 22][i], club: 'CMPT201', seed: i * 4 + 1 }, x, z, turn));
    const chef = who(g, { ...STAFF, shirt: '#f8fafc', trim: '#c2410c', seed: 9 }, -5.5, -13.0, Math.PI);
    solid(chef.head, [bit(G.cyl(0.13, 0.11, 0.2, 16), '#f8fafc', [0, 0.38, -0.01]), bit(G.ball(0.15, 14, 10), '#f8fafc', [0, 0.47, -0.01], [], [1, 0.6, 1])]);
    solid(chef.arms[1].elbow, [bit(G.cyl(0.015, 0.015, 0.34), '#a16207', [0, -0.44, 0.08], [0.5, 0, 0])]);
    const steam = Array.from({ length: 6 }, () => mesh(g, G.ball(0.09, 8, 6), ArenaKit.lit('#ffffff', 0.22), -5.55, 1.3, -13.9));
    return t => {
      eaters.forEach((p, i) => {
        const bite = ease(Math.sin(t * 1.9 + i * 2.4) * 1.6);
        pose(p, { sit: 1, lean: 0.14, reach: 0.4, nod: 0.12 - bite * 0.1 });
        p.arms[1].shoulder.rotation.set(-0.75 - bite * 0.35, 0, 0);
        p.arms[1].elbow.rotation.x = -0.6 - bite * 1.45;
      });
      pose(chef, { lean: 0.08, reach: 0.55, nod: 0.2 });
      chef.arms[1].shoulder.rotation.z = Math.sin(t * 5) * 0.18;
      steam.forEach((s, i) => {
        const p = (t * 0.4 + i / steam.length) % 1;
        s.position.set(-5.25 + Math.sin(t + i * 2) * 0.1, 1.3 + p * 1.1, -13.9);
        s.scale.setScalar(Math.sin(p * Math.PI) * 1.1 + 0.01);
      });
    };
  }

  function track(g) {
    const { solid, bit, G, mesh, pose, lit, texture } = ArenaKit;
    const [x0, x1, z0, z1] = PLAN.track, mid = (z0 + z1) / 2;
    mat(g, 0, mid, x1 - x0, z1 - z0, '#8f2f1d', 0.008);
    [z0 + 0.1, mid, z1 - 0.1].forEach(z => mat(g, 0, z, x1 - x0, 0.07, '#f8fafc', 0.014));
    [-19.2, -15, 15].forEach(x => mat(g, x, mid, 0.08, z1 - z0 - 0.2, '#f8fafc', 0.016));
    for (let x = -15; x <= 15; x += 5) mat(g, x, z0 + 0.3, 0.06, 0.35, '#fde047', 0.018);
    const A = z0 + 0.8, B = z1 - 0.8;                          // lane centres
    const gear = [bit(G.box(0.5, 0.12, 0.2), '#374151', [-19.55, 0.06, A - 0.18]), bit(G.box(0.5, 0.12, 0.2), '#374151', [-19.75, 0.06, A + 0.18])];
    [-15, 15].forEach(x => [z0 + 0.15, mid].forEach(z => gear.push(bit(G.cyl(0.04, 0.04, 1.1), '#52525b', [x, 0.55, z]), bit(G.box(0.16, 0.2, 0.16), '#111827', [x, 1.18, z]), bit(G.box(0.5, 0.05, 0.3), '#111827', [x, 0.03, z]))));
    // hurdles, medicine balls and a bench down the side of the hall
    const SIDE = z1 + 0.7;
    for (let i = 0; i < 7; i++) {
      const x = -13 + i * 1.5;
      gear.push(bit(G.box(0.1, 0.14, 1), '#f8fafc', [x, 0.82, SIDE]), bit(G.box(0.105, 0.145, 0.22), '#dc2626', [x, 0.82, SIDE]),
        ...[-0.46, 0.46].flatMap(dz => [bit(G.box(0.06, 0.86, 0.06), '#9ca3af', [x, 0.43, SIDE + dz]), bit(G.box(0.5, 0.05, 0.08), '#374151', [x + 0.2, 0.03, SIDE + dz])]));
    }
    ['#dc2626', '#eab308', '#2563eb', '#16a34a', '#7c3aed'].forEach((tone, i) => gear.push(bit(G.ball(0.24), tone, [1 + i * 0.6, 0.24, SIDE])));
    gear.push(bit(G.box(3.4, 0.12, 0.55), '#a16207', [7, 0.46, SIDE]), ...[-1.5, 1.5].map(dx => bit(G.box(0.12, 0.42, 0.45), '#374151', [7 + dx, 0.21, SIDE])),
      bit(G.box(0.35, 0.12, 0.3), '#f8fafc', [6.2, 0.58, SIDE]), bit(G.cyl(0.11, 0.11, 0.34, 12), '#38bdf8', [8.2, 0.69, SIDE]));
    for (let i = 0; i < 6; i++) gear.push(bit(G.cyl(0.02, 0.2, 0.42, 10), '#f97316', [11 + i * 0.9, 0.21, SIDE]));
    solid(g, gear, true);
    [-15, 15].forEach(x => [z0 + 0.15, mid].forEach(z => mesh(g, G.ball(0.04, 8, 6), lit('#ef4444'), x, 1.32, z)));
    const clock = texture(384, 160, (ctx, W, H, time = '0.00') => {
      ctx.fillStyle = '#060a16'; ctx.fillRect(0, 0, W, H); ctx.textAlign = 'center';
      ctx.fillStyle = '#fdba74'; ctx.font = font(36); ctx.fillText('30 M SPRINT', W / 2, 40);
      ctx.fillStyle = '#fff'; ctx.font = font(96); ctx.fillText(time, W / 2, 134);
    });
    solid(g, [bit(G.box(2.3, 1.05, 0.12), '#0b0f19', [19.4, 1.0, z1 - 0.25]), ...[-0.9, 0.9].map(dx => bit(G.box(0.08, 0.55, 0.08), '#374151', [19.4 + dx, 0.27, z1 - 0.25]))], true);
    mesh(g, new THREE.PlaneGeometry(2.15, 0.9), screenOf(clock), 19.4, 1.0, z1 - 0.18);
    // one sprinter on lane one, one pushing a sled on lane two
    const sprinter = who(g, { ...TRACK, number: 1, club: 'CMPT201', seed: 6 }, -19.4, A, Math.PI / 2);
    const sled = new THREE.Group();
    g.add(sled);
    solid(sled, [bit(G.box(0.9, 0.16, 0.9), '#1f2937', [0, 0.1, 0]), ...[-0.3, 0.3].map(dz => bit(G.cyl(0.035, 0.035, 0.95), '#dc2626', [-0.4, 0.62, dz])),
      bit(G.cyl(0.27, 0.27, 0.12, 20), '#111827', [0.05, 0.25, 0]), bit(G.cyl(0.27, 0.27, 0.12, 20), '#111827', [0.05, 0.39, 0]), bit(G.cyl(0.05, 0.05, 0.6), '#9ca3af', [0.05, 0.5, 0])], true);
    const pusher = who(g, { ...TRACK, shirt: '#111827', plain: true, seed: 10, height: 1.05 }, -10, B, Math.PI / 2);
    const timer = who(g, { ...STAFF, seed: 2 }, 16.2, z0 - 0.25, -0.9);
    solid(timer.arms[0].elbow, [bit(G.cyl(0.07, 0.07, 0.03, 14), '#fde047', [0, -0.33, 0.06], [Math.PI / 2, 0, 0])]);
    let shown = '';
    return t => {
      const p = t % 16;                 // set, sprint, slow down, walk back
      let x, stance;
      if (p < 2) { x = -19.4; stance = { crouch: 1.35, lean: 0.5, nod: -0.2 }; }
      else if (p < 7) {
        const u = (p - 2) / 5;
        x = -19.4 + 36 * (u < 0.3 ? u * u / 0.6 * 1.2 : (u - 0.15) * 1.176);
        x = Math.min(x, 17);
        stance = { stride: u < 0.9 ? 1.15 : 0.5, phase: t * 13, lean: 0.32 * (1 - Math.min(1, u * 2)) + 0.05 };
      } else { const u = (p - 7) / 9; x = 17 - 36.4 * ease(u); stance = { stride: 0.35, phase: t * 5 }; }
      sprinter.root.position.x = x;
      sprinter.root.rotation.y = p < 7 ? Math.PI / 2 : -Math.PI / 2;
      pose(sprinter, stance);
      const s = (t * 0.035) % 2, forward = s < 1, sx = -9 + 18 * (forward ? s : 2 - s), way = forward ? 1 : -1;
      pusher.root.position.x = sx;
      pusher.root.rotation.y = way * Math.PI / 2;
      pose(pusher, { stride: 0.65, phase: t * 6, crouch: 0.5, lean: 0.75, nod: -0.3 });
      pusher.arms.forEach(a => { a.shoulder.rotation.set(-1.95, 0, 0); a.elbow.rotation.x = -0.15; });
      sled.position.set(sx + way * 1.45, 0, B);
      sled.rotation.y = forward ? 0 : Math.PI;
      pose(timer, { reach: 0.35, nod: 0.15 });
      const time = p < 2 ? '0.00' : Math.min(4.11, p - 2).toFixed(2);
      if (time !== shown) { shown = time; clock.userData.redraw(time); }
    };
  }

  function hydro(g) {
    const { solid, bit, G, mesh, pose, color, lit } = ArenaKit;
    shell(g, 'hydro', { floor: 'tile', name: 'HYDRO POOL', note: 'UNDERWATER TREADMILL', tone: '#155e75' });
    const x = 11.3, z = 6.6, W = 5.2, D = 4.4;
    const wall = (w, h, d, px, pz) => bit(G.box(w, h, d), '#e5e7eb', [px, h / 2, pz]);
    solid(g, [wall(W, 1.15, 0.22, x, z - D / 2), wall(0.22, 1.15, D, x - W / 2, z), wall(0.22, 1.15, D, x + W / 2, z), wall(W, 0.32, 0.22, x, z + D / 2),
      bit(G.box(W, 0.1, 0.34), '#94a3b8', [x, 1.16, z + D / 2]), bit(G.box(W - 0.2, 0.06, D - 0.2), '#0e7490', [x, 0.04, z]),
      bit(G.box(0.9, 0.12, 2.2), '#111827', [x - 1.2, 0.12, z]),                                  // treadmill belt
      ...[-0.55, 0.55].map(dx => bit(G.cyl(0.03, 0.03, 1.5), '#d1d5db', [x - 1.2 + dx, 1.05, z], [Math.PI / 2, 0, 0])),
      ...[0, 1, 2].map(i => bit(G.box(0.5, 0.2 + i * 0.3, 0.7), '#cbd5e1', [x - W / 2 - 0.85 + i * 0.28, (0.2 + i * 0.3) / 2, z - 0.9])),
    ], true, 0.35);
    const pane = mesh(g, G.box(W - 0.2, 0.83, 0.04), new THREE.MeshStandardMaterial({ color: color('#bae6fd'), transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.4, depthWrite: false }), x, 0.73, z + D / 2);
    pane.renderOrder = 4;
    const water = mesh(g, new THREE.PlaneGeometry(W - 0.2, D - 0.2, 22, 18), new THREE.MeshStandardMaterial({ color: color('#22d3ee'), roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.5, depthWrite: false }), x, 1.02, z);
    water.rotation.x = -Math.PI / 2;
    water.renderOrder = 3;
    mat(g, x + 0.9, z, 0.09, D - 0.5, '#f8fafc', 0.09);
    const walker = who(g, { ...TRACK, shirt: '#0f172a', plain: true, seed: 4 }, x - 1.2, z + 0.3, Math.PI, 0.18);
    const jogger = who(g, { ...TRACK, shirt: '#7c2d12', plain: true, seed: 2 }, x + 1.5, z, 0, 0.05);
    const helper = who(g, { ...STAFF, shirt: '#0f766e', seed: 7 }, 14.45, 8.9, -2.4);
    solid(helper.arms[0].elbow, [bit(G.box(0.24, 0.3, 0.03), '#f8fafc', [0, -0.34, 0.06])]);
    const bubbles = Array.from({ length: 26 }, () => mesh(g, G.ball(0.035, 6, 5), lit('#ecfeff', 0.7), x, 0.3, z));
    const points = water.geometry.attributes.position;
    return t => {
      for (let i = 0; i < points.count; i++) points.setZ(i, Math.sin(points.getX(i) * 2.6 + t * 2) * 0.022 + Math.cos(points.getY(i) * 3.4 + t * 1.6) * 0.016);
      points.needsUpdate = true;
      water.geometry.computeVertexNormals();
      pose(walker, { stride: 0.5, phase: t * 4 });
      const k = (t * 0.09) % 2, going = k < 1;
      jogger.root.position.z = z - 1.3 + 2.6 * (going ? k : 2 - k);
      jogger.root.rotation.y = going ? 0 : Math.PI;
      pose(jogger, { stride: 0.55, phase: t * 3.4, lean: 0.12 });
      pose(helper, { reach: 0.4, nod: 0.2 });
      bubbles.forEach((b, i) => {
        const p = (t * 0.55 + i * 0.137) % 1;
        b.position.set(x - 2.3 + (i * 1.31) % 4.6 + Math.sin(t * 3 + i) * 0.05, 0.15 + p * 0.85, z - 1.9 + (i * 0.77) % 3.8);
      });
    };
  }

  function analytics(g) {
    const { solid, bit, G, mesh, pose, statue, texture, lit } = ArenaKit;
    const room = shell(g, 'analytics', { floor: '#172033', name: 'ANALYTICS ROOM', note: 'EVERY NUMBER MATTERS', tone: '#1e293b' });
    const gear = [bit(G.box(5.2, 0.1, 1.1), '#334155', [18.2, 0.8, -10.3]), ...[-2.4, 2.4].map(dx => bit(G.box(0.12, 0.76, 0.9), '#111827', [18.2 + dx, 0.38, -10.3])),
      // server rack
      bit(G.box(0.9, 2.2, 0.9), '#0b0f19', [21.2, 1.1, -13.8])];
    const SEATS = [16.6, 18.2, 19.8];
    SEATS.forEach(x => gear.push(bit(G.box(0.56, 0.03, 0.4), '#94a3b8', [x, 0.87, -10.25]), bit(G.box(0.56, 0.36, 0.03), '#111827', [x, 1.04, -10.47]),
      bit(G.box(0.6, 0.1, 0.55), '#111827', [x, 0.52, -9.35]), bit(G.box(0.6, 0.65, 0.1), '#111827', [x, 0.93, -9.05]), bit(G.cyl(0.05, 0.05, 0.45), '#64748b', [x, 0.25, -9.35])));
    solid(g, gear, true);
    SEATS.forEach(x => mesh(g, new THREE.PlaneGeometry(0.5, 0.3), lit('#7dd3fc'), x, 1.04, -10.45));
    const LEDS = Array.from({ length: 12 }, (_, i) => mesh(g, G.box(0.09, 0.05, 0.02), lit(i % 3 ? '#4ade80' : '#38bdf8'), 20.95 + (i % 3) * 0.25, 0.5 + Math.floor(i / 3) * 0.42, -13.33));
    const DOTS = Array.from({ length: 60 }, (_, i) => [((i * 61) % 97) / 97, ((i * 37) % 89) / 89, (i * 13) % 5 < 3]);
    const chart = texture(512, 384, (ctx, W, H, shots = 20) => {
      ctx.fillStyle = '#06121f'; ctx.fillRect(0, 0, W, H); ctx.textAlign = 'left'; ctx.fillStyle = '#fdba74'; ctx.font = font(34); ctx.fillText('SHOT CHART', 18, 38);
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 4; ctx.strokeRect(20, 56, W - 40, H - 76); ctx.strokeRect(W / 2 - 64, 56, 128, 140);
      ctx.beginPath(); ctx.arc(W / 2, 56, 220, 0.12, Math.PI - 0.12); ctx.stroke();
      DOTS.slice(0, shots).forEach(([x, y, made]) => {
        const px = 40 + x * (W - 80), py = 74 + y * y * (H - 120);
        ctx.strokeStyle = made ? '#4ade80' : '#f87171'; ctx.fillStyle = '#4ade80'; ctx.lineWidth = 4; ctx.beginPath();
        if (made) { ctx.arc(px, py, 8, 0, 7); ctx.fill(); } else { ctx.moveTo(px - 7, py - 7); ctx.lineTo(px + 7, py + 7); ctx.moveTo(px + 7, py - 7); ctx.lineTo(px - 7, py + 7); ctx.stroke(); }
      });
    });
    const bars = texture(384, 384, (ctx, W, H, t = 0) => {
      ctx.fillStyle = '#06121f'; ctx.fillRect(0, 0, W, H); ctx.textAlign = 'center'; ctx.fillStyle = '#fdba74'; ctx.font = font(34); ctx.fillText('PLAYER LOAD', W / 2, 38);
      [7, 23, 30, 12, 4].forEach((number, i) => {
        const v = 0.45 + 0.4 * Math.abs(Math.sin(i * 2.1 + t * 0.3)), x = 34 + i * 66;
        ctx.fillStyle = v > 0.75 ? '#f97316' : '#38bdf8'; ctx.fillRect(x, 330 - v * 250, 44, v * 250);
        ctx.fillStyle = '#e2e8f0'; ctx.font = font(30); ctx.fillText(`#${number}`, x + 22, 364);
      });
    });
    mesh(g, new THREE.PlaneGeometry(2.9, 2.18), screenOf(chart), 17.3, 2.3, -14.4);
    mesh(g, new THREE.PlaneGeometry(2.1, 2.1), screenOf(bars), 19.95, 2.3, -14.4);
    SEATS.forEach((x, i) => statue(g, { ...STAFF, shirt: ['#1d4ed8', '#334155', '#0f766e'][i], plain: true, seed: i + 5 }, { sit: 1, reach: 0.55, nod: 0.1 }, x, -9.45, Math.PI));
    const lead = who(g, { ...STAFF, seed: 4 }, 15.5, -13.3, 0.5);
    let drawn = -1, count = -1;
    return t => {
      pose(lead, {});
      lead.arms[1].shoulder.rotation.set(-1.75 + Math.sin(t * 1.1) * 0.2, 0, 0.55);
      lead.arms[1].elbow.rotation.x = -0.15;
      const shots = 12 + Math.floor(t * 1.5) % 48;
      if (shots !== count) { count = shots; chart.userData.redraw(shots); }
      if (Math.abs(t - drawn) > 0.4) { drawn = t; bars.userData.redraw(t); }
      LEDS.forEach((led, i) => { led.visible = Math.sin(t * 6 + i * 2.7) > -0.4; });
      return room;
    };
  }

  return { locker, physio, nutrition, track, hydro, analytics };
})();
