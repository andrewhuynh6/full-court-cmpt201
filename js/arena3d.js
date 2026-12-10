// FULL COURT — your home arena, a small 3D scene on the Upgrades tab that grows with each upgrade.
// Looks only: nothing here changes ratings, coins or odds. Uses the three.js loader from lab3d.js.

const Arena = (() => {
  const CAMERA = { fov: 35, radius: 33, elevation: 0.62, turn: 1.1, target: [1.2, 0.2, -1.6] };
  let renderer, scene, camera, content, host, resizer, frame = null;
  let azimuth = -0.22, drag = null, pick = null, drops = [], seen = null;
  const mats = new Map();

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

  // ── Free from the start (looks only, no perks) ───────────────────
  const STARTER = {
    coach: (g, level) => person(g, -4.6, 6.3, level ? '#c2410c' : '#64748b'),
    training: g => {   // loose balls and cones
      [[10.6, -0.5], [11.5, 0.3], [10.9, 1.1]].forEach(([x, z]) => ball(g, 0.3, '#ea580c', x, 0, z));
      [[11.9, -0.9], [12, 3]].forEach(([x, z]) => add(g, new THREE.ConeGeometry(0.28, 0.7, 12), mat('#facc15'), x, 0.35, z));
    },
    stadium: g => [-4, 4].forEach(x => {   // two wooden benches
      box(g, 3.4, 0.14, 0.4, '#a16207', x, 0.38, -5.62);
      [-1.4, 1.4].forEach(dx => box(g, 0.14, 0.38, 0.32, '#713f12', x + dx, 0, -5.62));
    }),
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
        ball(g, 0.28, '#ea580c', 10.8, 2.5, 3.4);
        hoop(g, 15, 3.4, -1);
      },
    ],
    stadium: [
      g => stand(g, 0, -6.4, 17, 0),
      g => {
        stand(g, 0, -7.45, 17, 1);
        stand(g, 0, -8.5, 17, 2);
        [-3, 3].forEach(x => pole(g, 0.16, 3.4, '#4b5563', x, 0, -9.5));
        box(g, 7.4, 2.1, 0.3, '#111827', 0, 3.3, -9.5);
        banner(g, 'CMPT201 ARENA', 7, 1.7, 0, 4.35, -9.33);
      },
      g => {
        const end = new THREE.Group();   // stands behind the left basket
        [0, 1, 2].forEach(row => stand(end, 0, -row * 1.05, 9, row));
        end.rotation.y = Math.PI / 2;
        end.position.set(-9.6, 0, 0);
        g.add(end);
        [[-12.6, -9.8], [15.4, -9.8], [-12.6, 7], [15.4, 7]].forEach(([x, z]) => {
          pole(g, 0.13, 6.2, '#6b7280', x, 0, z);
          add(g, new THREE.BoxGeometry(1.3, 0.6, 0.4), new THREE.MeshBasicMaterial({ color: '#fde68a' }), x, 6.4, z);
        });
      },
    ],
  };

  // The court, plus a floor patch per upgrade so there is something to tap from the start.
  function court() {
    const base = new THREE.Group();
    box(base, 29.5, 0.3, 18.6, '#4b5563', 1.4, -0.32, -1.3);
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
      content.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    }
    content = new THREE.Group();
    content.add(court());
    drops = [];
    const animate = seen && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    Object.keys(PARTS).forEach(key => {
      const zone = new THREE.Group();
      zone.userData.zone = key;
      const [w, d, x, z, color] = PATCHES[key];
      box(zone, w, 0.05, d, color, x, -0.02, z);
      STARTER[key](zone, levels[key]);
      PARTS[key].forEach((make, i) => {
        if (i > levels[key]) return;
        const part = new THREE.Group();
        make(part);
        if (i === levels[key]) ghost(part);
        else if (animate && i >= seen[key]) drops.push(part);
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
    const radius = CAMERA.radius * Math.max(1, 1.85 / aspect), [x, y, z] = CAMERA.target, flat = radius * Math.cos(CAMERA.elevation);
    camera.position.set(x + flat * Math.sin(azimuth), y + radius * Math.sin(CAMERA.elevation), z + flat * Math.cos(azimuth));
    camera.lookAt(x, y, z);
    return true;
  }

  function draw(now) {
    frame = null;
    if (!host || !host.isConnected || !aim()) return;
    let moving = false;
    drops.forEach(part => {
      if (!part.userData.start) part.userData.start = now;
      const t = Math.min(1, (now - part.userData.start) / 800);
      part.position.y = 7 * Math.pow(1 - t, 3);
      if (t < 1) moving = true;
    });
    renderer.render(scene, camera);
    if (moving) redraw(); else drops = [];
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
  async function mount(el, levels, onPick) {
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
    const grew = !!seen && Object.keys(levels).some(k => levels[k] > seen[k]);
    el.textContent = '';
    el.appendChild(renderer.domElement);
    renderer.domElement.setAttribute('aria-label',
      `Your arena: coach level ${levels.coach}, training facility level ${levels.training}, stadium level ${levels.stadium}`);
    if (resizer) { resizer.disconnect(); resizer.observe(el); }
    build(levels);
    redraw();
    if (grew) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  return { mount };
})();
