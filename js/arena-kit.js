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

  // A jointed person, about 1.95 tall, facing +z.
  function person(opts = {}) {
    const {
      shirt = '#f8fafc', trim = '#c2410c', shorts = shirt, pants = false, sleeves = false, shoes = '#f1f5f9',
      seed = 0, height = 1, number, name, club, plain = false, beard = seed % 3 === 0,
    } = opts;
    const skin = SKIN[seed % SKIN.length], hair = HAIR[seed % HAIR.length];
    const joint = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
    const part = (parent, bits) => solid(parent, bits, true);

    const root = new THREE.Group(), body = joint(root, 0, 0, 0), hips = joint(body, 0, 0.99, 0);
    root.scale.setScalar(height);
    part(hips, [bit(G.cyl(0.168, 0.19, 0.2), shorts, [0, -0.06, 0], [], [1, 1, 0.68]), bit(G.cyl(0.17, 0.17, 0.05), trim, [0, 0.025, 0], [], [1, 1, 0.68])]);
    const spine = joint(hips, 0, 0.03, 0);
    if (plain) part(spine, [bit(torsoShape(), shirt)]);
    else mesh(spine, torsoShape(), new THREE.MeshStandardMaterial({ map: jersey({ shirt, trim, number: number ?? '', name, club }), roughness: 0.7 }), 0, 0, 0, true);

    const head = joint(spine, 0, 0.57, 0);
    part(head, [
      bit(G.cyl(0.055, 0.068, 0.12), skin, [0, 0.04, 0]),
      bit(G.ball(0.115, 20, 16), skin, [0, 0.185, 0], [], [0.98, 1.14, 1.04]),
      bit(new THREE.SphereGeometry(0.122, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.46), hair, [0, 0.2, -0.012], [-0.34, 0, 0], [1.01, 1.12, 1.05]),
      ...[-0.042, 0.042].flatMap(x => [
        bit(G.ball(0.019, 8, 6), '#f8fafc', [x, 0.2, 0.108], [], [1, 0.7, 0.5]),
        bit(G.ball(0.01, 8, 6), '#1b120c', [x, 0.2, 0.119]),
        bit(G.box(0.045, 0.012, 0.012), hair, [x, 0.232, 0.112]),
      ]),
      bit(G.ball(0.021, 8, 6), skin, [0, 0.165, 0.122], [], [0.85, 1.25, 1]),
      bit(G.box(0.052, 0.013, 0.01), '#7a3b30', [0, 0.115, 0.108]),
      ...[-1, 1].map(s => bit(G.ball(0.025, 8, 6), skin, [s * 0.113, 0.185, 0], [], [0.5, 1, 0.8])),
      ...(beard ? [bit(G.ball(0.075, 14, 10), hair, [0, 0.11, 0.052], [], [1.1, 0.62, 0.82])] : []),
    ]);

    const arm = side => {
      const shoulder = joint(spine, side * 0.225, 0.475, 0), sleeve = sleeves ? shirt : skin;
      part(shoulder, [bit(G.ball(0.073), sleeves ? shirt : skin), limb(0.062, 0.046, 0.32, sleeve)]);
      const elbow = joint(shoulder, 0, -0.32, 0);
      part(elbow, [bit(G.ball(0.046), sleeve), limb(0.046, 0.032, 0.28, sleeve),
        bit(G.ball(0.045), skin, [0, -0.325, 0.008], [], [0.75, 1.2, 0.55])]);
      return { shoulder, elbow };
    };
    const leg = side => {
      const hip = joint(hips, side * 0.1, -0.1, 0), cloth = pants ? shirt : shorts;
      part(hip, [limb(0.098, 0.082, 0.26, cloth), bit(G.cyl(0.083, 0.083, 0.025), trim, [0, -0.26, 0]),
        bit(G.cyl(0.075, 0.056, 0.2), pants ? cloth : skin, [0, -0.36, 0])]);
      const knee = joint(hip, 0, -0.44, 0);
      part(knee, [bit(G.ball(0.056), pants ? cloth : skin), limb(0.058, 0.036, 0.4, pants ? cloth : skin),
        ...(pants ? [] : [bit(G.cyl(0.046, 0.04, 0.14), '#f8fafc', [0, -0.34, 0])]),
        bit(G.ball(0.07), shoes, [0, -0.405, 0.045], [], [0.85, 0.72, 1.75]),
        bit(G.box(0.115, 0.03, 0.25), '#111827', [0, -0.445, 0.045])]);
      return { hip, knee };
    };
    return { root, body, hips, spine, head, arms: [arm(-1), arm(1)], legs: [leg(-1), leg(1)], height };
  }

  // Sets every joint from a short description of what the person is doing.
  function pose(p, { stride = 0, phase = 0, crouch = 0, sit = 0, up = 0, reach = 0, wide = 0, dribble = null, lift = 0, lean = 0, nod = 0 } = {}) {
    p.body.position.y = lift - crouch * 0.1 - sit * 0.42 + Math.abs(Math.sin(phase)) * 0.05 * stride;
    p.spine.rotation.x = crouch * 0.28 + stride * 0.16 + lean - sit * 0.08;
    p.head.rotation.x = nod - p.spine.rotation.x * 0.6;
    p.legs.forEach((leg, i) => {
      const side = i ? 1 : -1, swing = Math.sin(phase + (i ? Math.PI : 0)) * stride;
      leg.hip.rotation.x = -swing * 0.8 - crouch * 0.5 - sit * 1.55;
      leg.knee.rotation.x = Math.max(0, -Math.cos(phase + (i ? Math.PI : 0))) * stride * 1.3 + crouch * 0.85 + sit * 1.5;
      leg.hip.rotation.z = side * (crouch * 0.12 + wide * 0.08);
    });
    p.arms.forEach((arm, i) => {
      const side = i ? 1 : -1, swing = Math.sin(phase + (i ? 0 : Math.PI)) * stride;
      let x = -swing * 0.8 - crouch * 0.35 - sit * 0.35, z = side * (0.12 + wide * 1.05), bend = -0.25 - stride * 0.9 - crouch * 0.4 - sit * 0.9;
      if (reach) { x = x * (1 - reach) - 1.25 * reach; bend = bend * (1 - reach) - 0.35 * reach; z *= 1 - reach * 0.5; }
      if (up) { x = x * (1 - up) - 2.75 * up; bend = bend * (1 - up) - 0.35 * up; }
      if (dribble !== null && i === 1) { x = -0.55 - dribble * 0.25; bend = -0.55 - (1 - dribble) * 0.55; }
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

  return { once, color, std, lit, painted, texture, G, bit, merge, mesh, solid, person, pose, statue, basketball, torsoShape };
})();
