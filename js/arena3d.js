// FULL COURT — your home arena on the Upgrades tab: a live 3D game that grows with each upgrade.
// Looks only: nothing here changes ratings, coins or odds. Uses the three.js loader from lab3d.js,
// with the pieces in arena-kit.js, arena-game.js, arena-stadium.js and arena-training.js.

const Arena = (() => {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const VIEWS = [['broadcast', 'Broadcast'], ['courtside', 'Courtside'], ['training', 'Training'], ['tour', 'Tour']];
  let renderer, scene, camera, key, content, host, resizer, watcher, pick = null, drag = null, seen = null;
  let parts = null, view = 'broadcast', azimuth = 0, tourStart = 0, frame = null, lastFrame = 0, onScreen = true, eye = null, levels = null;
  let clock = 22;   // game time in seconds; starts mid-play so the first picture has action in it

  const small = () => Math.min(window.innerWidth, window.innerHeight) < 600;
  const lerp = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

  // ── Setup (once) ─────────────────────────────────────────────────
  // A dim room with bright ceiling panels, used only for the reflections on the floor, glass and metal.
  function reflections() {
    const room = new THREE.Scene();
    room.add(new THREE.Mesh(new THREE.BoxGeometry(60, 30, 60), new THREE.MeshBasicMaterial({ color: '#10131c', side: THREE.BackSide })));
    for (let x = -18; x <= 18; x += 9) for (let z = -18; z <= 18; z += 12) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(4, 0.2, 2), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      panel.position.set(x, 13, z);
      room.add(panel);
    }
    const baker = new THREE.PMREMGenerator(renderer), map = baker.fromScene(room, 0.03).texture;
    baker.dispose();
    return map;
  }

  function create() {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small() ? 1.6 : 2));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    scene = new THREE.Scene();
    scene.background = new THREE.Color('#0a0d16');
    scene.fog = new THREE.Fog('#0a0d16', 55, 110);
    scene.environment = reflections();
    camera = new THREE.PerspectiveCamera(36, 2, 0.5, 220);
    scene.add(new THREE.HemisphereLight('#cfdcff', '#4a3524', 0.5));
    key = new THREE.DirectionalLight('#fff3e2', 1.25);
    key.position.set(7, 24, 11);
    key.castShadow = true;
    key.shadow.mapSize.setScalar(small() ? 1024 : 2048);
    Object.assign(key.shadow.camera, { left: -19, right: 19, top: 14, bottom: -14, near: 5, far: 60 });
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.03;
    key.shadow.radius = 3;
    scene.add(key);
    const fill = new THREE.DirectionalLight('#b9cfff', 0.35);
    fill.position.set(-12, 9, -4);
    scene.add(fill);

    const canvas = renderer.domElement;
    canvas.setAttribute('role', 'img');
    canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, from: azimuth, moved: false }; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (Math.hypot(dx, e.clientY - drag.y) > 6) drag.moved = true;
      if (!drag.moved) return;
      if (view !== 'broadcast' && view !== 'training') setView('broadcast');
      azimuth = drag.from - dx * 0.006;
      if (view === 'training') azimuth = Math.max(-0.5, Math.min(1.1, azimuth));
      redraw();
    });
    canvas.addEventListener('pointerup', e => {
      const tap = drag && !drag.moved;
      drag = null;
      const zone = tap && zoneAt(e);
      if (zone && pick) pick(zone);
    });
    canvas.addEventListener('pointercancel', () => { drag = null; });
    document.addEventListener('visibilitychange', redraw);
    resizer = window.ResizeObserver ? new ResizeObserver(redraw) : null;
  }

  function zoneAt(e) {
    const r = renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera({ x: (e.clientX - r.left) / r.width * 2 - 1, y: 1 - (e.clientY - r.top) / r.height * 2 }, camera);
    const seenBy = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
    const hit = ray.intersectObject(content, true).find(h => h.object.isMesh && seenBy(h.object));
    for (let o = hit && hit.object; o; o = o.parent) if (o.userData.zone) return o.userData.zone;
    return null;
  }

  // ── Building ─────────────────────────────────────────────────────
  function clear() {
    if (!content) return;
    scene.remove(content);
    content.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material && o.material.map) { o.material.map.dispose(); o.material.dispose(); }
      if (o.isInstancedMesh) o.dispose();
    });
  }

  function build(details) {
    clear();
    content = new THREE.Group();
    const zone = (parent, name) => { const g = new THREE.Group(); if (name) g.userData.zone = name; parent.add(g); return g; };
    const arena = zone(content), room = zone(content, 'training');
    const court = zone(arena, 'stadium');
    ArenaGame.floor(court);
    const hoops = [ArenaGame.hoop(court, -1), ArenaGame.hoop(court, 1)];
    const game = ArenaGame.create(zone(arena), details.five || [], details.rival);
    const stadium = ArenaStadium.build(court, levels.stadium, details);
    const coach = ArenaStadium.coach(zone(arena, 'coach'), levels.coach, details.coach);
    const training = ArenaTraining.build(room, levels.training);
    scene.add(content);
    parts = { arena, room, hoops, game, stadium, coach, training, shot: -1 };
  }

  // ── Camera ───────────────────────────────────────────────────────
  function shots(ballX) {
    const wide = { eye: [0, 18 + levels.stadium * 0.5, 29.5 + levels.stadium * 0.8], look: [0, 0.5 + levels.stadium * 0.3, -2.4] };
    return {
      wide,
      courtside: { eye: [ballX * 0.55, 3.6, 13.4], look: [ballX * 0.85, 1.5, -1] },
      tour: [
        wide,
        { eye: [5.5, 4.4, 6.5], look: [12.4, 2.6, -0.4] },
        { eye: [-3, 2.6, -1.5], look: [-8.5, 1.4, -8.6] },
        { eye: [8, 5, 3], look: [-4, 3.4, -14] },
        levels.stadium >= 4 ? { eye: [10, 8, 13], look: [0, 10.4, 0] } : { eye: [-9, 3, 5], look: [0, 1.5, 0] },
        { eye: [-24, 11 + levels.stadium, 17], look: [2, 1.5, -3] },
        wide,
      ],
    };
  }

  function target() {
    const ballX = ArenaGame.ballAt(clock).at[0], all = shots(ballX);
    if (view === 'courtside') return all.courtside;
    if (view === 'training') {
      // Until the other corners are built, look at the practice court.
      const full = levels.training >= 2, radius = full ? 27.5 : 20, up = 0.62, look = full ? [0, 0.6, -1.2] : [-6.6, 0.6, 0];
      return { eye: [look[0] + Math.sin(azimuth) * radius * Math.cos(up), 1 + radius * Math.sin(up), look[2] + Math.cos(azimuth) * radius * Math.cos(up)], look };
    }
    if (view === 'tour') {
      const at = (performance.now() - tourStart) / 4200, i = Math.floor(at);
      if (i >= all.tour.length - 1) { setView('broadcast'); return all.wide; }
      const k = Math.min(1, (at - i) * 1.35), e = k * k * (3 - 2 * k), a = all.tour[i], b = all.tour[i + 1];
      return { eye: lerp(a.eye, b.eye, e), look: lerp(a.look, b.look, e) };
    }
    const [, y, z] = all.wide.eye, look = all.wide.look, flat = z - look[2];
    return { eye: [look[0] + Math.sin(azimuth) * flat, y, look[2] + Math.cos(azimuth) * flat], look };
  }

  function aim(dt) {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return false;
    const aspect = w / h, goal = target();
    renderer.setSize(w, h, false);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    // Narrow screens step back so the whole court stays in the picture.
    const back = Math.max(1, (view === 'courtside' ? 1.25 : 1.4) / aspect);
    scene.fog.near = 55 * back;     // stepping back must not sink the court into the haze
    scene.fog.far = 110 * back;
    const wanted = { eye: goal.eye.map((v, i) => goal.look[i] + (v - goal.look[i]) * back), look: goal.look };
    const k = !eye || still.matches || drag ? 1 : 1 - Math.exp(-dt * 4.5);
    eye = eye ? { eye: lerp(eye.eye, wanted.eye, k), look: lerp(eye.look, wanted.look, k) } : wanted;
    camera.position.set(...eye.eye);
    camera.lookAt(...eye.look);
    return true;
  }

  // ── Frames ───────────────────────────────────────────────────────
  function step() {
    const game = parts.game.update(clock);
    if (view === 'training') { parts.training.update(clock); return; }
    parts.stadium.update(clock, game);
    parts.coach(clock);
    const shotClock = ArenaGame.board(clock).shot;
    parts.hoops.forEach((hoop, i) => {
      const scoring = game.now.made && game.now.dir === (i ? 1 : -1) && game.p > 7.05 && game.p < 7.7;
      const swing = scoring ? Math.sin((game.p - 7.05) * 22) * (7.7 - game.p) : 0;
      hoop.net.scale.set(1 + swing * 0.35, 1 + Math.abs(swing) * 0.5, 1 - swing * 0.35);
      if (parts.shot !== shotClock) hoop.clock.userData.redraw(shotClock);
    });
    parts.shot = shotClock;
    // Stands between the camera and the court get out of the way.
    const { x, z } = camera.position, far = Math.hypot(x, z) || 1;
    const blocks = { far: -z / far > 0.45, left: -x / far > 0.55 && x < -17, right: x / far > 0.55 && x > 17, near: false };
    parts.stadium.sections.forEach(s => { s.holder.visible = !blocks[s.name]; });
  }

  function draw(now) {
    frame = null;
    if (!host || !host.isConnected || !parts) return;
    const moving = !still.matches && onScreen && !document.hidden;
    if (moving && now - lastFrame < 31) { redraw(); return; }   // about 30 frames a second
    const dt = Math.min(0.1, (now - lastFrame) / 1000 || 0);
    lastFrame = now;
    if (moving) clock += dt;
    if (!aim(dt)) return;
    step();
    renderer.render(scene, camera);
    if (moving) redraw();
  }
  function redraw() { if (!frame) frame = requestAnimationFrame(draw); }

  // ── Buttons ──────────────────────────────────────────────────────
  function setView(next) {
    if (next === view && next !== 'tour') return;
    const jump = next === 'training' || view === 'training';
    view = next;
    azimuth = next === 'training' ? 0.25 : 0;
    if (next === 'tour') tourStart = performance.now();
    if (jump) eye = null;
    parts.arena.visible = view !== 'training';
    parts.room.visible = view === 'training';
    key.position.set(view === 'training' ? 9 : 7, 24, 11);
    host.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === view));
    redraw();
  }

  function toolbar(el) {
    const bar = document.createElement('div');
    bar.className = 'arena-bar';
    const add = (label, action, name, title) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      if (name) b.dataset.view = name;
      if (title) { b.title = title; b.setAttribute('aria-label', title); }
      b.onclick = action;
      bar.appendChild(b);
    };
    VIEWS.filter(([name]) => name !== 'tour' || !still.matches).forEach(([name, label]) => add(label, () => setView(name), name));
    const full = el.requestFullscreen || el.webkitRequestFullscreen;
    if (full) add('⛶', () => {
      const open = document.fullscreenElement || document.webkitFullscreenElement;
      if (open) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else full.call(el);
    }, null, 'Full screen');
    el.appendChild(bar);
  }

  // Puts the arena into el. One renderer is reused, so re-rendering the page does not pile up WebGL contexts.
  async function mount(el, wanted, onPick, details = {}) {
    try {
      await Lab.loadThree();
      await document.fonts?.load("32px 'Bebas Neue'").catch(() => {});
      if (!el.isConnected) return;
      if (!renderer) create();
      host = el;
      pick = onPick;
      levels = { ...wanted };
      const grew = seen ? Object.keys(levels).filter(k => levels[k] > seen[k]) : [];
      seen = { ...levels };
      eye = null;
      onScreen = true;
      if (watcher) watcher.disconnect();
      if (window.IntersectionObserver) {
        watcher = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; if (onScreen) redraw(); });
        watcher.observe(el);
      }
      el.textContent = '';
      el.appendChild(renderer.domElement);
      toolbar(el);
      renderer.domElement.setAttribute('aria-label',
        `Your arena: a live game. Coach level ${levels.coach}, training facility level ${levels.training}, stadium level ${levels.stadium}`);
      if (resizer) { resizer.disconnect(); resizer.observe(el); }
      build(details);
      view = '';
      setView(grew.includes('training') ? 'training' : 'broadcast');
      if (grew.length) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (e) {
      console.error(e);
      el.remove();   // the upgrade cards below work without it
    }
  }

  return { mount };
})();
