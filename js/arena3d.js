// FULL COURT — your home arena on the Upgrades tab: a live 3D game that grows with each part you buy.
// Looks only: coins and ratings live in season.js. Uses the three.js loader from lab3d.js, with the
// pieces in arena-kit.js, arena-game.js, arena-stadium.js, arena-upgrades.js, arena-premium.js,
// arena-training.js and arena-rooms.js.

const Arena = (() => {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const VIEWS = [['broadcast', 'Broadcast'], ['courtside', 'Courtside'], ['training', 'Training'], ['tour', 'Tour']];
  let renderer, scene, camera, key, hemi, content, host, resizer, watcher, pick = null, drag = null;
  let parts = null, view = 'broadcast', azimuth = 0, tourStart = 0, frame = null, lastFrame = 0, onScreen = true, eye = null;
  let want = null, details = {}, builtKey = '', grow = null, burst = null, tags = [], frames = 1;
  let clock = 22;   // game time in seconds; starts mid-play so the first picture has action in it

  // For each part: its short name, where its ＋ tag floats, and the close-up camera.
  const SPOTS = {
    ribbon:    { short: 'Ribbons',    at: [9, 1.2, -10.4],    eye: [10, 8, 7],       look: [0, 2.8, -15] },
    tunnel:    { short: 'Tunnel',     at: [-17.6, 3.4, -11],  eye: [-9.5, 5, -1.5],  look: [-17.4, 2.1, -11] },
    jumbotron: { short: 'Jumbotron',  at: [0, 10, -2],        eye: [11, 9, 17],      look: [0, 11, 0] },
    deck:      { short: 'Upper deck', at: [11, 7.5, -19],     eye: [-15, 10, 3],     look: [-5, 6.5, -21] },
    suites:    { short: 'Suites',     at: [-9, 4.6, -18],     eye: [3, 6.8, -8],     look: [-2, 4.7, -18] },
    lights:    { short: 'Light show', at: [-13, 11, -6],      eye: [-22, 14, 25],    look: [0, 6, -3] },
    floor:     { short: 'Floor',      at: [6, 0.4, 3.5],      eye: [0, 17, 15],      look: [0, 0, 0.5] },
    courtside: { short: 'Courtside',  at: [-7, 1.5, 9],       eye: [-1, 4.6, 0.5],   look: [-5.5, 0.9, 9] },
    concourse: { short: 'Food court', at: [20, 3, -15],       eye: [13, 9.5, -2],    look: [20.3, 1.4, -15.5] },
    store:     { short: 'Team store', at: [-20, 6.5, -17],    eye: [-13, 9, -5],     look: [-20.2, 4.6, -18] },
    broadcast: { short: 'Broadcast',  at: [11, 2.4, 8.9],     eye: [3, 7.5, 17],     look: [8.5, 2.2, 5] },
    plaza:     { short: 'Plaza',      at: [0, 1, 12],         eye: [10, 9, -45.5],   look: [-0.5, 4.8, -73], burst: [0, 4, -68] },
    locker:    { short: 'Lockers',    at: [-18.3, 2.6, -10.5], eye: [-14.8, 8.4, 0.2], look: [-18.4, 0.8, -10.8] },
    physio:    { short: 'Physio',     at: [-11, 2.2, -10.5],   eye: [-8, 8.4, 0.2],    look: [-11, 0.8, -10.8] },
    nutrition: { short: 'Kitchen',    at: [-3.7, 2.2, -10.5],  eye: [-1, 8.4, 0.2],    look: [-3.7, 0.9, -11] },
    weights:   { short: 'Weights',    at: [3.7, 2.4, -10.5],   eye: [6.6, 8.4, 0.2],   look: [3.7, 0.8, -10.8] },
    film:      { short: 'Film room',  at: [11, 2.8, -10.5],    eye: [9.6, 8, 0.2],     look: [11, 1.4, -11] },
    analytics: { short: 'Analytics',  at: [18.3, 2.4, -10.5],  eye: [15.4, 8.4, 0.2],  look: [18.3, 1.1, -11] },
    court2:    { short: 'Court 2',    at: [-16.4, 1.8, 3],     eye: [-11, 9.5, 16.5],  look: [-16.4, 0.8, 2] },
    machine:   { short: 'Shooting',   at: [4.3, 3.2, 0],       eye: [9.5, 9, 13],      look: [4.2, 0.9, 1.2] },
    ice:       { short: 'Ice baths',  at: [11.5, 1.6, -0.8],   eye: [8, 7.5, 7.5],     look: [11.5, 0.4, -0.7] },
    hydro:     { short: 'Hydro pool', at: [11.5, 2, 6.6],      eye: [8, 6.8, 16],      look: [11.5, 0.7, 6.6] },
    lab:       { short: 'Sports lab', at: [18.5, 2, 3],        eye: [10.5, 11, 16],    look: [18.5, 0.6, 2.4] },
    track:     { short: 'Sprint track', at: [-7, 1.2, 12],     eye: [4, 8, 25],        look: [-4, 0.6, 12] },
  };
  const inRoom = id => PARTS.training.some(p => p.id === id);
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
    renderer.shadowMap.autoUpdate = false;   // shadows are redrawn every other frame, see draw()
    scene = new THREE.Scene();
    scene.background = new THREE.Color('#0a0d16');
    scene.fog = new THREE.Fog('#0a0d16', 55, 110);
    scene.environment = reflections();
    camera = new THREE.PerspectiveCamera(36, 2, 0.5, 220);
    hemi = new THREE.HemisphereLight('#cfdcff', '#4a3524', 0.5);
    scene.add(hemi);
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
      if (view !== 'broadcast' && view !== 'training' && view !== 'part') setView('broadcast');
      azimuth = drag.from - dx * 0.006;
      if (view === 'training') azimuth = Math.max(-0.7, Math.min(0.7, azimuth));
      if (view === 'part') azimuth = Math.max(-0.8, Math.min(0.8, azimuth));
      redraw();
    });
    canvas.addEventListener('pointerup', e => {
      const tap = drag && !drag.moved;
      drag = null;
      if (!tap || !pick) return;
      const zone = zoneAt(e);
      if (zone) pick(zone);
      else if (want.selected) pick('none');   // tapping anything else closes the close-up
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

  // Builds what you own, plus the part you are looking at (as a preview). Only rebuilds when that changes.
  function build() {
    const shown = new Set(Object.keys(want.owned));
    if (want.selected) shown.add(want.selected);
    const next = `${[...shown].sort()} ${want.coach}`;
    if (next === builtKey) return false;
    builtKey = next;
    frames = 1;               // the next frame redraws the shadows
    clear();
    content = new THREE.Group();
    const registry = {};
    const arena = new THREE.Group(), room = new THREE.Group(), court = new THREE.Group(), trainer = new THREE.Group();
    trainer.userData.zone = 'coach';
    arena.add(court, trainer);
    content.add(arena, room);
    let boards = court;
    if (shown.has('floor')) {
      boards = new THREE.Group();
      boards.userData.zone = 'part:floor';
      court.add(boards);
      (registry.floor ||= []).push(boards);
    }
    ArenaGame.floor(court, shown.has('floor'), boards);
    const hoops = [ArenaGame.hoop(court, -1), ArenaGame.hoop(court, 1)];
    const game = ArenaGame.create(arena, details.five || [], details.rival);
    const stadium = ArenaStadium.build(court, shown, details, registry);
    const coach = ArenaStadium.coach(trainer, want.coach, details.coach);
    const training = ArenaTraining.build(room, shown, registry);
    scene.add(content);
    parts = { arena, room, hoops, game, stadium, coach, training, registry, shown, shot: -1 };
    hemi.intensity = shown.has('lights') ? 0.36 : 0.5;
    return true;
  }

  // ── Camera ───────────────────────────────────────────────────────
  function shots(ballX) {
    const big = parts.shown.has('deck') || parts.shown.has('jumbotron') || parts.shown.has('lights');
    const wide = big ? { eye: [0, 22.5, 35], look: [0, 3.2, -3] } : { eye: [0, 18, 29.5], look: [0, 0.8, -2.4] };
    const mine = PARTS.stadium.filter(p => want.owned[p.id] && p.id !== 'plaza').map(p => SPOTS[p.id]);   // the plaza is outside
    return {
      wide,
      courtside: { eye: [ballX * 0.55, 3.6, 13.4], look: [ballX * 0.85, 1.5, -1] },
      tour: [
        wide,
        { eye: [5.5, 4.4, 6.5], look: [12.4, 2.6, -0.4] },
        { eye: [-3, 2.6, -1.5], look: [-8.5, 1.4, -8.6] },
        ...mine,
        { eye: [8, 5, 3], look: [-4, 3.4, -14] },
        { eye: [-24, 13, 17], look: [2, 2, -3] },
        wide,
      ],
    };
  }

  // Turns the camera around the point it looks at.
  const orbit = ({ eye: from, look }, angle) => {
    const x = from[0] - look[0], z = from[2] - look[2], c = Math.cos(angle), s = Math.sin(angle);
    return { eye: [look[0] + x * c + z * s, from[1], look[2] - x * s + z * c], look };
  };

  function target() {
    const ballX = ArenaGame.ballAt(clock).at[0], all = shots(ballX);
    if (view === 'courtside') return all.courtside;
    if (view === 'part') return orbit(SPOTS[want.selected], azimuth);
    if (view === 'training') {
      const radius = 46, up = 0.74, look = [0, 0, -0.2];
      return { eye: [look[0] + Math.sin(azimuth) * radius * Math.cos(up), 1 + radius * Math.sin(up), look[2] + Math.cos(azimuth) * radius * Math.cos(up)], look };
    }
    if (view === 'tour') {
      const at = (performance.now() - tourStart) / 4200, i = Math.floor(at);
      if (i >= all.tour.length - 1) { setView('broadcast'); return all.wide; }
      const k = Math.min(1, (at - i) * 1.35), e = k * k * (3 - 2 * k), a = all.tour[i], b = all.tour[i + 1];
      return { eye: lerp(a.eye, b.eye, e), look: lerp(a.look, b.look, e) };
    }
    return orbit(all.wide, azimuth);
  }

  function aim(dt) {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return false;
    const aspect = w / h, goal = target();
    renderer.setSize(w, h, false);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    // Narrow screens step back so the whole court stays in the picture.
    const back = Math.max(1, (view === 'courtside' || view === 'part' ? 1.2 : 1.4) / aspect);
    scene.fog.near = 60 * back;     // stepping back must not sink the court into the haze
    scene.fog.far = 118 * back;
    const wanted = { eye: goal.eye.map((v, i) => goal.look[i] + (v - goal.look[i]) * back), look: goal.look };
    const k = !eye || still.matches || drag ? 1 : 1 - Math.exp(-dt * 4.5);
    eye = eye ? { eye: lerp(eye.eye, wanted.eye, k), look: lerp(eye.look, wanted.look, k) } : wanted;
    camera.position.set(...eye.eye);
    camera.lookAt(...eye.look);
    return true;
  }

  // ── ＋ tags over the parts you do not own yet ─────────────────────
  function makeTags(el) {
    const layer = document.createElement('div');
    layer.className = 'arena-tags';
    // Only parts you can build now get a tag; locked ones are still in the list below.
    tags = Object.values(PARTS).flat().filter(p => !want.owned[p.id] && (!p.needs || want.owned[p.needs])).map(p => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `arena-tag${want.coins >= p.price ? ' can' : ''}`;
      b.innerHTML = `＋ ${SPOTS[p.id].short} <small>${p.price}</small>`;
      b.setAttribute('aria-label', `See ${p.name}, ${p.price} coins`);
      b.onclick = () => pick(`part:${p.id}`);
      b.hidden = true;
      layer.appendChild(b);
      return { id: p.id, el: b };
    });
    el.appendChild(layer);
  }

  function placeTags() {
    const w = host.clientWidth, h = host.clientHeight, v = new THREE.Vector3(), placed = [];
    const room = view === 'training';
    camera.updateMatrixWorld();
    const seen = tags.map(tag => {
      let spot = null;
      if ((view === 'broadcast' || room) && inRoom(tag.id) === room) {
        v.set(...SPOTS[tag.id].at).project(camera);
        if (v.z < 1) spot = { tag, x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h };
      }
      tag.el.hidden = !spot;
      return spot;
    }).filter(Boolean).sort((a, b) => a.y - b.y);
    seen.forEach(({ tag, x, y }) => {
      const tw = tag.el.offsetWidth, th = tag.el.offsetHeight;
      const left = Math.max(4, Math.min(w - tw - 4, x - tw / 2));
      let top = Math.max(4, y - th / 2);
      for (let again = true; again;) {   // move down until it no longer covers another tag
        again = false;
        placed.forEach(o => { if (left < o.left + o.tw && left + tw > o.left && top < o.top + o.th + 3 && top + th + 3 > o.top) { top = o.top + o.th + 4; again = true; } });
      }
      top = Math.min(top, h - th - 44);
      placed.push({ left, top, tw, th });
      tag.el.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
    });
  }

  // ── A new part rises into place ──────────────────────────────────
  function startGrow(id) {
    const count = 160, spot = SPOTS[id].burst || SPOTS[id].at;
    const flakes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), count);
    for (let i = 0; i < count; i++) flakes.setColorAt(i, ArenaKit.color(['#facc15', '#fb923c', '#ffffff', '#38bdf8'][i % 4]));
    flakes.frustumCulled = false;
    flakes.raycast = () => {};
    scene.add(flakes);
    burst = { flakes, spot, count };
    grow = { id, from: performance.now() + 350 };
  }
  function endGrow() {
    if (burst) { scene.remove(burst.flakes); burst.flakes.geometry.dispose(); burst.flakes.material.dispose(); burst.flakes.dispose(); }
    burst = grow = null;
  }
  function stepGrow() {
    if (!grow) return;
    const t = (performance.now() - grow.from) / 1000, k = Math.max(0, Math.min(1, t / 1.5));
    const back = 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;            // overshoots a little, then settles
    const drops = grow.id === 'jumbotron' || grow.id === 'lights';
    (parts.registry[grow.id] || []).forEach(g => {
      g.visible = t > 0;
      if (drops) g.position.y = (1 - k) ** 3 * 16; else if (grow.id !== 'floor') g.scale.y = Math.max(0.01, back);
    });
    const dummy = new THREE.Object3D(), { flakes, spot, count } = burst, age = Math.max(0, t - 0.5);
    flakes.visible = t > 0.5;
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996, out = 1.5 + (i % 9) * 0.55, rise = 3 + (i % 7) * 0.8;
      dummy.position.set(spot[0] + Math.cos(a) * out * age, spot[1] + rise * age - 3.2 * age * age, spot[2] + Math.sin(a) * out * age);
      dummy.rotation.set(age * 6 + i, age * 5 + i, i);
      dummy.scale.setScalar(Math.max(0, 1 - age / 2.2));
      dummy.updateMatrix();
      flakes.setMatrixAt(i, dummy.matrix);
    }
    flakes.instanceMatrix.needsUpdate = true;
    if (t > 2.8) endGrow();
  }

  // ── Frames ───────────────────────────────────────────────────────
  function step() {
    stepGrow();
    const game = parts.game.update(clock);
    if (!parts.arena.visible) { parts.training.update(clock); return; }
    (parts.registry.plaza || []).forEach(g => { g.visible = camera.position.z < -30; });   // only when the camera is out there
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
    const blocks = { far: -z / far > 0.45 && z < -11, left: -x / far > 0.55 && x < -17, right: x / far > 0.55 && x > 17, near: false };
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
    placeTags();
    renderer.shadowMap.needsUpdate = !moving || ++frames % 2 === 0;
    renderer.render(scene, camera);
    if (moving) redraw();
  }
  function redraw() { if (!frame) frame = requestAnimationFrame(draw); }

  // ── Buttons ──────────────────────────────────────────────────────
  function setView(next) {
    if (next === view && next !== 'tour' && next !== 'part') return;
    const wasRoom = parts.room.visible;
    view = next;
    const room = view === 'training' || (view === 'part' && inRoom(want.selected));
    azimuth = view === 'training' ? 0.12 : 0;
    if (view === 'tour') tourStart = performance.now();
    if (room !== wasRoom) eye = null;
    parts.arena.visible = !room;
    parts.room.visible = room;
    frames = 1;
    key.position.set(room ? 9 : 7, 24, 11);
    Object.assign(key.shadow.camera, room ? { left: -28, right: 28, top: 22, bottom: -22 } : { left: -19, right: 19, top: 14, bottom: -14 });
    key.shadow.camera.updateProjectionMatrix();
    host.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === (view === 'part' ? (room ? 'training' : '') : view)));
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
    VIEWS.filter(([name]) => name !== 'tour' || !still.matches).forEach(([name, label]) => add(label, () => {
      if (want.selected) pick('none');
      setView(name);
    }, name));
    const full = el.requestFullscreen || el.webkitRequestFullscreen;
    if (full) add('⛶', () => {
      const open = document.fullscreenElement || document.webkitFullscreenElement;
      if (open) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else full.call(el);
    }, null, 'Full screen');
    el.appendChild(bar);
  }

  // Flies to a part's close-up (building a preview of it if you do not own it). null goes back.
  function select(id) {
    if (!want) return;
    const before = want.selected;
    want.selected = id;
    if (!parts || !host) return;   // still loading: mount() reads `want` when it gets there
    endGrow();
    if (id === 'plaza' || before === 'plaza') eye = null;   // too far to fly: cut there
    const room = parts.room.visible;
    if (build()) { parts.arena.visible = !room; parts.room.visible = room; }
    if (id) setView('part');
    else if (before) { view = ''; setView(inRoom(before) ? 'training' : 'broadcast'); }
    tags.forEach(tag => { tag.el.hidden = true; });
    redraw();
  }

  // Puts the arena into el. One renderer is reused, so re-rendering the page does not pile up WebGL contexts.
  // wanted: { coach, owned, selected, fresh, coins }. hooks: { pick(zone), card (element laid over the picture) }.
  async function mount(el, wanted, hooks, info = {}) {
    const mine = want = { ...wanted };
    try {
      await Lab.loadThree();
      await document.fonts?.load("32px 'Bebas Neue'").catch(() => {});
      if (!el.isConnected || want !== mine) return;
      if (!renderer) create();
      endGrow();
      host = el;
      pick = hooks.pick;
      details = info;
      builtKey = '';
      eye = null;
      onScreen = true;
      if (watcher) watcher.disconnect();
      if (window.IntersectionObserver) {
        watcher = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; if (onScreen) redraw(); });
        watcher.observe(el);
      }
      el.textContent = '';
      el.appendChild(renderer.domElement);
      makeTags(el);
      toolbar(el);
      el.appendChild(hooks.card);
      const count = list => list.filter(p => want.owned[p.id]).length;
      renderer.domElement.setAttribute('aria-label',
        `Your arena: a live game. ${count(PARTS.stadium)} of ${PARTS.stadium.length} stadium parts and ${count(PARTS.training)} of ${PARTS.training.length} training parts built`);
      if (resizer) { resizer.disconnect(); resizer.observe(el); }
      build();
      view = '';
      parts.room.visible = false;
      setView(want.selected ? 'part' : 'broadcast');
      if (want.fresh) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        if (!still.matches) startGrow(want.fresh);
      }
    } catch (e) {
      console.error(e);
      el.remove();   // the part tiles below work without it
    }
  }

  return { mount, select };
})();
