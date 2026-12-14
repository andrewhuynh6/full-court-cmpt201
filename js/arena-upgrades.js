// FULL COURT — the six stadium parts you can buy: LED ribbons, player tunnel, jumbotron, upper deck extras,
// luxury suites and the light show. (The upper deck's seats are built with the other seats in arena-stadium.js.)

const ArenaUpgrades = (() => {
  const font = size => `bold ${size}px 'Bebas Neue', Impact, sans-serif`;
  const screenMaterial = map => new THREE.MeshBasicMaterial({ map, toneMapped: false, side: THREE.DoubleSide });
  const soft = (inner, outer) => ArenaKit.texture(128, 128, ctx => {
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 63);
    g.addColorStop(0, inner); g.addColorStop(1, outer);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  });

  // ── LED ribbon boards ────────────────────────────────────────────
  const THEMES = [
    { bg: '#0b1228', words: [['CMPT 201', '#fb923c'], ['LET’S GO!', '#7dd3fc'], ['SFU', '#f8fafc']] },
    { bg: '#7c1d0c', words: [['DEFENSE!', '#ffffff'], ['★ ★ ★', '#fde047'], ['DEFENSE!', '#ffffff']] },
    { bg: '#062e1f', words: [['fork()', '#4ade80'], ['exec()', '#a7f3d0'], ['wait()', '#4ade80']] },
  ];
  function ribbonMap() {
    const map = ArenaKit.texture(1536, 64, (ctx, W, H, theme = 0, flash) => {
      const t = THEMES[theme];
      ctx.fillStyle = flash === undefined ? t.bg : flash ? '#f97316' : '#fde047'; ctx.fillRect(0, 0, W, H);
      ctx.font = font(54); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let i = 0; i < 6; i++) {
        const [word, tone] = flash === undefined ? t.words[i % 3] : ['BUCKET!', '#111827'];
        ctx.fillStyle = tone; ctx.fillText(word, i * 256 + 128, H / 2 + 3, 220);
      }
      ctx.fillStyle = 'rgba(0,0,0,.28)';                       // the gaps between the LEDs
      for (let x = 0; x < W; x += 5) ctx.fillRect(x, 0, 1, H);
      for (let y = 0; y < H; y += 5) ctx.fillRect(0, y, W, 1);
    });
    map.wrapS = THREE.RepeatWrapping;
    return map;
  }
  // A strip of screen; long strips repeat the words instead of stretching them.
  function strip(parent, map, length, height, x, y, z, turn = 0) {
    const geometry = new THREE.PlaneGeometry(length, height), uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * length / (height * 24));
    const m = ArenaKit.mesh(parent, geometry, screenMaterial(map), x, y, z);
    m.rotation.y = turn;
    return m;
  }

  function ribbon({ sections, tag, group, owned }) {
    const { solid, bit, G } = ArenaKit;
    const map = ribbonMap();
    sections.forEach(({ front, high, geo }) => {
      const { spec, top, back, suites, upper } = geo;
      strip(tag(front, 'ribbon'), map, spec.length, 0.72, 0, 0.45, 0.6);
      const g = tag(high, 'ribbon');
      const y = suites ? top + 2.45 : upper ? top + 0.95 : top + 1.5;
      const z = suites ? -back - 0.2 : upper ? -back - 0.28 : -back + 0.05;
      solid(g, [bit(G.box(spec.length + 0.2, 1.02, 0.14), '#05070f', [0, y, z - 0.09])]);
      strip(g, map, spec.length, 0.82, 0, y, z);
    });
    // courtside board in front of the scorer's table
    strip(tag(group, 'ribbon'), map, 8, 0.66, 0, 0.52, -8.31);
    let key = '';
    return (t, cheer) => {
      map.offset.x = (t * 0.09) % 1;
      const flash = cheer > 0.2 ? Math.floor(t * 6) % 2 : undefined, theme = Math.floor(t / 5) % THEMES.length;
      const next = `${theme} ${flash}`;
      if (next !== key) { key = next; map.userData.redraw(theme, flash); }
    };
  }

  // ── Player tunnel ────────────────────────────────────────────────
  function tunnel({ group, tag, details }) {
    const { mesh, solid, bit, G, lit, person, pose, statue } = ArenaKit;
    const g = tag(group, 'tunnel'), local = new THREE.Group();
    local.position.set(-18.4, 0, -11.6);
    local.rotation.y = Math.PI / 4;                             // the mouth faces centre court
    g.add(local);
    solid(local, [
      ...[-2.15, 2.15].flatMap(x => [bit(G.box(0.75, 3.8, 1), '#c2410c', [x, 1.9, 0]), bit(G.box(0.95, 0.35, 1.2), '#1d2a6b', [x, 3.95, 0]),
        bit(G.box(0.95, 0.25, 1.2), '#1d2a6b', [x, 0.12, 0]), bit(G.cyl(0.22, 0.3, 0.4), '#111827', [x, 4.32, 0])]),
      bit(G.box(3.7, 1.05, 0.8), '#111827', [0, 4.1, -0.05]), bit(G.box(3.9, 0.12, 0.95), '#fbbf24', [0, 4.68, -0.05]),
      ...[-1.75, 1.75].map(x => bit(G.box(0.15, 3.6, 3.2), '#0b0f1e', [x, 1.8, -1.7])),
      bit(G.box(3.65, 0.15, 3.2), '#0b0f1e', [0, 3.6, -1.7]),
      bit(G.box(2.4, 0.03, 8), '#991b1b', [0, 0.02, 0.8]),
      ...[-1.6, 1.6].flatMap(x => [bit(G.box(0.55, 0.45, 0.7), '#27272a', [x, 0.23, 0.9]), bit(G.cyl(0.12, 0.16, 0.25), '#71717a', [x, 0.5, 1.1], [0.9, 0, 0])]),
    ], true);
    // inside: glowing end wall, light strips on floor, walls and roof
    const wall = ArenaKit.texture(256, 256, (ctx, W, H) => {
      const glow = ctx.createRadialGradient(W / 2, H * 0.6, 10, W / 2, H * 0.6, W * 0.7);
      glow.addColorStop(0, '#fed7aa'); glow.addColorStop(0.45, '#ea580c'); glow.addColorStop(1, '#1c0a04');
      ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    });
    mesh(local, new THREE.PlaneGeometry(3.4, 3.5), screenMaterial(wall), 0, 1.76, -3.22);
    [-1.2, 1.2].forEach(x => mesh(local, G.box(0.09, 0.05, 8), lit('#fde68a'), x, 0.06, 0.8));
    [-0.7, -1.5, -2.3, -3].forEach(z => {
      mesh(local, G.box(3.3, 0.06, 0.12), lit('#bae6fd'), 0, 3.5, z);
      [-1.66, 1.66].forEach(x => mesh(local, G.box(0.04, 3.2, 0.1), lit('#fb923c'), x, 1.7, z));
    });
    const sign = ArenaKit.texture(768, 192, (ctx, W, H) => {
      ctx.fillStyle = '#0b1228'; ctx.fillRect(0, 0, W, H); ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 8; ctx.strokeRect(4, 4, W - 8, H - 8);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fb923c'; ctx.font = font(112); ctx.fillText('CMPT 201', W / 2, H * 0.43, W - 40);
      ctx.fillStyle = '#fff'; ctx.font = font(44); ctx.fillText('PLAY LIKE CHAMPIONS', W / 2, H * 0.83, W - 60);
    });
    mesh(local, new THREE.PlaneGeometry(3.6, 0.9), screenMaterial(sign), 0, 4.1, 0.37);
    // welcome squad lining the carpet
    [[1.9, 1.9], [1.9, 3.3], [1.9, 4.7]].forEach(([x, z], i) => [-1, 1].forEach(s =>
      statue(local, { shirt: (i + s) % 2 ? '#f8fafc' : '#c2410c', trim: '#1d2a6b', number: '', club: 'SFU', seed: i * 2 + s + 2, beard: false }, { up: 1, wide: 0.2 }, s * x, z, -s * Math.PI / 2)));
    // players running out
    const runners = [0, 1, 2].map(i => {
      const card = details.five[i];
      const man = person({ shirt: '#f4f4f5', trim: '#c2410c', shoes: '#c2410c', club: 'CMPT201', number: card ? card.num : i + 1,
        name: card ? String(card.name).split(' ').slice(1).join(' ').toUpperCase() : '', seed: i * 5 + 1, height: 1.02 });
      local.add(man.root);
      return man;
    });
    // smoke and fire
    const puff = soft('rgba(235,238,245,.9)', 'rgba(235,238,245,0)');
    const sprite = (map, parent, additive) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
      s.raycast = () => {};
      parent.add(s);
      return s;
    };
    const smoke = Array.from({ length: 56 }, () => sprite(puff, local));
    const fire = soft('rgba(255,236,170,1)', 'rgba(255,90,10,0)');
    const flames = [-2.15, 2.15].flatMap(x => [0, 1, 2, 3].map(i => ({ x, i, s: sprite(fire, local, true) })));
    return t => {
      smoke.forEach((s, i) => {
        const p = (t * 0.3 + i / smoke.length) % 1, side = i % 2 ? 1 : -1;
        s.position.set(side * (1.55 - p * 1.7) + Math.sin(t + i) * 0.25, 0.3 + p * 1.5 + Math.sin(i * 7) * 0.2, 1.1 + p * 2.6);
        s.scale.setScalar(0.5 + p * 2.3);
        s.material.opacity = 0.34 * (1 - p) * Math.min(1, p * 8);
      });
      const burst = Math.max(0, Math.sin(t * 1.5)) ** 3;
      flames.forEach(({ x, i, s }) => {
        const size = burst * (1.3 - i * 0.22) * (1 + Math.sin(t * 30 + i * 3) * 0.15);
        s.visible = size > 0.05;
        s.position.set(x, 4.7 + i * 0.55 * burst, 0);
        s.scale.set(size, size * 1.3, 1);
      });
      runners.forEach((man, i) => {
        const u = ((t + i * 2.1) % 6.3) / 6.3, z = -2.9 + u * 8.4, stop = u > 0.82;
        man.root.position.set((i - 1) * 0.35, 0, Math.min(z, 4 + i * 0.3));
        pose(man, stop ? { up: 1, lift: Math.abs(Math.sin(t * 6)) * 0.3, wide: 0.3 } : { stride: 0.9, phase: t * 9 + i, lean: 0.08 });
      });
    };
  }

  // ── Jumbotron ────────────────────────────────────────────────────
  function jumbotron({ group, tag, rival, details }) {
    const { mesh, solid, bit, G, lit } = ArenaKit;
    const g = tag(group, 'jumbotron'), y = 11.9, half = 3.3;
    const paint = ArenaStadium.scorePainter(rival);
    const star = details.five.filter(Boolean).sort((a, b) => b.ovr - a.ovr)[0];
    const screen = ArenaKit.texture(1024, 576, (ctx, W, H, game, note) => {
      ctx.save(); paint(ctx, W, H - 96, game, note); ctx.restore();
      ctx.fillStyle = '#c2410c'; ctx.fillRect(0, H - 96, W, 96);
      ctx.fillStyle = '#fff'; ctx.font = font(58); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(star ? `STAR OF THE NIGHT · #${star.num} ${star.name.toUpperCase()}` : 'CMPT 201 ARENA', W / 2, H - 45, W - 40);
    });
    const face = screenMaterial(screen);
    solid(g, [bit(G.box(6.5, 3.9, 6.5), '#0f1526', [0, y, 0]),
      ...[-1, 1].flatMap(a => [-1, 1].map(b => bit(G.box(0.3, 4.4, 0.3), '#c2410c', [a * half, y, b * half]))),
      ...[-1, 1].flatMap(a => [-1, 1].map(b => bit(G.cyl(0.45, 0.35, 0.8, 16), '#111827', [a * 2.6, y - 2.95, b * 2.6]))),
      bit(G.box(7, 0.18, 7), '#1c2438', [0, y + 2.75, 0]), bit(G.box(5.4, 0.18, 5.4), '#1c2438', [0, y - 2.7, 0]),
      bit(G.cyl(0.55, 0.55, 0.5, 20), '#27272a', [0, y - 3, 0]), bit(G.ball(0.4), '#38bdf8', [0, y - 3.3, 0]),
      ...[-1, 1].flatMap(a => [-1, 1].map(b => bit(G.cyl(0.04, 0.04, 9), '#94a3b8', [a * 2.8, y + 7.2, b * 2.8]))),
    ], true);
    const ring = ribbonMap();
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2, sin = Math.sin(a), cos = Math.cos(a);
      mesh(g, new THREE.PlaneGeometry(6.1, 3.43), face, sin * 3.27, y, cos * 3.27).rotation.y = a;
      strip(g, ring, 6.8, 0.55, sin * 3.52, y + 2.35, cos * 3.52, a);
      strip(g, ring, 6.8, 0.55, sin * 3.52, y - 2.3, cos * 3.52, a);
    }
    [-2.6, 2.6].forEach(x => [-2.6, 2.6].forEach(z => ArenaStadium.glow(g, x, y - 3.4, z, 1.6)));
    return { screen, tick: t => { ring.offset.x = -(t * 0.12) % 1; } };
  }

  // ── Upper deck: banners, roof trusses and the press box ──────────
  function deck({ outer, tag, sections, owned }) {
    const { mesh, solid, bit, G } = ArenaKit;
    const g = tag(outer.far, 'deck'), lift = owned.has('concourse') || owned.has('store') ? 5 : 0;
    const flags = ['2022', '2023', '2024', '2025', '2026'].map((year, i) => {
      const cloth = ArenaKit.texture(128, 256, (ctx, W, H) => {
        ctx.fillStyle = i % 2 ? '#1d2a6b' : '#9a3412'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#fde68a'; ctx.fillRect(0, 0, W, 12); ctx.fillRect(0, H - 12, W, 12);
        ctx.textAlign = 'center'; ctx.font = font(46); ctx.fillText('CHAMPS', W / 2, H * 0.34, W - 8); ctx.fillStyle = '#fff'; ctx.font = font(56); ctx.fillText(year, W / 2, H * 0.68);
      });
      const { top, gap, upper, back } = sections.find(s => s.name === 'far').geo;
      const y = top + gap + upper * 0.55 + 1.9 + lift, z = -11 - back - 1.2 - (upper - 1) * 0.86;
      return mesh(g, new THREE.PlaneGeometry(1.7, 3), new THREE.MeshBasicMaterial({ map: cloth, side: THREE.DoubleSide }), -12 + i * 6, y, z);
    });
    const roof = [];
    [-14, -22].forEach(z => {
      roof.push(bit(G.box(40, 0.16, 0.16), '#475569', [0, 17, z]), bit(G.box(40, 0.16, 0.16), '#475569', [0, 16.1, z]));
      for (let x = -20; x < 20; x += 1.6) roof.push(bit(G.box(0.08, 1.2, 0.08), '#475569', [x + 0.8, 16.55, z], [0, 0, (x / 1.6) % 2 ? 0.72 : -0.72]));
    });
    solid(g, roof);
    for (let x = -18; x <= 18; x += 6) ArenaStadium.glow(g, x, 15.9, -14, 2.2);
    return t => flags.forEach((flag, i) => { flag.rotation.y = Math.sin(t * 0.6 + i) * 0.2; });
  }

  // ── Luxury suites ────────────────────────────────────────────────
  function suites({ tag, sections }) {
    const { mesh, solid, bit, G, lit, statue, once } = ArenaKit;
    const holders = sections.filter(s => s.geo.suites);
    const glass = once('suite glass', () => new THREE.MeshPhysicalMaterial({ color: '#bfe3ff', roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.16, depthWrite: false }));
    const tv = ArenaKit.texture(128, 80, (ctx, W, H) => {
      ctx.fillStyle = '#0c4a6e'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#c2813f'; ctx.fillRect(12, 16, W - 24, H - 32);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(12, 16, W - 24, H - 32); ctx.beginPath(); ctx.arc(W / 2, H / 2, 10, 0, 7); ctx.stroke();
    });
    // four guests, shared by every box
    const spare = new THREE.Group();
    const guests = ['#111827', '#f8fafc', '#be123c', '#1d4ed8'].map((shirt, i) =>
      statue(spare, { shirt, trim: '#e5e7eb', pants: true, sleeves: true, seed: i * 2 + 1 }, { reach: i % 2 ? 0.45 : 0.15 }, 0, 0));
    holders.forEach(({ high, name, geo }) => {
      const g = tag(high, 'suites'), { spec, top, back } = geo;
      const count = Math.floor(spec.length / 3.5), width = spec.length / count;
      const front = -back - 0.35, rear = front - 1.75, floor = top + 0.25;
      const bits = [bit(G.box(spec.length, 0.26, 1.95), '#1f2937', [0, floor - 0.13, front - 0.85]),
        bit(G.box(spec.length, 0.24, 1.95), '#e7e5e4', [0, floor + 1.88, front - 0.85]),
        bit(G.box(spec.length, 0.07, 0.07), '#d6b25e', [0, floor + 0.78, front + 0.03]),
        bit(G.box(spec.length, 0.09, 0.06), '#d6b25e', [0, floor - 0.02, front + 0.13])];
      for (let i = 0; i <= count; i++) bits.push(bit(G.box(0.14, 1.85, 1.8), '#44403c', [-spec.length / 2 + i * width, floor + 0.9, front - 0.85]));
      for (let i = 0; i < count; i++) {
        const x = -spec.length / 2 + (i + 0.5) * width;
        mesh(g, new THREE.PlaneGeometry(width - 0.2, 1.72), lit(i % 2 ? '#f3c27c' : '#eab06a'), x, floor + 0.88, rear + 0.02);
        mesh(g, new THREE.PlaneGeometry(0.85, 0.5), screenMaterial(tv), x - width * 0.22, floor + 1.2, rear + 0.07);
        mesh(g, G.box(width - 0.5, 0.04, 0.1), lit('#fff7e0'), x, floor + 1.74, front - 0.2);
        bits.push(bit(G.box(1.2, 0.28, 0.45), '#7f1d1d', [x + width * 0.2, floor + 0.14, rear + 0.35]),
          bit(G.box(1.2, 0.34, 0.12), '#7f1d1d', [x + width * 0.2, floor + 0.42, rear + 0.16]),
          bit(G.cyl(0.26, 0.26, 0.04), '#f8fafc', [x - width * 0.18, floor + 0.55, front - 0.55]),
          bit(G.cyl(0.04, 0.04, 0.55), '#9ca3af', [x - width * 0.18, floor + 0.28, front - 0.55]),
          ...[0, 1, 2].map(k => bit(G.cyl(0.04, 0.03, 0.14, 8), ['#fbbf24', '#f97316', '#e2e8f0'][k], [x - width * 0.27 + k * 0.13, floor + 0.64, front - 0.55])));
        for (let k = 0; k < 2; k++) {
          const n = i * 2 + k + name.length, guest = guests[n % 4].clone();
          guest.position.set(x - 0.55 + k * 1.15, floor, front - 0.45 - (n % 3) * 0.28);
          guest.rotation.y = Math.sin(n * 7) * 0.6;
          guest.scale.setScalar(0.86);
          g.add(guest);
        }
        mesh(g, new THREE.PlaneGeometry(width - 0.16, 0.95), glass, x, floor + 0.36, front + 0.02);
      }
      solid(g, bits, false, 0.6);
    });
    return null;
  }

  // ── Light show ───────────────────────────────────────────────────
  function lights({ group, tag, sections, corners }) {
    const { solid, bit, G, mesh } = ArenaKit;
    const g = tag(group, 'lights');
    const TONES = ['#ff3b6b', '#3bd6ff', '#ffd23b', '#8b5cff', '#3bff9a', '#ff8a2a'];
    const additive = opacity => ({ transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    // square truss with eight moving heads
    const truss = [];
    truss.push(bit(G.box(27, 0.14, 0.14), '#94a3b8', [0, 14.4, -9]), bit(G.box(27, 0.14, 0.14), '#94a3b8', [0, 13.8, -9]));   // no front beam: it would cross the picture
    [-13.5, 13.5].forEach(x => truss.push(bit(G.box(0.14, 0.14, 14), '#94a3b8', [x, 14.4, -2]), bit(G.box(0.14, 0.14, 14), '#94a3b8', [x, 13.8, -2])));
    for (let x = -13.5; x <= 13.5; x += 1.5) truss.push(bit(G.box(0.07, 0.75, 0.07), '#64748b', [x, 14.1, -9], [0, 0, (x / 1.5) % 2 ? 0.6 : -0.6]));
    [-13.5, 13.5].forEach(x => [-9, 5].forEach(z => truss.push(bit(G.cyl(0.04, 0.04, 9), '#64748b', [x, 18.9, z]))));
    solid(g, truss);
    const cone = new THREE.ConeGeometry(2.1, 15, 20, 1, true).translate(0, -7.5, 0);
    const heads = [[-13.5, -9], [-4.5, -9], [4.5, -9], [13.5, -9], [-13.5, 5], [13.5, 5], [-13.5, -2], [13.5, -2]].map(([x, z], i) => {
      const arm = new THREE.Group();
      arm.position.set(x, 13.6, z);
      solid(arm, [bit(G.box(0.45, 0.55, 0.45), '#111827', [0, -0.1, 0])]);
      const material = new THREE.MeshBasicMaterial({ color: TONES[i % 6], ...additive(0.07) });
      const beam = new THREE.Mesh(cone, material);
      beam.raycast = () => {};
      arm.add(beam);
      g.add(arm);
      const flare = ArenaStadium.glow(g, x, 13.3, z, 2);
      return { arm, material, x, z, flare };
    });
    // pools of coloured light sweeping the floor
    const pool = soft('rgba(255,255,255,1)', 'rgba(255,255,255,0)');
    const spots = TONES.map(tone => {
      const spot = mesh(g, new THREE.PlaneGeometry(5, 5), new THREE.MeshBasicMaterial({ map: pool, color: tone, ...additive(0.42) }), 0, 0.03, 0);
      spot.rotation.x = -Math.PI / 2;
      spot.renderOrder = 2;
      spot.raycast = () => {};
      return spot;
    });
    // laser fans in the far corners
    const fans = [-1, 1].map(s => {
      const points = [];
      for (let i = -4; i <= 4; i++) points.push(new THREE.Vector3(), new THREE.Vector3(i * 2.6 - s * 9, -3, 24));
      const fan = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points),
        new THREE.LineBasicMaterial({ color: s < 0 ? '#22ff88' : '#ff2bd6', ...additive(0.55) }));
      fan.position.set(s * 17, 11, -17);
      fan.raycast = () => {};
      g.add(fan);
      return fan;
    });
    // thousands of phone lights in the stands
    const twinkle = [0, 1, 2].map(() => new THREE.PointsMaterial({ color: '#ffffff', size: 0.17, ...additive(1) }));
    [...sections, ...corners].forEach(({ seatSpots }) => seatSpots.forEach(({ level, points }) => {
      const inside = tag(level, 'lights');
      twinkle.forEach((material, k) => {
        const lit = points.filter((_, i) => i % 9 === k * 3).map(p => new THREE.Vector3(...p));
        const cloud = new THREE.Points(new THREE.BufferGeometry().setFromPoints(lit), material);
        cloud.raycast = () => {};
        inside.add(cloud);
      });
    }));
    // confetti cannons
    const COUNT = 420, tones = ['#facc15', '#fb923c', '#38bdf8', '#f472b6', '#4ade80'];
    const flakes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.15, 0.22), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), COUNT);
    for (let i = 0; i < COUNT; i++) flakes.setColorAt(i, ArenaKit.color(tones[i % 5]));
    flakes.frustumCulled = false;
    flakes.raycast = () => {};
    g.add(flakes);
    const dummy = new THREE.Object3D();
    return t => {
      heads.forEach(({ arm, material, x, z, flare }, i) => {
        arm.rotation.z = -Math.atan2(x, 13.6) * 0.55 + Math.sin(t * 0.9 + i) * 0.42;
        arm.rotation.x = Math.atan2(z, 13.6) * 0.55 + Math.cos(t * 0.7 + i * 2) * 0.35;
        material.color.set(TONES[(i + Math.floor(t / 2.5)) % 6]);
        flare.visible = Math.sin(t * 5 + i * 2.4) > -0.6;
      });
      spots.forEach((spot, i) => spot.position.set(Math.sin(t * (0.5 + i * 0.07) + i * 1.9) * 12, 0.03 + i * 0.002, Math.cos(t * (0.7 - i * 0.05) + i) * 6.5));
      fans.forEach((fan, i) => { fan.rotation.y = Math.sin(t * 0.8 + i * 2) * 0.55; fan.rotation.x = Math.sin(t * 0.5 + i) * 0.14; });
      twinkle.forEach((material, k) => { material.opacity = 0.25 + 0.75 * Math.max(0, Math.sin(t * 2.6 + k * 2.1)); });
      const fall = t % 16;
      flakes.visible = fall < 8;
      if (!flakes.visible) return;
      for (let i = 0; i < COUNT; i++) {
        dummy.position.set(-14 + (i * 7.31) % 28 + Math.sin(t * 2 + i) * 0.3, 13.5 - fall * (1.5 + (i % 5) * 0.25) + (i % 11) * 0.6, -8 + (i * 3.77) % 16);
        dummy.rotation.set(t * 3 + i, t * 4 + i * 2, i);
        dummy.updateMatrix();
        flakes.setMatrixAt(i, dummy.matrix);
      }
      flakes.instanceMatrix.needsUpdate = true;
    };
  }

  // Builds whatever is owned and returns the moving bits.
  function build(ctx) {
    const ticks = [], screens = [];
    const { owned } = ctx;
    for (const [id, make] of Object.entries({ ribbon, tunnel, jumbotron, deck, suites, lights })) {
      if (!owned.has(id)) continue;
      const out = make(ctx);
      if (typeof out === 'function') ticks.push(out);
      else if (out) { ticks.push(out.tick); screens.push(out.screen); }
    }
    return { ticks, screens };
  }

  return { build };
})();
