// FULL COURT — six more stadium parts: courtside seats, food concourse, team store, broadcast booth and the
// entrance plaza. (The signature floor is painted with the court in arena-game.js.) `owned` says which to build.

const ArenaPremium = (() => {
  const font = size => `bold ${size}px 'Bebas Neue', Impact, sans-serif`;
  const screenOf = map => new THREE.MeshBasicMaterial({ map, toneMapped: false, side: THREE.DoubleSide });

  function board(group, text, note, w, h, x, y, z, bg = '#0b1228', tone = '#fb923c') {
    const map = ArenaKit.texture(768, Math.round(768 * h / w), (ctx, W, H) => {
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 8; ctx.strokeRect(4, 4, W - 8, H - 8);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = tone; ctx.font = font(H * (note ? 0.5 : 0.66)); ctx.fillText(text, W / 2, H * (note ? 0.38 : 0.54), W - 40);
      if (note) { ctx.fillStyle = '#fff'; ctx.font = font(H * 0.24); ctx.fillText(note, W / 2, H * 0.77, W - 50); }
    });
    return ArenaKit.mesh(group, new THREE.PlaneGeometry(w, h), screenOf(map), x, y, z);
  }

  // A few frozen people, copied wherever they are needed so they cost little to draw.
  function cast(stances) {
    const spare = new THREE.Group();
    return stances.map(([opts, stance]) => ArenaKit.statue(spare, opts, stance, 0, 0));
  }
  function place(group, one, x, y, z, turn = 0, scale = 1) {
    const copy = one.clone();
    copy.position.set(x, y, z);
    copy.rotation.y = turn;
    copy.scale.setScalar(scale);
    group.add(copy);
    return copy;
  }
  const casual = (shirt, seed) => ({ shirt, trim: '#e5e7eb', shorts: '#1f2937', pants: true, sleeves: true, seed });

  // ── Courtside seats ──────────────────────────────────────────────
  function courtside({ group, tag }) {
    const { solid, bit, G } = ArenaKit;
    const g = tag(group, 'courtside');
    const guests = cast(['#111827', '#f8fafc', '#be123c', '#c2410c', '#1d4ed8', '#eab308'].map((shirt, i) =>
      [casual(shirt, i * 2 + 1), { sit: 1, lean: i % 3 === 2 ? 0.2 : 0, reach: i % 2 ? 0.3 : 0.05, up: i === 4 ? 0.85 : 0 }]));
    const gear = [bit(G.box(20.4, 0.05, 2.5), '#7f1d1d', [-1.25, 0.025, 8.95]), bit(G.box(20.4, 0.26, 0.9), '#1f2937', [-1.25, 0.13, 9.5]),
      bit(G.box(20.4, 0.05, 0.06), '#fbbf24', [-1.25, 0.27, 9.05])];
    [[8.45, 0.04], [9.55, 0.3]].forEach(([z, lift], row) => {
      for (let i = 0; i < 23; i++) {
        const x = -11 + i * 0.88 + row * 0.2;
        gear.push(bit(G.box(0.66, 0.12, 0.6), '#0f172a', [x, lift + 0.46, z]), bit(G.box(0.66, 0.72, 0.12), '#1e293b', [x, lift + 0.9, z + 0.3]),
          bit(G.box(0.5, 0.08, 0.14), '#fbbf24', [x, lift + 1.29, z + 0.3]), bit(G.box(0.08, 0.08, 0.55), '#d6b25e', [x - 0.36, lift + 0.68, z]),
          bit(G.box(0.56, 0.42, 0.46), '#111827', [x, lift + 0.2, z]));
        if (i % 3 === 1) gear.push(bit(G.cyl(0.05, 0.04, 0.18, 8), i % 2 ? '#f97316' : '#e2e8f0', [x + 0.43, lift + 0.78, z - 0.15]));
        if ((i * 7 + row * 3) % 11 !== 4) place(g, guests[(i + row * 2) % 6], x, lift, z - 0.04, Math.PI, 0.92);
      }
    });
    solid(g, gear, true);
    return null;
  }

  // ── The walkway behind the far stand, up at the top of the upper deck ──
  function terrace(owned) {
    const { lower, upper, top, gap, back } = ArenaStadium.shape('far', owned);
    const rows = upper || 6, y = top + gap + (rows - 1) * 0.46 * 1.2 + 0.35, front = -11 - back - 1.2 - rows * 0.86;
    return { y, front };
  }
  function walkway({ outer, tag, owned }) {
    const { mesh, solid, bit, G, lit } = ArenaKit;
    const { y, front } = terrace(owned), g = tag(outer.far, 'concourse'), mid = front - 2.8;
    const bits = [bit(G.box(33, 0.4, 5.6), '#9ca3af', [0, y - 0.2, mid]), bit(G.box(33, 4.6, 0.3), '#1f2937', [0, y + 2.3, front - 5.6]),
      bit(G.box(33.4, 0.35, 1.2), '#c2410c', [0, y + 4.7, front - 5.2]), bit(G.box(33, 0.07, 0.07), '#fbbf24', [0, y + 1.05, front - 0.1])];
    for (let x = -16.5; x <= 16.5; x += 1.5) bits.push(bit(G.box(0.05, 1.05, 0.05), '#d1d5db', [x, y + 0.52, front - 0.1]));
    for (let x = -16; x <= 16; x += 4) bits.push(bit(G.box(0.35, y, 0.35), '#374151', [x, y / 2, front - 4.8]));
    for (let x = -15.6; x <= 15.6; x += 1.2) bits.push(bit(G.box(0.04, 0.02, 5.4), '#6b7280', [x, y + 0.01, mid]));
    solid(g, bits, false, 0.8);
    board(g, 'CONCOURSE', 'GATE 201', 7, 1.3, 0, y + 3.3, front - 5.42);
    for (let x = -14; x <= 14; x += 4) mesh(g, G.box(1.6, 0.06, 0.2), lit('#fff7e0'), x, y + 4.45, front - 4.7);
  }

  // ── Food concourse ───────────────────────────────────────────────
  function concourse({ outer, tag, owned }) {
    const { mesh, solid, bit, G, lit, person, pose } = ArenaKit;
    const { y, front } = terrace(owned), g = new THREE.Group();
    g.position.set(-10.4, y, front - 2.9 + 12);      // the stalls were drawn around (20.4, -15)
    g.scale.z = 0.8;
    tag(outer.far, 'concourse').add(g);
    const gear = [];
    const STALLS = [['BURGERS', '#b91c1c', 18.2], ['POPCORN', '#c2410c', 20.55], ['DRINKS', '#1d4ed8', 22.9]];
    STALLS.forEach(([name, tone, x]) => {
      gear.push(bit(G.box(2.1, 1.1, 0.9), tone, [x, 0.55, -17.2]), bit(G.box(2.2, 0.1, 1.05), '#e7e5e4', [x, 1.14, -17.15]),
        bit(G.box(2.1, 2.9, 0.15), '#1f2937', [x, 1.45, -18.35]), ...[-1, 1].map(s => bit(G.box(0.1, 2.9, 0.1), '#94a3b8', [x + s * 1, 1.45, -16.75])),
        ...[0, 1, 2, 3, 4, 5].map(i => bit(G.box(0.37, 0.09, 1.9), i % 2 ? '#f8fafc' : tone, [x - 0.92 + i * 0.37, 3.0, -17.35], [0.18, 0, 0])),
        ...[0, 1, 2, 3, 4].map(i => bit(G.cyl(0.1, 0.08, 0.26, 10), i % 2 ? '#fde047' : '#f8fafc', [x - 0.7 + i * 0.35, 1.32, -17])));
      board(g, name, '', 2.0, 0.55, x, 3.55, -16.6);
      [-0.55, 0.55].forEach(dx => mesh(g, G.box(0.8, 0.5, 0.04), lit('#fde68a'), x + dx, 2.2, -18.25));
    });
    // popcorn machine, standing tables and bins
    gear.push(bit(G.box(0.7, 0.12, 0.6), '#b91c1c', [20.55, 2.0, -17.25]), bit(G.box(0.7, 0.14, 0.6), '#b91c1c', [20.55, 1.25, -17.25]));
    [[17.8, -12.6], [22.6, -12.2]].forEach(([x, z]) => gear.push(bit(G.cyl(0.55, 0.55, 0.06, 20), '#f8fafc', [x, 1.05, z]), bit(G.cyl(0.05, 0.05, 1.05), '#64748b', [x, 0.52, z]),
      bit(G.cyl(0.3, 0.3, 0.05), '#64748b', [x, 0.04, z]), bit(G.cyl(0.07, 0.05, 0.2, 10), '#fb923c', [x + 0.2, 1.18, z]), bit(G.box(0.24, 0.1, 0.2), '#a16207', [x - 0.18, 1.13, z + 0.1])));
    solid(g, gear, true);
    const corn = Array.from({ length: 18 }, () => mesh(g, G.ball(0.05, 6, 5), lit('#fef3c7'), 20.55, 1.4, -17.25));
    const fans = cast([[casual('#ea580c', 2), {}], [casual('#1d4ed8', 5), { reach: 0.4 }], [casual('#f8fafc', 7), {}], [casual('#0f766e', 4), { reach: 0.6 }]]);
    [[18.2, -15.9, 3.14, 1], [18.3, -14.9, 3.1, 0], [20.5, -15.9, 3.14, 2], [20.6, -14.9, -3.05, 3], [20.45, -13.9, 3.14, 0], [22.9, -15.9, 3.14, 3],
      [17.3, -12.3, 1.3, 2], [22.0, -11.6, 0.9, 1], [23.2, -12.6, -1.4, 0]].forEach(([x, z, turn, n]) => place(g, fans[n], x, 0.08, z, turn));
    const sellers = STALLS.map(([, tone, x], i) => {
      const p = person({ ...casual(tone, i + 3), plain: true });
      p.root.position.set(x - 0.3, 0.08, -17.9);
      solid(p.head, [bit(G.cyl(0.13, 0.13, 0.1, 14), '#f8fafc', [0, 0.32, 0])]);
      g.add(p.root);
      return p;
    });
    return t => {
      corn.forEach((c, i) => {
        const p = (t * 0.9 + i * 0.173) % 1;
        c.position.set(20.55 + Math.sin(i * 7.1) * 0.25, 1.36 + Math.sin(p * Math.PI) * 0.5 * ((i % 3) + 1) / 3, -17.25 + Math.cos(i * 4.3) * 0.2);
      });
      sellers.forEach((p, i) => pose(p, { reach: 0.45 + 0.35 * Math.sin(t * 1.4 + i * 2), nod: Math.sin(t + i) * 0.1 }));
    };
  }

  // ── Team store ───────────────────────────────────────────────────
  function store({ outer, tag, details, owned }) {
    const { mesh, solid, bit, G, lit, person, pose } = ArenaKit;
    const way = terrace(owned), g = tag(outer.far, 'store'), x = -10.4, z = way.front - 3.2, FLOOR = way.y;
    const gear = [bit(G.box(6.8, 0.3, 4.6), '#1f2937', [x, FLOOR - 0.15, z]), bit(G.box(6.8, 0.06, 0.06), '#fbbf24', [x, FLOOR + 1.0, z + 2.28]),
      bit(G.box(6.8, 3.4, 0.18), '#111827', [x, FLOOR + 1.7, z - 2.25]), bit(G.box(0.18, 3.4, 4.4), '#111827', [x - 3.35, FLOOR + 1.7, z]),
      bit(G.box(7, 0.25, 1.1), '#c2410c', [x, FLOOR + 3.45, z - 1.8])];
    for (let i = 0; i <= 10; i++) gear.push(bit(G.box(0.05, 1.0, 0.05), '#d1d5db', [x - 3.35 + i * 0.67, FLOOR + 0.5, z + 2.28]));
    // jerseys on rails, shelves of caps and balls, a counter
    const TONES = ['#c2410c', '#f8fafc', '#1d4ed8', '#111827', '#eab308', '#be123c'];
    for (let row = 0; row < 2; row++) for (let i = 0; i < 9; i++) {
      const px = x - 2.9 + i * 0.52, py = FLOOR + 2.45 - row * 0.85;
      gear.push(bit(G.box(0.36, 0.55, 0.06), TONES[(i + row * 2) % 6], [px, py, z - 2.1]), bit(G.box(0.52, 0.16, 0.06), TONES[(i + row * 2) % 6], [px, py + 0.2, z - 2.1]),
        bit(G.box(0.12, 0.14, 0.07), TONES[(i + row * 2 + 1) % 6], [px, py, z - 2.07]));
    }
    for (let k = 0; k < 3; k++) {
      gear.push(bit(G.box(1.5, 0.06, 0.45), '#a16207', [x + 2.45, FLOOR + 0.7 + k * 0.62, z - 1.95]));
      for (let i = 0; i < 4; i++) gear.push(bit(k === 1 ? G.ball(0.16, 10, 8) : new THREE.SphereGeometry(0.17, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), k === 1 ? '#c8581c' : TONES[(i + k) % 6], [x + 1.9 + i * 0.37, FLOOR + (k === 1 ? 0.88 : 0.73) + k * 0.62, z - 1.95]));
    }
    gear.push(bit(G.box(1.8, 1.0, 0.7), '#c2410c', [x + 1.9, FLOOR + 0.5, z + 0.7]), bit(G.box(1.9, 0.08, 0.8), '#e7e5e4', [x + 1.9, FLOOR + 1.04, z + 0.7]),
      bit(G.box(0.34, 0.24, 0.3), '#111827', [x + 2.4, FLOOR + 1.2, z + 0.7]), ...[-2.2, -0.9].map(dx => bit(G.cyl(0.34, 0.34, 0.14, 18), '#e7e5e4', [x + dx, FLOOR + 0.07, z + 1.3])));
    solid(g, gear, true);
    board(g, 'TEAM STORE', 'JERSEYS · CAPS · BALLS', 5.4, 1.1, x, FLOOR + 4.15, z - 1.2);
    mesh(g, G.box(6.4, 0.05, 0.08), lit('#fff7e0'), x, FLOOR + 3.3, z - 1.3);
    // mannequins wearing your stars
    const stars = details.five.filter(Boolean).sort((a, b) => b.ovr - a.ovr);
    const mannequins = [-2.2, -0.9].map((dx, i) => {
      const card = stars[i];
      const p = person({ shirt: i ? '#f4f4f5' : '#c2410c', trim: '#1d2a6b', number: card ? card.num : i + 1, club: 'CMPT201',
        name: card ? String(card.name).split(' ').slice(1).join(' ').toUpperCase() : '', seed: i + 1, beard: false, style: 5 });
      p.root.position.set(x + dx, FLOOR + 0.14, z + 1.3);
      g.add(p.root);
      pose(p, { wide: 0.15 });
      return p;
    });
    const shoppers = cast([[casual('#0f766e', 3), { reach: 0.5 }], [casual('#7e22ce', 8), {}]]);
    place(g, shoppers[0], x + 0.3, FLOOR, z - 1.1, 3.14);
    place(g, shoppers[1], x + 1.7, FLOOR, z + 1.55, 3.0);
    const clerk = person({ ...casual('#c2410c', 5), plain: true });
    clerk.root.position.set(x + 1.8, FLOOR, z);
    g.add(clerk.root);
    return t => {
      mannequins.forEach((p, i) => { p.root.rotation.y = Math.sin(t * 0.5 + i * 2) * 0.9; });
      pose(clerk, { reach: 0.4 + 0.3 * Math.sin(t * 1.3), nod: Math.sin(t) * 0.1 });
    };
  }

  // ── Broadcast booth and cameras ──────────────────────────────────
  function broadcast({ group, tag }) {
    const { mesh, solid, bit, G, lit, person, pose } = ArenaKit;
    const g = tag(group, 'broadcast'), x = 11, z = 8.9;
    solid(g, [bit(G.box(3.4, 0.12, 2.2), '#1f2937', [x, 0.06, z + 0.3]), bit(G.box(3.1, 1.0, 0.6), '#1d2a6b', [x, 0.62, z - 0.35]), bit(G.box(3.3, 0.08, 0.75), '#111827', [x, 1.16, z - 0.35]),
      ...[-0.75, 0.75].flatMap(dx => [bit(G.box(0.6, 0.38, 0.05), '#0b0f19', [x + dx, 1.42, z - 0.55]), bit(G.box(0.1, 0.12, 0.1), '#52525b', [x + dx, 1.22, z - 0.55]),
        bit(G.cyl(0.02, 0.02, 0.32), '#9ca3af', [x + dx + 0.28, 1.34, z - 0.2], [0.5, 0, 0]), bit(G.ball(0.055, 8, 6), '#111827', [x + dx + 0.28, 1.5, z - 0.12]),
        bit(G.box(0.6, 0.1, 0.55), '#0f172a', [x + dx, 0.55, z + 0.35]), bit(G.box(0.6, 0.7, 0.1), '#0f172a', [x + dx, 0.95, z + 0.65])])], true);
    [-0.75, 0.75].forEach(dx => mesh(g, new THREE.PlaneGeometry(0.52, 0.3), lit('#7dd3fc'), x + dx, 1.42, z - 0.52));
    board(g, 'CMPT201 LIVE', '', 2.6, 0.45, x, 0.62, z + 0.0, '#7f1d1d', '#ffffff');
    const air = mesh(g, G.box(0.5, 0.2, 0.12), lit('#ef4444'), x, 1.34, z - 0.4);
    const hosts = [-0.75, 0.75].map((dx, i) => {
      const p = person({ ...casual(i ? '#111827' : '#334155', i * 3 + 2), trim: '#c2410c', plain: true });
      p.root.position.set(x + dx, 0.05, z + 0.3);
      p.root.rotation.y = Math.PI;
      solid(p.head, [bit(new THREE.TorusGeometry(0.128, 0.018, 8, 18, Math.PI), '#111827', [0, 0.2, 0]), ...[-0.125, 0.125].map(px => bit(G.ball(0.05, 10, 8), '#111827', [px, 0.19, 0], [], [0.6, 1.1, 1]))]);
      g.add(p.root);
      return p;
    });
    // a camera crane at the other end of the sideline
    solid(g, [bit(G.cyl(0.55, 0.65, 0.2, 18), '#111827', [-14.6, 0.1, 8.4]), bit(G.cyl(0.09, 0.11, 2.2), '#52525b', [-14.6, 1.2, 8.4])], true);
    const jib = new THREE.Group();
    jib.position.set(-14.6, 2.3, 8.4);
    solid(jib, [bit(G.box(6.4, 0.14, 0.14), '#d1d5db', [2.2, 0, 0]), bit(G.box(6.4, 0.06, 0.06), '#9ca3af', [2.2, 0.34, 0]), bit(G.box(0.6, 0.5, 0.6), '#111827', [-1.1, 0, 0]),
      bit(G.box(0.55, 0.42, 0.7), '#18181b', [5.5, -0.3, 0]), bit(G.cyl(0.15, 0.15, 0.34), '#09090b', [5.5, -0.3, -0.45], [Math.PI / 2, 0, 0])], true);
    g.add(jib);
    // a camera that flies over the court on four cables
    const pod = new THREE.Group();
    solid(pod, [bit(G.box(0.8, 0.28, 0.8), '#111827'), bit(G.ball(0.26, 16, 12), '#1f2937', [0, -0.3, 0]), bit(G.cyl(0.1, 0.1, 0.22), '#09090b', [0, -0.32, 0.27], [Math.PI / 2, 0, 0])]);
    mesh(pod, G.ball(0.05, 8, 6), lit('#ef4444'), 0.3, 0.2, 0.3);
    g.add(pod);
    const ANCHORS = [[-16, 14, -10], [16, 14, -10], [16, 14, 10], [-16, 14, 10]];
    const cables = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(ANCHORS.flatMap(a => [new THREE.Vector3(...a), new THREE.Vector3()])),
      new THREE.LineBasicMaterial({ color: '#94a3b8', transparent: true, opacity: 0.55 }));
    cables.frustumCulled = false;
    cables.raycast = () => {};
    g.add(cables);
    const ends = cables.geometry.attributes.position;
    return t => {
      pod.position.set(Math.sin(t * 0.23) * 8, 6.6 + Math.sin(t * 0.51) * 0.5, Math.sin(t * 0.37) * 3.6);
      ANCHORS.forEach((a, i) => ends.setXYZ(i * 2 + 1, pod.position.x, pod.position.y + 0.14, pod.position.z));
      ends.needsUpdate = true;
      jib.rotation.y = 0.35 + Math.sin(t * 0.3) * 0.45;
      jib.rotation.z = 0.12 + Math.sin(t * 0.47) * 0.14;
      air.visible = Math.sin(t * 4) > -0.5;
      hosts.forEach((p, i) => {
        const talking = Math.sin(t * 0.7 + i * Math.PI) > 0;
        pose(p, { sit: 1, reach: 0.4, lean: 0.06, nod: talking ? Math.sin(t * 6) * 0.08 : 0.05 });
        if (talking) p.arms[i].shoulder.rotation.x = -1.2 - Math.sin(t * 3) * 0.3;
      });
    };
  }

  // ── Entrance plaza ───────────────────────────────────────────────
  // Outside the building. It is far behind the arena and only drawn when the camera goes there.
  function plaza({ group, tag, owned }) {
    const { mesh, solid, bit, G, lit, color } = ArenaKit;
    const g = tag(group, 'plaza'), Z = -70;
    g.userData.outside = true;
    const paving = [bit(G.box(56, 0.1, 30), '#3f4656', [0, -0.05, Z + 4])];
    for (let x = -26; x <= 26; x += 2) paving.push(bit(G.box(0.05, 0.11, 30), '#2b3140', [x, -0.05, Z + 4]));
    paving.push(bit(G.box(6, 0.12, 18), '#991b1b', [0, -0.045, Z + 1]));
    solid(g, paving);
    // the front of the arena
    const face = [bit(G.box(34, 12, 0.6), '#1f2937', [0, 6, Z - 9]), bit(G.box(35, 0.6, 1.4), '#c2410c', [0, 12.2, Z - 8.8]),
      bit(G.box(14, 0.35, 3.4), '#111827', [0, 4.3, Z - 7.2]), bit(G.box(14, 0.5, 0.14), '#fbbf24', [0, 4.3, Z - 5.45]),
      ...[-6.6, -2.2, 2.2, 6.6].map(x => bit(G.cyl(0.16, 0.16, 4.2), '#94a3b8', [x, 2.1, Z - 5.8]))];
    for (let x = -16; x <= 16; x += 4) face.push(bit(G.box(0.5, 12, 0.5), '#374151', [x, 6, Z - 8.6]));
    solid(g, face, true);
    for (let x = -14; x <= 14; x += 4) {
      mesh(g, G.box(3, 2.6, 0.06), lit('#fed7aa'), x, 6.4, Z - 8.66);
      mesh(g, G.box(3, 1.2, 0.06), lit('#7dd3fc'), x, 9.3, Z - 8.66);
    }
    for (const x of [-4.4, -1.5, 1.5, 4.4]) {
      mesh(g, G.box(2.4, 3.2, 0.06), lit('#fde68a'), x, 1.65, Z - 8.66);
      mesh(g, G.box(0.08, 3.2, 0.1), lit('#1f2937'), x, 1.65, Z - 8.6);
    }
    board(g, 'CMPT 201 ARENA', 'HOME OF THE CHAMPIONS', 12, 2.2, 0, 10.4, Z - 8.28);
    board(g, 'GAME NIGHT', 'DOORS OPEN 6 PM', 6, 1.0, 0, 5.1, Z - 5.4, '#7f1d1d', '#ffffff');
    // a bronze player on a plinth, trees, lamps, barriers and a food truck
    const items = [bit(G.box(2.2, 1.1, 2.2), '#475569', [-9.5, 0.55, Z - 1]), bit(G.box(2.5, 0.2, 2.5), '#94a3b8', [-9.5, 1.18, Z - 1])];
    [-15, -12.5, 12.5, 15].forEach(x => [Z - 5, Z + 3].forEach(z => items.push(bit(G.cyl(0.14, 0.2, 1.4), '#5b3a1e', [x, 0.7, z]), bit(G.ball(1.0, 12, 10), '#166534', [x, 2.1, z]), bit(G.ball(0.7, 10, 8), '#15803d', [x + 0.3, 2.8, z]),
      bit(G.box(1.3, 0.35, 1.3), '#64748b', [x, 0.17, z]))));
    [-5, 5].forEach(x => [Z - 3, Z + 3, Z + 9].forEach(z => items.push(bit(G.cyl(0.06, 0.09, 3.4), '#111827', [x, 1.7, z]), bit(G.ball(0.2, 10, 8), '#fde68a', [x, 3.55, z]))));
    [-3.1, 3.1].forEach(x => { for (let z = Z - 4; z <= Z + 8; z += 2) items.push(bit(G.cyl(0.05, 0.05, 1), '#d6b25e', [x, 0.5, z]), bit(G.box(0.05, 0.05, 2), '#b91c1c', [x, 0.9, z + 1])); });
    items.push(bit(G.box(4.6, 2.2, 2.2), '#0f766e', [10, 1.5, Z + 1]), bit(G.box(1.4, 1.5, 2.1), '#115e59', [13, 1.15, Z + 1]), bit(G.box(3, 0.8, 0.1), '#111827', [9.8, 1.9, Z + 2.13]),
      bit(G.box(3.2, 0.1, 0.8), '#f8fafc', [9.8, 2.45, Z + 2.5], [0.25, 0, 0]),
      ...[8.3, 11.6, 13.1].map(x => bit(G.cyl(0.42, 0.42, 2.35, 18), '#111827', [x, 0.42, Z + 1], [Math.PI / 2, 0, 0])));
    solid(g, items, true);
    board(g, 'HOOP DOGS', '', 3, 0.6, 9.8, 3.0, Z + 2.15, '#134e4a', '#fde047');
    [-5, 5].forEach(x => [Z - 3, Z + 3, Z + 9].forEach(z => ArenaStadium.glow(g, x, 3.55, z, 1.8)));
    const spare = new THREE.Group();
    const bronze = ArenaKit.statue(spare, { shirt: '#a16207', trim: '#a16207', shorts: '#a16207', shoes: '#a16207', seed: 1, style: 5, beard: false }, { up: 1, wide: 0.2 }, 0, 0);
    bronze.material = ArenaKit.std('#b7791f', 0.3, 0.85);
    place(g, bronze, -9.5, 1.28, Z - 1, 0.3, 1.35);
    board(g, '#1 LEGEND', '', 1.8, 0.45, -9.5, 0.6, Z + 0.12);
    // fans queueing for the doors
    const crowd = cast([[casual('#ea580c', 2), {}], [casual('#f8fafc', 5), { reach: 0.3 }], [casual('#1d4ed8', 7), {}], [casual('#c2410c', 4), { up: 0.8 }], [casual('#111827', 9), {}]]);
    for (let i = 0; i < 34; i++) {
      const side = i % 2 ? 1 : -1, n = Math.floor(i / 2);
      place(g, crowd[(i * 3) % 5], side * (0.7 + (i % 3) * 0.7), 0, Z - 5.2 + n * 0.72, Math.PI + Math.sin(i * 5) * 0.4, 0.95);
    }
    [[-7.5, 2.5], [-8.6, 3.2], [8.4, 3.6], [9.6, 4.1], [11, 3.5], [-12, 6]].forEach(([x, z], i) => place(g, crowd[i % 5], x, 0, Z + z, x > 0 ? Math.PI : 0.6));
    const flags = [-13, 13].map((x, i) => {
      solid(g, [bit(G.cyl(0.05, 0.05, 6.4), '#cbd5e1', [x, 3.2, Z - 6.5])]);
      const cloth = mesh(g, new THREE.PlaneGeometry(2.2, 1.3, 12, 4), new THREE.MeshBasicMaterial({ color: color(i ? '#1d2a6b' : '#c2410c'), side: THREE.DoubleSide }), x + 1.15, 5.6, Z - 6.5);
      return cloth;
    });
    const beams = [-15.5, 15.5].map((x, i) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.8, 20, 18, 1, true).rotateX(Math.PI).translate(0, 10, 0),
        new THREE.MeshBasicMaterial({ color: i ? '#7dd3fc' : '#fde68a', transparent: true, opacity: 0.09, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      cone.position.set(x, 12, Z - 9);
      cone.raycast = () => {};
      g.add(cone);
      return cone;
    });
    return t => {
      beams.forEach((beam, i) => { beam.rotation.z = Math.sin(t * 0.6 + i * 2.4) * 0.6; beam.rotation.x = Math.sin(t * 0.4 + i) * 0.25; });
      flags.forEach((flag, i) => {
        const points = flag.geometry.attributes.position;
        for (let n = 0; n < points.count; n++) points.setZ(n, Math.sin(points.getX(n) * 3 - t * 5 + i) * 0.14 * (points.getX(n) + 1.1));
        points.needsUpdate = true;
      });
    };
  }

  function build(ctx) {
    const ticks = [];
    if (ctx.owned.has('concourse') || ctx.owned.has('store')) walkway(ctx);
    for (const [id, make] of Object.entries({ courtside, concourse, store, broadcast, plaza })) {
      if (!ctx.owned.has(id)) continue;
      const tick = make(ctx);
      if (tick) ticks.push(tick);
    }
    return ticks;
  }

  return { build };
})();
