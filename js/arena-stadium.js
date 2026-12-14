// FULL COURT — everything around the court: seats and crowd, scorer's table, benches, coach,
// scoreboard and lamps. The parts you buy are in arena-upgrades.js and arena-premium.js; `owned` says which.

const ArenaStadium = (() => {
  // Rows of lower seats per side, and of the upper deck once you build it.
  const ROWS = {
    far:   { lower: 7, upper: 6 },
    left:  { lower: 7, upper: 6 },
    right: { lower: 7, upper: 6 },
    near:  { lower: 7, upper: 6 },   // cut away only while the camera is behind it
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

  // Heights and depths of one side, shared with the parts that hang on it.
  function shape(name, owned) {
    const spec = SIDES[name], lower = ROWS[name].lower, upper = owned.has('deck') ? ROWS[name].upper : 0;
    const top = 0.35 + lower * RISE, suites = owned.has('suites');
    const gap = suites ? 2.75 : 1.5;                      // suites need headroom under the upper deck
    return { spec, lower, upper, top, suites, gap, back: lower * STEP };
  }

  // Far-off fans are a few boxes each: from the camera they look the same and cost a fraction.
  const liteBody = () => ArenaKit.once('lite body', () => {
    const { merge, bit, G } = ArenaKit;
    return merge([bit(G.box(0.36, 0.5, 0.24), '#ffffff', [0, 0.72, -0.04]), bit(G.box(0.34, 0.14, 0.4), '#5b6577', [0, 0.46, 0.12])]);
  });
  const liteHead = () => ArenaKit.once('lite head', () => {
    const { merge, bit, G } = ArenaKit;
    return merge([bit(G.ball(0.13, 6, 5), '#ffffff', [0, 1.09, 0])]);
  });

  // Chairs and people on a list of seats: { x, y, z, turn, u (place along the wave), r, n }.
  function crowd(parent, seats, near, salt, dim, fans, seatSpots) {
    const { painted, color } = ArenaKit;
    const taken = seats.filter(s => ArenaGame.hash(s.n, salt) < 0.93);
    if (!taken.length) return;   // e.g. the tunnel corner's front rows: an empty instanced mesh breaks three.js
    const tint = (list, geometry, material, paint) => {
      const inst = new THREE.InstancedMesh(geometry, material, list.length);
      const m = new THREE.Matrix4();
      list.forEach((s, i) => {
        inst.setMatrixAt(i, m.makeRotationY(s.turn).setPosition(s.x, s.y, s.z));
        inst.setColorAt(i, color(paint(s)).multiplyScalar(dim));
      });
      inst.frustumCulled = false;
      parent.add(inst);
      return inst;
    };
    tint(seats, chair(), painted(0.6), s => s.r % 5 === 4 ? '#1d2a6b' : '#8f1d1d');
    const pick = (list, s, extra) => list[Math.floor(ArenaGame.hash(s.n, extra + salt) * list.length)];
    const bodies = tint(taken, near ? fanBody() : liteBody(), painted(0.85), s => ArenaGame.hash(s.n, 9) < 0.35 ? '#ea580c' : pick(SHIRTS, s, 1));
    const heads = tint(taken, near ? fanHead() : liteHead(), painted(0.7), s => pick(SKIN, s, 2));
    fans.push({ list: taken, bodies, heads, level: parent });
    seatSpots.push({ level: parent, points: taken.map(s => [s.x + Math.sin(s.turn) * 0.16, s.y + 1.02, s.z + Math.cos(s.turn) * 0.16]) });
  }

  // Each stand has three levels: the front two rows, the rest of the lower bowl, and everything above it.
  // The camera cuts levels away when it is behind that stand.
  const levels = holder => ['front', 'mid', 'high'].map(() => { const g = new THREE.Group(); holder.add(g); return g; });
  const lowerRows = lower => Array.from({ length: lower }, (_, r) => ({ r, depth: r * STEP, height: 0.35 + r * RISE }));
  const upperRows = (upper, back, top, gap) => Array.from({ length: upper }, (_, r) => ({ r, depth: back + 1.2 + r * STEP, height: top + gap + r * RISE * 1.2 }));

  // One straight side of the bowl: concrete steps, chairs and people.
  function side(group, name, owned, dim, tag) {
    const { solid, bit, G } = ArenaKit;
    const geo = shape(name, owned), { spec, lower, upper, top, suites, gap, back } = geo;
    const holder = new THREE.Group();
    holder.position.set(spec.x, 0, spec.z);
    holder.rotation.y = spec.turn;
    group.add(holder);
    const [front, mid, high] = levels(holder), fans = [], seatSpots = [], salt = name.length + name.charCodeAt(0) % 7;

    const seatsIn = (rows, start) => {
      const seats = [];
      rows.forEach(row => {
        for (let x = -spec.length / 2 + 0.5; x < spec.length / 2 - 0.4; x += GAP) {
          const aisle = (x + spec.length / 2 - 5 + 600) % 6;
          if (aisle < 0.45 || aisle > 5.55) continue;
          seats.push({ x, u: x, y: row.height - 0.02, z: -row.depth, turn: 0, r: row.r, n: seats.length + start });
        }
      });
      return seats;
    };
    const stepsOf = rows => {
      const steps = rows.map(row => bit(G.box(spec.length, row.height, STEP), row.r % 2 ? '#3b4254' : '#444c60', [0, row.height / 2, -row.depth]));
      // aisles with step lights
      for (let x = -spec.length / 2 + 5; x < spec.length / 2 - 2; x += 6) rows.forEach(row => {
        steps.push(bit(G.box(0.7, 0.04, STEP), '#8b93a6', [x, row.height + 0.02, -row.depth]),
          bit(G.box(0.12, 0.05, 0.05), '#fde68a', [x - 0.38, row.height + 0.03, -row.depth + STEP / 2]),
          bit(G.box(0.12, 0.05, 0.05), '#fde68a', [x + 0.38, row.height + 0.03, -row.depth + STEP / 2]));
      });
      return steps;
    };

    const rows = lowerRows(lower), first = rows.slice(0, 2), rest = rows.slice(2);
    solid(front, [...stepsOf(first), bit(G.box(spec.length, 0.8, 0.14), '#1c2438', [0, 0.4, 0.5]), bit(G.box(spec.length, 0.07, 0.2), '#c2410c', [0, 0.83, 0.5])], false, 0.92);
    crowd(front, seatsIn(first, 0), true, salt, dim, fans, seatSpots);
    solid(mid, stepsOf(rest), false, 0.92);
    crowd(mid, seatsIn(rest, 300), false, salt, dim, fans, seatSpots);

    if (upper) {
      const deck = tag(high, 'deck'), base = top + gap - 0.55, edge = back + 1.2 - STEP / 2;
      const up = upperRows(upper, back, top, gap);
      const bits = up.map(row => bit(G.box(spec.length, row.height - base, STEP), row.r % 2 ? '#3b4254' : '#444c60', [0, (row.height + base) / 2, -row.depth]));
      bits.push(bit(G.box(spec.length, 0.55, 0.2), '#141b2d', [0, base + 0.28, -edge + 0.08]),
        bit(G.box(spec.length, 0.06, 0.06), '#cbd5e1', [0, top + gap + 0.5, -edge + 0.05]));
      for (let x = -spec.length / 2; x <= spec.length / 2; x += 2) bits.push(bit(G.box(0.06, 0.55, 0.06), '#94a3b8', [x, top + gap + 0.22, -edge + 0.05]));
      // the wall behind the lower bowl that carries it
      const carry = back + (suites ? 2.3 : 0.55);
      bits.push(bit(G.box(spec.length, base + 0.1, 0.25), '#111827', [0, (base + 0.1) / 2, -carry]));
      for (let x = -spec.length / 2 + 0.2; x <= spec.length / 2; x += (spec.length - 0.4) / 5) bits.push(bit(G.box(0.3, base, 0.3), '#1f2937', [x, base / 2, -edge - 0.1]));
      // doorways halfway up, each with a green exit sign
      const way = up[3];
      for (let x = -spec.length / 2 + 8; x < spec.length / 2 - 4; x += 12) {
        bits.push(bit(G.box(1.5, 1.25, 0.12), '#05070f', [x, way.height + 0.62, -way.depth + STEP / 2 - 0.03]),
          bit(G.box(1.75, 0.14, 0.18), '#94a3b8', [x, way.height + 1.3, -way.depth + STEP / 2]),
          bit(G.box(0.6, 0.2, 0.05), '#22c55e', [x, way.height + 1.5, -way.depth + STEP / 2 + 0.04]));
      }
      solid(deck, bits, false, 0.9);
      crowd(deck, seatsIn(up, 2000), false, salt, dim, fans, seatSpots);
    }
    return { holder, name, sides: [name], front, mid, high, fans, seatSpots, geo };
  }

  // A rounded corner joining two stands. sx, sz: which corner of the court (-1 or 1).
  function corner(group, sx, sz, owned, dim, tag) {
    const { solid, bit, G } = ArenaKit;
    const geo = shape('left', owned), { lower, upper, top, gap, back, suites } = geo;
    const holder = new THREE.Group();
    group.add(holder);
    const [front, mid, high] = levels(holder), fans = [], seatSpots = [];
    const cx = sx * 16, cz = sz * 9.5, R0 = 1.6, salt = 11 + sx * 3 + sz;
    const at = (a, radius) => ({ x: cx + sx * Math.cos(a) * radius, z: cz + sz * Math.sin(a) * radius, turn: Math.atan2(-sx * Math.cos(a), -sz * Math.sin(a)) });
    // The player tunnel comes through the far left corner.
    const gapAt = owned.has('tunnel') && sx < 0 && sz < 0;
    const clear = (a, radius, half) => !gapAt || Math.abs(Math.sin(a - Math.atan2(2.1, 2.4))) * radius > half;

    // one arc of boxes: a step, a rail or a wall
    const ring = (bits, radius, w, y, h, tone, open) => {
      const n = Math.max(3, Math.ceil(radius * Math.PI / 2 / 0.9)), length = radius * Math.PI / 2 / n;
      for (let i = 0; i < n; i++) {
        const a = (i + 0.5) / n * Math.PI / 2;
        if (open && !clear(a, radius, 2.7)) continue;
        const p = at(a, radius);
        bits.push(bit(G.box(length + 0.14, h, w), tone, [p.x, y, p.z], [0, p.turn, 0]));
      }
    };
    const seatsIn = (rows, start, open) => {
      const seats = [];
      rows.forEach(row => {
        const radius = R0 + row.depth, n = Math.floor(radius * Math.PI / 2 / GAP);
        for (let i = 0; i < n; i++) {
          const a = (i + 0.5) / n * Math.PI / 2;
          if (open && !clear(a, radius, 3)) continue;
          seats.push({ ...at(a, radius), u: sx * (16 + a * radius), y: row.height - 0.02, r: row.r, n: seats.length + start });
        }
      });
      return seats;
    };
    const rows = lowerRows(lower), first = rows.slice(0, 2), rest = rows.slice(2);
    [[front, first, 0, true], [mid, rest, 300, false]].forEach(([level, list, start, near]) => {
      const bits = [];
      list.forEach(row => ring(bits, R0 + row.depth, STEP + 0.04, row.height / 2, row.height, row.r % 2 ? '#3b4254' : '#444c60', true));
      if (near) { ring(bits, R0 - 0.5, 0.14, 0.4, 0.8, '#1c2438', true); ring(bits, R0 - 0.5, 0.2, 0.83, 0.07, '#c2410c', true); }
      solid(level, bits, false, 0.92);
      crowd(level, seatsIn(list, start, true), near, salt, dim, fans, seatSpots);
    });
    if (upper) {
      const deck = tag(high, 'deck'), base = top + gap - 0.55, edge = back + 1.2 - STEP / 2, up = upperRows(upper, back, top, gap), bits = [];
      up.forEach(row => ring(bits, R0 + row.depth, STEP + 0.04, (row.height + base) / 2, row.height - base, row.r % 2 ? '#3b4254' : '#444c60'));
      ring(bits, R0 + edge, 0.2, base + 0.28, 0.55, '#141b2d');
      ring(bits, R0 + edge, 0.06, top + gap + 0.5, 0.06, '#cbd5e1');
      ring(bits, R0 + back + (suites ? 2.3 : 0.55), 0.25, (base + 0.1) / 2, base + 0.1, '#111827', true);
      solid(deck, bits, false, 0.9);
      crowd(deck, seatsIn(up, 2000), false, salt, dim, fans, seatSpots);
    }
    const sides = [sz < 0 ? 'far' : 'near', sx < 0 ? 'left' : 'right'];
    return { holder, name: sides.join('-'), sides, front, mid, high, fans, seatSpots, geo };
  }

  // The crowd sits, claps and every so often does a wave. `cheer` lifts everyone after a basket.
  function wave(section, t, cheer) {
    const crest = ((t % 16) - 2) * 9 - 30;
    section.fans.forEach(({ list, bodies, heads, level }) => {
      if (!level.visible || !level.parent.visible) return;
      const b = bodies.instanceMatrix.array, h = heads.instanceMatrix.array;
      for (let i = 0; i < list.length; i++) {
        const s = list[i], d = s.u - crest;
        let up = Math.max(0, Math.sin(t * 2.2 + s.n * 1.9)) * 0.025;
        if (d > -2.5 && d < 2.5) up += (1 - Math.abs(d) / 2.5) * 0.42;
        if (cheer) up += Math.max(0, Math.sin(t * 11 + s.n * 0.7)) * 0.2 * cheer;
        b[i * 16 + 13] = h[i * 16 + 13] = s.y + up;
      }
      bodies.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
    });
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

  // Your first scoreboard hangs behind the far stand. The jumbotron replaces it.
  function scoreboard(group, owned, rival) {
    const { mesh, solid, bit, G, texture } = ArenaKit;
    const { lower, upper, top, gap, back, suites } = shape('far', owned);
    const screen = texture(640, 320, scorePainter(rival));
    let y = top + (suites ? 3.9 : 3), z = -11 - back - (suites ? 2.15 : 0.45);
    if (upper) { y = top + gap + (upper - 1) * RISE * 1.2 + 3; z = -11 - back - 1.2 - upper * STEP; }
    solid(group, [bit(G.box(7.4, 3.8, 0.3), '#0f1526', [0, y, z])]);
    mesh(group, new THREE.PlaneGeometry(7, 3.5), new THREE.MeshBasicMaterial({ map: screen, toneMapped: false }), 0, y, z + 0.17);
    return screen;
  }

  // Brick gym walls with windows and banners, on all four sides, until the upper deck makes it an arena.
  function walls(outer, owned) {
    if (owned.has('deck')) return;
    const { solid, bit, G, mesh, lit, texture } = ArenaKit;
    const { top, back, suites } = shape('far', owned), deep = back + (suites ? 2.45 : 0.75), height = top + 5.4;
    const wide = 17.6 + deep, ends = { far: -11 - deep, near: 11.2 + deep };
    const SIDE = {
      far: { x: 0, z: ends.far, turn: 0, length: wide * 2 }, near: { x: 0, z: ends.near, turn: Math.PI, length: wide * 2 },
      left: { x: -wide, z: (ends.far + ends.near) / 2, turn: Math.PI / 2, length: ends.near - ends.far }, right: { x: wide, z: (ends.far + ends.near) / 2, turn: -Math.PI / 2, length: ends.near - ends.far },
    };
    Object.entries(SIDE).forEach(([name, { x, z, turn, length }]) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = turn;
      outer[name].add(g);
      const bits = [bit(G.box(length, height, 0.4), '#7a4434', [0, height / 2, -0.2])];
      for (let y = 0.5; y < height; y += 0.5) bits.push(bit(G.box(length, 0.04, 0.02), '#a9715c', [0, y, 0.01]));
      bits.push(bit(G.box(length, 0.3, 0.6), '#d6d3d1', [0, height, -0.2]));
      for (let px = -length / 2 + 0.3; px <= length / 2; px += (length - 0.6) / 6) bits.push(bit(G.box(0.55, height, 0.7), '#5b3226', [px, height / 2, -0.05]));
      const windows = [-0.38, -0.26, -0.14, 0.14, 0.26, 0.38].map(k => k * length);
      windows.forEach(px => bits.push(bit(G.box(2.5, 1.9, 0.1), '#334155', [px, height - 1.7, 0.02]), bit(G.box(2.7, 0.12, 0.2), '#d6d3d1', [px, height - 2.72, 0.08])));
      solid(g, bits, false, 0.95);
      windows.forEach(px => [[-0.6, 0.45], [0.6, 0.45], [-0.6, -0.45], [0.6, -0.45]].forEach(([dx, dy]) =>
        mesh(g, G.box(1.08, 0.78, 0.05), lit('#cfe6ff'), px + dx, height - 1.7 + dy, 0.1)));
      if (name !== 'far') return;
      [-4.9, 4.9].forEach((px, i) => {
        const flag = texture(128, 256, (ctx, W, H) => {
          ctx.fillStyle = i ? '#1d2a6b' : '#9a3412'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#fde68a'; ctx.fillRect(0, 0, W, 12);
          ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = "bold 46px 'Bebas Neue', Impact, sans-serif";
          ctx.fillText(i ? 'SFU' : 'GO', W / 2, H * 0.4); ctx.fillText(i ? 'PRIDE' : 'TEAM', W / 2, H * 0.62);
        });
        mesh(g, new THREE.PlaneGeometry(1.4, 2.8), new THREE.MeshBasicMaterial({ map: flag }), px, height - 2, 0.16);
      });
    });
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

  const flare = () => ArenaKit.once('flare', () => new THREE.SpriteMaterial({
    map: ArenaKit.texture(128, 128, ctx => {
      const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,240,200,.45)'); g.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    }), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  }));
  function glow(group, x, y, z, size) {
    const s = new THREE.Sprite(flare());
    s.position.set(x, y, z);
    s.scale.set(size, size, 1);
    s.raycast = () => {};
    group.add(s);
    return s;
  }

  function lamps(group, owned) {
    const { solid, bit, G } = ArenaKit;
    const high = owned.has('deck') ? 15 : 9.4;
    for (const x of [-12, -6, 0, 6, 12]) {
      if (owned.has('jumbotron') && x === 0) continue;
      solid(group, [bit(G.box(1.4, 0.18, 0.5), '#111827', [x, high, -9]), bit(G.box(0.06, 1.2, 0.06), '#475569', [x, high + 0.7, -9])]);
      glow(group, x, high - 0.2, -8.8, 2.6);
    }
  }

  // The small things that make it a real game night: mascot, cheerleaders, ball cart, water station.
  function extras(group) {
    const { person, pose, solid, bit, G, basketball } = ArenaKit;
    const bear = person({ shirt: '#c2410c', trim: '#f8fafc', number: '201', name: 'FORKY', club: 'CMPT201', seed: 1, beard: false, shoes: '#fbbf24' });
    solid(bear.head, [bit(G.ball(0.3, 20, 16), '#92501f', [0, 0.27, 0]), ...[-0.22, 0.22].flatMap(x => [bit(G.ball(0.11), '#92501f', [x, 0.52, 0]), bit(G.ball(0.06), '#f2c49b', [x, 0.52, 0.07])]),
      bit(G.ball(0.13), '#f2c49b', [0, 0.19, 0.24], [], [1.1, 0.8, 0.8]), bit(G.ball(0.045), '#111827', [0, 0.23, 0.35]),
      ...[-0.1, 0.1].flatMap(x => [bit(G.ball(0.06), '#ffffff', [x, 0.36, 0.26]), bit(G.ball(0.03), '#111827', [x, 0.36, 0.31])])], true);
    group.add(bear.root);
    const squad = [0, 1, 2, 3].map(i => {
      const fan = person({ shirt: i % 2 ? '#f8fafc' : '#c2410c', trim: '#1d2a6b', number: '', club: 'SFU', seed: i + 2, height: 0.94, beard: false });
      fan.arms.forEach(a => solid(a.elbow, [bit(G.ball(0.15, 8, 6), i % 2 ? '#f97316' : '#fbbf24', [0, -0.36, 0])]));
      group.add(fan.root);
      fan.root.position.set(14.6 + (i % 2) * 0.5, 0, 6.4 + i * 1.05);
      fan.root.rotation.y = -Math.PI / 2;
      return fan;
    });
    // ball cart and water station
    const cart = [bit(G.box(2, 0.06, 0.6), '#9ca3af', [-13.2, 0.35, -8.3]), bit(G.box(2, 0.06, 0.6), '#9ca3af', [-13.2, 0.85, -8.3]),
      ...[-0.98, 0.98].flatMap(x => [bit(G.box(0.06, 0.9, 0.6), '#6b7280', [-13.2 + x, 0.55, -8.3])]),
      bit(G.box(1.1, 0.75, 0.6), '#f8fafc', [13, 0.38, -8.5]), bit(G.cyl(0.22, 0.22, 0.5), '#38bdf8', [12.75, 1, -8.5]), bit(G.cyl(0.22, 0.22, 0.5), '#f97316', [13.3, 1, -8.5])];
    for (let i = 0; i < 9; i++) cart.push(bit(G.cyl(0.05, 0.04, 0.14, 8), '#f8fafc', [12.6 + i * 0.1, 0.83, -8.25]));
    solid(group, cart, true);
    [0.5, 1].forEach(y => { for (let i = 0; i < 6; i++) basketball(group).position.set(-13.95 + i * 0.3, y, -8.3); });
    return t => {
      const hop = Math.abs(Math.sin(t * 3.2));
      bear.root.position.set(12.4 + Math.sin(t * 0.5) * 1.6, hop * 0.18, -7.5);
      bear.root.rotation.y = Math.sin(t * 0.8) * 0.7;
      pose(bear, { up: 0.5 + 0.5 * Math.sin(t * 3.2), wide: 0.25 });
      squad.forEach((fan, i) => {
        const beat = t * 4 + i * 0.8;
        pose(fan, { up: Math.max(0, Math.sin(beat)), wide: 0.45 + 0.35 * Math.cos(beat), crouch: Math.max(0, -Math.sin(beat)) * 0.6 });
      });
    };
  }

  function build(group, owned, details, registry) {
    // Every bought part goes in its own group: tappable, and able to rise into place when new.
    const tag = (parent, id) => {
      const g = new THREE.Group();
      g.userData.zone = `part:${id}`;
      parent.add(g);
      (registry[id] ||= []).push(g);
      return g;
    };
    const dim = owned.has('lights') ? 0.55 : owned.has('deck') ? 0.68 : 1;   // big arenas keep the crowd in shadow
    const sections = Object.keys(SIDES).map(name => side(group, name, owned, dim, tag));
    const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => corner(group, sx, sz, owned, dim, tag));
    // Things that stand behind a side and must get out of the way with it.
    const outer = {};
    for (const name of Object.keys(SIDES)) group.add(outer[name] = new THREE.Group());
    walls(outer, owned);
    const screens = owned.has('jumbotron') ? [] : [scoreboard(outer.far, owned, details.rival)];
    const ads = sideline(group, details.rival);
    lamps(outer.far, owned);
    const ticks = [extras(group)];
    const parts = ArenaUpgrades.build({ group, owned, details, sections, corners, outer, tag, rival: details.rival });
    ticks.push(...parts.ticks);
    screens.push(...parts.screens);
    ticks.push(...ArenaPremium.build({ group, outer, owned, details, tag }));
    let painted = '';
    const stands = [...sections, ...corners];
    return {
      // past: which sides the camera is behind. low: the camera is near the floor.
      cut(past, low) {
        stands.forEach(stand => {
          const blocked = stand.sides.some(name => past[name]);
          stand.front.visible = true;
          stand.mid.visible = !(blocked && low);
          stand.high.visible = !blocked;
        });
        Object.entries(outer).forEach(([name, g]) => { g.visible = !past[name]; });
      },
      update(t, game) {
        const cheer = game.p > 7.05 && game.now.made ? 1 - (game.p - 7.05) / 0.95 : 0;
        stands.forEach(stand => wave(stand, t, cheer));
        ads.offset.x = (t * 0.02) % 1;
        ticks.forEach(tick => tick(t, cheer));
        const now = ArenaGame.board(t), note = cheer > 0.2 ? (game.now.points === 3 ? 'THREE!' : 'BUCKET!') : '';
        const key = `${now.score} ${now.quarter} ${now.clock} ${note}`;
        if (key !== painted) { painted = key; screens.forEach(screen => screen.userData.redraw(now, note)); }
      },
    };
  }

  return { build, coach, scorePainter, shape, glow };
})();
