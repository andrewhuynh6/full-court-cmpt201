// CMPT201 LAB — Rotatable 3D renderer for the lesson diagrams.
// It reads the same frames the 2D diagrams use (rect, text, line, path, circle) and builds them in three.js:
// boxes are slabs on a board, highlighted boxes stand taller, arrows arc toward you, tokens are spheres.
const VIZ3D = (() => {
  const live = new Set();
  let sweeper = null;

  const reduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ease = p => p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;

  function supported() {
    try { return !!document.createElement('canvas').getContext('webgl'); } catch (e) { return false; }
  }

  // ── Theme colours (CSS variables, translucent ones flattened onto the panel colour) ──
  function parseColor(s) {
    s = s.trim();
    if (s[0] === '#') {
      const h = s.length === 4 ? s.slice(1).split('').map(c => c + c).join('') : s.slice(1, 7);
      return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 1];
    }
    const n = (s.match(/[\d.]+/g) || [128, 128, 128]).map(Number);
    return [n[0], n[1], n[2], n.length > 3 ? n[3] : 1];
  }
  const mix = (top, under, a) => [0, 1, 2].map(i => Math.round(top[i] * a + under[i] * (1 - a)));
  const css = c => `rgb(${c[0]},${c[1]},${c[2]})`;

  function palette() {
    const st = getComputedStyle(document.documentElement);
    const v = n => parseColor(st.getPropertyValue(n) || '#888888');
    const panel = v('--panel'), accent = v('--ball'), ok = v('--ok'), bad = v('--bad'), dim = v('--dim');
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    return {
      board: css(mix(v('--panel2'), panel, 1)),
      face: { plain: css(panel), a: css(mix(accent, panel, .16)), ok: css(mix(ok, panel, .16)), bad: css(mix(bad, panel, .14)) },
      side: { plain: css(mix(dim, panel, dark ? .45 : .38)), a: css(accent), ok: css(ok), bad: css(bad) },
      line: { n: css(dim), a: css(accent), b: css(bad), ok: css(ok) },
      text: { plain: css(v('--text')), s: css(dim), b: css(v('--white')), a: css(v('--ball-text')), ok: css(ok), bad: css(bad) },
      ball: css(accent),
    };
  }

  // ── Frame → list of shapes with positions in diagram units ──
  const kindOf = cls => (/\bbad\b/.test(cls) ? 'bad' : /\bok\b/.test(cls) ? 'ok' : /\ba\b/.test(cls) ? 'a' : 'plain');
  const num = (n, a) => parseFloat(n.getAttribute(a)) || 0;

  function samplePath(d) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
    svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    p.setAttribute('d', d); svg.appendChild(p); document.body.appendChild(svg);
    const len = p.getTotalLength();
    const pts = Array.from({ length: 25 }, (_, i) => { const q = p.getPointAtLength(len * i / 24); return [q.x, q.y]; });
    svg.remove();
    return pts;
  }

  function parseFrame(svgStr) {
    const doc = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">' + svgStr + '</svg>', 'image/svg+xml');
    const nodes = [...doc.documentElement.children];

    // Boxes first: a box inside another box sits on that box's front face.
    const rects = nodes.filter(n => n.tagName === 'rect').map((n, order) => ({
      n, order, x: num(n, 'x'), y: num(n, 'y'), w: num(n, 'width'), h: num(n, 'height'), r: num(n, 'rx'), cls: n.getAttribute('class') || '',
    }));
    [...rects].sort((a, b) => b.w * b.h - a.w * a.h).forEach((r, i, sorted) => {
      const parent = sorted.slice(0, i).reverse().find(p => r.x >= p.x - 1 && r.y >= p.y - 1 && r.x + r.w <= p.x + p.w + 1 && r.y + r.h <= p.y + p.h + 1);
      const kind = kindOf(r.cls), dimmed = /\bdim\b/.test(r.cls);
      r.kind = kind;
      r.base = parent ? parent.front : 0;
      r.depth = dimmed ? 6 : parent ? (kind === 'plain' ? 7 : 16) : (kind === 'plain' ? 16 : 28);
      r.front = r.base + r.depth;
      r.dim = dimmed;
    });
    const frontAt = (x, y, pad = 0) => rects.reduce((z, r) => (x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad ? Math.max(z, r.front) : z), 0);

    const shapes = [];
    nodes.forEach(n => {
      const tag = n.tagName, cls = n.getAttribute('class') || '', key = n.getAttribute('data-k');
      let s = null;
      if (tag === 'rect') {
        s = rects.find(r => r.n === n);
      } else if (tag === 'text') {
        const x = num(n, 'x'), y = num(n, 'y');
        const box = rects.filter(r => x >= r.x - 1 && x <= r.x + r.w + 1 && y - 5 >= r.y && y - 5 <= r.y + r.h).sort((a, b) => b.front - a.front)[0];
        s = { x, y, text: n.textContent, cls, anchor: n.getAttribute('text-anchor') || 'middle', z: box ? box.front + 1.5 : 18, maxW: box ? box.w - 8 : 0 };
      } else if (tag === 'line' || tag === 'path') {
        const pts = tag === 'line' ? [[num(n, 'x1'), num(n, 'y1')], [num(n, 'x2'), num(n, 'y2')]] : samplePath(n.getAttribute('d'));
        const a = pts[0], b = pts[pts.length - 1];
        const zAt = p => Math.max(10, frontAt(p[0], p[1], 3) + 3);
        s = { pts, z0: zAt(a), z1: zAt(b), cls, head: n.hasAttribute('marker-end'), color: (cls.match(/vz-line (a|b|ok)\b/) || [])[1] || 'n' };
      } else if (tag === 'circle') {
        const x = num(n, 'cx'), y = num(n, 'cy'), r = num(n, 'r');
        s = { x, y, r, z: frontAt(x, y) + r, cls };
      }
      if (!s) return;
      s.tag = tag;
      s.id = key ? `k:${tag}:${key}` : `u:${n.outerHTML}:${s.z ?? s.front ?? ''}:${s.z0 ?? ''}`;
      s.sig = `${n.outerHTML}:${s.z ?? s.front ?? ''}:${s.base ?? ''}`;
      shapes.push(s);
    });
    return shapes;
  }

  // ── Shape → three.js object. Each returns { obj, mats, pos } where pos is its home position. ──
  function roundedShape(T, w, h, r) {
    const s = new T.Shape(), x = -w / 2, y = -h / 2;
    r = Math.min(r, w / 2, h / 2);
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }

  function textTexture(T, s, color, size, family, weight) {
    const k = 4, c = document.createElement('canvas'), g = c.getContext('2d');
    const font = `${weight} ${size * k}px ${family}`;
    g.font = font;
    const w = Math.ceil(g.measureText(s).width / k) + 4, h = Math.ceil(size * 1.45);
    c.width = w * k; c.height = h * k;
    g.font = font; g.fillStyle = color; g.textBaseline = 'middle'; g.textAlign = 'center';
    g.fillText(s, c.width / 2, c.height / 2);
    const tex = new T.CanvasTexture(c);
    tex.minFilter = T.LinearMipmapLinearFilter; tex.anisotropy = 8;
    return { tex, w, h };
  }

  function build(shape, pal, vb) {
    const T = THREE, obj = new T.Group(), mats = [];
    const mat = (m, opacity = 1) => { m.transparent = true; m.userData.target = opacity; m.opacity = opacity; mats.push(m); return m; };
    const X = x => x - vb.cx, Y = y => vb.cy - y;     // SVG y points down, 3D y points up
    let pos = new T.Vector3();

    if (shape.tag === 'rect') {
      const outline = roundedShape(T, shape.w, shape.h, shape.r || 8);
      const geo = new T.ExtrudeGeometry(outline, { depth: shape.depth, bevelEnabled: false, curveSegments: 5 });
      const o = shape.dim ? .55 : 1;
      const mesh = new T.Mesh(geo, [
        mat(new T.MeshLambertMaterial({ color: pal.face[shape.kind], emissive: pal.face[shape.kind], emissiveIntensity: .38 }), o),
        mat(new T.MeshLambertMaterial({ color: pal.side[shape.kind] }), o),
      ]);
      mesh.castShadow = true; mesh.receiveShadow = false;
      obj.add(mesh);
      const rim = new T.BufferGeometry().setFromPoints(outline.getPoints(5).map(p => new T.Vector3(p.x, p.y, shape.depth + .3)));
      obj.add(new T.LineLoop(rim, mat(new T.LineBasicMaterial({ color: pal.side[shape.kind] }), o)));
      pos.set(X(shape.x + shape.w / 2), Y(shape.y + shape.h / 2), shape.base);
    } else if (shape.tag === 'text') {
      const c = shape.cls, mono = /\bm\b/.test(c), small = /\bs\b/.test(c), bold = /\bb\b/.test(c);
      const colour = /\bbad\b/.test(c) ? pal.text.bad : /\bok\b/.test(c) ? pal.text.ok : /\ba\b/.test(c) ? pal.text.a : bold ? pal.text.b : small ? pal.text.s : pal.text.plain;
      const size = mono ? 14.5 : small ? 13.5 : 15.5;
      const family = mono ? "ui-monospace, 'SF Mono', Menlo, monospace" : "Inter, sans-serif";
      const t = textTexture(T, shape.text, colour, size, family, bold ? 700 : 600);
      const fit = shape.maxW && t.w > shape.maxW ? Math.max(.75, shape.maxW / t.w) : 1;
      const w = t.w * fit, h = t.h * fit;
      const mesh = new T.Mesh(new T.PlaneGeometry(w, h), mat(new T.MeshBasicMaterial({ map: t.tex, depthWrite: false })));
      mesh.renderOrder = 2;
      obj.add(mesh);
      const cx = shape.anchor === 'start' ? shape.x + w / 2 - 2 : shape.anchor === 'end' ? shape.x - w / 2 + 2 : shape.x;
      pos.set(X(cx), Y(shape.y - size * .35), shape.z);
    } else if (shape.tag === 'line' || shape.tag === 'path') {
      const color = pal.line[shape.color];
      let curve;
      if (shape.tag === 'line') {
        const [a, b] = shape.pts;
        const p0 = new T.Vector3(X(a[0]), Y(a[1]), shape.z0), p2 = new T.Vector3(X(b[0]), Y(b[1]), shape.z1);
        const lift = shape.head ? Math.min(11, p0.distanceTo(p2) * .1) : 0;
        const p1 = p0.clone().add(p2).multiplyScalar(.5); p1.z = Math.max(p0.z, p2.z) + lift * 2;
        curve = new T.QuadraticBezierCurve3(p0, p1, p2);
      } else {
        curve = new T.CatmullRomCurve3(shape.pts.map((p, i) => {
          const u = i / (shape.pts.length - 1);
          return new T.Vector3(X(p[0]), Y(p[1]), shape.z0 + (shape.z1 - shape.z0) * u + Math.sin(Math.PI * u) * 16);
        }));
      }
      const len = curve.getLength(), headLen = shape.head ? Math.min(13, len * .5) : 0;
      const stop = 1 - headLen / Math.max(len, 1);
      const body = Array.from({ length: 33 }, (_, i) => curve.getPointAt(stop * i / 32));
      const tube = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(body), 32, 2.3, 8, false), mat(new T.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: .3 })));
      tube.castShadow = true; obj.add(tube);
      if (shape.head) {
        const cone = new T.Mesh(new T.ConeGeometry(6.5, headLen, 16), mat(new T.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: .3 })));
        const tip = curve.getPointAt(1), dir = curve.getTangentAt(1).normalize();
        cone.position.copy(tip).addScaledVector(dir, -headLen / 2);
        cone.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir);
        cone.castShadow = true; obj.add(cone);
      }
    } else if (shape.tag === 'circle') {
      const ball = new T.Mesh(new T.SphereGeometry(shape.r, 28, 20), mat(new T.MeshPhongMaterial({ color: pal.ball, shininess: 70 })));
      ball.castShadow = true; obj.add(ball);
      pos.set(X(shape.x), Y(shape.y), shape.z);
    }
    obj.position.copy(pos);
    return { obj, mats, pos, sig: shape.sig, tag: shape.tag };
  }

  function free(item) {
    item.obj.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    item.mats.forEach(m => { if (m.map) m.map.dispose(); m.dispose(); });
  }

  // ── One 3D view inside a container ──
  function create(el, viewBox) {
    sweep();
    const T = THREE;
    const [vx, vy, vw, vh] = viewBox.split(/\s+/).map(Number);
    const vb = { x: vx, y: vy, w: vw, h: vh, cx: vx + vw / 2, cy: vy + vh / 2 };

    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    el.appendChild(renderer.domElement);

    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(30, 1, 10, 8000);
    scene.add(new T.AmbientLight(0xffffff, .42));
    scene.add(new T.HemisphereLight(0xffffff, 0x8a7f72, .3));
    const sun = new T.DirectionalLight(0xffffff, .5);
    sun.position.set(-160, 260, 420);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -vw * .7, right: vw * .7, top: vh, bottom: -vh, near: 10, far: 1400 });
    sun.shadow.bias = -.0015;
    scene.add(sun);

    // Back board the diagram stands on, and a ledge under it for depth.
    const boardMat = new T.MeshLambertMaterial({ emissiveIntensity: .45 });
    const board = new T.Mesh(new T.BoxGeometry(vw + 20, vh + 12, 10), boardMat);
    board.position.z = -6; board.receiveShadow = true; scene.add(board);
    const ledgeMat = new T.MeshLambertMaterial();
    const ledge = new T.Mesh(new T.BoxGeometry(vw + 34, 9, 70), ledgeMat);
    ledge.position.set(0, -(vh + 12) / 2 - 4, 22); ledge.receiveShadow = true; scene.add(ledge);

    const HOME = { yaw: -.2, pitch: .22, zoom: 1.04 };
    let yaw = HOME.yaw, pitch = HOME.pitch, zoom = 1;
    let items = new Map(), pal = palette(), frame = '', tweens = [], raf = null, dead = false;

    const paintStage = () => { boardMat.color.set(pal.board); boardMat.emissive.set(pal.board); ledgeMat.color.set(pal.side.plain); };

    function placeCamera() {
      const target = new T.Vector3(0, 0, 14);
      const dir = new T.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      const right = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
      const up = new T.Vector3().crossVectors(dir, right);
      const tanV = Math.tan(camera.fov * Math.PI / 360), tanH = tanV * camera.aspect;
      let dist = 100;
      [-1, 1].forEach(a => [-1, 1].forEach(b => [-8, 38].forEach(z => {
        const p = new T.Vector3(a * (vw / 2 + 14), b * (vh / 2 + 10), z).sub(target);
        dist = Math.max(dist, p.dot(dir) + Math.abs(p.dot(right)) / tanH, p.dot(dir) + Math.abs(p.dot(up)) / tanV);
      })));
      camera.position.copy(target).addScaledVector(dir, dist / zoom);
      camera.lookAt(target);
    }

    function render() { if (!dead) { placeCamera(); renderer.render(scene, camera); } }

    function loop(now) {
      raf = null;
      if (dead) return;
      tweens = tweens.filter(tw => {
        const p = Math.min(1, (now - tw.t0) / tw.ms);
        tw.step(ease(Math.max(0, p)));
        if (p >= 1 && tw.done) tw.done();
        return p < 1;
      });
      render();
      if (tweens.length) raf = requestAnimationFrame(loop);
    }
    function animate(ms, step, done) {
      if (reduced()) { step(1); if (done) done(); render(); return; }
      tweens.push({ t0: performance.now(), ms, step, done });
      if (!raf) raf = requestAnimationFrame(loop);
    }

    const fade = (item, from, to) => p => item.mats.forEach(m => { m.opacity = m.userData.target * (from + (to - from) * p); });

    function show(svgStr, instant) {
      frame = svgStr;
      const shapes = parseFrame(svgStr);
      const next = new Map(), old = items;
      shapes.forEach((s, i) => {
        let id = s.id;
        while (next.has(id)) id += '#' + i;
        const prev = old.get(id);
        if (prev && prev.sig === s.sig) { next.set(id, prev); old.delete(id); return; }
        const item = build(s, pal, vb);
        scene.add(item.obj);
        next.set(id, item);
        if (prev) {                      // same keyed token, new place: glide there
          old.delete(id);
          const from = prev.obj.position.clone();
          scene.remove(prev.obj); free(prev);
          if (!instant) { item.obj.position.copy(from); animate(560, p => item.obj.position.lerpVectors(from, item.pos, p)); }
        } else if (!instant) {           // new shape: fade in and rise from the board
          fade(item, 0, 1)(0);
          const flat = item.tag === 'rect';
          if (flat) item.obj.scale.z = .05;
          animate(420, p => { fade(item, 0, 1)(p); if (flat) item.obj.scale.z = .05 + .95 * p; });
        }
      });
      old.forEach(item => {
        const drop = () => { scene.remove(item.obj); free(item); };
        if (instant) drop(); else animate(240, fade(item, 1, 0), drop);
      });
      items = next;
      render();
    }

    function setView(to, ms) {
      const from = { yaw, pitch, zoom };
      animate(ms, p => { yaw = from.yaw + (to.yaw - from.yaw) * p; pitch = from.pitch + (to.pitch - from.pitch) * p; zoom = from.zoom + (to.zoom - from.zoom) * p; });
    }

    // Drag to rotate; pinch (or ctrl/cmd + scroll) to zoom. Plain scrolling still scrolls the page.
    const cv = renderer.domElement, ptrs = new Map();
    let pinch = 0;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const sideways = () => !!el.closest('.viz-full') && window.matchMedia('(orientation: portrait)').matches;
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); pinch = 0; tweens = tweens.filter(t => t.done); });
    cv.addEventListener('pointermove', e => {
      const p = ptrs.get(e.pointerId);
      if (!p) return;
      let dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (ptrs.size === 2) {
        const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) zoom = clamp(zoom * d / pinch, .7, 3);
        pinch = d;
      } else {
        if (sideways()) [dx, dy] = [dy, -dx];
        yaw = clamp(yaw - dx * .007, -1.15, 1.15);
        pitch = clamp(pitch + dy * .006, -.15, 1.0);
      }
      render();
    });
    const lift = e => { ptrs.delete(e.pointerId); pinch = 0; };
    cv.addEventListener('pointerup', lift);
    cv.addEventListener('pointercancel', lift);
    cv.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoom = clamp(zoom * Math.exp(-e.deltaY * .01), .7, 3); render(); }, { passive: false });
    cv.addEventListener('dblclick', () => setView(HOME, 400));

    function resize() {
      const w = el.clientWidth;
      if (!w || dead) return;
      const full = !!el.closest('.viz-full');
      const h = full ? el.clientHeight : Math.round(clamp(w * vh / vw * 1.12, 220, 440));
      if (!full) el.style.height = h + 'px'; else el.style.height = '';
      renderer.setSize(w, h || 220, false);
      camera.aspect = w / (h || 220);
      camera.updateProjectionMatrix();
      render();
    }
    const ro = window.ResizeObserver ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(el);

    const mo = new MutationObserver(() => {
      pal = palette(); paintStage();
      items.forEach(item => { scene.remove(item.obj); free(item); });
      items = new Map();
      if (frame) show(frame, true);
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    const view = {
      el, show, resize,
      resetView: () => setView(HOME, 400),
      intro() { yaw = -.85; zoom = .9; setView(HOME, 1100); },
      dispose() {
        if (dead) return;
        dead = true;
        if (raf) cancelAnimationFrame(raf);
        if (ro) ro.disconnect();
        mo.disconnect();
        items.forEach(free); items.clear();
        renderer.dispose(); renderer.forceContextLoss(); cv.remove();
        live.delete(view);
      },
    };
    paintStage();
    resize();
    live.add(view);
    if (!sweeper) sweeper = setInterval(sweep, 1500);
    return view;
  }

  // Browsers allow only a few WebGL contexts, so views that left the page are released.
  function sweep() {
    live.forEach(v => { if (!v.el.isConnected) v.dispose(); });
    if (!live.size && sweeper) { clearInterval(sweeper); sweeper = null; }
  }

  return { supported, create, parseFrame };
})();
