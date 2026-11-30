// ── Visualize 3D lab: core (three.js world, orbit controls, shell UI, presets) ──
// Topic modes (lab-net.js, lab-threads.js, ...) call Lab.register({id,title,icon,blurb,make(ctx)}).
// make(ctx) returns {reset(), presets:[{id,name,steps:()=>[{say,do,wait}]}], busy(), skeleton(), dispose()}.
const Lab = (function () {
  const MODES = [];
  let threeP = null, world = null, inst = null, ctx = null, curId = null, script = null;

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function loadThree() {
    if (window.THREE) return Promise.resolve();
    if (threeP) return threeP;
    threeP = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
      s.onload = res;
      s.onerror = () => { threeP = null; rej(new Error('three.js failed to load')); };
      document.head.appendChild(s);
    });
    return threeP;
  }

  // ── World: scene, camera, orbit, helpers ──────────────────────────
  class World {
    constructor(el) {
      const T = THREE;
      this.el = el;
      this.scene = new T.Scene();
      this.camera = new T.PerspectiveCamera(45, 1, 0.1, 300);
      this.renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      el.appendChild(this.renderer.domElement);
      this.scene.add(new T.AmbientLight(0xffffff, 0.8));
      const d = new T.DirectionalLight(0xffffff, 0.65);
      d.position.set(6, 14, 9);
      this.scene.add(d);
      this.root = new T.Group();
      this.scene.add(this.root);
      this.frames = []; this.movers = new Set(); this.fx = [];
      this.orbit = { th: 0.5, ph: 1.0, r: 26, tx: 0, ty: 0, tz: 0 };
      this.w = 0; this.h = 0; this.last = performance.now();
      this.theme = '';
      this.grid = null;
      this.bindInput();
      this.loop = this.loop.bind(this);
      requestAnimationFrame(this.loop);
    }
    isDark() { return document.documentElement.getAttribute('data-theme') === 'dark'; }
    makeGrid() {
      if (this.grid) { this.scene.remove(this.grid); this.grid.geometry.dispose(); }
      const dark = this.isDark();
      this.grid = new THREE.GridHelper(40, 40, dark ? 0x55555c : 0xb9a99a, dark ? 0x333338 : 0xe3d9cf);
      this.grid.position.y = -0.01;
      this.scene.add(this.grid);
      this.theme = dark ? 'd' : 'l';
    }
    view(th, ph, r, tx = 0, ty = 0, tz = 0) { Object.assign(this.orbit, { th, ph, r, tx, ty, tz }); this.base = { th, ph, r, tx, ty, tz }; }
    resetView() { if (this.base) Object.assign(this.orbit, this.base); }
    clear() {
      const dispose = o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); }
      };
      this.root.traverse(dispose);
      this.root.clear();
      this.frames = []; this.movers.clear(); this.fx = [];
    }
    add(o) { this.root.add(o); return o; }
    remove(o) {
      this.root.remove(o);
      this.movers.delete(o);
      o.traverse(c => { if (c.geometry) c.geometry.dispose(); if (c.material) { if (c.material.map) c.material.map.dispose(); c.material.dispose(); } });
    }
    mat(color, opts) { return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.55, metalness: 0.05 }, opts || {})); }
    box(w, h, d, color, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.mat(color)); m.position.set(x, y, z); return this.add(m); }
    cyl(r, h, color, x = 0, y = 0, z = 0, seg = 28) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), this.mat(color)); m.position.set(x, y, z); return this.add(m); }
    ball(r, color, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), this.mat(color)); m.position.set(x, y, z); return this.add(m); }
    ring(r, tube, color, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 12, 36), this.mat(color)); m.position.set(x, y, z); return this.add(m); }
    setColor(mesh, color) { mesh.material.color.set(color); }
    // Floating text label (canvas sprite). returns sprite with .setText(text, color)
    label(text, o = {}) {
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 112;
      const tex = new THREE.CanvasTexture(cv); tex.minFilter = THREE.LinearFilter;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
      const sc = o.scale || 1;
      sp.scale.set(6.6 * sc, 1.44 * sc, 1); sp.renderOrder = 20;
      sp.setText = (t, color, bg) => {
        const g = cv.getContext('2d'); g.clearRect(0, 0, 512, 112);
        let fs = 46; g.font = '700 ' + fs + 'px system-ui,-apple-system,Segoe UI,sans-serif';
        while (g.measureText(t).width > 470 && fs > 20) { fs -= 2; g.font = '700 ' + fs + 'px system-ui,-apple-system,Segoe UI,sans-serif'; }
        const tw = Math.min(g.measureText(t).width + 40, 508), x = (512 - tw) / 2;
        g.fillStyle = bg || 'rgba(18,18,22,.86)';
        g.beginPath(); g.roundRect ? g.roundRect(x, 14, tw, 84, 26) : g.rect(x, 14, tw, 84); g.fill();
        g.fillStyle = color || '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(t, 256, 57);
        tex.needsUpdate = true;
      };
      sp.setText(text, o.color, o.bg);
      if (o.pos) sp.position.set(o.pos[0], o.pos[1], o.pos[2]);
      return this.add(sp);
    }
    // Animated target position (exponential ease)
    move(o, x, y, z) { o.userData.to = new THREE.Vector3(x, y, z); this.movers.add(o); }
    // Line between two getters (updated every frame)
    line(ga, gb, color, opacity = 0.8) {
      const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
      const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
      l.frustumCulled = false;
      const upd = () => { const a = ga(), b = gb(); if (!a || !b) { l.visible = false; return; } l.visible = true; const p = g.attributes.position; p.setXYZ(0, a.x, a.y, a.z); p.setXYZ(1, b.x, b.y, b.z); p.needsUpdate = true; };
      upd(); this.frames.push(upd);
      l.userData.stop = () => { const i = this.frames.indexOf(upd); if (i >= 0) this.frames.splice(i, 1); };
      return this.add(l);
    }
    // A packet (ball + small label) that flies along points at constant speed
    fly(pts, color, text, cb, speed = 11) {
      const T = THREE, P = pts.map(p => new T.Vector3(p.x, p.y, p.z));
      const b = this.ball(0.34, color, P[0].x, P[0].y, P[0].z);
      b.material.emissive = new T.Color(color); b.material.emissiveIntensity = 0.45;
      const lb = text ? this.label(text, { scale: 0.42 }) : null;
      let seg = 0, dist = 0;
      const lens = []; for (let i = 0; i < P.length - 1; i++) lens.push(P[i].distanceTo(P[i + 1]));
      this.fx.push(dt => {
        dist += speed * dt;
        while (seg < lens.length && dist >= lens[seg]) { dist -= lens[seg]; seg++; }
        if (seg >= lens.length) { this.remove(b); if (lb) this.remove(lb); if (cb) cb(); return true; }
        b.position.lerpVectors(P[seg], P[seg + 1], dist / lens[seg]);
        if (lb) lb.position.set(b.position.x, b.position.y + 0.9, b.position.z);
        return false;
      });
      return b;
    }
    // A short-lived beam between two points
    beam(a, b, color, ms = 500) {
      const l = this.line(() => a, () => b, color, 1);
      let t = 0;
      this.fx.push(dt => { t += dt * 1000; l.material.opacity = Math.max(0, 1 - t / ms); if (t >= ms) { l.userData.stop(); this.remove(l); return true; } return false; });
    }
    pulse(o, k = 1.35, ms = 380) {
      let t = 0;
      this.fx.push(dt => { t += dt * 1000; const u = Math.min(1, t / ms); const s = 1 + (k - 1) * Math.sin(Math.PI * u); o.scale.setScalar(s); if (u >= 1) { o.scale.setScalar(1); return true; } return false; });
    }
    bindInput() {
      const c = this.renderer.domElement, ptrs = new Map();
      let pinch = 0;
      c.style.touchAction = 'none';
      c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); pinch = 0; });
      c.addEventListener('pointermove', e => {
        const p = ptrs.get(e.pointerId); if (!p) return;
        const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
        const o = this.orbit;
        if (ptrs.size === 1) { o.th -= dx * 0.008; o.ph = Math.max(0.15, Math.min(1.5, o.ph - dy * 0.008)); }
        else if (ptrs.size === 2) {
          const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
          if (pinch) o.r = Math.max(8, Math.min(60, o.r * pinch / d));
          pinch = d;
        }
      });
      const up = e => { ptrs.delete(e.pointerId); pinch = 0; };
      c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
      c.addEventListener('wheel', e => { e.preventDefault(); this.orbit.r = Math.max(8, Math.min(60, this.orbit.r * (1 + Math.sign(e.deltaY) * 0.09))); }, { passive: false });
      c.addEventListener('dblclick', () => this.resetView());
    }
    loop(now) {
      requestAnimationFrame(this.loop);
      const dt = Math.min(0.25, (now - this.last) / 1000); this.last = now;
      if (!this.el.offsetParent) return;
      const cw = this.el.clientWidth, ch = this.el.clientHeight;
      if (cw !== this.w || ch !== this.h) { this.w = cw; this.h = ch; this.renderer.setSize(cw, ch, false); this.renderer.domElement.style.width = cw + 'px'; this.renderer.domElement.style.height = ch + 'px'; this.camera.aspect = cw / Math.max(1, ch); this.camera.updateProjectionMatrix(); }
      if (this.theme !== (this.isDark() ? 'd' : 'l')) this.makeGrid();
      const k = 1 - Math.pow(0.0008, dt);
      this.movers.forEach(o => { if (o.userData.to) o.position.lerp(o.userData.to, k); });
      const cur = this.fx; this.fx = [];            // effects started inside a callback land in the new list
      for (const f of cur) if (!f(dt)) this.fx.push(f);
      for (const f of this.frames) f(dt, now);
      const o = this.orbit, asp = this.camera.aspect, fit = asp < 1.5 ? 1.5 / asp : 1;
      const r = o.r * fit;
      this.camera.position.set(o.tx + r * Math.sin(o.ph) * Math.sin(o.th), o.ty + r * Math.cos(o.ph), o.tz + r * Math.sin(o.ph) * Math.cos(o.th));
      this.camera.lookAt(o.tx, o.ty, o.tz);
      this.renderer.render(this.scene, this.camera);
    }
  }

  // ── Shell UI ──────────────────────────────────────────────────────
  function shellHTML() {
    return `<div class="page-wrap lab-page">
      <div class="page-hdr"><h2>Visualize 3D</h2>
        <p>Build a program one system call at a time and watch it run. Drag to rotate, scroll or pinch to zoom, double-click to reset the view.</p></div>
      <div class="seg" id="labTabs">${MODES.map(m => `<button class="seg-btn" data-mode="${m.id}">${icon(m.icon, 18)} ${m.title}</button>`).join('')}</div>
      <div class="lab-grid">
        <div class="lab-stage"><div class="lab-canvas" id="labCanvas"></div>
          <div class="lab-hud" id="labHud"></div>
          <div class="lab-say" id="labSay" hidden></div>
          <button class="btn btn-secondary btn-sm lab-resetview" id="labRV">Reset view</button></div>
        <div class="lab-side">
          <div class="panel lab-preset"><div class="lab-sec-title">Presets</div>
            <div class="lab-row"><select id="labPreset" class="lab-input"></select></div>
            <div class="lab-row"><button class="btn btn-primary btn-sm" id="labPlay">Play</button>
              <button class="btn btn-secondary btn-sm" id="labStep">Step</button>
              <button class="btn btn-secondary btn-sm" id="labStop">Stop</button>
              <button class="btn btn-secondary btn-sm" id="labReset">Clear scene</button></div>
            <div class="lab-desc" id="labDesc"></div></div>
          <div class="panel" id="labBuild"></div>
          <div class="panel lab-msgs"><div class="lab-sec-title">Messages</div><div id="labMsgs"></div></div>
          <div class="panel"><div class="lab-code-hdr"><div class="lab-sec-title">C code (what you have called so far)</div>
            <button class="btn btn-secondary btn-sm" id="labCopy">Copy C skeleton</button></div>
            <div class="lab-code" id="labCode"><span class="lab-empty">Nothing yet. Press a button.</span></div></div>
        </div>
      </div></div>`;
  }

  function makeCtx(mode) {
    const $ = id => document.getElementById(id);
    return {
      world, mode,
      build: $('labBuild'),
      msgs: [],
      msg(text, kind = 'info') {
        this.msgs.unshift({ text, kind });
        this.msgs = this.msgs.slice(0, 5);
        $('labMsgs').innerHTML = this.msgs.map(m => `<div class="lab-m ${m.kind}">${m.text}</div>`).join('');
      },
      clearMsgs() { this.msgs = []; $('labMsgs').innerHTML = '<div class="lab-empty">Errors and hints show up here.</div>'; },
      hud(html) { $('labHud').innerHTML = html; },
      setCode(html) { $('labCode').innerHTML = html || '<span class="lab-empty">Nothing yet. Press a button.</span>'; },
      esc
    };
  }

  function say(t) { const el = document.getElementById('labSay'); if (!el) return; el.hidden = !t; el.innerHTML = t ? esc(t) : ''; }
  function stopScript() { if (script && script.timer) clearTimeout(script.timer); script = null; say(''); }

  function fillPresets() {
    const sel = document.getElementById('labPreset');
    const ps = inst.presets || [];
    sel.innerHTML = ps.map((p, i) => `<option value="${i}">${esc(p.name)}</option>`).join('');
    updateDesc();
  }
  function updateDesc() {
    const ps = (inst && inst.presets) || [], i = +document.getElementById('labPreset').value || 0;
    document.getElementById('labDesc').textContent = ps[i] ? ps[i].desc : '';
  }

  function startScript(auto) {
    const ps = inst.presets || []; if (!ps.length) return;
    stopScript();
    const p = ps[+document.getElementById('labPreset').value || 0];
    inst.reset(); ctx.clearMsgs();
    script = { steps: p.steps(), i: 0, timer: null, auto };
    if (auto) runNext(); else stepNext();
  }
  function stepNext() {
    if (!script) { startScript(false); return; }
    const st = script.steps[script.i];
    if (!st) { say('Preset finished. Now try your own calls, or press Play to watch it again.'); script = null; return; }
    script.i++; say(st.say); st.do();
  }
  function runNext() {
    if (!script) return;
    if (inst.busy && inst.busy()) { script.timer = setTimeout(runNext, 200); return; }
    const st = script.steps[script.i];
    if (!st) { say('Preset finished. Now try your own calls, or press Play to watch it again.'); script = null; return; }
    script.i++; say(st.say); st.do();
    script.timer = setTimeout(runNext, st.wait || 1100);
  }

  function open(id) {
    const mode = MODES.find(m => m.id === id) || MODES[0];
    stopScript();
    if (inst && inst.dispose) inst.dispose();
    curId = mode.id;
    document.querySelectorAll('#labTabs .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === curId));
    world.clear(); world.makeGrid();
    ctx = makeCtx(mode);
    inst = mode.make(ctx);
    ctx.clearMsgs();
    inst.reset();
    fillPresets();
  }

  async function show() {
    const v = document.getElementById('view-lab3d');
    if (!v.dataset.ready) {
      v.innerHTML = shellHTML(); v.dataset.ready = '1';
      v.querySelectorAll('#labTabs .seg-btn').forEach(b => b.onclick = () => { if (b.dataset.mode !== curId) open(b.dataset.mode); });
      document.getElementById('labPlay').onclick = () => startScript(true);
      document.getElementById('labStep').onclick = () => stepNext();
      document.getElementById('labStop').onclick = () => { stopScript(); };
      document.getElementById('labReset').onclick = () => { stopScript(); ctx.clearMsgs(); inst.reset(); };
      document.getElementById('labPreset').onchange = () => { stopScript(); updateDesc(); };
      document.getElementById('labRV').onclick = () => world && world.resetView();
      document.getElementById('labCopy').onclick = () => {
        const text = inst && inst.skeleton ? inst.skeleton() : '';
        const b = document.getElementById('labCopy');
        const done = ok => { b.textContent = ok ? 'Copied' : 'Select + copy manually'; setTimeout(() => b.textContent = 'Copy C skeleton', 1400); };
        if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => done(true), () => done(false)); else done(false);
      };
    }
    const stage = document.getElementById('labCanvas');
    if (!world) {
      stage.innerHTML = '<div class="lab-loading">Loading 3D engine...</div>';
      try { await loadThree(); } catch (e) { stage.innerHTML = '<div class="lab-loading">Could not load three.js (needs internet). Reload to retry.</div>'; return; }
      stage.innerHTML = '';
      world = new World(stage);
    }
    if (!inst) open(curId || MODES[0].id);
  }

  return { register(m) { MODES.push(m); }, show, esc, get world() { return world; } };
})();
