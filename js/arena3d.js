// FULL COURT — your home arena, a small 3D scene on the Upgrades tab that grows with each upgrade.
// Looks only: nothing here changes ratings, coins or odds. Uses the three.js loader from lab3d.js.

const Arena = (() => {
  const CAMERA = { fov: 35, radius: 29, elevation: 0.62, turn: 1.1, target: [1.2, 0.2, -1.6] };
  let renderer, scene, camera, content, host, resizer, frame = null;
  let azimuth = -0.22, drag = null, pick = null, drops = [], seen = null;
  const mats = new Map();
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let ticks = [], info = {}, tour = null, lastFrame = 0, onScreen = true, watcher = null, big = false;
  // Anything that moves registers here; seconds since the page opened are passed in.
  const animate = (group, fn) => (group.userData.ticks || (group.userData.ticks = [])).push(fn);

  const mat = color => {
    if (!mats.has(color)) mats.set(color, new THREE.MeshLambertMaterial({ color }));
    return mats.get(color);
  };

  // ── Shapes (y is the bottom of the shape) ────────────────────────
  function add(group, geometry, material, x, y, z) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  }
  const box  = (g, w, h, d, color, x, y, z) => add(g, new THREE.BoxGeometry(w, h, d), mat(color), x, y + h / 2, z);
  const pole = (g, r, h, color, x, y, z)    => add(g, new THREE.CylinderGeometry(r, r, h, 12), mat(color), x, y + h / 2, z);
  const ball = (g, r, color, x, y, z)       => add(g, new THREE.SphereGeometry(r, 16, 12), mat(color), x, y + r, z);
  const ring = (g, r, tube, color, x, y, z) => add(g, new THREE.TorusGeometry(r, tube, 8, 28), mat(color), x, y, z);

  function person(g, x, z, shirt, h = 1) {
    [-0.2, 0.2].forEach(dx => box(g, 0.28, 0.8 * h, 0.32, '#2b2f3a', x + dx, 0, z));
    box(g, 0.82, 0.95 * h, 0.46, shirt, x, 0.8 * h, z);
    [-0.52, 0.52].forEach(dx => box(g, 0.2, 0.8 * h, 0.22, shirt, x + dx, 0.9 * h, z));
    ball(g, 0.34, '#c98e62', x, 1.78 * h, z);
    box(g, 0.5, 0.12, 0.54, '#1f2937', x, 2.38 * h, z);   // cap
  }

  function hoop(g, x, z, facing) {   // facing: 1 faces +x, -1 faces -x
    pole(g, 0.14, 3.1, '#4b5563', x, 0, z);
    box(g, 0.14, 1.15, 1.8, '#f8fafc', x + facing * 0.2, 2.55, z);
    box(g, 0.04, 0.42, 0.66, '#c2410c', x + facing * 0.29, 2.82, z);
    ring(g, 0.4, 0.06, '#ea580c', x + facing * 0.68, 2.86, z).rotation.x = Math.PI / 2;
  }

  function banner(g, text, w, h, x, y, z) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = Math.round(512 * h / w);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#111827'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#fb923c'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `${Math.round(c.height * 0.62)}px 'Bebas Neue', sans-serif`;
    ctx.fillText(text, c.width / 2, c.height / 2 + 4);
    const screen = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) });
    add(g, new THREE.PlaneGeometry(w, h), screen, x, y, z);
  }

  // A tier of seats with fans, running along x, centred on (x, z).
  function stand(g, x, z, width, row) {
    const top = 0.45 + row * 0.65, colors = ['#c2410c', '#1d4ed8', '#0f766e', '#a16207', '#7e22ce'];
    box(g, width, top, 1.05, row % 2 ? '#8b93a3' : '#9ca3af', x, 0, z);
    for (let i = 0, n = Math.floor(width / 1.15); i < n; i++) {
      const sx = x - width / 2 + (i + 0.5) * (width / n);
      box(g, 0.5, 0.45, 0.35, colors[(i + row * 2) % colors.length], sx, top, z);
      ball(g, 0.2, '#c98e62', sx, top + 0.45, z);
    }
  }

  // A flat panel drawn on a canvas that can be repainted while the arena is open.
  function screenPanel(g, w, h, x, y, z, paint) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = Math.round(512 * h / w);
    const ctx = c.getContext('2d'), texture = new THREE.CanvasTexture(c);
    const show = t => { paint(ctx, c.width, c.height, t); texture.needsUpdate = true; };
    show(0);
    add(g, new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture }), x, y, z);
    return show;
  }
  const words = (ctx, W, H, lines) => {
    ctx.fillStyle = '#0b1020'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    lines.forEach(([text, size, color, y]) => {
      ctx.fillStyle = color; ctx.font = `${Math.round(H * size)}px 'Bebas Neue', sans-serif`; ctx.fillText(text, W / 2, H * y);
    });
  };
  const glow = (g, geometry, color, x, y, z, opacity = 1) =>
    add(g, geometry, new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity === 1, side: THREE.DoubleSide }), x, y, z);

  function wave(g, fans, height) {   // fans jump one after another along x
    const list = fans.map(mesh => ({ mesh, y: mesh.position.y, phase: mesh.position.x * 0.7 + mesh.position.z * 0.9 }));
    animate(g, t => list.forEach(f => { f.mesh.position.y = f.y + Math.max(0, Math.sin(t * 5 - f.phase)) * height; }));
  }

  function benchFans(g, x, z, count, gap) {
    const colors = ['#c2410c', '#1d4ed8', '#0f766e', '#a16207', '#7e22ce'], fans = [];
    for (let i = 0; i < count; i++) {
      const fx = x + (i - (count - 1) / 2) * gap;
      const body = box(g, 0.5, 0.55, 0.36, colors[(i + Math.round(Math.abs(x))) % colors.length], fx, 0.52, z);
      fans.push(body, ball(g, 0.24, '#c98e62', fx, 1.07, z));
    }
    wave(g, fans, 0.3);
  }

  function bouncingFans(g, row, x, z, width) {   // a stand whose crowd jumps in a wave
    const section = new THREE.Group();
    stand(section, x, z, width, row);
    g.add(section);
    wave(g, section.children.slice(1), 0.28);
  }

  function scoreboard(g, x, y, z) {
    box(g, 4.5, 2.1, 0.2, '#111827', x, y, z);
    const show = screenPanel(g, 4.2, 1.8, x, y + 1.05, z + 0.12, (ctx, W, H, t) => {
      const season = Math.floor(t / 3) % 2;
      words(ctx, W, H, [[season ? 'SEASON' : 'YOUR FIVE', 0.24, '#fdba74', 0.22],
        [season ? info.record || '0 - 0' : String(info.ovr || ''), 0.62, '#ffffff', 0.66]]);
    });
    animate(g, show);
  }

  // The gym you start with. It steps back as the stands grow, so nothing runs into it.
  function gym(g, level) {
    const z = [-7.25, -9.9, -10.2, -12.4, -12.4, -12.4][level], w = level < 3 ? 18.6 : 22;
    box(g, w, 4.2, 0.25, '#475569', 0, 0, z);
    box(g, w, 0.45, 0.05, '#c2410c', 0, 0.9, z + 0.14);
    box(g, w + 0.2, 0.18, 0.35, '#cbd5e1', 0, 4.2, z);
    for (let x = -w / 2 + 1.4; x < w / 2 - 1; x += 2.4) {
      if (level < 2 && Math.abs(x) < 2.8) continue;     // the scoreboard hangs there
      glow(g, new THREE.PlaneGeometry(1.2, 0.9), '#bfdbfe', x, 3.1, z + 0.14);
      box(g, 0.06, 0.9, 0.02, '#475569', x, 2.65, z + 0.15);
    }
    [-6.6, -2.2, 2.2, 6.6].forEach(x => {   // lamps over the court
      box(g, 0.9, 0.2, 0.45, '#1f2937', x, 4.4, z + 0.25);
      glow(g, new THREE.BoxGeometry(0.75, 0.06, 0.35), '#fde68a', x, 4.38, z + 0.3);
      if (level > 2) return;
      const beam = glow(g, new THREE.ConeGeometry(1.5, 4.5, 20, 1, true), '#fef3c7', x, 2.25, z + 1.5, 0.09);
      beam.rotation.x = -0.28;
      beam.raycast = () => {};
    });
    if (level < 4) scoreboard(g, level < 2 ? 0 : 6.4, level < 2 ? 1.9 : level < 3 ? 2.4 : 4.7, z + 0.25);
    // side boards, and fans courtside
    box(g, 0.2, 0.55, 9.6, '#1d4ed8', 8.65, 0, 0);
    box(g, 16.6, 0.3, 0.14, '#1d4ed8', 0, 0, -5.2);
    benchFans(g, -4, -5.62, 4, 0.85);
    benchFans(g, 0, -5.62, 3, 0.85);
    benchFans(g, 4, -5.62, 4, 0.85);
    if (level < 3) {
      const end = new THREE.Group();
      box(end, 7, 0.14, 0.4, '#a16207', 0, 0.38, 0);
      [-3.2, 3.2].forEach(dx => box(end, 0.14, 0.38, 0.32, '#713f12', dx, 0, 0));
      benchFans(end, 0, 0, 7, 0.9);
      end.rotation.y = Math.PI / 2;
      end.position.set(-8.75, 0, 0);
      g.add(end);
    }
  }

  function shot(g, from, to, peak, period, offset = 0) {   // a ball that keeps arcing from one point to another
    const b = ball(g, 0.28, '#ea580c', from[0], from[1], from[2]);
    animate(g, t => {
      const k = ((t + offset) % period) / period;
      b.position.set(from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k + peak * 4 * k * (1 - k), from[2] + (to[2] - from[2]) * k);
    });
  }

  function runner(g, x, z, shirt, speed) {      // treadmill and a player jogging on it
    box(g, 0.9, 0.25, 2, '#111827', x, 0, z);
    box(g, 0.12, 1.3, 0.12, '#9ca3af', x - 0.4, 0, z - 0.9);
    box(g, 0.12, 1.3, 0.12, '#9ca3af', x + 0.4, 0, z - 0.9);
    box(g, 0.9, 0.35, 0.15, '#2563eb', x, 1.25, z - 0.9);
    const jogger = new THREE.Group();
    person(jogger, 0, 0, shirt, 0.8);
    jogger.position.set(x, 0.25, z + 0.2);
    g.add(jogger);
    animate(g, t => { jogger.position.y = 0.25 + Math.abs(Math.sin(t * speed)) * 0.16; jogger.rotation.z = Math.sin(t * speed) * 0.05; });
  }

  // ── Free from the start (looks only, no perks) ───────────────────
  const STARTER = {
    coach: (g, level) => person(g, -4.6, 6.3, level ? '#c2410c' : '#64748b'),
    training: g => {   // loose balls and cones
      [[10.6, -0.5], [11.5, 0.3], [10.9, 1.1]].forEach(([x, z]) => ball(g, 0.3, '#ea580c', x, 0, z));
      [[11.9, -0.9], [12, 3]].forEach(([x, z]) => add(g, new THREE.ConeGeometry(0.28, 0.7, 12), mat('#facc15'), x, 0.35, z));
    },
    stadium: (g, level) => {
      [-4, 0, 4].forEach(x => {   // wooden benches
        box(g, 3.4, 0.14, 0.4, '#a16207', x, 0.38, -5.62);
        [-1.4, 1.4].forEach(dx => box(g, 0.14, 0.38, 0.32, '#713f12', x + dx, 0, -5.62));
      });
      gym(g, level);
    },
  };

  // ── What each level adds ─────────────────────────────────────────
  const PARTS = {
    coach: [
      g => {   // stopwatch in hand and a game clock beside the coach
        ring(g, 0.16, 0.05, '#facc15', -4.0, 1.05, 6.55);
        pole(g, 0.08, 1.1, '#4b5563', -1.2, 0, 6.5);
        add(g, new THREE.CylinderGeometry(0.58, 0.58, 0.16, 24), mat('#f8fafc'), -1.2, 1.65, 6.5).rotation.x = Math.PI / 2;
        ring(g, 0.6, 0.08, '#facc15', -1.2, 1.65, 6.58);
        box(g, 0.07, 0.4, 0.05, '#111827', -1.2, 1.65, 6.62);
        box(g, 0.2, 0.2, 0.2, '#c2410c', -1.2, 2.26, 6.5);
      },
      g => { person(g, -2.8, 6.6, '#1d4ed8', 0.92); box(g, 0.5, 0.66, 0.06, '#f8fafc', -2.25, 0.9, 6.9); },
      g => {
        [-0.9, 0.9].forEach(dx => pole(g, 0.07, 1.1, '#4b5563', -7 + dx, 0, 6.2));
        box(g, 2.5, 1.5, 0.14, '#f8fafc', -7, 1.0, 6.2);
        ring(g, 0.17, 0.045, '#1d4ed8', -7.6, 2.0, 6.3);
        ring(g, 0.17, 0.045, '#1d4ed8', -6.5, 1.45, 6.3);
        [[-6.4, 2.05], [-7.45, 1.4]].forEach(([x, y]) => [0.78, -0.78].forEach(a => {
          add(g, new THREE.BoxGeometry(0.42, 0.08, 0.04), mat('#c2410c'), x, y, 6.3).rotation.z = a;
        }));
      },
    ],
    training: [
      g => {   // ball rack
        [-1.1, 1.1].forEach(dx => box(g, 0.14, 1.5, 0.7, '#4b5563', 11.2 + dx, 0, -2.6));
        [0.45, 1.25].forEach(y => {
          box(g, 2.35, 0.08, 0.7, '#6b7280', 11.2, y, -2.6);
          [-0.7, 0, 0.7].forEach(dx => ball(g, 0.3, '#ea580c', 11.2 + dx, y + 0.08, -2.6));
        });
      },
      g => {   // weight area
        box(g, 0.8, 0.5, 2.1, '#374151', 13.2, 0, 1.4);
        [-0.62, 0.62].forEach(dx => box(g, 0.1, 1.35, 0.1, '#6b7280', 13.2 + dx, 0, 0.6));
        pole(g, 0.07, 2.5, '#9ca3af', 13.2, 0.1, 0.6).rotation.z = Math.PI / 2;
        g.children[g.children.length - 1].position.y = 1.4;
        [-1.15, -0.92, 0.92, 1.15].forEach(dx => {
          add(g, new THREE.CylinderGeometry(0.42, 0.42, 0.18, 20), mat('#111827'), 13.2 + dx, 1.4, 0.6).rotation.z = Math.PI / 2;
        });
      },
      g => {   // shooting machine and practice hoop
        box(g, 1.2, 0.5, 1.2, '#c2410c', 10.8, 0, 3.4);
        pole(g, 0.1, 1.7, '#4b5563', 10.8, 0.5, 3.4);
        add(g, new THREE.CylinderGeometry(1.05, 0.25, 1.1, 16, 1, true),
          new THREE.MeshLambertMaterial({ color: '#e5e7eb', wireframe: true }), 10.8, 2.7, 3.4);
        hoop(g, 15, 3.4, -1);
        shot(g, [10.8, 2.6, 3.4], [14.3, 2.7, 3.4], 1.6, 1.5);
        shot(g, [10.8, 2.6, 3.4], [14.3, 2.7, 3.4], 1.6, 1.5, 0.75);
      },
      g => {   // level 4: weight room with squat racks and treadmills
        box(g, 5, 0.08, 6.4, '#111827', 19, 0, -1.4);
        box(g, 5, 1.6, 0.15, '#7c2d12', 19, 0, -4.65);
        [17.6, 20.2].forEach(x => {
          [-0.7, 0.7].forEach(dx => box(g, 0.14, 2.3, 0.14, '#ef4444', x + dx, 0, -3.5));
          box(g, 2, 0.1, 0.1, '#d1d5db', x, 1.7, -3.5);
          [-1, 1].forEach(dx => add(g, new THREE.CylinderGeometry(0.4, 0.4, 0.16, 18), mat('#1f2937'), x + dx, 1.75, -3.5).rotation.z = Math.PI / 2);
          box(g, 0.6, 0.45, 1.5, '#374151', x, 0, -2.2);
        });
        runner(g, 17.8, 0.4, '#c2410c', 9);
        runner(g, 20, 0.4, '#1d4ed8', 11);
      },
      g => {   // level 5: practice court, recovery pool and a heart-rate screen
        box(g, 8.4, 0.05, 5.4, '#d9a05b', 16, 0, -8.6);
        box(g, 2.6, 0.02, 2.4, '#c2410c', 18.8, 0.05, -8.6);
        hoop(g, 20, -8.6, -1);
        person(g, 13.4, -8.6, '#7e22ce');
        shot(g, [13.6, 2.4, -8.6], [19.3, 2.9, -8.6], 2.6, 1.8);
        box(g, 4.4, 0.6, 3.2, '#e5e7eb', 19.2, 0, 4.8);
        const water = glow(g, new THREE.BoxGeometry(3.9, 0.1, 2.7), '#38bdf8', 19.2, 0.62, 4.8, 0.85);
        animate(g, t => { water.position.y = 0.62 + Math.sin(t * 2.4) * 0.04; });
        [17.6, 20.8].forEach(x => pole(g, 0.08, 2.2, '#6b7280', x, 0, 2.4));
        const beat = screenPanel(g, 3.6, 1.7, 19.2, 3, 2.4, (ctx, W, H, t) => {
          words(ctx, W, H, [['PERFORMANCE LAB', 0.2, '#5eead4', 0.16]]);
          ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 6; ctx.beginPath();
          for (let x = 0; x <= W; x += 8) {
            const p = ((x + t * 180) % 170) / 170;
            const y = H * 0.66 - (p > 0.42 && p < 0.5 ? H * 0.34 : p >= 0.5 && p < 0.58 ? -H * 0.2 : 0);
            x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
          }
          ctx.stroke();
        });
        animate(g, beat);
      },
    ],
    stadium: [
      g => bouncingFans(g, 0, 0, -6.4, 17),
      g => {
        bouncingFans(g, 1, 0, -7.45, 17);
        bouncingFans(g, 2, 0, -8.5, 17);
        [-3, 3].forEach(x => pole(g, 0.16, 3.4, '#4b5563', x, 0, -9.5));
        box(g, 7.4, 2.1, 0.3, '#111827', 0, 3.3, -9.5);
        banner(g, 'CMPT201 ARENA', 7, 1.7, 0, 4.35, -9.33);
      },
      g => {
        const end = new THREE.Group();   // stands behind the left basket
        [0, 1, 2].forEach(row => bouncingFans(end, row, 0, -row * 1.05, 9));
        end.rotation.y = Math.PI / 2;
        end.position.set(-9.6, 0, 0);
        g.add(end);
        [[-12.6, -9.8], [15.4, -9.8], [-12.6, 7], [15.4, 7]].forEach(([x, z]) => {
          pole(g, 0.13, 6.2, '#6b7280', x, 0, z);
          add(g, new THREE.BoxGeometry(1.3, 0.6, 0.4), new THREE.MeshBasicMaterial({ color: '#fde68a' }), x, 6.4, z);
        });
      },
      g => {   // level 4: upper deck, live big screen and a player tunnel
        [-6.7, 6.7].forEach(x => { bouncingFans(g, 3, x, -9.6, 5.6); bouncingFans(g, 4, x, -10.65, 5.6); });
        [-4.2, 4.2].forEach(x => pole(g, 0.2, 6.2, '#4b5563', x, 0, -11.4));
        box(g, 10, 3.4, 0.4, '#111827', 0, 5.6, -11.5);
        const board = screenPanel(g, 9.6, 3, 0, 7.3, -11.28, (ctx, W, H, t) => {
          const page = Math.floor(t / 3) % 3;
          words(ctx, W, H, page === 0 ? [['YOUR FIVE', 0.24, '#fdba74', 0.22], [String(info.ovr || ''), 0.6, '#ffffff', 0.65]]
            : page === 1 ? [['SEASON', 0.24, '#fdba74', 0.22], [info.record || '0 - 0', 0.6, '#ffffff', 0.65]]
              : [['MAKE', 0.4, '#ffffff', 0.3], ['SOME NOISE!', 0.4, '#fb923c', 0.72]]);
        });
        animate(g, board);
        [-1.1, 1.1].forEach(dx => box(g, 0.5, 2.3, 1.2, '#c2410c', 10.4 + dx, 0, -6.6));
        box(g, 2.7, 0.55, 1.2, '#c2410c', 10.4, 2.3, -6.6);
        glow(g, new THREE.PlaneGeometry(1.7, 2.3), '#020617', 10.4, 1.15, -6.9);
        const walker = new THREE.Group();
        person(walker, 0, 0, '#f97316', 0.85);
        g.add(walker);
        animate(g, t => { const k = (t / 5) % 1; walker.position.set(10.4 - Math.max(0, k - 0.4) * 5, Math.abs(Math.sin(t * 7)) * 0.1, -6.8 + Math.min(k, 0.4) * 6); });
      },
      g => {   // level 5: banners, light ribbons, sweeping spotlights, courtside seats and confetti
        box(g, 20, 0.2, 0.2, '#6b7280', 0, 10.2, -12);
        [-9.8, 9.8].forEach(x => pole(g, 0.16, 10.4, '#6b7280', x, 0, -12));
        ['2026', 'CUP', 'CUP', 'CUP', '201'].forEach((text, i) => banner(g, text, 1.8, 1.1, -7 + i * 3.5, 9.55, -11.85));
        const ribbon = [];
        for (let i = 0; i < 20; i++) ribbon.push(glow(g, new THREE.BoxGeometry(0.78, 0.3, 0.12), '#fb923c', -7.6 + i * 0.8, 0.2, -5.35));
        for (let i = 0; i < 12; i++) ribbon.push(glow(g, new THREE.BoxGeometry(0.12, 0.3, 0.78), '#fb923c', -8.7, 0.2, -4.4 + i * 0.8));
        animate(g, t => ribbon.forEach((r, i) => r.material.color.setHSL((i / 18 + t * 0.35) % 1, 0.85, 0.55)));
        [[-12.6, -9.8, '#fde68a'], [15.4, -9.8, '#93c5fd'], [-12.6, 7, '#fca5a5'], [15.4, 7, '#86efac']].forEach(([x, z, color], i) => {
          const arm = new THREE.Group();
          arm.position.set(x, 6.3, z);
          const beam = glow(arm, new THREE.ConeGeometry(1.5, 8, 20, 1, true), color, 0, -4, 0, 0.12);
          beam.raycast = () => {};
          g.add(arm);
          animate(g, t => { arm.rotation.z = (x < 0 ? 0.75 : -0.75) + Math.sin(t * 0.9 + i) * 0.3; arm.rotation.x = (z < 0 ? -0.6 : 0.5) + Math.cos(t * 0.7 + i * 2) * 0.2; });
        });
        for (let i = 0; i < 7; i++) {
          box(g, 0.6, 0.35, 0.5, '#7f1d1d', 1.6 + i * 1, 0, 6);
          person(g, 1.6 + i * 1, 6.05, ['#facc15', '#f8fafc', '#38bdf8'][i % 3], 0.5);
        }
        pole(g, 0.45, 0.7, '#e5e7eb', 10.4, 0, 6.4);
        pole(g, 0.12, 0.5, '#facc15', 10.4, 0.7, 6.4);
        add(g, new THREE.CylinderGeometry(0.45, 0.18, 0.7, 18), mat('#facc15'), 10.4, 1.55, 6.4);
        const bits = Array.from({ length: 90 }, (_, i) => {
          const bit = glow(g, new THREE.PlaneGeometry(0.16, 0.24), ['#facc15', '#fb923c', '#38bdf8', '#f472b6', '#4ade80'][i % 5],
            -9 + (i * 7.3) % 18, 0, -5 + (i * 3.7) % 10);
          bit.raycast = () => {};
          return bit;
        });
        animate(g, t => bits.forEach((b, i) => { b.position.y = 9 - ((t * (0.9 + (i % 4) * 0.2) + i * 0.37) % 8.8); b.rotation.set(t * 2 + i, t * 3 + i, 0); }));
      },
    ],
  };

  // The court, plus a floor patch per upgrade so there is something to tap from the start.
  function court() {
    const base = new THREE.Group();
    if (big) box(base, 37, 0.3, 22.4, '#4b5563', 3.9, -0.32, -2.8);
    else box(base, 29.5, 0.3, 18.6, '#4b5563', 1.4, -0.32, -1.3);
    box(base, 16.6, 0.04, 10.6, '#9a3412', 0, 0, 0);
    box(base, 16, 0.02, 10, '#d9a05b', 0, 0.04, 0);
    const line = (w, d, x, z) => box(base, w, 0.01, d, '#fff7ed', x, 0.06, z);
    line(15.6, 0.1, 0, -4.8); line(15.6, 0.1, 0, 4.8); line(0.1, 9.7, -7.8, 0); line(0.1, 9.7, 7.8, 0); line(0.1, 9.6, 0, 0);
    ring(base, 1.5, 0.05, '#fff7ed', 0, 0.07, 0).rotation.x = Math.PI / 2;
    [-1, 1].forEach(s => {
      box(base, 3.4, 0.01, 3.6, '#c2410c', s * 6.1, 0.062, 0);
      hoop(base, s * 8.1, 0, -s);
    });
    return base;
  }

  const PATCHES = { coach: [9, 2.6, -4.6, 6.3, '#334155'], training: [6.8, 9.6, 12.4, 0.4, '#1f2937'], stadium: [17.4, 4.4, 0, -7.6, '#6b7280'] };

  // The next level, drawn faded with an outline, so you can see what you are buying.
  function ghost(group) {
    const fill = new THREE.MeshBasicMaterial({ color: '#cbd5e1', transparent: true, opacity: 0.18, depthWrite: false });
    const edge = new THREE.LineBasicMaterial({ color: '#f1f5f9', transparent: true, opacity: 0.7 });
    const meshes = [];
    group.traverse(o => { if (o.isMesh) meshes.push(o); });
    meshes.forEach(m => {
      m.material = fill;
      m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 30), edge));
    });
    return group;
  }

  function build(levels) {
    if (content) {
      scene.remove(content);
      content.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map) o.material.map.dispose(); });
    }
    content = new THREE.Group();
    ticks = [];
    big = Math.max(levels.training, levels.stadium) >= 3;
    content.add(court());
    drops = [];
    const dropping = seen && !still.matches;
    Object.keys(PARTS).forEach(key => {
      const zone = new THREE.Group();
      zone.userData.zone = key;
      const [w, d, x, z, color] = PATCHES[key];
      box(zone, w, 0.05, d, color, x, -0.02, z);
      STARTER[key](zone, levels[key]);
      zone.traverse(o => ticks.push(...(o.userData.ticks || [])));
      PARTS[key].forEach((make, i) => {
        if (i > levels[key]) return;
        const part = new THREE.Group();
        make(part);
        if (i === levels[key]) ghost(part);                    // the preview of the next level stays still
        else {
          part.traverse(o => ticks.push(...(o.userData.ticks || [])));
          if (dropping && i >= seen[key]) drops.push(part);
        }
        zone.add(part);
      });
      content.add(zone);
    });
    scene.add(content);
    seen = { ...levels };
  }

  // ── Camera and drawing (only when something changes) ─────────────
  function aim() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return false;
    const aspect = w / h;
    renderer.setSize(w, h, false);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    const view = tour ? tourView() : { target: home().target, radius: home().radius, elevation: CAMERA.elevation, turn: azimuth };
    const radius = view.radius * Math.max(1, 1.85 / aspect), [x, y, z] = view.target, flat = radius * Math.cos(view.elevation);
    camera.position.set(x + flat * Math.sin(view.turn), y + radius * Math.sin(view.elevation), z + flat * Math.cos(view.turn));
    camera.lookAt(x, y, z);
    return true;
  }
  const home = () => big ? { radius: 41, target: [3.2, 0.8, -2.4] } : { radius: CAMERA.radius, target: CAMERA.target };

  // Overview, then a closer look at each area, then back.
  const STOP_SECONDS = 3.2;
  function stops() {
    const all = { ...home(), elevation: CAMERA.elevation, turn: -0.22 };
    return [all,
      { target: [0, 2.5, -8], radius: 22, elevation: 0.42, turn: 0.35 },
      { target: [big ? 17 : 11.5, 1, big ? -3 : 0.5], radius: 17, elevation: 0.7, turn: -0.55 },
      { target: [-4, 1, 5.5], radius: 11, elevation: 0.45, turn: 0.2 },
      { target: [0, 1, 0], radius: 24, elevation: 0.32, turn: 0.95 },
      all];
  }
  function tourView() {
    const list = stops(), at = (performance.now() - tour) / 1000 / STOP_SECONDS, i = Math.floor(at);
    if (i >= list.length - 1) { stopTour(); return list[list.length - 1]; }
    const k = Math.min(1, (at - i) * 1.6), e = k * k * (3 - 2 * k), a = list[i], b = list[i + 1];
    const mix = (p, q) => p + (q - p) * e;
    return { target: a.target.map((v, n) => mix(v, b.target[n])), radius: mix(a.radius, b.radius), elevation: mix(a.elevation, b.elevation), turn: mix(a.turn, b.turn) };
  }
  function stopTour() {
    tour = null;
    const button = host && host.querySelector('.arena-tour');
    if (button) button.textContent = 'Tour';
  }
  function toggleTour() {
    if (tour) stopTour();
    else {
      tour = performance.now();
      host.querySelector('.arena-tour').textContent = 'Stop';
    }
    redraw();
  }

  function draw(now) {
    frame = null;
    if (!host || !host.isConnected) return;
    const lively = (ticks.length && !still.matches) || tour;
    if (lively && now - lastFrame < 30) { redraw(); return; }   // about 30 frames a second is plenty here
    lastFrame = now;
    if (!aim()) return;
    if (!still.matches) ticks.forEach(tick => tick(now / 1000));
    let moving = false;
    drops.forEach(part => {
      if (!part.userData.start) part.userData.start = now;
      const t = Math.min(1, (now - part.userData.start) / 800);
      part.position.y = 7 * Math.pow(1 - t, 3);
      if (t < 1) moving = true;
    });
    renderer.render(scene, camera);
    if (!moving) drops = [];
    if (moving || (lively && onScreen)) redraw();
  }
  function redraw() { if (!frame) frame = requestAnimationFrame(draw); }

  // ── Setup ────────────────────────────────────────────────────────
  function zoneAt(e) {
    const r = renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera({ x: (e.clientX - r.left) / r.width * 2 - 1, y: 1 - (e.clientY - r.top) / r.height * 2 }, camera);
    const hit = ray.intersectObject(content, true).find(h => h.object.isMesh);
    for (let o = hit && hit.object; o; o = o.parent) if (o.userData.zone) return o.userData.zone;
    return null;
  }

  function create() {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(CAMERA.fov, 2, 0.5, 200);
    scene.add(new THREE.HemisphereLight('#ffffff', '#6b5b4b', 0.85));
    const sun = new THREE.DirectionalLight('#ffffff', 0.45);
    sun.position.set(8, 16, 10);
    scene.add(sun);

    const canvas = renderer.domElement;
    canvas.setAttribute('role', 'img');
    canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, from: azimuth, moved: false }; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (Math.hypot(dx, e.clientY - drag.y) > 6) drag.moved = true;
      if (!drag.moved) return;
      stopTour();
      azimuth = Math.max(-CAMERA.turn, Math.min(CAMERA.turn, drag.from - dx * 0.006));
      redraw();
    });
    canvas.addEventListener('pointerup', e => {
      const tap = drag && !drag.moved;
      drag = null;
      const zone = tap && zoneAt(e);
      if (zone && pick) pick(zone);
    });
    canvas.addEventListener('pointercancel', () => { drag = null; });
    resizer = window.ResizeObserver ? new ResizeObserver(redraw) : null;
  }

  // Puts the arena into el. One renderer is reused, so re-rendering the page does not pile up WebGL contexts.
  async function mount(el, levels, onPick, details = {}) {
    try {
      await Lab.loadThree();
      if (!el.isConnected) return;
      if (!renderer) create();
    } catch (e) {
      el.remove();   // the upgrade cards below work without it
      return;
    }
    host = el;
    pick = onPick;
    info = details;
    tour = null;
    onScreen = true;
    if (watcher) watcher.disconnect();
    if (window.IntersectionObserver) {
      watcher = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; if (onScreen) redraw(); });
      watcher.observe(el);
    }
    const grew = !!seen && Object.keys(levels).some(k => levels[k] > seen[k]);
    el.textContent = '';
    el.appendChild(renderer.domElement);
    const button = document.createElement('button');
    button.className = 'btn btn-secondary btn-sm arena-tour';
    button.textContent = 'Tour';
    button.onclick = toggleTour;
    el.appendChild(button);
    renderer.domElement.setAttribute('aria-label',
      `Your arena: coach level ${levels.coach}, training facility level ${levels.training}, stadium level ${levels.stadium}`);
    if (resizer) { resizer.disconnect(); resizer.observe(el); }
    build(levels);
    redraw();
    if (grew) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  return { mount };
})();
