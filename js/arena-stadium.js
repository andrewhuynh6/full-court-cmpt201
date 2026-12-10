// FULL COURT — everything around the court: seats and crowd, scorer's table, benches, coach,
// scoreboards and lights. Higher stadium levels add more of it.

const ArenaStadium = (() => {
  // Rows of lower seats per side, then rows of the upper deck, for stadium levels 0 to 5.
  const ROWS = {
    far:   { lower: [3, 7, 8, 11, 11, 11], upper: [0, 0, 0, 0, 7, 7] },
    left:  { lower: [2, 2, 7, 10, 10, 10], upper: [0, 0, 0, 0, 6, 6] },
    right: { lower: [2, 2, 7, 10, 10, 10], upper: [0, 0, 0, 0, 6, 6] },
    near:  { lower: [0, 0, 2, 3, 3, 3],    upper: [0, 0, 0, 0, 0, 0] },   // kept low: the camera sits here
  };
  // Where each side starts, which way it faces and how long it is.
  const SIDES = {
    far:   { x: 0, z: -11, turn: 0, length: 32 },
    near:  { x: 0, z: 11.2, turn: Math.PI, length: 32 },
    left:  { x: -17.6, z: 0, turn: Math.PI / 2, length: 19 },
    right: { x: 17.6, z: 0, turn: -Math.PI / 2, length: 19 },
  };
  const STEP = 0.86, RISE = 0.46, GAP = 0.68;
  const SHIRTS = ['#c2410c', '#ea580c', '#f8fafc', '#1d4ed8', '#0f766e', '#7e22ce', '#be123c', '#334155', '#eab308', '#64748b'];
  const SKIN = ['#8d5524', '#c68642', '#e0ac69', '#6b4226', '#f1c27d', '#a56b46'];

  // Seated fan in two parts so one colour can tint the clothes and another the skin.
  const fanBody = () => ArenaKit.once('fan body', () => {
    const { merge, bit, G, torsoShape } = ArenaKit;
    return merge([
      bit(torsoShape(), '#ffffff', [0, 0.42, -0.04], [], [1.05, 0.88, 1.1]),
      bit(G.box(0.3, 0.14, 0.4), '#5b6577', [0, 0.46, 0.12]),
      ...[-1, 1].flatMap(s => [
        bit(G.cyl(0.055, 0.045, 0.34, 6), '#e8e8e8', [s * 0.24, 0.72, 0.05], [-0.75, 0, s * 0.14]),
        bit(G.box(0.12, 0.42, 0.14), '#3a4152', [s * 0.09, 0.22, 0.3]),
      ]),
    ]);
  });
  const fanHead = () => ArenaKit.once('fan head', () => {
    const { merge, bit, G } = ArenaKit;
    return merge([
      bit(G.ball(0.12, 10, 8), '#ffffff', [0, 1.04, 0], [], [1, 1.12, 1]),
      bit(new THREE.SphereGeometry(0.128, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.45), '#241a12', [0, 1.06, -0.015], [-0.35, 0, 0]),
      ...[-0.042, 0.042].map(x => bit(G.ball(0.014, 5, 4), '#140d08', [x, 1.05, 0.115])),
    ]);
  });
  const chair = () => ArenaKit.once('chair', () => {
    const { merge, bit, G } = ArenaKit;
    return merge([bit(G.box(0.52, 0.07, 0.46), '#ffffff', [0, 0.36, 0.04]), bit(G.box(0.52, 0.55, 0.07), '#ffffff', [0, 0.62, -0.22])]);
  });

  // One side of the bowl: concrete steps, chairs and people.
  function side(group, name, level, dim) {
    const { solid, bit, G, painted, mesh, color, lit } = ArenaKit;
    const spec = SIDES[name], lower = ROWS[name].lower[level], upper = ROWS[name].upper[level];
    const holder = new THREE.Group();
    holder.position.set(spec.x, 0, spec.z);
    holder.rotation.y = spec.turn;
    group.add(holder);
    if (!lower) return { holder, name, fans: null };

    const rows = [];
    for (let r = 0; r < lower; r++) rows.push({ depth: r * STEP, height: 0.35 + r * RISE });
    for (let r = 0; r < upper; r++) rows.push({ depth: lower * STEP + 1.2 + r * STEP, height: 0.35 + lower * RISE + 1.5 + r * RISE * 1.2 });
    const steps = rows.map((row, i) => bit(G.box(spec.length, row.height, STEP), i % 2 ? '#3b4254' : '#444c60', [0, row.height / 2, -row.depth]));
    steps.push(bit(G.box(spec.length, 0.8, 0.14), '#1c2438', [0, 0.4, 0.5]));
    if (upper) {
      const y = 0.35 + lower * RISE + 0.9, z = -lower * STEP - 0.45;
      steps.push(bit(G.box(spec.length, 1.1, 0.25), '#141b2d', [0, y, z]));
    }
    // aisles
    for (let x = -spec.length / 2 + 5; x < spec.length / 2 - 2; x += 6) rows.forEach(row => steps.push(bit(G.box(0.7, 0.04, STEP), '#8b93a6', [x, row.height + 0.02, -row.depth])));
    solid(holder, steps, false, 0.92);

    const seats = [];
    rows.forEach((row, r) => {
      for (let x = -spec.length / 2 + 0.5; x < spec.length / 2 - 0.4; x += GAP) {
        const aisle = (x + spec.length / 2 - 5 + 600) % 6;
        if (aisle < 0.45 || aisle > 5.55) continue;
        seats.push({ x, y: row.height - 0.02, z: -row.depth, r, n: seats.length });
      }
    });
    const taken = seats.filter(s => ArenaGame.hash(s.n, name.length + 3) < 0.93);
    const tint = (list, geometry, material, paint) => {
      const inst = new THREE.InstancedMesh(geometry, material, list.length);
      const m = new THREE.Matrix4();
      list.forEach((s, i) => {
        inst.setMatrixAt(i, m.makeTranslation(s.x, s.y, s.z));
        inst.setColorAt(i, color(paint(s)).multiplyScalar(dim));
      });
      inst.frustumCulled = false;
      holder.add(inst);
      return inst;
    };
    tint(seats, chair(), painted(0.6), s => s.r % 5 === 4 ? '#1d2a6b' : '#8f1d1d');
    const pick = (list, s, salt) => list[Math.floor(ArenaGame.hash(s.n, salt + name.length) * list.length)];
    const bodies = tint(taken, fanBody(), painted(0.85), s => ArenaGame.hash(s.n, 9) < 0.35 ? '#ea580c' : pick(SHIRTS, s, 1));
    const heads = tint(taken, fanHead(), painted(0.7), s => pick(SKIN, s, 2));

    if (level >= 3) {   // light ribbon along the front of the stand
      const ribbon = ArenaKit.texture(1024, 32, (ctx, W, H) => {
        ctx.fillStyle = '#0b1228'; ctx.fillRect(0, 0, W, H);
        ctx.font = "bold 28px 'Bebas Neue', Impact, sans-serif"; ctx.textBaseline = 'middle';
        for (let x = 0; x < W; x += 256) { ctx.fillStyle = '#fb923c'; ctx.fillText('CMPT 201', x + 12, H / 2 + 2); ctx.fillStyle = '#7dd3fc'; ctx.fillText('LET’S GO!', x + 130, H / 2 + 2); }
      });
      ribbon.wrapS = THREE.RepeatWrapping;
      mesh(holder, new THREE.PlaneGeometry(spec.length, 0.34), new THREE.MeshBasicMaterial({ map: ribbon, toneMapped: false }), 0, 0.55, 0.58);
      if (upper) mesh(holder, new THREE.PlaneGeometry(spec.length, 0.55), new THREE.MeshBasicMaterial({ map: ribbon, toneMapped: false }), 0, 0.35 + lower * RISE + 0.95, -lower * STEP - 0.3);
      holder.userData.ribbon = ribbon;
    }
    return { holder, name, fans: { list: taken, bodies, heads } };
  }

  // The crowd sits, claps and every so often does a wave. `cheer` lifts everyone after a basket.
  function wave(section, t, cheer) {
    if (!section.fans || !section.holder.visible) return;
    const { list, bodies, heads } = section.fans, b = bodies.instanceMatrix.array, h = heads.instanceMatrix.array;
    const crest = ((t % 14) - 2) * 9 - 24;
    for (let i = 0; i < list.length; i++) {
      const s = list[i], d = s.x - crest;
      let up = Math.max(0, Math.sin(t * 2.2 + s.n * 1.9)) * 0.025;
      if (d > -2.5 && d < 2.5) up += (1 - Math.abs(d) / 2.5) * 0.42;
      if (cheer) up += Math.max(0, Math.sin(t * 11 + s.n * 0.7)) * 0.2 * cheer;
      b[i * 16 + 13] = h[i * 16 + 13] = s.y + up;
    }
    bodies.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
  }

  function scorePainter(rival) {
    return (ctx, W, H, game = { score: [0, 0], quarter: 1, clock: '12:00' }, note) => {
      ctx.fillStyle = '#060a16'; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = '#2b3556'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, W - 6, H - 6);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const put = (text, size, tone, x, y, max) => { ctx.fillStyle = tone; ctx.font = `bold ${size}px 'Bebas Neue', Impact, sans-serif`; ctx.fillText(text, x, y, max); };
      if (note) { put(note, H * 0.34, '#fb923c', W / 2, H / 2, W * 0.92); return; }
      put('CMPT201', H * 0.17, '#fdba74', W * 0.2, H * 0.18, W * 0.34);
      put((rival || 'VISITORS').toUpperCase(), H * 0.17, '#93c5fd', W * 0.8, H * 0.18, W * 0.34);
      put(String(game.score[0]), H * 0.52, '#ffffff', W * 0.2, H * 0.58);
      put(String(game.score[1]), H * 0.52, '#ffffff', W * 0.8, H * 0.58);
      put(`Q${game.quarter}`, H * 0.18, '#94a3b8', W / 2, H * 0.34);
      put(game.clock, H * 0.3, '#fde047', W / 2, H * 0.64);
    };
  }

  // Scoreboard: on the back wall at first, a hanging four-sided cube from level 4.
  function scoreboard(group, level, rival) {
    const { mesh, solid, bit, G, texture } = ArenaKit;
    const screen = texture(640, 320, scorePainter(rival));
    const face = new THREE.MeshBasicMaterial({ map: screen, toneMapped: false });
    if (level >= 4) {
      const y = 11.6;
      solid(group, [bit(G.box(5.1, 2.9, 5.1), '#0f1526', [0, y, 0]), bit(G.box(5.4, 0.2, 5.4), '#c2410c', [0, y - 1.55, 0]),
        bit(G.box(5.2, 0.16, 5.2), '#1c2438', [0, y + 1.53, 0]), ...[-2, 2].map(x => bit(G.cyl(0.05, 0.05, 8), '#64748b', [x, y + 5.5, 0]))]);
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2;
        mesh(group, new THREE.PlaneGeometry(4.8, 2.5), face, Math.sin(a) * 2.58, y, Math.cos(a) * 2.58).rotation.y = a;
      }
    } else {
      const rows = ROWS.far.lower[level], z = -11 - rows * STEP - 0.2, y = 0.35 + rows * RISE + 2.4;
      solid(group, [bit(G.box(7.4, 3.8, 0.3), '#0f1526', [0, y, z])]);
      mesh(group, new THREE.PlaneGeometry(7, 3.5), face, 0, y, z + 0.17);
    }
    return screen;
  }

  // Gym walls for the small venue; a dark arena shell takes over at level 3.
  function walls(group, level) {
    if (level >= 3) return;
    const { solid, bit, G, mesh, lit } = ArenaKit;
    const rows = ROWS.far.lower[level], z = -11 - rows * STEP - 0.7, height = 0.35 + rows * RISE + 5;
    const bits = [bit(G.box(40, height, 0.4), '#7a4434', [0, height / 2, z])];
    for (let y = 0.5; y < height; y += 0.5) bits.push(bit(G.box(40, 0.04, 0.02), '#a9715c', [0, y, z + 0.21]));
    bits.push(bit(G.box(40, 0.3, 0.6), '#d6d3d1', [0, height, z]));
    for (let x = -17; x <= 17; x += 4.25) if (Math.abs(x) > 4.5) bits.push(bit(G.box(2.5, 1.9, 0.1), '#334155', [x, height - 1.7, z + 0.22]));
    solid(group, bits, false, 0.95);
    for (let x = -17; x <= 17; x += 4.25) if (Math.abs(x) > 4.5) {
      [[-0.6, 0.45], [0.6, 0.45], [-0.6, -0.45], [0.6, -0.45]].forEach(([dx, dy]) => mesh(group, G.box(1.08, 0.78, 0.05), lit('#cfe6ff'), x + dx, height - 1.7 + dy, z + 0.3));
    }
  }

  // Scorer's table, ad boards, both benches, camera crews.
  function sideline(group, rival) {
    const { solid, bit, G, mesh, texture, statue } = ArenaKit;
    const ads = texture(2048, 96, (ctx, W, H) => {
      const list = [['CMPT 201', '#c2410c'], ['fork() ENERGY', '#14532d'], ['MUTEX BANK', '#1e3a8a'], ['PIPE AIRLINES', '#581c87']];
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = "bold 62px 'Bebas Neue', Impact, sans-serif";
      list.forEach(([text, tone], i) => { ctx.fillStyle = tone; ctx.fillRect(i * 512, 0, 512, H); ctx.fillStyle = '#fff'; ctx.fillText(text, i * 512 + 256, H / 2 + 4); });
    });
    ads.wrapS = THREE.RepeatWrapping;
    solid(group, [bit(G.box(8, 0.95, 0.7), '#111827', [0, 0.48, -8.7])], true);
    mesh(group, new THREE.PlaneGeometry(8, 0.62), new THREE.MeshBasicMaterial({ map: ads, toneMapped: false }), 0, 0.52, -8.34);
    [-2.8, -0.9, 1, 2.9].forEach((x, i) => {
      solid(group, [bit(G.box(0.5, 0.32, 0.04), '#0b1020', [x, 1.12, -8.6]), bit(G.box(0.44, 0.26, 0.01), '#60a5fa', [x, 1.12, -8.625])]);
      statue(group, { shirt: '#1f2937', trim: '#e5e7eb', pants: true, sleeves: true, seed: i + 8 }, { sit: 1 }, x, -9.35);
    });
    const kits = [{ shirt: '#f4f4f5', trim: '#c2410c', shoes: '#c2410c' }, { shirt: '#1d3a8a', trim: '#fbbf24', shoes: '#111827' }];
    [-1, 1].forEach((s, team) => {
      const chairs = [];
      for (let i = 0; i < 6; i++) {
        const x = s * (5 + i * 0.95);
        chairs.push(bit(G.box(0.7, 0.1, 0.6), '#111827', [x, 0.52, -9.05]), bit(G.box(0.7, 0.75, 0.1), team ? '#1d3a8a' : '#c2410c', [x, 0.95, -9.38]),
          bit(G.box(0.62, 0.5, 0.08), '#334155', [x, 0.26, -9.05]));
        if (i < 5) statue(group, { ...kits[team], seed: i * 3 + team * 2 + 2 }, { sit: 1, lean: i % 2 ? 0.25 : 0, nod: (i % 3) * 0.08 }, x, -8.95, -s * 0.15 * (i % 2));
      }
      for (let i = 0; i < 4; i++) chairs.push(bit(G.cyl(0.07, 0.07, 0.3, 8), '#38bdf8', [s * (5.5 + i * 1.1), 0.15, -8.3]));
      solid(group, chairs, true);
    });
    // photographers behind the baselines and a broadcast camera on the near side
    [[-15.6, 3.2], [-15.6, 5], [15.6, -3.4], [15.6, -5.2], [-15.6, -4.4], [15.6, 4.2]].forEach(([x, z], i) => {
      statue(group, { shirt: i % 2 ? '#334155' : '#0f766e', trim: '#111827', pants: true, sleeves: true, seed: i + 4 }, { sit: 1, reach: 0.85 }, x, z, x < 0 ? Math.PI / 2 : -Math.PI / 2);
      solid(group, [bit(G.box(0.3, 0.2, 0.2), '#09090b', [x - Math.sign(x) * 0.45, 1.12, z]), bit(G.cyl(0.08, 0.08, 0.28), '#09090b', [x - Math.sign(x) * 0.68, 1.12, z], [0, 0, Math.PI / 2])]);
    });
    [-13.2, 13.2].forEach((x, i) => {
      solid(group, [bit(G.cyl(0.05, 0.05, 1.3), '#52525b', [x, 0.65, 9.4]), bit(G.box(0.5, 0.45, 0.85), '#18181b', [x, 1.5, 9.3]), bit(G.cyl(0.16, 0.16, 0.35), '#09090b', [x, 1.5, 8.75], [Math.PI / 2, 0, 0])], true);
      statue(group, { shirt: '#111827', trim: '#e5e7eb', pants: true, sleeves: true, seed: i + 11 }, { reach: 0.7, crouch: 0.2 }, x, 10.1, Math.PI);
    });
    return ads;
  }

  // Your head coach pacing the sideline. Rarer coaches bring more staff.
  function coach(group, level, name) {
    const { person, pose, statue, solid, bit, G, mesh, texture, merge, painted } = ArenaKit;
    const suit = { shirt: '#26324a', trim: '#111827', pants: true, sleeves: true, shoes: '#18181b' };
    const man = person({ ...suit, club: '▼', seed: 2, height: 1.02 });
    group.add(man.root);
    const tag = texture(512, 128, (ctx, W, H) => {
      ctx.fillStyle = 'rgba(6,10,22,.86)'; ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.fill();
      ctx.fillStyle = '#fb923c'; ctx.fillRect(0, 0, 10, H);
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = "bold 66px 'Bebas Neue', Impact, sans-serif"; ctx.fillText(String(name || 'Coach').toUpperCase(), W / 2, H / 2 + 4, W - 40);
    });
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: tag, toneMapped: false }));
    label.scale.set(2.2, 0.55, 1);
    group.add(label);
    if (level >= 1) {   // play board on an easel
      solid(group, [bit(G.cyl(0.03, 0.03, 1.5), '#9ca3af', [-12.3, 0.75, -8.4], [0, 0, 0.12]), bit(G.cyl(0.03, 0.03, 1.5), '#9ca3af', [-11.5, 0.75, -8.4], [0, 0, -0.12]),
        bit(G.box(1.3, 0.85, 0.06), '#f8fafc', [-11.9, 1.6, -8.4]), bit(G.box(0.5, 0.04, 0.02), '#c2410c', [-12.1, 1.75, -8.36], [0, 0, 0.7]), bit(G.box(0.5, 0.04, 0.02), '#1d4ed8', [-11.7, 1.45, -8.36], [0, 0, -0.5])], true);
    }
    if (level >= 2) statue(group, { ...suit, shirt: '#3f3f46', seed: 5 }, { reach: 0.5 }, -10.9, -8.5, 0.3);
    if (level >= 3) statue(group, { ...suit, shirt: '#1e293b', seed: 9 }, { lean: 0.1 }, -13, -8.3, 0.7);
    return t => {
      const x = -8 + Math.sin(t * 0.34) * 3.4, walking = Math.abs(Math.cos(t * 0.34));
      man.root.position.set(x, 0, -7.9);
      man.root.rotation.y = walking > 0.5 ? Math.sign(Math.cos(t * 0.34)) * Math.PI / 2 : 0;
      const shout = Math.max(0, Math.sin(t * 0.9)) ** 6;
      pose(man, { stride: walking > 0.5 ? 0.35 : 0, phase: t * 5, wide: shout * 0.5, reach: shout * 0.6 });
      label.position.set(x, 2.7, -7.9);
    };
  }

  // Lamps overhead, light shafts from level 3, and the level 5 extras.
  function show(group, level) {
    const { solid, bit, G, mesh, lit, once, texture } = ArenaKit;
    const ticks = [];
    const flare = once('flare', () => new THREE.SpriteMaterial({
      map: texture(128, 128, (ctx) => {
        const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
        g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,240,200,.45)'); g.addColorStop(1, 'rgba(255,240,200,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
      }), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
    }));
    const lamp = (x, y, z, size) => { const s = new THREE.Sprite(flare); s.position.set(x, y, z); s.scale.set(size, size, 1); s.raycast = () => {}; group.add(s); };
    const high = level >= 3 ? 15 : 9;
    for (const x of [-12, -6, 0, 6, 12]) {
      if (level >= 4 && x === 0) continue;
      solid(group, [bit(G.box(1.4, 0.18, 0.5), '#111827', [x, high, -9]), bit(G.box(0.06, 1.2, 0.06), '#475569', [x, high + 0.7, -9])]);
      lamp(x, high - 0.2, -8.8, 2.6);
    }
    if (level >= 3) {
      const beams = [[-15, -12, '#fff1d6'], [15, -12, '#cfe3ff'], [-18, 8, '#ffd9c2'], [18, 8, '#d9ffe3']].map(([x, z, tone]) => {
        const arm = new THREE.Group();
        arm.position.set(x, 15, z);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(3.4, 19, 24, 1, true).translate(0, -9.5, 0),
          once(`beam ${tone}`, () => new THREE.MeshBasicMaterial({ color: tone, transparent: true, opacity: 0.045, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })));
        cone.raycast = () => {};
        arm.add(cone);
        group.add(arm);
        lamp(x, 15, z, 3.2);
        return { arm, x, z };
      });
      const sweep = level >= 5 ? 0.3 : 0.06;
      ticks.push(t => beams.forEach(({ arm, x, z }, i) => {
        arm.rotation.z = -Math.atan2(x, 15) * 0.8 + Math.sin(t * 0.7 + i) * sweep;
        arm.rotation.x = Math.atan2(z, 15) * 0.8 + Math.cos(t * 0.55 + i * 2) * sweep;
      }));
    }
    if (level >= 4) {   // player tunnel in the left corner
      solid(group, [bit(G.box(0.5, 2.8, 2.4), '#c2410c', [-16.9, 1.4, -10.4], [0, -0.7, 0]), bit(G.box(0.2, 2.4, 1.7), '#05070f', [-16.62, 1.2, -10.18], [0, -0.7, 0]), bit(G.box(0.6, 0.4, 2.6), '#111827', [-16.85, 3, -10.4], [0, -0.7, 0])], true);
    }
    if (level >= 5) {   // championship banners, trophy, courtside guests, confetti
      ['2022', '2023', '2024', '2025', '2026'].forEach((year, i) => {
        const cloth = texture(128, 256, (ctx, W, H) => {
          ctx.fillStyle = '#9a3412'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#fde68a'; ctx.fillRect(0, 0, W, 12); ctx.fillRect(0, H - 12, W, 12);
          ctx.textAlign = 'center'; ctx.font = "bold 46px 'Bebas Neue', Impact, sans-serif";
          ctx.fillText('CUP', W / 2, H * 0.36); ctx.fillStyle = '#fff'; ctx.font = "bold 54px 'Bebas Neue', Impact, sans-serif"; ctx.fillText(year, W / 2, H * 0.68);
        });
        const flag = mesh(group, new THREE.PlaneGeometry(1.5, 3), new THREE.MeshBasicMaterial({ map: cloth, side: THREE.DoubleSide }), -10 + i * 5, 14, -17);
        ticks.push(t => { flag.rotation.y = Math.sin(t * 0.6 + i) * 0.18; });
      });
      const gold = once('gold', () => new THREE.MeshStandardMaterial({ color: ArenaKit.color('#f5c542'), metalness: 0.95, roughness: 0.22 }));
      solid(group, [bit(G.box(0.8, 0.9, 0.8), '#111827', [5.2, 0.45, -8.1])], true);
      mesh(group, new THREE.LatheGeometry([[0.001, 0], [0.22, 0], [0.2, 0.06], [0.06, 0.12], [0.05, 0.3], [0.22, 0.42], [0.3, 0.72], [0.27, 0.74], [0.001, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)), 24), gold, 5.2, 0.9, -8.1, true);
      for (let i = 0; i < 12; i++) {
        const x = -5.5 + i;
        ArenaKit.statue(group, { shirt: ['#111827', '#f8fafc', '#be123c'][i % 3], trim: '#e5e7eb', pants: true, sleeves: true, seed: i }, { sit: 1 }, x, 8.9, Math.PI);
      }
      const COUNT = 260, tones = ['#facc15', '#fb923c', '#38bdf8', '#f472b6', '#4ade80'];
      const flakes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.14, 0.2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), COUNT);
      for (let i = 0; i < COUNT; i++) flakes.setColorAt(i, ArenaKit.color(tones[i % 5]));
      flakes.frustumCulled = false;
      flakes.raycast = () => {};
      group.add(flakes);
      const dummy = new THREE.Object3D();
      ticks.push(t => {
        const fall = t % 24;                               // a burst every so often
        flakes.visible = fall < 9;
        if (!flakes.visible) return;
        for (let i = 0; i < COUNT; i++) {
          dummy.position.set(-14 + (i * 7.31) % 28 + Math.sin(t * 2 + i) * 0.3, 14 - fall * (1.5 + (i % 5) * 0.25) + (i % 11) * 0.6, -7 + (i * 3.77) % 14);
          dummy.rotation.set(t * 3 + i, t * 4 + i * 2, i);
          dummy.updateMatrix();
          flakes.setMatrixAt(i, dummy.matrix);
        }
        flakes.instanceMatrix.needsUpdate = true;
      });
    }
    return ticks;
  }

  function build(group, level, details) {
    const dim = level >= 4 ? 0.6 : level >= 3 ? 0.72 : 1;   // big arenas keep the crowd in shadow
    const sections = Object.keys(SIDES).map(name => side(group, name, level, dim));
    walls(group, level);
    const screen = scoreboard(group, level, details.rival);
    const ads = sideline(group, details.rival);
    const ticks = show(group, level);
    let painted = '';
    return {
      sections,
      update(t, game) {
        const cheer = game.p > 7.05 && game.now.made ? 1 - (game.p - 7.05) / 0.95 : 0;
        sections.forEach(section => wave(section, t, cheer));
        ads.offset.x = (t * 0.02) % 1;
        sections.forEach(s => { if (s.holder.userData.ribbon) s.holder.userData.ribbon.offset.x = (t * 0.05) % 1; });
        ticks.forEach(tick => tick(t));
        const now = ArenaGame.board(t), note = cheer > 0.2 ? (game.now.points === 3 ? 'THREE!' : 'BUCKET!') : '';
        const key = `${now.score} ${now.quarter} ${now.clock} ${note}`;
        if (key !== painted) { painted = key; screen.userData.redraw(now, note); }
      },
    };
  }

  return { build, coach };
})();
