// FULL COURT — building blocks for the 3D arena: materials, canvas textures, merged geometry and people.
// Everything is drawn in code (no downloaded models). THREE is only touched after Lab.loadThree().

const ArenaKit = (() => {
  const cache = new Map();
  const once = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };
  // The renderer outputs sRGB, so hex colours have to be turned into linear ones first.
  const color = hex => new THREE.Color(hex).convertSRGBToLinear();

  const std = (hex, roughness = 0.75, metalness = 0) => once(`std ${hex} ${roughness} ${metalness}`,
    () => new THREE.MeshStandardMaterial({ color: color(hex), roughness, metalness }));
  const lit = (hex, opacity = 1) => once(`lit ${hex} ${opacity}`,   // lamps and signs: not affected by lighting
    () => new THREE.MeshBasicMaterial({ color: color(hex), toneMapped: false, transparent: opacity < 1, opacity, depthWrite: opacity === 1, side: THREE.DoubleSide }));
  const painted = (roughness = 0.72) => once(`vc ${roughness}`,
    () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness }));

  function texture(w, h, paint) {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    paint(ctx, w, h);
    const map = new THREE.CanvasTexture(canvas);
    map.encoding = THREE.sRGBEncoding;
    map.anisotropy = 8;
    map.userData = { redraw: (...args) => { paint(ctx, w, h, ...args); map.needsUpdate = true; } };
    return map;
  }

  // ── Shapes ───────────────────────────────────────────────────────
  const G = {
    box: (w, h, d) => new THREE.BoxGeometry(w, h, d),
    cyl: (top, bottom, h, seg = 12) => new THREE.CylinderGeometry(top, bottom, h, seg),
    ball: (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h),
  };

  // One piece of a merged shape.
  function bit(geometry, hex, [x = 0, y = 0, z = 0] = [], [rx = 0, ry = 0, rz = 0] = [], [sx = 1, sy = 1, sz = 1] = []) {
    const matrix = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
    return { geometry, hex, matrix };
  }

  // Joins many pieces into one geometry with colours stored per point: one draw call instead of hundreds.
  function merge(bits) {
    const list = bits.map(({ geometry, hex, matrix }) => {
      const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
      g.applyMatrix4(matrix);
      return { g, c: hex ? color(hex) : null };
    });
    const total = list.reduce((n, { g }) => n + g.attributes.position.count, 0);
    const position = new Float32Array(total * 3), normal = new Float32Array(total * 3), colors = new Float32Array(total * 3);
    let at = 0;
    list.forEach(({ g, c }) => {
      const n = g.attributes.position.count;
      position.set(g.attributes.position.array, at * 3);
      normal.set(g.attributes.normal.array, at * 3);
      if (c) for (let i = 0; i < n; i++) colors.set([c.r, c.g, c.b], (at + i) * 3);
      else colors.set(g.attributes.color.array, at * 3);
      at += n;
      g.dispose();
    });
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(position, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return out;
  }

  function mesh(parent, geometry, material, x = 0, y = 0, z = 0, shadow = false) {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = shadow;
    parent.add(m);
    return m;
  }
  const solid = (parent, bits, shadow = false, roughness) => mesh(parent, merge(bits), painted(roughness), 0, 0, 0, shadow);

  // ── People ───────────────────────────────────────────────────────
  const SKIN = ['#8d5524', '#c68642', '#e0ac69', '#6b4226', '#f1c27d', '#a56b46'];
  const HAIR = ['#14100d', '#2b1b10', '#14100d', '#4a3222', '#14100d'];

  // Torso outline spun around the body. u 0.25 is the chest, u 0.75 the back.
  const torsoShape = () => new THREE.LatheGeometry(
    [[0.001, 0], [0.165, 0.005], [0.158, 0.12], [0.185, 0.3], [0.232, 0.44], [0.212, 0.53], [0.085, 0.585], [0.001, 0.59]]
      .map(([x, y]) => new THREE.Vector2(x, y)), 24, -Math.PI / 2).scale(1, 1, 0.64);

  const jersey = ({ shirt, trim, number = '', name = '', club = '' }) => texture(512, 256, (ctx, W, H) => {
    ctx.fillStyle = shirt; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = trim;
    [0, W / 2 - 14, W - 14].forEach(x => ctx.fillRect(x, 0, 14, H));   // side stripes
    ctx.fillRect(0, 0, W, 20);                                          // collar
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = trim;
    const font = size => { ctx.font = `bold ${size}px 'Bebas Neue', Impact, sans-serif`; };
    font(34); ctx.fillText(club, W * 0.25, H * 0.34, 150);
    font(84); ctx.fillText(number, W * 0.25, H * 0.56);
    font(32); ctx.fillText(name, W * 0.75, H * 0.32, 150);
    font(92); ctx.fillText(number, W * 0.75, H * 0.55);
  });

  const limb = (top, bottom, length, hex) => bit(G.cyl(top, bottom, length, 10), hex, [0, -length / 2, 0]);

  // Hair on top of the head: cropped, buzzed, curly, tied up, flat top or shaved.
  function hairstyle(style, hair) {
    const cap = (r, down, y, sy = 1.12) => bit(new THREE.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI * down), hair, [0, y, -0.012], [-0.34, 0, 0], [1.01, sy, 1.05]);
    if (style === 1) return [cap(0.118, 0.44, 0.198)];
    if (style === 2) return [cap(0.142, 0.47, 0.215, 1.1)];
    if (style === 3) return [cap(0.123, 0.5, 0.2), bit(G.ball(0.055, 12, 8), hair, [0, 0.27, -0.12]), bit(G.ball(0.04, 10, 8), hair, [0, 0.2, -0.155], [], [1, 1.7, 1])];
    if (style === 4) return [cap(0.122, 0.42, 0.2), bit(G.cyl(0.095, 0.11, 0.07, 18), hair, [0, 0.31, -0.012])];
    if (style === 5) return [];
    return [cap(0.124, 0.46, 0.2)];
  }

  // A jointed person, about 1.95 tall, facing +z. Legs have ankles, so the feet stay flat on the floor.
  function person(opts = {}) {
    const {
      shirt = '#f8fafc', trim = '#c2410c', shorts = shirt, pants = false, sleeves = false, shoes = '#f1f5f9',
      seed = 0, height = 1, number, name, club, plain = false, beard = seed % 3 === 0,
      style = (seed * 5) % 6, band = seed % 7 === 2,
    } = opts;
    const skin = SKIN[seed % SKIN.length], hair = HAIR[seed % HAIR.length];
    const joint = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
    const part = (parent, bits) => solid(parent, bits, true);

    const root = new THREE.Group(), body = joint(root, 0, 0, 0), hips = joint(body, 0, 0.99, 0);
    root.scale.setScalar(height);
    part(hips, [bit(G.cyl(0.162, 0.185, 0.2, 18), shorts, [0, -0.06, 0], [], [1, 1, 0.68]), bit(G.ball(0.15, 16, 10), shorts, [0, -0.11, -0.012], [], [1.14, 0.62, 0.7]),
      bit(G.cyl(0.167, 0.167, 0.045, 18), trim, [0, 0.025, 0], [], [1, 1, 0.68])]);
    const spine = joint(hips, 0, 0.03, 0);
    if (plain) part(spine, [bit(torsoShape(), shirt)]);
    else mesh(spine, torsoShape(), new THREE.MeshStandardMaterial({ map: jersey({ shirt, trim, number: number ?? '', name, club }), roughness: 0.7 }), 0, 0, 0, true);

    const head = joint(spine, 0, 0.57, 0);
    part(head, [
      bit(G.cyl(0.056, 0.07, 0.13, 14), skin, [0, 0.04, 0]),
      bit(G.ball(0.113, 22, 18), skin, [0, 0.188, 0], [], [0.96, 1.14, 1.04]),
      bit(G.ball(0.078, 16, 12), skin, [0, 0.133, 0.026], [], [1.06, 0.78, 1.02]),            // jaw
      ...hairstyle(style, hair),
      ...(band ? [bit(G.cyl(0.117, 0.117, 0.03, 22), trim, [0, 0.262, -0.004], [-0.2, 0, 0], [1, 1, 1.05])] : []),
      ...[-0.041, 0.041].flatMap(x => [
        bit(G.ball(0.017, 10, 8), '#f4f1ea', [x, 0.2, 0.108], [], [1.05, 0.66, 0.5]),
        bit(G.ball(0.0095, 10, 8), '#1b120c', [x, 0.2, 0.118]),
        bit(G.box(0.044, 0.01, 0.014), hair, [x, 0.23, 0.11]),
      ]),
      bit(G.ball(0.02, 10, 8), skin, [0, 0.165, 0.122], [], [0.82, 1.3, 1]),
      bit(G.box(0.048, 0.012, 0.01), '#8a453a', [0, 0.116, 0.108]),
      ...[-1, 1].map(s => bit(G.ball(0.025, 10, 8), skin, [s * 0.111, 0.185, -0.004], [], [0.45, 1, 0.78])),
      ...(beard ? [bit(G.ball(0.074, 16, 12), hair, [0, 0.106, 0.048], [], [1.12, 0.6, 0.84])] : []),
    ]);

    const arm = side => {
      const shoulder = joint(spine, side * 0.225, 0.475, 0), sleeve = sleeves ? shirt : skin;
      part(shoulder, [bit(G.ball(0.076, 16, 12), sleeves ? shirt : skin, [0, -0.01, 0], [], [1, 1.12, 1]), limb(0.062, 0.043, 0.32, sleeve),
        bit(G.ball(0.055, 12, 10), sleeve, [0, -0.11, 0.008], [], [0.92, 1.5, 0.92])]);
      const elbow = joint(shoulder, 0, -0.32, 0);
      part(elbow, [bit(G.ball(0.043, 12, 10), sleeve), limb(0.046, 0.028, 0.27, sleeve),
        bit(G.ball(0.048, 12, 10), sleeve, [0, -0.07, 0], [], [0.9, 1.45, 0.9]),
        bit(G.box(0.05, 0.08, 0.028), skin, [0, -0.31, 0.006]),                                // palm
        bit(G.box(0.046, 0.06, 0.022), skin, [0, -0.373, 0.014], [-0.25, 0, 0]),               // fingers
        bit(G.cyl(0.012, 0.01, 0.055, 6), skin, [-side * 0.033, -0.315, 0.016], [0, 0, -side * 0.55])]);
      return { shoulder, elbow };
    };
    const leg = side => {
      const hip = joint(hips, side * 0.1, -0.1, 0), cloth = pants ? shirt : shorts, shin = pants ? cloth : skin;
      part(hip, [limb(0.1, 0.082, 0.27, cloth), bit(G.cyl(0.084, 0.084, 0.022, 14), trim, [0, -0.27, 0]),
        bit(G.cyl(0.074, 0.054, 0.19, 14), shin, [0, -0.36, 0])]);
      const knee = joint(hip, 0, -0.44, 0);
      part(knee, [bit(G.ball(0.056, 12, 10), shin), limb(0.055, 0.033, 0.39, shin),
        bit(G.ball(0.056, 12, 10), shin, [0, -0.11, -0.016], [], [0.92, 1.55, 0.95]),          // calf
        ...(pants ? [] : [bit(G.cyl(0.043, 0.036, 0.13, 12), '#f8fafc', [0, -0.32, 0])])]);
      const ankle = joint(knee, 0, -0.38, 0);
      solid(ankle, [bit(G.cyl(0.046, 0.052, 0.075, 12), shoes, [0, 0.005, 0]),
        bit(G.ball(0.068, 16, 12), shoes, [0, -0.03, 0.045], [], [0.86, 0.66, 1.7]),
        bit(G.box(0.072, 0.012, 0.07), trim, [0, 0.008, 0.07], [0.35, 0, 0]),
        bit(G.box(0.118, 0.022, 0.255), '#f8fafc', [0, -0.063, 0.045]),
        bit(G.box(0.12, 0.012, 0.258), '#111827', [0, -0.078, 0.045])]);
      return { hip, knee, ankle };
    };
    return { root, body, hips, spine, head, arms: [arm(-1), arm(1)], legs: [leg(-1), leg(1)], height };
  }

  // Puts the lower foot on the floor, however the legs are bent, and levels the feet.
  function plant(p, lift = 0) {
    let low = Infinity;
    p.legs.forEach(({ hip, knee, ankle }) => {
      const a = hip.rotation.x, b = a + knee.rotation.x;
      ankle.rotation.x = -Math.max(-1.1, Math.min(1.1, b));
      low = Math.min(low, 0.9 - 0.44 * Math.cos(a) - 0.46 * Math.cos(b));
    });
    p.body.position.y = lift - low;
  }

  // Sets every joint from a short description of what the person is doing. `hand` is the dribbling arm (0 or 1).
  function pose(p, { stride = 0, phase = 0, crouch = 0, sit = 0, up = 0, reach = 0, wide = 0, dribble = null, hand = 1, lift = 0, lean = 0, nod = 0 } = {}) {
    p.spine.rotation.x = crouch * 0.28 + stride * 0.16 + lean - sit * 0.08;
    p.head.rotation.x = nod - p.spine.rotation.x * 0.6;
    p.legs.forEach((leg, i) => {
      const side = i ? 1 : -1, swing = Math.sin(phase + (i ? Math.PI : 0)) * stride;
      leg.hip.rotation.x = -swing * 0.8 - crouch * 0.55 - sit * 1.55;
      leg.knee.rotation.x = Math.max(0, -Math.cos(phase + (i ? Math.PI : 0))) * stride * 1.3 + crouch * 1.05 + sit * 1.5;
      leg.hip.rotation.z = side * (crouch * 0.12 + wide * 0.08);
    });
    plant(p, lift + Math.abs(Math.sin(phase)) * 0.04 * stride);
    p.arms.forEach((arm, i) => {
      const side = i ? 1 : -1, swing = Math.sin(phase + (i ? 0 : Math.PI)) * stride;
      let x = -swing * 0.8 - crouch * 0.35 - sit * 0.35, z = side * (0.12 + wide * 1.05), bend = -0.25 - stride * 0.9 - crouch * 0.4 - sit * 0.9;
      if (reach) { x = x * (1 - reach) - 1.25 * reach; bend = bend * (1 - reach) - 0.35 * reach; z *= 1 - reach * 0.5; }
      if (up) { x = x * (1 - up) - 2.75 * up; bend = bend * (1 - up) - 0.35 * up; }
      if (dribble !== null && i === hand) { x = -0.55 - dribble * 0.25; bend = -0.55 - (1 - dribble) * 0.55; }
      arm.shoulder.rotation.set(x, 0, z);
      arm.elbow.rotation.x = bend;
    });
  }

  // Freezes a posed person into one mesh: used for everyone who never moves.
  function statue(parent, opts, stance, x, z, facing = 0, y = 0) {
    const p = person({ ...opts, plain: true });
    pose(p, stance);
    p.root.position.set(x, y, z);
    p.root.rotation.y = facing;
    p.root.updateMatrixWorld(true);
    const bits = [];
    p.root.traverse(o => { if (o.isMesh) bits.push({ geometry: o.geometry, hex: null, matrix: o.matrixWorld }); });
    const frozen = solid(parent, bits, true);
    bits.forEach(b => b.geometry.dispose());
    return frozen;
  }

  const ballTexture = () => once('ball', () => texture(256, 128, (ctx, W, H) => {
    ctx.fillStyle = '#c8581c'; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 1400; i++) { ctx.fillStyle = i % 2 ? '#d4692a' : '#b44d18'; ctx.fillRect((i * 97) % W, (i * 53) % H, 2, 2); }
    ctx.strokeStyle = '#1c1008'; ctx.lineWidth = 3;
    [0, W / 4, W / 2, W * 3 / 4, W].forEach((x, i) => {
      ctx.beginPath();
      if (i % 2) ctx.ellipse(x, H / 2, W * 0.09, H * 0.62, 0, 0, Math.PI * 2); else { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
      ctx.stroke();
    });
    ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke();
  }));
  const basketball = parent => mesh(parent, G.ball(0.122, 20, 14),
    once('ball mat', () => new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.62 })), 0, 0, 0, true);

  return { once, color, std, lit, painted, texture, G, bit, merge, mesh, solid, person, pose, plant, statue, basketball, torsoShape };
})();
