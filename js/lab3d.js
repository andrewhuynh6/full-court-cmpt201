// ── Visualize 3D lab: core (three.js world, orbit controls, shell UI, presets) ──
// Topic modes (lab-net.js, lab-threads.js, ...) call Lab.register({id,title,icon,blurb,make(ctx)}).
// make(ctx) returns {reset(), presets:[{id,name,steps:()=>[{say,do,wait}]}], busy(), skeleton(), dispose()}.
const Lab = (function () {
  const MODES = [];
  let threeP = null, world = null, inst = null, ctx = null, curId = null, script = null, tab = 'build', cView = null, cStarted = false;
  const codeText = {};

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
      this.camera = new T.OrthographicCamera(-10, 10, 10, -10, -400, 900);
      this.renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      el.appendChild(this.renderer.domElement);
      this.scene.add(new T.AmbientLight(0xffffff, 0.5));
      this.scene.add(new T.HemisphereLight(0xffffff, 0x8a7f72, 0.55));
      const d = new T.DirectionalLight(0xffffff, 0.8);
      d.position.set(7, 16, 10);
      this.scene.add(d);
      this.root = new T.Group();
      this.scene.add(this.root);
      this.frames = []; this.movers = new Set(); this.fx = [];
      this.orbit = { th: 0.5, ph: 1.0, r: 26, tx: 0, ty: 0, tz: 0 };
      this.w = 0; this.h = 0; this.last = performance.now(); this.asp = 1.5;
      this.userT = -1e9; this.tween = null; this.snapTh = null; this.fpt = null; this.followObj = null;
      try { this.auto = localStorage.getItem('fc_autocam') !== '0'; } catch (e) { this.auto = true; }
      this.theme = '';
      this.calm = true;      // Watch mode: hold a wide overview; setBuild() changes this
      this.grid = null;
      this.bindInput();
      this.loop = this.loop.bind(this);
      requestAnimationFrame(this.loop);
    }
    isDark() { return document.documentElement.getAttribute('data-theme') === 'dark'; }
    makeGrid() {
      const T = THREE, dark = this.isDark();
      if (this.floor) { [this.floor, this.grid].forEach(o => { this.scene.remove(o); o.geometry.dispose(); if (o.material.map) o.material.map.dispose(); o.material.dispose(); }); }
      const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d');
      const gr = g.createRadialGradient(128, 128, 8, 128, 128, 128);
      if (dark) { gr.addColorStop(0, '#3a3a41'); gr.addColorStop(1, '#1f1f23'); } else { gr.addColorStop(0, '#fffaf2'); gr.addColorStop(1, '#eadfce'); }
      g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
      this.floor = new T.Mesh(new T.CircleGeometry(30, 72), new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv) }));
      this.floor.rotation.x = -Math.PI / 2; this.floor.position.y = -0.02; this.scene.add(this.floor);
      this.grid = new T.GridHelper(48, 48, dark ? 0x4a4a52 : 0xd6c9b6, dark ? 0x303036 : 0xe8decf);
      this.grid.material.transparent = true; this.grid.material.opacity = 0.5; this.grid.position.y = -0.01; this.scene.add(this.grid);
      this.theme = dark ? 'd' : 'l';
    }
    view(th, ph, r, tx = 0, ty = 0, tz = 0) { Object.assign(this.orbit, { th, ph, r, tx, ty, tz }); this.base = { th, ph, r, tx, ty, tz }; }
    resetView() { this.flyTo(this.base); }
    setAuto(on) { this.auto = on; try { localStorage.setItem('fc_autocam', on ? '1' : '0'); } catch (e) { } }
    focusAt(x, y, z, ms = 2400) { this.fpt = { x, y, z, until: performance.now() + ms }; }
    // animate the orbit to another view {th,ph,r,tx,ty,tz}
    flyTo(v, ms = 700) {
      if (!v) return;
      const f = Object.assign({}, this.orbit), t = Object.assign({}, f, v);
      let d = t.th - f.th; d = Math.atan2(Math.sin(d), Math.cos(d)); t.th = f.th + d;
      this.tween = { f, t, el: 0, dur: ms / 1000 }; this.snapTh = null; this.userT = performance.now();
    }
    clear() {
      const dispose = o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); }
      };
      this.root.traverse(dispose);
      this.root.clear();
      this.frames = []; this.movers.clear(); this.fx = []; this.followObj = null; this.fpt = null;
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
    // A packet (envelope + small label) that flies along points at constant speed
    fly(pts, color, text, cb, speed = 15) {
      const T = THREE, P = pts.map(p => new T.Vector3(p.x, p.y, p.z));
      const b = this.envelope(color); b.position.copy(P[0]); this.root.add(b); this.followObj = b;
      const lb = text ? this.label(text, { scale: 0.46 }) : null;
      let seg = 0, dist = 0, tot = 0;
      const lens = []; for (let i = 0; i < P.length - 1; i++) lens.push(P[i].distanceTo(P[i + 1]));
      this.fx.push(dt => {
        dist += speed * dt; tot += speed * dt;
        while (seg < lens.length && dist >= lens[seg]) { dist -= lens[seg]; seg++; }
        if (seg >= lens.length) { if (this.followObj === b) { this.fpt = { x: b.position.x, y: 0, z: b.position.z, until: performance.now() + 1200 }; this.followObj = null; } this.remove(b); if (lb) this.remove(lb); if (cb) cb(); return true; }
        const A = P[seg], B = P[seg + 1];
        b.position.lerpVectors(A, B, dist / lens[seg]); b.position.y += Math.sin(tot * 1.6) * 0.1;
        b.rotation.y = Math.atan2(B.x - A.x, B.z - A.z) + Math.PI / 2 * 0; b.rotation.z = Math.sin(tot * 1.3) * 0.18;
        if (lb) lb.position.set(b.position.x, b.position.y + 1.0, b.position.z);
        return false;
      });
      return b;
    }
    // A short-lived beam between two points
    beam(a, b, color, ms = 500) {
      const l = this.rod(() => a, () => b, color, 0.07, 1);
      l.material.transparent = true; l.material.emissive = new THREE.Color(color); l.material.emissiveIntensity = 0.8;
      let t = 0;
      this.fx.push(dt => { t += dt * 1000; l.material.opacity = Math.max(0, 1 - t / ms); if (t >= ms) { l.userData.stop(); this.remove(l); return true; } return false; });
    }
    pulse(o, k = 1.35, ms = 380) {
      let t = 0;
      this.fx.push(dt => { t += dt * 1000; const u = Math.min(1, t / ms); const s = 1 + (k - 1) * Math.sin(Math.PI * u); o.scale.setScalar(s); if (u >= 1) { o.scale.setScalar(1); return true; } return false; });
    }
    // ── richer models (all built with origin at ground level) ─────────
    rgeo(w, h, d, r) {
      const T = THREE; r = Math.max(0.01, Math.min(r, w / 2 - 0.005, h / 2 - 0.005, d / 2 - 0.005));
      const a = w / 2 - r, b = h / 2 - r, s = new T.Shape();
      s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); s.lineTo(-a, -b);
      const g = new T.ExtrudeGeometry(s, { depth: Math.max(0.002, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 3, curveSegments: 1 });
      g.center(); return g;
    }
    rbox(w, h, d, color, x = 0, y = 0, z = 0, r = 0.12, parent) {
      const m = new THREE.Mesh(this.rgeo(w, h, d, r), this.mat(color)); m.position.set(x, y, z);
      (parent || this.root).add(m); return m;
    }
    grp(x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); this.root.add(g); return g; }
    part(g, geo, color, x = 0, y = 0, z = 0, o) { const m = new THREE.Mesh(geo, this.mat(color, o)); m.position.set(x, y, z); g.add(m); return m; }
    glow(color, k = 1) { return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.4 }); }
    blob(g, r) {
      if (!this._blobTex) {
        const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d');
        const gr = c.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,.34)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = gr; c.fillRect(0, 0, 64, 64); this._blobTex = new THREE.CanvasTexture(cv);
      }
      const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: this._blobTex, transparent: true, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.y = 0.03; g.add(m); return m;
    }
    blink(list, speed = 300) { this.frames.push((dt, now) => list.forEach((l, i) => { l.material.emissiveIntensity = 0.25 + 0.9 * Math.abs(Math.sin(now / speed + i * 1.7)); })); }
    server() {
      const g = this.grp(), leds = [];
      this.rbox(2.6, 4, 2.2, 0x2f3b4e, 0, 2, 0, 0.2, g);
      for (let i = 0; i < 5; i++) {
        this.rbox(2.2, 0.36, 0.12, 0x4a5a74, 0, 0.9 + i * 0.66, 1.1, 0.05, g);
        const l = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), this.glow(i % 3 === 2 ? 0xfacc15 : 0x22c55e)); l.position.set(0.88, 0.9 + i * 0.66, 1.18); g.add(l); leds.push(l);
      }
      this.rbox(2.3, 0.14, 1.9, 0x3a475b, 0, 4.05, 0, 0.05, g);
      this.blink(leds); this.blob(g, 2.6); return g;
    }
    laptop() {
      const g = this.grp();
      this.rbox(2.7, 0.16, 1.9, 0x9aa3b2, 0, 0.1, 0.2, 0.06, g);
      this.rbox(2.2, 0.03, 1.1, 0x1f2937, 0, 0.2, 0.35, 0.02, g);
      const hinge = new THREE.Group(); hinge.position.set(0, 0.18, -0.7); hinge.rotation.x = -0.18; g.add(hinge);
      this.rbox(2.7, 1.75, 0.12, 0x1f2937, 0, 0.9, 0, 0.06, hinge);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.38, 1.42), this.glow(0x2563eb, 0.7)); scr.position.set(0, 0.9, 0.07); hinge.add(scr);
      g.userData.screen = scr; this.blob(g, 2.4); return g;
    }
    router() {
      const g = this.grp(), leds = [];
      this.rbox(3.2, 0.5, 1.9, 0x334155, 0, 0.25, 0, 0.14, g);
      for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), this.glow(i % 2 ? 0x22c55e : 0x38bdf8)); l.position.set(-0.9 + i * 0.6, 0.52, 0.55); g.add(l); leds.push(l); }
      [-1, 1].forEach(s => { const a = this.part(g, new THREE.CylinderGeometry(0.05, 0.06, 1.7, 8), 0x475569, s * 1.2, 1.3, -0.5); a.rotation.z = -s * 0.22; this.part(g, new THREE.SphereGeometry(0.11, 10, 8), 0x94a3b8, s * 1.2 - s * 0.19, 2.15, -0.5); });
      this.blink(leds, 220); this.blob(g, 2.8); return g;
    }
    jack() {
      const g = this.grp();
      this.rbox(1.1, 0.5, 1.1, 0x1f2937, 0, 0.25, 0, 0.16, g);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.09, 10, 28), this.glow(0x94a3b8, 0.6)); ring.rotation.x = Math.PI / 2; ring.position.y = 0.52; g.add(ring);
      this.part(g, new THREE.CylinderGeometry(0.26, 0.26, 0.06, 20), 0x0b0f17, 0, 0.5, 0);
      [-0.1, 0.1].forEach(x => this.part(g, new THREE.BoxGeometry(0.06, 0.12, 0.14), 0xfbbf24, x, 0.56, 0));
      g.userData.ring = ring; this.blob(g, 1); return g;
    }
    setJack(g, color) { g.userData.ring.material.color.set(color); g.userData.ring.material.emissive.set(color); }
    envelope(color) {
      const g = new THREE.Group(), T = THREE;
      const body = new T.Mesh(this.rgeo(0.95, 0.1, 0.64, 0.04), this.mat(0xf8fafc)); g.add(body);
      const sh = new T.Shape(); sh.moveTo(-0.46, 0); sh.lineTo(0.46, 0); sh.lineTo(0, -0.3); sh.lineTo(-0.46, 0);
      const flap = new T.Mesh(new T.ShapeGeometry(sh), this.glow(color, 0.5)); flap.rotation.x = -Math.PI / 2; flap.position.set(0, 0.07, -0.3); g.add(flap);
      const seal = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 0.04, 14), this.glow(color, 0.9)); seal.position.set(0, 0.08, 0.0); g.add(seal);
      return g;
    }
    worker(color) {
      const g = this.grp(), inner = new THREE.Group(); g.add(inner);
      const body = this.part(inner, new THREE.CylinderGeometry(0.34, 0.46, 0.95, 18), color, 0, 0.62, 0);
      this.part(inner, new THREE.SphereGeometry(0.46, 18, 12), color, 0, 0.2, 0, { roughness: 0.6 }).scale.y = 0.55;
      this.part(inner, new THREE.SphereGeometry(0.36, 18, 14), 0xffe0c2, 0, 1.38, 0);
      const hat = this.part(inner, new THREE.SphereGeometry(0.4, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0xfacc15, 0, 1.46, 0);
      this.part(inner, new THREE.CylinderGeometry(0.46, 0.46, 0.05, 20), 0xfacc15, 0, 1.46, 0.04);
      [-0.13, 0.13].forEach(x => this.part(inner, new THREE.SphereGeometry(0.045, 8, 6), 0x1f2937, x, 1.4, 0.33));
      [-1, 1].forEach(s => { const a = this.part(inner, new THREE.CylinderGeometry(0.09, 0.09, 0.7, 8), color, s * 0.48, 0.78, 0.05); a.rotation.z = s * 0.35; });
      g.userData = { inner, body, hat, mode: 'idle' };
      this.frames.push((dt, now) => {
        const m = g.userData.mode;
        inner.position.y = m === 'busy' ? Math.abs(Math.sin(now / 130)) * 0.2 : 0;
        inner.rotation.z = m === 'wait' ? Math.sin(now / 260) * 0.09 : 0;
        inner.rotation.y = m === 'busy' ? Math.sin(now / 200) * 0.25 : 0;
      });
      this.blob(g, 0.9); return g;
    }
    setWorker(g, color, mode, hat) {
      g.userData.body.material.color.set(color); g.userData.mode = mode;
      g.userData.inner.children.forEach(c => { if (c.geometry && c.geometry.type === 'SphereGeometry' && c.scale.y < 1) c.material.color.set(color); if (c.geometry && c.geometry.type === 'CylinderGeometry' && c.geometry.parameters.height === 0.7) c.material.color.set(color); });
      if (hat) g.userData.hat.material.color.set(hat);
    }
    padlock() {
      const g = this.grp();
      this.rbox(1.5, 0.35, 1.5, 0x475569, 0, 0.17, 0, 0.12, g);
      const body = this.rbox(1.1, 0.9, 0.6, 0x22c55e, 0, 0.9, 0, 0.18, g);
      this.part(g, new THREE.CylinderGeometry(0.07, 0.07, 0.32, 8), 0x0f172a, 0, 0.88, 0.31).rotation.x = Math.PI / 2;
      const sh = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.08, 10, 24, Math.PI), this.mat(0xcbd5e1, { metalness: 0.6 })); sh.position.set(0, 1.35, 0); g.add(sh);
      g.userData = { body, sh, locked: false };
      g.userData.setLocked = L => { g.userData.locked = L; body.material.color.set(L ? 0xdc2626 : 0x22c55e); sh.position.y = L ? 1.35 : 1.7; sh.rotation.y = L ? 0 : 0.9; };
      this.blob(g, 1.5); return g;
    }
    chip() {
      const g = this.grp();
      this.rbox(3.2, 0.3, 3.2, 0x1e3a4a, 0, 0.15, 0, 0.12, g);
      for (let i = 0; i < 8; i++) { const o = -1.4 + i * 0.4; [[o, 1.62, 0.3, 0.14], [o, -1.62, 0.3, 0.14]].forEach(([x, z]) => this.part(g, new THREE.BoxGeometry(0.16, 0.08, 0.3), 0xd4a017, x, 0.12, z)); [[1.62, o], [-1.62, o]].forEach(([x, z]) => this.part(g, new THREE.BoxGeometry(0.3, 0.08, 0.16), 0xd4a017, x, 0.12, z)); }
      const die = this.rbox(1.7, 0.18, 1.7, 0x94a3b8, 0, 0.38, 0, 0.08, g); die.material = this.glow(0x475569, 0.1);
      g.userData.die = die; g.userData.setActive = on => { die.material.emissive.set(on ? 0x22d3ee : 0x475569); die.material.color.set(on ? 0x22d3ee : 0x475569); die.material.emissiveIntensity = on ? 0.9 : 0.1; };
      this.blob(g, 2.4); return g;
    }
    arrow(color) {
      const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
      this.part(inner, new THREE.ConeGeometry(0.3, 0.55, 16), color, 0, 0.28, 0).rotation.x = Math.PI;
      this.part(inner, new THREE.CylinderGeometry(0.1, 0.1, 0.7, 10), color, 0, 0.9, 0);
      this.root.add(g);
      this.frames.push((dt, now) => { inner.position.y = Math.sin(now / 250) * 0.12; });
      return g;
    }
    disk() {
      const g = this.grp();
      this.rbox(4.2, 0.7, 4.2, 0x334155, 0, 0.35, 0, 0.2, g);
      const pl = this.part(g, new THREE.CylinderGeometry(1.5, 1.5, 0.14, 40), 0xcbd5e1, 0, 0.78, 0, { metalness: 0.5, roughness: 0.3 });
      this.part(g, new THREE.CylinderGeometry(0.4, 0.4, 0.18, 24), 0x64748b, 0, 0.8, 0);
      [0.55, 0.95, 1.3].forEach(r => { const t = this.part(g, new THREE.TorusGeometry(r, 0.012, 6, 40), 0x94a3b8, 0, 0.86, 0); t.rotation.x = Math.PI / 2; });
      const arm = this.part(g, new THREE.BoxGeometry(1.9, 0.07, 0.14), 0x1f2937, 1.1, 0.9, 1.5); arm.rotation.y = 0.7;
      this.frames.push(dt => { pl.rotation.y += dt * 1.2; });
      this.blob(g, 3); return g;
    }
    // static rod between two getters (cable); updated every frame
    rod(ga, gb, color, r = 0.08, op = 1) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 8), new THREE.MeshStandardMaterial({ color, roughness: 0.6, transparent: op < 1, opacity: op }));
      const up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3();
      const upd = () => { const a = ga(), b = gb(); if (!a || !b) { m.visible = false; return; } m.visible = true; d.set(b.x - a.x, b.y - a.y, b.z - a.z); const L = d.length() || 0.001; m.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); m.scale.set(1, L, 1); m.quaternion.setFromUnitVectors(up, d.normalize()); };
      upd(); this.frames.push(upd); m.userData.stop = () => { const i = this.frames.indexOf(upd); if (i >= 0) this.frames.splice(i, 1); };
      return this.add(m);
    }
    // glowing beads flowing along an arc between two getters
    stream(ga, gb, color, n = 8, lift = 2.4, text) {
      const beads = [], tag = text ? this.label(text, { scale: 0.4 }) : null;
      for (let i = 0; i < n; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), this.glow(color, 0.9)); this.root.add(b); beads.push(b); }
      const f = (dt, now) => {
        const a = ga(), b = gb(); if (!a || !b) { beads.forEach(x => { x.visible = false; }); if (tag) tag.visible = false; return; }
        if (tag) { tag.visible = true; tag.position.set((a.x + b.x) / 2, (a.y + b.y) / 2 + lift / 2 + 0.45, (a.z + b.z) / 2); }
        beads.forEach((m, i) => { const t = ((now / 1600) + i / n) % 1, u = 1 - t; m.visible = true;
          m.position.set(u * u * a.x + 2 * u * t * (a.x + b.x) / 2 + t * t * b.x, u * u * a.y + 2 * u * t * ((a.y + b.y) / 2 + lift) + t * t * b.y, u * u * a.z + 2 * u * t * (a.z + b.z) / 2 + t * t * b.z); });
      };
      this.frames.push(f);
      return { stop: () => { const i = this.frames.indexOf(f); if (i >= 0) this.frames.splice(i, 1); beads.forEach(b => this.remove(b)); if (tag) this.remove(tag); } };
    }
    // small square text tile sprite (1-3 chars); returns sprite with .setCh(text)
    glyph(size = 0.74) {
      const cv = document.createElement('canvas'); cv.width = cv.height = 96;
      const tex = new THREE.CanvasTexture(cv);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
      sp.scale.set(size, size, 1); sp.renderOrder = 15;
      sp.setCh = c => {
        const g = cv.getContext('2d'); g.clearRect(0, 0, 96, 96);
        const t = c === '\0' ? '·' : c === '\n' ? '↵' : c === ' ' ? '␣' : String(c);
        const fs = t.length > 2 ? 38 : t.length > 1 ? 50 : 64;
        g.font = '700 ' + fs + 'px ui-monospace,Menlo,monospace'; g.fillStyle = '#fff'; g.strokeStyle = 'rgba(0,0,0,.75)'; g.lineWidth = 6; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.strokeText(t, 48, 50); g.fillText(t, 48, 50); tex.needsUpdate = true;
      };
      return this.add(sp);
    }
    bindInput() {
      const c = this.renderer.domElement, ptrs = new Map();
      let pinch = 0, moved = 0;
      c.style.touchAction = 'none';
      c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); pinch = 0; moved = 0; this.userT = performance.now(); this.tween = null; this.snapTh = null; });
      c.addEventListener('pointermove', e => {
        const p = ptrs.get(e.pointerId); if (!p) return;
        const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
        const o = this.orbit; moved += Math.abs(dx) + Math.abs(dy); this.userT = performance.now();
        if (ptrs.size === 1) { o.th -= dx * 0.008; o.ph = Math.max(0.2, Math.min(1.45, o.ph - dy * 0.008)); }
        else if (ptrs.size === 2) {
          const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
          if (pinch) o.r = Math.max(8, Math.min(60, o.r * pinch / d));
          pinch = d;
        }
      });
      const up = e => { ptrs.delete(e.pointerId); pinch = 0; if (!ptrs.size && moved > 6) { const q = Math.PI / 4; this.snapTh = Math.round(this.orbit.th / q) * q; } };
      c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
      c.addEventListener('wheel', e => { e.preventDefault(); this.userT = performance.now(); this.tween = null; this.orbit.r = Math.max(8, Math.min(60, this.orbit.r * (1 + Math.sign(e.deltaY) * 0.09))); }, { passive: false });
      c.addEventListener('dblclick', () => this.resetView());
    }
    loop(now) {
      requestAnimationFrame(this.loop);
      const dt = Math.max(0, Math.min(0.25, (now - this.last) / 1000)); this.last = now;
      if (!this.el.offsetParent) return;
      const cw = this.el.clientWidth, ch = this.el.clientHeight;
      if (cw !== this.w || ch !== this.h) { this.w = cw; this.h = ch; this.renderer.setSize(cw, ch, false); this.renderer.domElement.style.width = cw + 'px'; this.renderer.domElement.style.height = ch + 'px'; this.asp = cw / Math.max(1, ch); }
      if (this.theme !== (this.isDark() ? 'd' : 'l')) this.makeGrid();
      const k = 1 - Math.pow(0.0008, dt);
      this.movers.forEach(o => { if (o.userData.to) o.position.lerp(o.userData.to, k); });
      const cur = this.fx; this.fx = [];            // effects started inside a callback land in the new list
      for (const f of cur) if (!f(dt)) this.fx.push(f);
      for (const f of this.frames) f(dt, now);
      const o = this.orbit, ease = 1 - Math.pow(0.04, dt);
      if (this.tween) {
        const tw = this.tween; tw.el += dt; const u = Math.min(1, tw.el / tw.dur), e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        for (const kx of ['th', 'ph', 'r', 'tx', 'ty', 'tz']) o[kx] = tw.f[kx] + (tw.t[kx] - tw.f[kx]) * e;
        if (u >= 1) this.tween = null;
      } else {
        if (this.snapTh != null) { o.th += (this.snapTh - o.th) * ease; if (Math.abs(this.snapTh - o.th) < 0.002) { o.th = this.snapTh; this.snapTh = null; } }
        if (this.auto && !this.calm && this.base && now - this.userT > 4500) {
          let f = null; const fo = this.followObj;
          if (fo && fo.parent) f = fo.position; else if (this.fpt && performance.now() < this.fpt.until) f = this.fpt;
          const b = this.base;
          o.tx += ((f ? f.x : b.tx) - o.tx) * ease * 0.6; o.ty += ((f ? 0.4 : b.ty) - o.ty) * ease * 0.6; o.tz += ((f ? f.z : b.tz) - o.tz) * ease * 0.6;
          o.r += ((f ? b.r * 0.72 : b.r) - o.r) * ease * 0.6;
        }
      }
      const asp = this.asp, fit = asp < 1.5 ? 1.5 / asp : 1, hh = o.r * 0.43 * fit * (window.innerWidth < 600 ? 1.1 : this.calm || this.w < 700 ? 1.22 : 1), cam = this.camera;
      cam.left = -hh * asp; cam.right = hh * asp; cam.top = hh; cam.bottom = -hh; cam.updateProjectionMatrix();
      const ly = o.ty + (this.calm ? 1.4 : 0);            // Watch mode sits the scene a little lower so tall models fit
      cam.position.set(o.tx + 160 * Math.sin(o.ph) * Math.sin(o.th), ly + 160 * Math.cos(o.ph), o.tz + 160 * Math.sin(o.ph) * Math.cos(o.th));
      cam.lookAt(o.tx, ly, o.tz);
      this.renderer.render(this.scene, this.camera);
    }
  }

  // ── Shell UI ──────────────────────────────────────────────────────
  function shellHTML() {
    return `<div class="page-wrap lab-page">
      <div class="page-hdr"><h2>Visualize 3D</h2>
        <p>Pick an example and press Play. Drag the scene to turn it.</p></div>
      <div class="seg" id="labTabs">${MODES.map(m => `<button class="seg-btn" data-mode="${m.id}">${icon(m.icon, 18)} ${m.title}</button>`).join('')}</div>
      <div class="lab-grid">
        <div class="lab-main">
          <div class="lab-stage"><div class="lab-canvas" id="labCanvas"></div>
            <div class="lab-hud" id="labHud"></div>
            <div class="lab-corner"><button class="btn btn-secondary btn-sm" id="labKey" aria-pressed="false" title="What the colours mean">? Key</button>
              <button class="btn btn-secondary btn-sm" id="labRV">Reset view</button></div>
            <div class="lab-views" id="labViews"></div></div>
          <div class="panel lab-watch">
            <div class="lab-row"><select id="labPreset" class="lab-input" aria-label="Example"></select>
              <button class="btn btn-primary btn-sm" id="labPlay">Play</button>
              <button class="btn btn-secondary btn-sm" id="labStep">Next step</button>
              <button class="btn btn-secondary btn-sm" id="labReset">Restart</button>
              <button class="btn btn-secondary btn-sm lab-buildbtn" id="labMode">Build it yourself</button></div>
            <div class="lab-count" id="labCount"></div>
            <div class="lab-say" id="labSay" aria-live="polite"></div>
            <div id="labNote"></div>
            <div class="lab-desc" id="labDesc"></div>
          </div>
        </div>
        <div class="lab-side">
          <div class="lab-tabs2" id="labTabs2"><button data-t="build" class="on">Build with buttons</button><button data-t="code" id="labCodeTab">Type code</button></div>
          <div class="panel" id="labBuild"></div>
          <div class="panel" id="labEditor" hidden>
            <div class="lab-row"><div class="lab-sec-title" style="margin:0">Type code, watch it run</div><select id="labEx" class="lab-input"></select></div>
            <textarea id="labTA" class="lab-ta" spellcheck="false" rows="14" autocapitalize="off" autocomplete="off"></textarea>
            <div id="labView" class="lab-view" hidden></div>
            <div class="lab-row"><button class="btn btn-primary btn-sm" id="labCRun">Run</button><button class="btn btn-secondary btn-sm" id="labCStep">Step</button><button class="btn btn-secondary btn-sm" id="labCEdit">Edit</button></div>
            <div id="labCErr"></div>
            <div class="lab-desc" id="labCHelp"></div>
          </div>
          <div class="panel lab-msgs"><div class="lab-sec-title">Messages</div><div id="labMsgs"></div></div>
          <div class="panel"><div class="lab-sec-title">Sequence: who talks to whom (click a row to look there)</div><div class="lab-seq" id="labSeq"></div></div>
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
        if (kind !== 'info') $('labNote').innerHTML = `<div class="lab-m ${kind}">${text}</div>`;
      },
      clearMsgs() { this.msgs = []; $('labMsgs').innerHTML = '<div class="lab-empty">Errors and hints show up here.</div>'; $('labNote').innerHTML = ''; },
      hud(html) { $('labHud').innerHTML = html; },
      setCode(html) { $('labCode').innerHTML = html || '<span class="lab-empty">Nothing yet. Press a button.</span>'; },
      esc,
      seq: makeSeq()
    };
  }

  // ── Sequence diagram (lanes + events) ─────────────────────────────
  function makeSeq() {
    const q = { lanes: [], ev: [], nid: 1, raf: 0 };
    const draw = () => { if (q.raf) return; q.raf = setTimeout(() => { q.raf = 0; drawSeq(q); }, 30); };
    q.api = {
      lanes(a) { q.lanes = a.slice(); draw(); },
      add(e) { e.id = q.nid++; q.ev.push(e); if (q.ev.length > 90) q.ev.shift(); draw(); return e.id; },
      update(id, p) { const e = q.ev.find(x => x.id === id); if (e) { Object.assign(e, p); draw(); } },
      clear() { q.ev = []; draw(); }
    };
    q.api._q = q;
    return q.api;
  }
  function drawSeq(q) {
    const el = document.getElementById('labSeq'); if (!el) return;
    const L = q.lanes;
    if (!L.length) { el.innerHTML = '<div class="lab-empty">Nothing yet.</div>'; return; }
    const colW = Math.max(86, Math.min(132, 440 / L.length)), top = 34, rowH = 27, Wd = L.length * colW, H = top + q.ev.length * rowH + 12;
    const lx = i => colW * i + colW / 2, cut = (t, n) => { t = String(t); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
    let h = '<svg width="' + Wd + '" height="' + H + '" viewBox="0 0 ' + Wd + ' ' + H + '" class="sq"><defs><marker id="sqa" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" class="sq-head"/></marker></defs>';
    L.forEach((n, i) => { h += '<line x1="' + lx(i) + '" y1="26" x2="' + lx(i) + '" y2="' + (H - 4) + '" class="sq-lane"/><text x="' + lx(i) + '" y="16" class="sq-name">' + esc(cut(n, Math.floor(colW / 7.5))) + '</text>'; });
    q.ev.forEach((e, k) => {
      const a = L.indexOf(e.from), b = L.indexOf(e.to), y = top + k * rowH + rowH / 2; if (a < 0 || b < 0) return;
      const cls = 'sq-' + (e.kind || 'call');
      h += '<g class="sqe ' + cls + '" data-k="' + k + '"><rect x="0" y="' + (y - rowH / 2) + '" width="' + Wd + '" height="' + rowH + '" class="sq-hit"/>';
      if (a === b) h += '<circle cx="' + lx(a) + '" cy="' + y + '" r="4.5" class="sq-dot"/><text x="' + (lx(a) + 9) + '" y="' + (y + 4) + '" class="sq-t">' + esc(cut(e.text, 34)) + '</text>';
      else { const x1 = lx(a) + (b > a ? 4 : -4), x2 = lx(b) + (b > a ? -4 : 4); h += '<line x1="' + x1 + '" y1="' + y + '" x2="' + x2 + '" y2="' + y + '" class="sq-arrow" marker-end="url(#sqa)"/><text x="' + ((x1 + x2) / 2) + '" y="' + (y - 5) + '" class="sq-t sq-mid">' + esc(cut(e.text, Math.floor(Math.abs(x2 - x1) / 6.2))) + '</text>'; }
      h += '</g>';
    });
    el.innerHTML = h + '</svg>'; el._q = q; el.scrollTop = el.scrollHeight;
  }

  const IDLE = 'Press Play, or Next step to go one at a time.';
  const DONE = 'Done. Press Play to watch it again, or pick another example.';
  function say(t) { const el = document.getElementById('labSay'); if (el) el.textContent = t || IDLE; }
  function setCount() {
    const el = document.getElementById('labCount'), play = document.getElementById('labPlay');
    if (play) play.textContent = script && script.auto ? 'Pause' : 'Play';
    if (el) el.textContent = script && script.n ? `Step ${script.n} of ${script.total}` : '';
  }
  function stopScript() { if (script && script.timer) clearTimeout(script.timer); script = null; say(''); setCount(); }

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
    stopScript(); if (inst.codeApi) inst.codeApi.stop();
    const p = ps[+document.getElementById('labPreset').value || 0];
    inst.reset(); ctx.clearMsgs();
    const steps = p.steps();
    script = { steps, i: 0, n: 0, total: steps.filter(x => x.say).length, timer: null, auto };
    if (auto) runNext(); else runGroup();
  }
  // Runs the next step. A step without its own sentence belongs to the one before it.
  function runStep() {
    const st = script.steps[script.i++];
    if (st.say) { script.n++; say(st.say); }
    st.do(); setCount();
    return st;
  }
  function finish() { const total = script.total; script = null; say(DONE); setCount(); document.getElementById('labCount').textContent = `Step ${total} of ${total}`; }
  // "Next step": one sentence, plus the silent steps that go with it.
  function runGroup() {
    if (!script) return;
    if (inst.busy && inst.busy()) { script.timer = setTimeout(runGroup, 200); return; }
    script.timer = null;
    const st = script.steps[script.i];
    if (!st) { finish(); return; }
    runStep();
    const next = script.steps[script.i];
    if (next && !next.say) script.timer = setTimeout(runGroup, st.wait || 600);
  }
  function stepNext() {
    if (!script) { startScript(false); return; }
    if (script.auto) { script.auto = false; clearTimeout(script.timer); script.timer = null; }
    else if (script.timer) return;          // still finishing the current step
    runGroup(); setCount();
  }
  function playPause() {
    if (!script) { startScript(true); return; }
    clearTimeout(script.timer); script.timer = null;
    script.auto = !script.auto;
    if (script.auto) runNext(); else setCount();
  }
  function runNext() {
    if (!script) return;
    if (inst.busy && inst.busy()) { script.timer = setTimeout(runNext, 200); return; }
    if (!script.steps[script.i]) { finish(); return; }
    const st = runStep();
    script.timer = setTimeout(runNext, st.wait || 1100);
  }

  // Watch is the simple default; Build shows the controls, code, messages and sequence diagram.
  function setBuild(on) {
    const page = document.querySelector('.lab-page');
    page.classList.toggle('build', on);
    document.getElementById('labMode').textContent = on ? 'Back to simple view' : 'Build it yourself';
    if (world) { world.calm = !on; world.resetView(); }
    if (!on && cStarted && inst && inst.codeApi) { inst.codeApi.stop(); cStarted = false; showView(false); }
  }

  // ── Code tab ─────────────────────────────────────────────────────
  const $id = id => document.getElementById(id);
  function setTab(t) {
    tab = t;
    $id('labBuild').hidden = t !== 'build'; $id('labEditor').hidden = t !== 'code';
    document.querySelectorAll('#labTabs2 button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
  }
  function showView(on) {
    $id('labTA').hidden = on; $id('labView').hidden = !on;
    if (cView) { clearInterval(cView); cView = null; }
    if (on) { renderView(); cView = setInterval(renderView, 180); }
  }
  function renderView() {
    const api = inst && inst.codeApi; if (!api) return;
    const lines = $id('labTA').value.split('\n'), marks = api.marks() || [], bad = (api.errorLines && api.errorLines()) || [];
    const notes = (api.notes && api.notes()) || [];
    $id('labView').innerHTML = lines.map((t, i) => {
      const n = i + 1, m = marks.filter(x => x.line === n), isBad = bad.includes(n);
      const com = t.indexOf('//'), body = com >= 0 ? esc(t.slice(0, com)) + '<span class="cc">' + esc(t.slice(com)) + '</span>' : esc(t);
      return '<div class="cl' + (m.length ? ' hit' : '') + (m.some(x => x.blocked) ? ' blk' : '') + (isBad ? ' bad' : '') + '"' + (m.length ? ' style="--c:' + m[0].color + '"' : '') + '><span class="cn">' + n + '</span><code>' + (body || ' ') + '</code>' + m.map(x => '<span class="ctag" style="background:' + x.color + '">' + esc(x.label) + (x.blocked ? ' ⏸' : '') + '</span>').join('') + notes.filter(x => x.line === n).map(x => '<span class="cnote">' + esc(x.text) + '</span>').join('') + '</div>';
    }).join('');
  }
  function showErrors(errs) {
    $id('labCErr').innerHTML = (errs || []).map(e => '<div class="lab-m err">Line ' + e.line + ': ' + esc(e.msg) + '</div>').join('');
  }
  function compileAndStart(auto) {
    const api = inst && inst.codeApi; if (!api) return;
    stopScript(); codeText[curId] = $id('labTA').value;
    const r = api.compile($id('labTA').value);
    showErrors(r.errors); (r.notes || []).forEach(n => ctx.msg(esc(n), 'warn'));
    if (r.errors.length) { showView(false); return; }
    ctx.clearMsgs(); cStarted = true; showView(true); api.start(auto); if (!auto) api.step();
  }
  function setupCode() {
    const api = inst.codeApi, tabBtn = $id('labCodeTab');
    cStarted = false; showView(false); showErrors([]);
    tabBtn.hidden = !api;
    if (!api) { setTab('build'); return; }
    const ex = $id('labEx');
    ex.innerHTML = api.samples.map((s, i) => '<option value="' + i + '">' + esc(s.name) + '</option>').join('');
    $id('labTA').value = codeText[curId] != null ? codeText[curId] : api.samples[0].code;
    $id('labCHelp').innerHTML = api.help;
    setTab('build');
  }

  // ── View buttons ─────────────────────────────────────────────────
  let viewSig = '';
  function viewList() {
    if (!world || !world.base) return [];
    const b = world.base, base = [
      { label: 'Overview', v: b }, { label: 'Top', v: Object.assign({}, b, { ph: 0.12 }) },
      { label: 'Front', v: Object.assign({}, b, { th: 0, ph: 1.05 }) }, { label: 'Side', v: Object.assign({}, b, { th: Math.PI / 2, ph: 1.05 }) }];
    const m = (inst && inst.views && inst.views()) || [];
    return base.concat(m.map(x => ({ label: x.label, v: Object.assign({}, b, { tx: x.x, ty: 0.4, tz: x.z, r: b.r * (x.zoom || 0.5) }) })));
  }
  function updateViews(force) {
    const el = $id('labViews'); if (!el || !world) return;
    const list = viewList(), sg = list.map(x => x.label).join('|') + (world.auto ? '1' : '0');
    if (!force && sg === viewSig) return; viewSig = sg;
    el.innerHTML = '<button class="lv auto' + (world.auto ? ' on' : '') + '" data-auto="1" title="Camera follows the action">Auto camera: ' + (world.auto ? 'on' : 'off') + '</button>' + list.map((x, i) => '<button class="lv" data-v="' + i + '">' + esc(x.label) + '</button>').join('');
    el._list = list;
  }
  function wireViews() {
    $id('labViews').onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.auto) { world.setAuto(!world.auto); updateViews(true); return; }
      const x = $id('labViews')._list[+b.dataset.v]; if (x) world.flyTo(x.v);
    };
    $id('labSeq').onclick = e => {
      const g = e.target.closest('.sqe'); if (!g) return;
      const q = $id('labSeq')._q, ev = q && q.ev[+g.dataset.k];
      if (ev && ev.focus) world.flyTo(Object.assign({}, world.base, { tx: ev.focus.x, ty: 0.4, tz: ev.focus.z, r: world.base.r * 0.5 }));
    };
    setInterval(() => updateViews(false), 500);
  }

  function open(id) {
    const mode = MODES.find(m => m.id === id) || MODES[0];
    stopScript();
    if (inst && inst.codeApi && inst.codeApi.stop) inst.codeApi.stop();
    if (inst && inst.dispose) inst.dispose();
    curId = mode.id;
    document.querySelectorAll('#labTabs .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === curId));
    world.clear(); world.makeGrid();
    ctx = makeCtx(mode);
    inst = mode.make(ctx);
    ctx.clearMsgs();
    inst.reset();
    fillPresets();
    setupCode();
    updateViews(true);
  }

  async function show() {
    const v = document.getElementById('view-lab3d');
    if (!v.dataset.ready) {
      v.innerHTML = shellHTML(); v.dataset.ready = '1';
      v.querySelectorAll('#labTabs .seg-btn').forEach(b => b.onclick = () => { if (b.dataset.mode !== curId) open(b.dataset.mode); });
      document.getElementById('labPlay').onclick = () => playPause();
      document.getElementById('labStep').onclick = () => stepNext();
      document.getElementById('labReset').onclick = () => { stopScript(); ctx.clearMsgs(); inst.reset(); };
      document.getElementById('labPreset').onchange = () => { stopScript(); ctx.clearMsgs(); inst.reset(); updateDesc(); };
      document.getElementById('labMode').onclick = () => setBuild(!document.querySelector('.lab-page').classList.contains('build'));
      document.getElementById('labKey').onclick = e => { const on = document.getElementById('labHud').classList.toggle('key'); e.currentTarget.setAttribute('aria-pressed', on); };
      document.querySelectorAll('#labTabs2 button').forEach(b => b.onclick = () => setTab(b.dataset.t));
      $id('labEx').onchange = e => { const api = inst.codeApi; $id('labTA').value = api.samples[+e.target.value].code; codeText[curId] = $id('labTA').value; if (cStarted) { api.stop(); cStarted = false; showView(false); } showErrors([]); };
      $id('labTA').oninput = () => { codeText[curId] = $id('labTA').value; };
      $id('labCRun').onclick = () => { if (cStarted) inst.codeApi.stop(); compileAndStart(true); };
      $id('labCStep').onclick = () => { if (!cStarted) compileAndStart(false); else inst.codeApi.step(); };
      $id('labCEdit').onclick = () => { if (inst.codeApi) inst.codeApi.stop(); cStarted = false; showView(false); };
      document.getElementById('labRV').onclick = () => world && world.resetView();
      wireViews();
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
      const on = document.querySelector('.lab-page').classList.contains('build');
      world.calm = !on;
    }
    if (!inst) open(curId || MODES[0].id);
  }

  return { register(m) { MODES.push(m); }, show, esc, loadThree, get world() { return world; } };
})();
