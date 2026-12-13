// FULL COURT — the training facility, a room of its own. It starts with one practice court;
// each part you buy fills in another area. `owned` says which parts to build.

const ArenaTraining = (() => {
  const arc = (a, b, k, peak) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + peak * 4 * k * (1 - k), a[2] + (b[2] - a[2]) * k];
  const TRACK = { shirt: '#c2410c', trim: '#f8fafc', shorts: '#111827', shoes: '#111827' };
  const STAFF = { shirt: '#1f2937', trim: '#e5e7eb', pants: true, sleeves: true, shoes: '#18181b' };
  const font = size => `bold ${size}px 'Bebas Neue', Impact, sans-serif`;
  const screenOf = map => new THREE.MeshBasicMaterial({ map, toneMapped: false });

  // A flat patch on the floor that marks out an area.
  function mat(group, x, z, w, d, hex, y = 0.008) {
    const m = ArenaKit.mesh(group, new THREE.PlaneGeometry(w, d), ArenaKit.std(hex, 0.9), x, y, z);
    m.rotation.x = -Math.PI / 2;
    m.receiveShadow = true;
    return m;
  }
  function sign(group, text, sub, x, y, z, w = 3.4) {
    const map = ArenaKit.texture(512, 144, (ctx, W, H) => {
      ctx.fillStyle = '#0b1228'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#fb923c'; ctx.fillRect(0, H - 10, W, 10);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff'; ctx.font = font(sub ? 68 : 84); ctx.fillText(text, W / 2, H * (sub ? 0.36 : 0.5), W - 24);
      if (sub) { ctx.fillStyle = '#fdba74'; ctx.font = font(34); ctx.fillText(sub, W / 2, H * 0.74, W - 24); }
    });
    return ArenaKit.mesh(group, new THREE.PlaneGeometry(w, w * 144 / 512), screenOf(map), x, y, z);
  }

  const courtWood = () => ArenaKit.once('half court', () => ArenaKit.texture(768, 768, (ctx, W, H) => {
    for (let y = 0; y < H; y += 12) { const tone = ((y * 7919) % 97) / 97; ctx.fillStyle = `rgb(${198 + tone * 30}, ${142 + tone * 28}, ${84 + tone * 22})`; ctx.fillRect(0, y, W, 12); ctx.fillStyle = 'rgba(80,44,16,.3)'; ctx.fillRect((y * 53) % W, y, 2, 12); }
    ctx.strokeStyle = '#fbf7ee'; ctx.lineWidth = 8; ctx.strokeRect(6, 6, W - 12, H - 12);
    ctx.fillStyle = 'rgba(178,58,22,.85)'; ctx.fillRect(0, H * 0.34, W * 0.5, H * 0.32); ctx.strokeRect(0, H * 0.34, W * 0.5, H * 0.32);
    ctx.beginPath(); ctx.arc(W * 0.5, H / 2, H * 0.16, -Math.PI / 2, Math.PI / 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(W * 0.14, H / 2, H * 0.42, -Math.PI / 2, Math.PI / 2); ctx.stroke();
  }));
  function court(group, x, z, mirrored) {
    const floor = ArenaKit.mesh(group, new THREE.PlaneGeometry(11, 11), new THREE.MeshStandardMaterial({ map: courtWood(), roughness: 0.3 }), x, 0.012, z);
    floor.rotation.x = -Math.PI / 2;
    if (mirrored) floor.rotation.z = Math.PI;
    floor.receiveShadow = true;
  }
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

  // The building: rubber floor, walls, windows, mirror and club sign. It is longer once there is a second court.
  function room(group, wide) {
    const { mesh, solid, bit, G, texture, std, lit } = ArenaKit;
    const rubber = ArenaKit.once('rubber', () => texture(512, 512, (ctx, W, H) => {
      ctx.fillStyle = '#272b34'; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 5000; i++) { ctx.fillStyle = ['#3a404c', '#1d2027', '#59606e'][i % 3]; ctx.fillRect((i * 193) % W, (i * 389 + i * i) % H, 2, 2); }
      ctx.strokeStyle = '#1a1d24'; ctx.lineWidth = 3; ctx.strokeRect(0, 0, W, H);
    }));
    rubber.wrapS = rubber.wrapT = THREE.RepeatWrapping;
    rubber.repeat.set(7, 5);
    const floor = mesh(group, new THREE.PlaneGeometry(28, 20), new THREE.MeshStandardMaterial({ map: rubber, roughness: 0.85 }), 0, 0, 0);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    court(group, -7.6, 0.6);

    const end = wide ? 27.4 : 14, mid = (end - 14) / 2, length = end + 14;
    const bits = [bit(G.box(length, 5.6, 0.3), '#d5d8de', [mid, 2.8, -10.1]), bit(G.box(length, 1.4, 0.05), '#1d2a6b', [mid, 0.7, -9.92]),
      bit(G.box(length, 0.14, 0.06), '#ea580c', [mid, 1.46, -9.91]), bit(G.box(length, 0.18, 0.4), '#475569', [mid, 5.62, -10.05]),
      bit(G.box(0.3, 3.2, 20), '#c3c7cf', [-14.1, 1.6, 0])];
    for (let x = -12; x <= end - 2; x += 4) bits.push(bit(G.box(0.35, 5.6, 0.2), '#475569', [x + 2, 2.8, -9.85]));
    solid(group, bits, false, 0.9);
    for (const x of [-12, -8]) mesh(group, G.box(2.9, 1.9, 0.05), lit('#bfe0ff'), x, 3.6, -9.93);
    mesh(group, G.box(7.4, 2.3, 0.05), std('#8ea3b8', 0.08, 0.95), 4, 2.4, -9.9);
    sign(group, 'CMPT201 PERFORMANCE', 'PUT IN THE REPS', -3.6, 3.9, -9.88, 6);
  }

  // What you start with: a shooter and rebounder, a dribbling course, lockers, a coach and a water station.
  function base(g) {
    const { person, pose, basketball, solid, bit, G, mesh, std, texture } = ArenaKit;
    hoop(g, -11.4, 0.6);
    const shooter = person({ ...TRACK, number: 7, club: 'CMPT201', seed: 4 }), helper = person({ ...TRACK, shirt: '#334155', number: 12, club: 'CMPT201', seed: 1 });
    g.add(shooter.root, helper.root);
    shooter.root.position.set(-6.4, 0, 0.6); shooter.root.rotation.y = -Math.PI / 2;
    helper.root.position.set(-10.6, 0, 2.1); helper.root.rotation.y = Math.PI * 0.8;
    const ball = basketball(g);

    [-5.2, -2.6].forEach(x => {
      const rack = [];
      [-0.9, 0.9].forEach(dx => rack.push(bit(G.box(0.07, 1.25, 0.6), '#9ca3af', [x + dx, 0.63, -8.6])));
      [0.4, 1.0].forEach(y => rack.push(bit(G.box(1.9, 0.05, 0.6), '#6b7280', [x, y, -8.6])));
      solid(g, rack, true);
      [0.56, 1.16].forEach(y => { for (let i = 0; i < 6; i++) basketball(g).position.set(x - 0.72 + i * 0.29, y, -8.6); });
    });
    [0, 1, 2, 3].forEach(i => {
      mesh(g, G.cyl(0.03, 0.22, 0.55), std('#f97316', 0.6), -11 + i * 2.1, 0.28, 7.4, true);
      mesh(g, G.box(0.46, 0.04, 0.46), std('#111827'), -11 + i * 2.1, 0.02, 7.4);
    });
    const dribbler = person({ ...TRACK, number: 23, club: 'CMPT201', seed: 3 }), dribble = basketball(g);
    g.add(dribbler.root);

    // lockers with jerseys, a bench, water and towels
    const gear = [];
    for (let i = 0; i < 6; i++) {
      const z = -9.2 + i * 0.75;
      gear.push(bit(G.box(0.5, 2.3, 0.72), '#7c4a24', [-13.7, 1.15, z]), bit(G.box(0.05, 1.7, 0.6), '#241307', [-13.43, 1.25, z]),
        bit(G.box(0.04, 0.7, 0.4), i % 2 ? '#f8fafc' : '#c2410c', [-13.39, 1.45, z]), bit(G.box(0.2, 0.16, 0.36), '#f1f5f9', [-13.42, 0.5, z]));
    }
    gear.push(bit(G.box(0.55, 0.1, 4.2), '#a16207', [-12.6, 0.5, -7.35]), ...[-9.2, -7.35, -5.5].map(z => bit(G.box(0.4, 0.45, 0.1), '#374151', [-12.6, 0.23, z])),
      bit(G.box(0.8, 0.9, 1.6), '#f8fafc', [-13.4, 0.45, 8]), bit(G.cyl(0.24, 0.24, 0.55), '#38bdf8', [-13.4, 1.18, 7.6]), bit(G.cyl(0.24, 0.24, 0.55), '#f97316', [-13.4, 1.18, 8.4]),
      bit(G.box(0.5, 0.18, 0.4), '#e2e8f0', [-12.6, 0.64, -6.4]), bit(G.box(0.5, 0.18, 0.4), '#fdba74', [-12.6, 0.64, -8.3]));
    // stretching mats with foam rollers, and a trophy shelf
    [0, 1].forEach(i => gear.push(bit(G.box(1, 0.06, 2), i ? '#0f766e' : '#1d4ed8', [-2.6 + i * 1.3, 0.04, 8]),
      bit(G.cyl(0.14, 0.14, 0.7), '#111827', [-2.6 + i * 1.3, 0.16, 9.3], [0, 0, Math.PI / 2])));
    gear.push(bit(G.box(3, 0.1, 0.45), '#7c4a24', [-10, 2, -9.7]));
    for (let i = 0; i < 4; i++) gear.push(bit(G.cyl(0.13, 0.05, 0.35), '#f5c542', [-11.1 + i * 0.75, 2.4, -9.7]), bit(G.cyl(0.14, 0.14, 0.14), '#111827', [-11.1 + i * 0.75, 2.14, -9.7]));
    solid(g, gear, true);

    const coach = person({ ...STAFF, club: '▼', seed: 2 });
    solid(coach.arms[0].elbow, [bit(G.box(0.24, 0.32, 0.03), '#f8fafc', [0, -0.34, 0.06])]);
    g.add(coach.root);
    coach.root.position.set(-3, 0, 3.2); coach.root.rotation.y = -2.2;
    const stretcher = person({ ...TRACK, shirt: '#475569', number: 5, club: 'CMPT201', seed: 6 });
    g.add(stretcher.root);
    stretcher.root.position.set(-1.3, 0.05, 8);
    // wall clock that runs
    const clock = texture(128, 128, (ctx, W, H, t = 0) => {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(64, 64, 62, 0, 7); ctx.fill();
      ctx.strokeStyle = '#111827'; ctx.lineWidth = 6; ctx.stroke();
      const hand = (turn, len, width, tone) => { ctx.strokeStyle = tone; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(64, 64); ctx.lineTo(64 + Math.sin(turn) * len, 64 - Math.cos(turn) * len); ctx.stroke(); };
      hand(t * 0.02 + 5, 30, 7, '#111827'); hand(t * 0.2, 44, 5, '#111827'); hand(t * Math.PI / 3, 48, 2, '#dc2626');
    });
    mesh(g, new THREE.CircleGeometry(0.55, 32), screenOf(clock), 0.2, 4.4, -9.8);
    let ticked = -1;

    return t => {
      const p = t % 3;
      const lift = p > 0.5 && p < 1.2 ? Math.sin((p - 0.5) / 0.7 * Math.PI) * 0.35 : 0;
      pose(shooter, { crouch: p < 0.5 ? p * 1.6 : 0.1, up: p > 0.35 && p < 1.7 ? Math.min(1, (p - 0.35) * 3) : 0, reach: p >= 2.4 ? 0.8 : 0, lift });
      pose(helper, { crouch: 0.4, reach: p > 1.7 && p < 2.4 ? 1 : 0.3, up: p > 1.5 && p < 1.85 ? 0.8 : 0 });
      let at;
      if (p < 0.8) at = [-6.75, 1.4 + p * 1.3, 0.6];
      else if (p < 1.75) at = arc([-6.8, 2.45, 0.6], [-11.4, 3.1, 0.6], (p - 0.8) / 0.95, 1.7);
      else if (p < 2.2) at = arc([-11.4, 3.1, 0.6], [-10.45, 1.5, 1.8], (p - 1.75) / 0.45, 0);
      else at = arc([-10.45, 1.5, 1.8], [-6.75, 1.4, 0.6], (p - 2.2) / 0.8, 1);
      ball.position.set(...at);

      const a = t * 0.75, x = -7.85 + Math.sin(a) * 4.2, z = 7.4 + Math.sin(a * 2.7) * 0.8, dir = Math.sign(Math.cos(a)) || 1;
      const bounce = Math.abs(Math.sin(t * 6));
      dribbler.root.position.set(x, 0, z);
      dribbler.root.rotation.y = dir * Math.PI / 2;
      pose(dribbler, { stride: 0.55, phase: t * 8, crouch: 0.35, dribble: bounce });
      dribble.position.set(x + dir * 0.3, 0.12 + (1 - bounce) * 0.8, z - dir * 0.4);
      pose(coach, { reach: 0.25 + 0.2 * Math.max(0, Math.sin(t * 0.8)), nod: Math.sin(t * 1.3) * 0.08 });
      const stretch = (Math.sin(t * 0.8) + 1) / 2;
      pose(stretcher, { sit: 1, lean: stretch * 0.7, reach: stretch, wide: 0.2 });
      stretcher.legs.forEach(l => { l.knee.rotation.x = 0.15; });
      if (Math.abs(t - ticked) > 0.5) { ticked = t; clock.userData.redraw(t); }
    };
  }

  // ── The six parts ────────────────────────────────────────────────
  const PARTS = {
    weights(g) {
      const { solid, bit, G, person, pose } = ArenaKit;
      mat(g, 4.4, -7, 7.6, 5, '#4a1d14');
      const plate = (x, y, z, r = 0.34) => [bit(G.cyl(r, r, 0.09, 24), '#111827', [x, y, z], [0, 0, Math.PI / 2]), bit(G.cyl(0.07, 0.07, 0.1), '#dc2626', [x, y, z], [0, 0, Math.PI / 2])];
      const barbell = () => {
        const bar = new THREE.Group();
        solid(bar, [bit(G.cyl(0.025, 0.025, 2.1), '#d1d5db', [0, 0, 0], [0, 0, Math.PI / 2]), ...[-0.92, -0.82, 0.82, 0.92].flatMap(x => plate(x, 0, 0))], true);
        g.add(bar);
        return bar;
      };
      const frame = [];
      // squat rack on a wooden platform
      [-0.75, 0.75].forEach(dx => [-0.6, 0.6].forEach(dz => frame.push(bit(G.box(0.09, 2.6, 0.09), '#b91c1c', [1.9 + dx, 1.3, -6 + dz]))));
      [-0.6, 0.6].forEach(dz => frame.push(bit(G.box(1.6, 0.08, 0.08), '#b91c1c', [1.9, 2.6, -6 + dz])));
      frame.push(bit(G.box(2.2, 0.06, 2), '#6b4a2b', [1.9, 0.03, -6]));
      // bench press
      frame.push(bit(G.box(0.45, 0.16, 1.3), '#111827', [4.4, 0.52, -6]), bit(G.box(0.3, 0.45, 0.2), '#374151', [4.4, 0.23, -6.5]), bit(G.box(0.3, 0.45, 0.2), '#374151', [4.4, 0.23, -5.5]),
        ...[-0.55, 0.55].map(dx => bit(G.box(0.08, 1.25, 0.08), '#9ca3af', [4.4 + dx, 0.63, -6.5])));
      // deadlift platform and plate tree
      frame.push(bit(G.box(2.6, 0.08, 2), '#6b4a2b', [7, 0.04, -6]), bit(G.box(1.2, 0.09, 2), '#8b5a2b', [7, 0.045, -6]));
      frame.push(bit(G.box(0.14, 1.5, 0.14), '#9ca3af', [6, 0.75, -8.4]));
      [0.45, 0.85, 1.25].forEach((y, i) => frame.push(...plate(5.8, y, -8.4, 0.3 - i * 0.04), ...plate(6.2, y, -8.4, 0.3 - i * 0.04)));
      // dumbbell rack, kettlebells and medicine balls
      for (let i = 0; i < 6; i++) {
        const x = 0.9 + i * 0.6;
        frame.push(bit(G.cyl(0.04, 0.04, 0.5), '#9ca3af', [x, 0.95, -9.2], [Math.PI / 2, 0, 0]),
          ...[-0.24, 0.24].map(dz => bit(G.cyl(0.13 + i * 0.012, 0.13 + i * 0.012, 0.14, 16), '#1f2937', [x, 0.95, -9.2 + dz], [Math.PI / 2, 0, 0])));
      }
      frame.push(bit(G.box(3.9, 0.08, 0.7), '#4b5563', [2.4, 0.75, -9.2]), ...[0.6, 4.2].map(x => bit(G.box(0.08, 0.75, 0.6), '#4b5563', [x, 0.38, -9.2])));
      ['#dc2626', '#eab308', '#2563eb', '#16a34a'].forEach((tone, i) => frame.push(bit(G.ball(0.19), tone, [6.9 + i * 0.42, 0.19, -9.3]),
        bit(new THREE.TorusGeometry(0.1, 0.028, 6, 14), '#111827', [6.9 + i * 0.42, 0.4, -9.3]),
        bit(G.ball(0.24), '#7c2d12', [6.9 + i * 0.5, 0.25, -8.6])));
      solid(g, frame, true, 0.45);
      sign(g, 'STRENGTH', 'LIFT · BUILD · REPEAT', 4.4, 4.05, -9.84);
      const squatter = person({ ...TRACK, shirt: '#111827', trim: '#ea580c', number: '', club: 'SFU', seed: 0, height: 1.04 });
      const presser = person({ ...TRACK, shirt: '#475569', number: '', club: 'SFU', seed: 5 });
      const lifter = person({ ...TRACK, shirt: '#1d4ed8', number: 33, club: 'CMPT201', seed: 8, height: 1.06 });
      const spotter = person({ ...STAFF, seed: 9 });
      g.add(squatter.root, presser.root, lifter.root, spotter.root);
      squatter.root.position.set(1.9, 0.06, -6);
      spotter.root.position.set(4.4, 0, -7.3);
      lifter.root.position.set(7, 0.08, -6.25);
      const bar = barbell(), press = barbell(), dead = barbell();
      presser.root.rotation.x = -Math.PI / 2;       // lying on the bench
      presser.root.position.set(4.4, 0.75, -5.05);
      return t => {
        const down = (Math.sin(t * 2) + 1) / 2;
        pose(squatter, { crouch: down * 1.5, wide: 0.5 });
        squatter.body.position.y = -down * 0.34;
        squatter.arms.forEach(a => { a.shoulder.rotation.x = 0.35; a.elbow.rotation.x = -2.5; });
        bar.position.set(1.9, 1.6 - down * 0.4, -6.08 + down * 0.1);
        const push = (Math.sin(t * 2.4 + 2) + 1) / 2;
        pose(presser, { sit: 0 });
        presser.legs.forEach(l => { l.hip.rotation.x = -0.35; l.knee.rotation.x = 1.5; });
        presser.arms.forEach(a => { a.shoulder.rotation.set(-1.55 + (1 - push) * 0.8, 0, 0); a.elbow.rotation.x = -(1 - push) * 1.6; });
        press.position.set(4.4, 1.05 + push * 0.36, -6.25);
        pose(spotter, { reach: 0.55, lean: 0.25 });
        const pull = Math.max(0, Math.min(1, Math.sin(t * 1.4) * 1.4 + 0.5));   // bar on the floor, then stood up
        pose(lifter, { crouch: (1 - pull) * 1.5, lean: (1 - pull) * 0.45 });
        lifter.arms.forEach(a => { a.shoulder.rotation.set(-(1 - pull) * 0.75, 0, 0); a.elbow.rotation.x = 0; });
        dead.position.set(7, 0.42 + pull * 0.55, -5.95 - pull * 0.05);
      };
    },

    machine(g) {
      const { solid, bit, G, mesh, person, pose, basketball, texture, lit } = ArenaKit;
      hoop(g, 0.4, -3.2);
      solid(g, [bit(G.box(1.2, 0.45, 1.2), '#c2410c', [4.6, 0.23, -3.2]), bit(G.cyl(0.12, 0.12, 1.8), '#374151', [4.6, 1.3, -3.2]),
        bit(G.box(0.45, 0.35, 0.4), '#111827', [4.5, 2.2, -3.2]), bit(G.cyl(0.14, 0.14, 0.35), '#111827', [4.25, 2.3, -3.2], [0, 0, Math.PI / 2]),
        ...[-1.4, 1.4].flatMap(dz => [bit(G.cyl(0.05, 0.05, 4.4), '#64748b', [0.2, 2.2, -3.2 + dz]), bit(G.cyl(0.05, 0.05, 2.9), '#64748b', [4.9, 1.45, -3.2 + dz * 0.5])]),
        bit(G.box(3.4, 0.05, 0.6), '#475569', [2.5, 0.55, -4.2], [0, 0, 0.12]),       // ball return
        bit(G.cyl(0.05, 0.05, 1.4), '#374151', [5.6, 0.7, -1.4]), bit(G.box(1.5, 0.95, 0.12), '#0b0f19', [5.6, 1.8, -1.4])], true);
      mesh(g, new THREE.CylinderGeometry(1.5, 0.35, 1.6, 20, 4, true), new THREE.MeshBasicMaterial({ color: '#cbd5e1', wireframe: true, transparent: true, opacity: 0.45 }), 4.6, 3.6, -3.2);
      mesh(g, new THREE.PlaneGeometry(2.8, 2, 14, 10), new THREE.MeshBasicMaterial({ color: '#94a3b8', wireframe: true, transparent: true, opacity: 0.3 }), 0.2, 3.3, -3.2).rotation.y = Math.PI / 2;
      // numbered shooting spots around the rim
      [-1.25, -0.62, 0, 0.62, 1.25].forEach(a => {
        mesh(g, new THREE.RingGeometry(0.24, 0.36, 24), lit('#facc15'), 0.4 + Math.cos(a) * 2.9, 0.025, -3.2 + Math.sin(a) * 2.9).rotation.x = -Math.PI / 2;
      });
      const stats = texture(256, 160, (ctx, W, H, made = 0, shots = 0) => {
        ctx.fillStyle = '#04120d'; ctx.fillRect(0, 0, W, H); ctx.textAlign = 'center';
        ctx.fillStyle = '#86efac'; ctx.font = font(30); ctx.fillText('MADE', W / 2, 34);
        ctx.fillStyle = '#fff'; ctx.font = font(84); ctx.fillText(`${made}/${shots}`, W / 2, 108);
        ctx.fillStyle = '#fde047'; ctx.font = font(30); ctx.fillText(`${shots ? Math.round(made / shots * 100) : 0}%`, W / 2, 148);
      });
      mesh(g, new THREE.PlaneGeometry(1.4, 0.86), screenOf(stats), 5.6, 1.8, -1.33);
      const catcher = person({ ...TRACK, number: 30, club: 'CMPT201', seed: 2 }), ball = basketball(g);
      g.add(catcher.root);
      catcher.root.position.set(2.7, 0, -0.6);
      catcher.root.rotation.y = -2.2;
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
      };
    },

    ice(g) {
      const { solid, bit, G, mesh, person, pose, statue, color, std, texture } = ArenaKit;
      mat(g, 11, 0.1, 5.8, 8.6, '#7ea3b8');
      const x = 11, z = -1.6;
      solid(g, [bit(G.box(4.6, 0.7, 0.25), '#e5e7eb', [x, 0.35, z - 1.7]), bit(G.box(4.6, 0.7, 0.25), '#e5e7eb', [x, 0.35, z + 1.7]),
        bit(G.box(0.25, 0.7, 3.2), '#e5e7eb', [x - 2.2, 0.35, z]), bit(G.box(0.25, 0.7, 3.2), '#e5e7eb', [x + 2.2, 0.35, z]), bit(G.box(4.2, 0.08, 3.2), '#0e5f77', [x, 0.06, z]),
        bit(G.box(0.9, 0.16, 0.7), '#94a3b8', [x - 2.75, 0.08, z + 0.6]), bit(G.box(0.45, 0.34, 0.7), '#94a3b8', [x - 2.55, 0.17, z + 0.6]),
        ...[-0.3, 0.3].map(dz => bit(G.cyl(0.03, 0.03, 1), '#d1d5db', [x - 2.2, 1.1, z + 0.6 + dz]))], true, 0.3);
      const water = mesh(g, new THREE.PlaneGeometry(4.2, 3.2, 24, 18), new THREE.MeshStandardMaterial({ color: color('#38bdf8'), roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.68 }), x, 0.52, z);
      water.rotation.x = -Math.PI / 2;
      const ice = Array.from({ length: 16 }, (_, i) => mesh(g, G.box(0.2, 0.14, 0.2), std('#e0f7ff', 0.15, 0.1), x - 1.8 + (i * 1.37) % 3.6, 0.53, z - 1.3 + (i * 0.83) % 2.6));
      const soakers = [[-0.8, 4, '#0f172a'], [0.9, 2, '#7c2d12']].map(([dx, seed, shirt]) => {
        const man = person({ ...TRACK, shirt, number: '', club: '', seed });
        g.add(man.root);
        man.root.position.set(x + dx, -0.05, z + 0.2);
        return man;
      });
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
      // thermometer post, massage table, compression boots and a towel shelf
      const gear = [bit(G.cyl(0.05, 0.05, 1.8), '#64748b', [13.4, 0.9, -3.5]),
        bit(G.box(2.2, 0.14, 0.8), '#1d4ed8', [10, 0.8, 3]), ...[-0.9, 0.9].map(dx => bit(G.box(0.12, 0.75, 0.6), '#6b7280', [10 + dx, 0.38, 3])),
        bit(G.box(0.8, 0.2, 0.9), '#111827', [12.6, 0.5, 2.8]), bit(G.box(0.8, 1, 0.2), '#111827', [12.6, 0.95, 2.25], [-0.35, 0, 0]), bit(G.box(0.8, 0.4, 0.8), '#374151', [12.6, 0.2, 2.8]),
        bit(G.box(0.55, 0.3, 1.1), '#111827', [12.6, 0.45, 3.75]),
        bit(G.box(0.4, 1.5, 1.4), '#7c4a24', [13.55, 0.75, 0.9])];
      for (let i = 0; i < 9; i++) gear.push(bit(G.cyl(0.13, 0.13, 0.42, 10), i % 2 ? '#f8fafc' : '#fdba74', [13.33, 0.3 + Math.floor(i / 3) * 0.5, 0.45 + (i % 3) * 0.45], [0, 0, Math.PI / 2]));
      solid(g, gear, true);
      sign(g, '4 °C', 'COLD PLUNGE', 13.1, 2.2, -3.45, 1.9);
      const patient = person({ ...TRACK, shirt: '#334155', number: '', club: 'SFU', seed: 7 });
      g.add(patient.root);
      patient.root.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
      patient.root.position.set(10.95, 1.02, 3);
      statue(g, { shirt: '#0f766e', trim: '#f8fafc', pants: true, sleeves: true, seed: 1 }, { reach: 0.8, lean: 0.25 }, 9.5, 2.25, 0);
      const booted = person({ ...TRACK, number: 14, club: 'CMPT201', seed: 5 });
      booted.legs.forEach(l => solid(l.knee, [bit(G.cyl(0.1, 0.09, 0.45, 12), '#2563eb', [0, -0.2, 0])]));
      g.add(booted.root);
      booted.root.position.set(12.6, 0.06, 2.72);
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
        pose(patient, { nod: -0.1 });
        const squeeze = (Math.sin(t * 1.8) + 1) / 2;
        pose(booted, { sit: 1, lean: -0.3 });
        booted.legs.forEach((l, i) => { l.knee.rotation.x = 0.25; l.knee.scale.x = l.knee.scale.z = 1 + 0.18 * (i ? squeeze : 1 - squeeze); });
      };
    },

    film(g) {
      const { solid, bit, G, mesh, person, pose, statue, texture } = ArenaKit;
      mat(g, 11.2, -7.2, 5.4, 5.2, '#2a1a3f');
      const bits = [bit(G.box(5.5, 3.3, 0.18), '#111827', [11.2, 2.45, -9.82]), bit(G.box(0.18, 1.3, 4.2), '#3b2a55', [8.45, 0.65, -7.6]),
        bit(G.box(0.3, 3.4, 0.4), '#111827', [8.35, 1.7, -9.7]), bit(G.box(0.3, 3.4, 0.4), '#111827', [14.05, 1.7, -9.7]),
        bit(G.box(0.6, 0.3, 0.6), '#27272a', [11.2, 1.55, -4.75]), bit(G.cyl(0.05, 0.05, 1.4), '#52525b', [11.2, 0.7, -4.75]), bit(G.cyl(0.11, 0.11, 0.16), '#a5f3fc', [11.2, 1.55, -5.1], [Math.PI / 2, 0, 0])];
      const seats = [];
      [-7.3, -5.9].forEach(z => [9.5, 10.6, 11.7, 12.8].forEach(x => {
        bits.push(bit(G.box(0.75, 0.1, 0.65), '#7f1d1d', [x, 0.52, z]), bit(G.box(0.75, 0.7, 0.12), '#991b1b', [x, 0.92, z + 0.34]), bit(G.box(0.62, 0.45, 0.4), '#1f2937', [x, 0.24, z]));
        seats.push([x, z]);
      }));
      solid(g, bits, true);
      seats.forEach(([x, z], i) => { if (i !== 5) statue(g, { ...TRACK, shirt: i % 2 ? '#334155' : '#c2410c', number: '', club: 'SFU', seed: i + 3 }, { sit: 1, nod: (i % 3) * 0.06, lean: i % 4 ? 0 : 0.2 }, x, z - 0.05, Math.PI); });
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
      mesh(g, new THREE.PlaneGeometry(5.1, 2.87), screenOf(board), 11.2, 2.45, -9.71);
      const beam = mesh(g, new THREE.ConeGeometry(1.7, 4.6, 4, 1, true).rotateY(Math.PI / 4).rotateX(Math.PI / 2).scale(1.5, 0.85, 1),
        new THREE.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.07, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), 11.2, 1.9, -7.4);
      beam.raycast = () => {};
      sign(g, 'FILM ROOM', '', 11.2, 4.6, -9.8, 3);
      const coach = person({ ...STAFF, seed: 4 });
      solid(coach.arms[1].elbow, [bit(G.cyl(0.012, 0.012, 0.9), '#f8fafc', [0, -0.75, 0])]);
      g.add(coach.root);
      coach.root.position.set(8.95, 0, -8.6);
      coach.root.rotation.y = 0.9;
      let drawn = -1;
      return t => {
        pose(coach, {});
        coach.arms[1].shoulder.rotation.set(-1.6 + Math.sin(t * 1.3) * 0.25, 0, 0.3);
        coach.arms[1].elbow.rotation.x = -0.2;
        if (Math.abs(t - drawn) > 0.08) { drawn = t; board.userData.redraw(t); }
      };
    },

    court2(g) {
      const { solid, bit, G, mesh, person, pose, statue, basketball, texture, lit } = ArenaKit;
      mat(g, 20.7, 0, 13.4, 20, '#242833', 0.002);
      court(g, 20.6, 0.6, true);
      hoop(g, 24.4, 0.6, -1);
      const stand = [];
      for (let r = 0; r < 3; r++) stand.push(bit(G.box(9, 0.35 + r * 0.35, 0.75), r % 2 ? '#64748b' : '#94a3b8', [20.5, (0.35 + r * 0.35) / 2, -7 - r * 0.75]));
      stand.push(bit(G.box(3.6, 1.6, 0.14), '#0b0f19', [20.5, 3.4, -9.85]));
      solid(g, stand, true);
      for (let i = 0; i < 9; i++) if (i % 4 !== 2) statue(g, { ...TRACK, shirt: ['#1d4ed8', '#f8fafc', '#c2410c'][i % 3], number: '', club: 'SFU', seed: i + 1 }, { sit: 1, up: i % 5 ? 0 : 1 }, 16.7 + i * 0.95, -7 - (i % 3) * 0.75, 0, (i % 3) * 0.35);
      const score = texture(384, 160, (ctx, W, H, a = 0, b = 0) => {
        ctx.fillStyle = '#060a16'; ctx.fillRect(0, 0, W, H); ctx.textAlign = 'center';
        ctx.fillStyle = '#fdba74'; ctx.font = font(34); ctx.fillText('COURT 2 · SCRIMMAGE', W / 2, 38);
        ctx.fillStyle = '#fff'; ctx.font = font(92); ctx.fillText(`${a}  –  ${b}`, W / 2, 130);
      });
      mesh(g, new THREE.PlaneGeometry(3.4, 1.42), screenOf(score), 20.5, 3.4, -9.76);
      for (const x of [16, 25]) mesh(g, G.box(2.9, 1.9, 0.05), lit('#bfe0ff'), x, 3.6, -9.93);
      // two against two, with a referee
      const SPOTS = [[18.2, -2.4], [18.6, 3.6], [20.8, 0.2], [21.6, 2.6]];
      const players = SPOTS.map((_, i) => {
        const man = person({ ...TRACK, shirt: i < 2 ? '#c2410c' : '#f8fafc', trim: i < 2 ? '#f8fafc' : '#1d4ed8', number: [11, 24, 3, 15][i], club: 'CMPT201', seed: i * 2 + 1 });
        g.add(man.root);
        return man;
      });
      const referee = person({ shirt: '#d4d4d8', trim: '#111827', shorts: '#111827', sleeves: true, shoes: '#111827', number: '', club: '| | |', seed: 3 });
      g.add(referee.root);
      const ball = basketball(g);
      let shown = -1;
      const where = (i, t) => [SPOTS[i][0] + Math.sin(t * 0.9 + i * 1.7) * 1.3, SPOTS[i][1] + Math.cos(t * 0.7 + i * 2.3) * 1.2];
      return t => {
        const play = Math.floor(t / 4), p = t % 4, shooter = play % 2;
        const spots = players.map((man, i) => {
          const [x, z] = where(i, t), [nx, nz] = where(i, t + 0.1);
          man.root.position.set(x, 0, z);
          man.root.rotation.y = i === shooter && p > 2.4 ? Math.PI / 2 : Math.atan2(nx - x, nz - z);
          const shooting = i === shooter && p > 2.4 && p < 3.2;
          pose(man, shooting ? { up: 1, lift: Math.sin((p - 2.4) / 0.8 * Math.PI) * 0.45 } : { stride: 0.55, phase: t * 8 + i, crouch: i >= 2 ? 0.45 : 0.15, wide: i >= 2 ? 0.5 : 0 });
          return [x, z];
        });
        const hand = (i, y) => [spots[i][0] + 0.3, y, spots[i][1]];
        const bounce = () => 0.15 + Math.abs(Math.sin(t * 6)) * 0.85;
        let at;
        if (p < 1.2) at = hand(1 - shooter, bounce());
        else if (p < 1.8) at = arc(hand(1 - shooter, 1.2), hand(shooter, 1.3), (p - 1.2) / 0.6, 0.4);
        else if (p < 2.6) at = hand(shooter, p < 2.4 ? bounce() : 2.4);
        else if (p < 3.4) at = arc([spots[shooter][0] + 0.3, 2.5, spots[shooter][1]], [24.4, 3.1, 0.6], (p - 2.6) / 0.8, 1.7);
        else at = arc([24.4, 3.1, 0.6], [23.6, 0.15, 1.2], (p - 3.4) / 0.6, 0);
        ball.position.set(...at);
        referee.root.position.set(17 + Math.sin(t * 0.5) * 1.4, 0, 5.2);
        referee.root.rotation.y = Math.PI - 0.5;
        pose(referee, { up: p > 3.4 ? 1 : 0 });
        const made = Math.floor((t + 0.6) / 4);
        if (made !== shown) { shown = made; score.userData.redraw(12 + (Math.ceil(made / 2) % 40) * 2, 10 + (Math.floor(made / 2) % 40) * 2); }
      };
    },

    lab(g) {
      const { solid, bit, G, mesh, person, pose, lit, texture } = ArenaKit;
      mat(g, 6.8, 7.3, 13.6, 4.8, '#12324a');
      const CAMS = [[0.4, 5.3], [0.4, 9.3], [8, 5.3], [8, 9.3], [13.4, 5.3]];
      const gear = [], screens = [];
      const runners = [1.6, 3.9].map((x, i) => {
        gear.push(bit(G.box(1.1, 0.22, 2.3), '#111827', [x, 0.11, 7]), bit(G.box(0.8, 0.03, 1.9), '#374151', [x, 0.235, 7.1]),
          ...[-0.5, 0.5].map(dx => bit(G.box(0.08, 1.25, 0.08), '#9ca3af', [x + dx, 0.8, 5.95])), bit(G.box(1.1, 0.4, 0.12), '#1f2937', [x, 1.5, 5.9]),
          ...[-0.5, 0.5].map(dx => bit(G.box(0.06, 0.06, 0.8), '#9ca3af', [x + dx, 1.25, 6.3])));
        screens.push([x, 1.52, 5.97]);
        const runner = person({ ...TRACK, shirt: '#111827', trim: '#22d3ee', number: '', club: 'SFU', seed: i + 6 });
        // glowing markers on the joints for motion capture
        [runner.head, ...runner.arms.map(a => a.elbow), ...runner.legs.map(l => l.knee)].forEach((joint, n) => { mesh(joint, G.ball(0.04, 8, 6), lit('#67e8f9'), 0, n ? 0 : 0.33, n ? 0.06 : 0); });
        g.add(runner.root);
        runner.root.position.set(x, 0.25, 7.2);
        runner.root.rotation.y = Math.PI;
        return runner;
      });
      // force plate, camera tripods, a desk for the scientists and the data screen
      gear.push(bit(G.box(1.5, 0.1, 1.5), '#475569', [6.6, 0.05, 7]), bit(G.box(1.3, 0.02, 1.3), '#0ea5e9', [6.6, 0.11, 7]));
      CAMS.forEach(([x, z]) => gear.push(bit(G.cyl(0.04, 0.04, 2.1), '#52525b', [x, 1.05, z]),
        ...[0, 2.1, 4.2].map(a => bit(G.cyl(0.025, 0.025, 0.8), '#52525b', [x + Math.sin(a) * 0.2, 0.35, z + Math.cos(a) * 0.2], [Math.cos(a) * -0.55, 0, Math.sin(a) * 0.55])),
        bit(G.box(0.36, 0.26, 0.3), '#18181b', [x, 2.2, z])));
      gear.push(bit(G.box(2.6, 0.08, 0.9), '#e2e8f0', [11.6, 0.82, 7.6]), ...[-1.2, 1.2].map(dx => bit(G.box(0.1, 0.8, 0.8), '#64748b', [11.6 + dx, 0.4, 7.6])),
        ...[-0.6, 0.6].flatMap(dx => [bit(G.box(0.8, 0.5, 0.06), '#0b0f19', [11.6 + dx, 1.3, 7.4]), bit(G.box(0.1, 0.2, 0.1), '#52525b', [11.6 + dx, 0.95, 7.4])]),
        bit(G.cyl(0.06, 0.06, 0.7), '#374151', [9.6, 0.35, 5.6]), bit(G.box(0.8, 0.08, 0.5), '#374151', [9.6, 0.04, 5.6]), bit(G.box(3, 1.85, 0.14), '#0b0f19', [9.6, 1.55, 5.6]));
      solid(g, gear, true);
      screens.forEach(([x, y, z]) => { mesh(g, new THREE.PlaneGeometry(0.8, 0.26), lit('#38bdf8'), x, y, z); });
      CAMS.forEach(([x, z]) => { mesh(g, G.ball(0.05, 8, 6), lit('#ef4444'), x, 2.2, z + 0.17); });
      [-0.6, 0.6].forEach(dx => { mesh(g, new THREE.PlaneGeometry(0.72, 0.42), lit(dx < 0 ? '#1d4ed8' : '#0f766e'), 11.6 + dx, 1.3, 7.44); });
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
      mesh(g, new THREE.PlaneGeometry(2.8, 1.68), screenOf(data), 9.6, 1.55, 5.68);
      const jumper = person({ ...TRACK, number: 45, club: 'CMPT201', seed: 0, height: 1.05 });
      const scientist = person({ shirt: '#f8fafc', trim: '#0ea5e9', pants: true, sleeves: true, shoes: '#18181b', number: '', club: 'LAB', seed: 5 });
      solid(scientist.arms[0].elbow, [bit(G.box(0.3, 0.22, 0.03), '#111827', [0, -0.34, 0.07])]);
      g.add(jumper.root, scientist.root);
      jumper.root.position.set(6.6, 0.1, 7);
      scientist.root.position.set(5.2, 0, 8.7);
      scientist.root.rotation.y = 2.4;
      let drawn = -1;
      return t => {
        runners.forEach((runner, i) => pose(runner, { stride: 0.8, phase: t * (8 + i) + i * 2, lean: 0.06 }));
        const p = t % 2.6, air = p > 0.7 && p < 1.5 ? Math.sin((p - 0.7) / 0.8 * Math.PI) : 0;
        pose(jumper, { crouch: p < 0.7 ? Math.sin(p / 0.7 * Math.PI) * 1.1 : p > 1.5 && p < 1.9 ? 0.6 : 0, up: air, lift: air * 0.85 });
        pose(scientist, { reach: 0.45, nod: Math.sin(t * 1.1) * 0.1 });
        if (Math.abs(t - drawn) > 0.09) { drawn = t; data.userData.redraw(t); }
      };
    },
  };

  // Where each part will go: [centre x, centre z, width, depth]. Drawn as a dashed plot until you build it.
  const PLOTS = { weights: [4.4, -7, 7.4, 4.8], machine: [2.4, -2.5, 5.6, 3.6], ice: [11.1, 0.1, 5.4, 8.4], film: [11.2, -7.2, 5.2, 5], lab: [6.8, 7.3, 13.4, 4.6] };
  function plot(group, [x, z, w, d]) {
    const map = ArenaKit.texture(Math.round(w * 48), Math.round(d * 48), (ctx, W, H) => {
      ctx.fillStyle = 'rgba(251,146,60,.07)'; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(251,146,60,.75)'; ctx.lineWidth = 6; ctx.setLineDash([22, 16]); ctx.strokeRect(8, 8, W - 16, H - 16);
      ctx.setLineDash([]); ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(W / 2 - 26, H / 2); ctx.lineTo(W / 2 + 26, H / 2); ctx.moveTo(W / 2, H / 2 - 26); ctx.lineTo(W / 2, H / 2 + 26); ctx.stroke();
    });
    const m = ArenaKit.mesh(group, new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }), x, 0.02, z);
    m.rotation.x = -Math.PI / 2;
  }

  function build(group, owned, registry) {
    room(group, owned.has('court2'));
    Object.entries(PLOTS).forEach(([id, spot]) => {
      if (owned.has(id)) return;
      const g = new THREE.Group();
      g.userData.zone = `part:${id}`;    // tapping the empty plot previews the part
      group.add(g);
      plot(g, spot);
    });
    const ticks = [base(group)];
    Object.entries(PARTS).forEach(([id, make]) => {
      if (!owned.has(id)) return;
      const g = new THREE.Group();
      g.userData.zone = `part:${id}`;
      group.add(g);
      (registry[id] ||= []).push(g);
      ticks.push(make(g));
    });
    return { update: t => ticks.forEach(tick => tick(t)) };
  }

  return { build };
})();
