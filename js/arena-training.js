// FULL COURT — the training facility, a room of its own. Each level fills in another corner of it.

const ArenaTraining = (() => {
  const arc = (a, b, k, peak) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + peak * 4 * k * (1 - k), a[2] + (b[2] - a[2]) * k];
  const TRACK = { shirt: '#c2410c', trim: '#f8fafc', shorts: '#111827', shoes: '#111827' };

  function room(group) {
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
    // half court
    const wood = ArenaKit.once('half court', () => texture(768, 768, (ctx, W, H) => {
      for (let y = 0; y < H; y += 12) { const tone = ((y * 7919) % 97) / 97; ctx.fillStyle = `rgb(${198 + tone * 30}, ${142 + tone * 28}, ${84 + tone * 22})`; ctx.fillRect(0, y, W, 12); ctx.fillStyle = 'rgba(80,44,16,.3)'; ctx.fillRect((y * 53) % W, y, 2, 12); }
      ctx.strokeStyle = '#fbf7ee'; ctx.lineWidth = 8; ctx.strokeRect(6, 6, W - 12, H - 12);
      ctx.fillStyle = 'rgba(178,58,22,.85)'; ctx.fillRect(0, H * 0.34, W * 0.5, H * 0.32); ctx.strokeRect(0, H * 0.34, W * 0.5, H * 0.32);
      ctx.beginPath(); ctx.arc(W * 0.5, H / 2, H * 0.16, -Math.PI / 2, Math.PI / 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(W * 0.14, H / 2, H * 0.42, -Math.PI / 2, Math.PI / 2); ctx.stroke();
    }));
    const court = mesh(group, new THREE.PlaneGeometry(11, 11), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.3 }), -7.6, 0.012, 0.6);
    court.rotation.x = -Math.PI / 2;
    court.receiveShadow = true;

    // back and left walls with windows, a mirror and the club sign
    const bits = [bit(G.box(28, 5.6, 0.3), '#d5d8de', [0, 2.8, -10.1]), bit(G.box(28, 1.4, 0.05), '#1d2a6b', [0, 0.7, -9.92]),
      bit(G.box(28, 0.14, 0.06), '#ea580c', [0, 1.46, -9.91]), bit(G.box(0.3, 3.2, 20), '#c3c7cf', [-14.1, 1.6, 0])];
    for (let x = -12; x <= 12; x += 4) bits.push(bit(G.box(0.35, 5.6, 0.2), '#475569', [x + 2, 2.8, -9.85]));
    solid(group, bits, false, 0.9);
    for (const x of [-12, -8, 8, 12]) mesh(group, G.box(2.9, 1.9, 0.05), lit('#bfe0ff'), x, 3.6, -9.93);
    mesh(group, G.box(7.4, 2.3, 0.05), std('#8ea3b8', 0.08, 0.95), 4, 2.4, -9.9);
    const sign = texture(512, 160, (ctx, W, H) => {
      ctx.fillStyle = '#0b1228'; ctx.fillRect(0, 0, W, H); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fb923c'; ctx.font = "bold 74px 'Bebas Neue', Impact, sans-serif"; ctx.fillText('CMPT201 PERFORMANCE', W / 2, H * 0.4, W - 24);
      ctx.fillStyle = '#fff'; ctx.font = "bold 40px 'Bebas Neue', Impact, sans-serif"; ctx.fillText('PUT IN THE REPS', W / 2, H * 0.78);
    });
    mesh(group, new THREE.PlaneGeometry(6, 1.9), new THREE.MeshBasicMaterial({ map: sign, toneMapped: false }), -3.6, 3.7, -9.9);
  }

  function hoop(group, x, z) {
    const { solid, bit, G, mesh, std, lit } = ArenaKit;
    solid(group, [bit(G.box(0.9, 0.35, 0.9), '#1d2a6b', [x - 1.1, 0.18, z]), bit(G.cyl(0.1, 0.1, 3.4), '#374151', [x - 1.1, 1.7, z]),
      bit(G.box(0.8, 0.12, 0.12), '#374151', [x - 0.7, 3.3, z]), bit(G.box(0.07, 1.05, 1.8), '#f8fafc', [x - 0.3, 3.45, z]),
      bit(G.box(0.02, 0.45, 0.6), '#c2410c', [x - 0.255, 3.3, z]), bit(G.box(0.02, 0.35, 0.5), '#f8fafc', [x - 0.25, 3.3, z])], true);
    mesh(group, new THREE.TorusGeometry(0.23, 0.018, 8, 28), std('#ff5a0a', 0.35, 0.6), x, 3.05, z).rotation.x = Math.PI / 2;
    mesh(group, new THREE.CylinderGeometry(0.22, 0.14, 0.42, 14, 3, true), new THREE.MeshBasicMaterial({ color: '#ffffff', wireframe: true }), x, 2.83, z);
  }

  // Each builder adds one level and returns the things that move.
  const LEVELS = [
    g => {   // level 0: a practice shooter and a rebounder
      const { person, pose, basketball } = ArenaKit;
      hoop(g, -11.4, 0.6);
      const shooter = person({ ...TRACK, number: 7, club: 'CMPT201', seed: 4 }), helper = person({ ...TRACK, shirt: '#334155', number: 12, club: 'CMPT201', seed: 1 });
      g.add(shooter.root, helper.root);
      shooter.root.position.set(-6.4, 0, 0.6); shooter.root.rotation.y = -Math.PI / 2;
      helper.root.position.set(-10.6, 0, 2.1); helper.root.rotation.y = Math.PI * 0.8;
      const ball = basketball(g);
      return [t => {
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
      }];
    },
    g => {   // level 1: ball racks and a dribbling course
      const { solid, bit, G, person, pose, basketball, mesh, std } = ArenaKit;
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
      const dribbler = person({ ...TRACK, number: 23, club: 'CMPT201', seed: 3 }), ball = basketball(g);
      g.add(dribbler.root);
      return [t => {
        const a = t * 0.75, x = -7.85 + Math.sin(a) * 4.2, z = 7.4 + Math.sin(a * 2.7) * 0.8, dir = Math.sign(Math.cos(a)) || 1;
        const bounce = Math.abs(Math.sin(t * 6));
        dribbler.root.position.set(x, 0, z);
        dribbler.root.rotation.y = dir * Math.PI / 2;
        pose(dribbler, { stride: 0.55, phase: t * 8, crouch: 0.35, dribble: bounce });
        ball.position.set(x + dir * 0.3, 0.12 + (1 - bounce) * 0.8, z - dir * 0.4);
      }];
    },
    g => {   // level 2: weight room — squat rack, bench press, dumbbells
      const { solid, bit, G, person, pose } = ArenaKit;
      const plate = (x, y, z) => [bit(G.cyl(0.34, 0.34, 0.09, 24), '#111827', [x, y, z], [0, 0, Math.PI / 2])];
      const barbell = () => {
        const bar = new THREE.Group();
        solid(bar, [bit(G.cyl(0.025, 0.025, 2.1), '#d1d5db', [0, 0, 0], [0, 0, Math.PI / 2]), ...[-0.92, -0.82, 0.82, 0.92].flatMap(x => plate(x, 0, 0))], true);
        g.add(bar);
        return bar;
      };
      const frame = [];
      [-0.75, 0.75].forEach(dx => [-0.6, 0.6].forEach(dz => frame.push(bit(G.box(0.09, 2.6, 0.09), '#b91c1c', [3 + dx, 1.3, -6 + dz]))));
      [-0.6, 0.6].forEach(dz => frame.push(bit(G.box(1.6, 0.08, 0.08), '#b91c1c', [3, 2.6, -6 + dz])));
      frame.push(bit(G.box(2.2, 0.06, 2), '#6b4a2b', [3, 0.03, -6]), bit(G.box(0.45, 0.16, 1.3), '#111827', [7, 0.52, -6]),
        bit(G.box(0.3, 0.45, 0.2), '#374151', [7, 0.23, -6.5]), bit(G.box(0.3, 0.45, 0.2), '#374151', [7, 0.23, -5.5]),
        ...[-0.55, 0.55].map(dx => bit(G.box(0.08, 1.25, 0.08), '#9ca3af', [7 + dx, 0.63, -6.5])));
      for (let i = 0; i < 6; i++) {
        const x = 9.4 + i * 0.6;
        frame.push(bit(G.cyl(0.04, 0.04, 0.5), '#9ca3af', [x, 0.95, -8.9], [Math.PI / 2, 0, 0]),
          ...[-0.24, 0.24].map(dz => bit(G.cyl(0.13 + i * 0.012, 0.13 + i * 0.012, 0.14, 16), '#1f2937', [x, 0.95, -8.9 + dz], [Math.PI / 2, 0, 0])));
      }
      frame.push(bit(G.box(3.9, 0.08, 0.7), '#4b5563', [10.9, 0.75, -8.9]), bit(G.box(0.08, 0.75, 0.6), '#4b5563', [9.1, 0.38, -8.9]), bit(G.box(0.08, 0.75, 0.6), '#4b5563', [12.7, 0.38, -8.9]));
      solid(g, frame, true, 0.45);
      const squatter = person({ ...TRACK, shirt: '#111827', trim: '#ea580c', number: '', club: 'SFU', seed: 0, height: 1.04 });
      const presser = person({ ...TRACK, shirt: '#475569', number: '', club: 'SFU', seed: 5 });
      g.add(squatter.root, presser.root);
      squatter.root.position.set(3, 0.06, -6);
      const bar = barbell(), press = barbell();
      presser.root.rotation.x = -Math.PI / 2;       // lying on the bench
      presser.root.position.set(7, 0.75, -5.05);
      return [t => {
        const down = (Math.sin(t * 2) + 1) / 2;
        pose(squatter, { crouch: down * 1.5, wide: 0.5 });
        squatter.body.position.y = -down * 0.34;
        squatter.arms.forEach(a => { a.shoulder.rotation.x = 0.35; a.elbow.rotation.x = -2.5; });
        bar.position.set(3, 1.6 - down * 0.4, -6.08 + down * 0.1);
        const push = (Math.sin(t * 2.4 + 2) + 1) / 2;
        pose(presser, { sit: 0 });
        presser.legs.forEach(l => { l.hip.rotation.x = -0.35; l.knee.rotation.x = 1.5; });
        presser.arms.forEach(a => { a.shoulder.rotation.set(-1.55, 0, 0); a.elbow.rotation.x = -(1 - push) * 1.6; a.shoulder.rotation.x = -1.55 + (1 - push) * 0.8; });
        press.position.set(7, 1.05 + push * 0.36, -6.25);
      }];
    },
    g => {   // level 3: shooting machine feeding a second basket
      const { solid, bit, G, mesh, person, pose, basketball } = ArenaKit;
      hoop(g, 0.4, -3.2);
      solid(g, [bit(G.box(1.2, 0.45, 1.2), '#c2410c', [4.6, 0.23, -3.2]), bit(G.cyl(0.12, 0.12, 1.8), '#374151', [4.6, 1.3, -3.2]),
        bit(G.box(0.45, 0.35, 0.4), '#111827', [4.5, 2.2, -3.2]), bit(G.cyl(0.14, 0.14, 0.35), '#111827', [4.25, 2.3, -3.2], [0, 0, Math.PI / 2])], true);
      mesh(g, new THREE.CylinderGeometry(1.5, 0.35, 1.6, 20, 4, true), new THREE.MeshBasicMaterial({ color: '#cbd5e1', wireframe: true }), 4.6, 3.6, -3.2);
      const catcher = person({ ...TRACK, number: 30, club: 'CMPT201', seed: 2 }), ball = basketball(g);
      g.add(catcher.root);
      catcher.root.position.set(2.7, 0, -0.6);
      catcher.root.rotation.y = -2.2;
      return [t => {
        const p = t % 2.6;
        pose(catcher, { crouch: p < 0.9 ? 0.4 : 0.1, reach: p < 0.9 ? 1 : 0, up: p > 0.9 && p < 1.9 ? 1 : 0, lift: p > 1 && p < 1.6 ? Math.sin((p - 1) / 0.6 * Math.PI) * 0.3 : 0 });
        let at;
        if (p < 0.8) at = arc([4.2, 2.3, -3.2], [2.5, 1.5, -0.8], p / 0.8, 0.5);
        else if (p < 1.2) at = [2.45, 1.5 + (p - 0.8) * 2.4, -0.85];
        else if (p < 2.1) at = arc([2.4, 2.46, -0.9], [0.4, 3.1, -3.2], (p - 1.2) / 0.9, 1.6);
        else at = arc([0.4, 3.1, -3.2], [0.5, 0.15, -2.6], (p - 2.1) / 0.5, 0);
        ball.position.set(...at);
      }];
    },
    g => {   // level 4: treadmills and bikes
      const { solid, bit, G, person, pose, lit, mesh } = ArenaKit;
      return [2.2, 4.4, 6.6].map((x, i) => {
        solid(g, [bit(G.box(1.1, 0.22, 2.3), '#111827', [x, 0.11, 4]), bit(G.box(0.8, 0.03, 1.9), '#374151', [x, 0.235, 4.1]),
          ...[-0.5, 0.5].map(dx => bit(G.box(0.08, 1.25, 0.08), '#9ca3af', [x + dx, 0.8, 2.95])), bit(G.box(1.1, 0.4, 0.12), '#1f2937', [x, 1.5, 2.9]),
          ...[-0.5, 0.5].map(dx => bit(G.box(0.06, 0.06, 0.8), '#9ca3af', [x + dx, 1.25, 3.3]))], true);
        mesh(g, new THREE.PlaneGeometry(0.8, 0.26), lit('#38bdf8'), x, 1.52, 2.97);
        const runner = person({ ...TRACK, shirt: ['#c2410c', '#1d4ed8', '#0f766e'][i], number: '', club: 'SFU', seed: i + 6 });
        g.add(runner.root);
        runner.root.position.set(x, 0.25, 4.2);
        runner.root.rotation.y = Math.PI;
        return t => pose(runner, { stride: 0.8, phase: t * (8 + i) + i * 2, lean: 0.06 });
      });
    },
    g => {   // level 5: cold pool, physio table and a heart-rate wall
      const { solid, bit, G, mesh, person, pose, statue, texture, color } = ArenaKit;
      const tub = [bit(G.box(4.6, 0.7, 0.25), '#e5e7eb', [10.6, 0.35, 2.4]), bit(G.box(4.6, 0.7, 0.25), '#e5e7eb', [10.6, 0.35, 5.8]),
        bit(G.box(0.25, 0.7, 3.2), '#e5e7eb', [8.4, 0.35, 4.1]), bit(G.box(0.25, 0.7, 3.2), '#e5e7eb', [12.8, 0.35, 4.1]), bit(G.box(4.2, 0.08, 3.2), '#0e5f77', [10.6, 0.06, 4.1])];
      solid(g, tub, true, 0.3);
      const water = mesh(g, new THREE.PlaneGeometry(4.2, 3.2, 24, 18), new THREE.MeshStandardMaterial({ color: color('#38bdf8'), roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.68 }), 10.6, 0.52, 4.1);
      water.rotation.x = -Math.PI / 2;
      const soaking = person({ ...TRACK, shirt: '#0f172a', number: '', club: '', seed: 4 });
      g.add(soaking.root);
      soaking.root.position.set(10.2, -0.05, 4.3);
      solid(g, [bit(G.box(2.2, 0.14, 0.8), '#1d4ed8', [9.6, 0.8, -1.6]), ...[-0.9, 0.9].map(x => bit(G.box(0.12, 0.75, 0.6), '#6b7280', [9.6 + x, 0.38, -1.6]))], true);
      statue(g, { shirt: '#0f766e', trim: '#f8fafc', pants: true, sleeves: true, seed: 1 }, { reach: 0.8, lean: 0.25 }, 9.6, -2.5, 0);
      const screen = texture(512, 256, (ctx, W, H, t = 0) => {
        ctx.fillStyle = '#04120d'; ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = '#12352a'; ctx.lineWidth = 2;
        for (let x = 0; x < W; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
        ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 5; ctx.beginPath();
        for (let x = 0; x <= W; x += 6) {
          const p = ((x + t * 190) % 180) / 180, y = H * 0.62 - (p > 0.42 && p < 0.49 ? H * 0.36 : p >= 0.49 && p < 0.56 ? -H * 0.18 : 0);
          x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
        ctx.fillStyle = '#d1fae5'; ctx.font = "bold 42px 'Bebas Neue', Impact, sans-serif"; ctx.fillText(`HEART RATE ${152 + Math.round(Math.sin(t) * 6)}`, 20, 46);
      });
      solid(g, [bit(G.box(3.9, 2.1, 0.15), '#0b0f19', [10.6, 3.1, -9.85])]);
      mesh(g, new THREE.PlaneGeometry(3.7, 1.85), new THREE.MeshBasicMaterial({ map: screen, toneMapped: false }), 10.6, 3.1, -9.76);
      const points = water.geometry.attributes.position;
      let drawn = 0;
      return [t => {
        for (let i = 0; i < points.count; i++) points.setZ(i, Math.sin(points.getX(i) * 3 + t * 2.2) * 0.018 + Math.cos(points.getY(i) * 4 + t * 1.7) * 0.014);
        points.needsUpdate = true;
        water.geometry.computeVertexNormals();
        pose(soaking, { sit: 1, wide: 0.7, nod: Math.sin(t * 0.5) * 0.1 });
        if (t - drawn > 0.1 || t < drawn) { drawn = t; screen.userData.redraw(t); }
      }];
    },
  ];

  function build(group, level) {
    room(group);
    const ticks = LEVELS.slice(0, level + 1).flatMap(make => make(group));
    return { update: t => ticks.forEach(tick => tick(t)) };
  }

  return { build };
})();
