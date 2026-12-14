// CMPT201 LAB — Rotatable 3D renderer for the lesson diagrams.
// It reads the same frames the 2D diagrams use (rect, text, line, path, circle) and builds them in three.js:
// the picture lies flat on a floor seen from above, boxes are low plates with a colour per kind of thing,
// objects (data-obj) stand up as small models, and a dot or a letter runs along the arrows new in each step.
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

  // A box with a k-<kind> class gets that kind's colour behind its title.
  function dress(box) {
    const texts = box.texts.sort((a, b) => a.y - b.y);
    box.role = (box.cls.match(/\bk-(\w+)/) || [])[1];
    if (!box.role || !texts.length || box.dim) { box.role = undefined; return; }
    const band = texts[0].y - box.y + 5;      // coloured header behind the title; small boxes are coloured all over
    box.band = box.h - band >= 20 ? band : 0;
    (box.band ? texts.slice(0, 1) : texts).forEach(t => { t.white = true; });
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
      r.depth = Math.min(r.depth, parent ? 8 : 16);     // thick enough to look solid, low enough not to hide words
      r.front = r.base + r.depth;
      r.dim = dimmed;
      r.texts = [];
    });
    const frontAt = (x, y, pad = 0) => rects.reduce((z, r) => (x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad ? Math.max(z, r.front) : z), 0);

    const shapes = [];
    nodes.forEach(n => {
      const tag = n.tagName, cls = n.getAttribute('class') || '', key = n.getAttribute('data-k');
      let s = null;
      if (tag === 'rect') {
        s = rects.find(r => r.n === n);
      } else if (tag === 'text' && n.hasAttribute('data-obj')) {
        const x = num(n, 'x'), y = num(n, 'y');
        s = { x, y, type: n.getAttribute('data-obj'), z: frontAt(x, y), cls };
      } else if (tag === 'text') {
        const x = num(n, 'x'), y = num(n, 'y');
        const box = rects.filter(r => x >= r.x - 1 && x <= r.x + r.w + 1 && y - 5 >= r.y && y - 5 <= r.y + r.h).sort((a, b) => b.front - a.front)[0];
        s = { x, y, text: n.textContent, cls, anchor: n.getAttribute('text-anchor') || 'middle', z: box ? box.front + 1.5 : 3, maxW: box ? box.w - 8 : 0, onBox: !!box };
        if (box) box.texts.push(s);
      } else if (tag === 'line' || tag === 'path') {
        const pts = tag === 'line' ? [[num(n, 'x1'), num(n, 'y1')], [num(n, 'x2'), num(n, 'y2')]] : samplePath(n.getAttribute('d'));
        const a = pts[0], b = pts[pts.length - 1];
        const zAt = p => Math.max(5, frontAt(p[0], p[1], 3) + 3);
        s = { pts, z0: zAt(a), z1: zAt(b), cls, head: n.hasAttribute('marker-end'), color: (cls.match(/vz-line (a|b|ok)\b/) || [])[1] || 'n' };
      } else if (tag === 'circle') {
        const x = num(n, 'cx'), y = num(n, 'cy'), r = num(n, 'r');
        s = { x, y, r, z: frontAt(x, y) + r, cls };
      }
      if (!s) return;
      s.tag = s.type ? 'obj' : tag;
      s.id = key ? `k:${tag}:${key}` : `u:${n.outerHTML}:${s.z ?? s.front ?? ''}:${s.z0 ?? ''}`;
      s.sig = `${n.outerHTML}:${s.z ?? s.front ?? ''}:${s.base ?? ''}`;
      shapes.push(s);
    });
    rects.forEach(dress);
    shapes.forEach(sh => { sh.sig += `:${sh.white || ''}:${sh.role || ''}:${sh.band || ''}`; });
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

  const ROLE = { proc: '#2563eb', client: '#7c3aed', mem: '#0f766e', kernel: '#475569', file: '#a16207' };
  const STATE = { ok: '#15803d', bad: '#b91c1c' };

  // Small objects, built standing up (y is height).
  function model(T, type, mat) {
    const g = new T.Group();
    const add = (geo, color, x, y, z, glow = .18, to = g) => {
      const m = new T.Mesh(geo, mat(new T.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: glow })));
      m.position.set(x, y, z); m.castShadow = true; to.add(m); return m;
    };
    const box = (w, h, d, color, x, y, z, glow, to) => add(new T.BoxGeometry(w, h, d), color, x, y, z, glow, to);
    // Icons stand up and face you: x runs right, y is height, z is thickness.
    const flatGroup = () => { const f = new T.Group(); f.position.y = 22; f.scale.z = 1.8; g.add(f); return f; };
    const cyl = (top, bottom, h, color, x, y, z, glow, to, open) => add(new T.CylinderGeometry(top, bottom, h, 28, 1, !!open), color, x, y, z, glow, to);
    const ball = (r, color, x, y, z, glow, to) => add(new T.SphereGeometry(r, 24, 18), color, x, y, z, glow, to);
    const ring = (r, tube, color, x, y, z, glow, to) => add(new T.TorusGeometry(r, tube, 10, 32), color, x, y, z, glow, to);
    const page = (x, y, z) => {                           // a sheet of paper with lines of writing
      const s = new T.Group(); s.position.set(x, y, z); s.rotation.x = -.18; g.add(s);
      box(30, 40, 3, '#f8fafc', 0, 20, 0, .45, s);
      [32, 25, 18, 11].forEach((ly, i) => box(i === 3 ? 12 : 21, 2.6, 1, '#64748b', i === 3 ? -4.5 : 0, ly, 2, .2, s));
      return s;
    };
    const disc = (to, r, color, x, y, z, from = 0, sweep = Math.PI * 2, glow = .35) => {
      const m = add(new T.CylinderGeometry(r, r, 5, 32, 1, false, from, sweep), color, x, y, z, glow, to);
      m.rotation.x = Math.PI / 2; return m;           // from = π/2 with sweep = π gives the top half
    };
    if (/^thread[23]?$/.test(type)) {                     // a little worker
      const c = { thread: '#2563eb', thread2: '#7c3aed', thread3: '#15803d' }[type];
      cyl(7, 11, 20, c, 0, 10, 0, .3);
      ball(9, '#e8a87c', 0, 29, 0, .3);
      [-3.4, 3.4].forEach(x => ball(1.6, '#1f2937', x, 30, 8.4, .2));
      [-12, 12].forEach(x => { cyl(2.6, 2.6, 15, c, x, 14, 0, .3).rotation.z = x < 0 ? -.5 : .5; });
    } else if (type === 'cpu') {
      box(38, 8, 38, '#1f2937', 0, 8, 0);
      box(20, 3, 20, '#d4a017', 0, 13.5, 0, .5);
      [-12, -4, 4, 12].forEach(a => { [-22, 22].forEach(b => { box(6, 2.5, 3, '#cbd5e1', b, 6, a, .35); box(3, 2.5, 6, '#cbd5e1', a, 6, b, .35); }); });
    } else if (type === 'ram') {                          // three blocks of memory
      ['#0f766e', '#14b8a6', '#5eead4'].forEach((c, i) => { box(44, 9, 26, c, 0, 5 + i * 11, 0, .3); box(8, 4, 1, '#f8fafc', -13, 5 + i * 11, 13.6, .5); });
    } else if (type === 'sheet') {
      page(0, 0, 0);
    } else if (type === 'cert') {                         // a page with a red seal
      const s = page(0, 0, 0);
      cyl(7, 7, 3, '#b91c1c', 8, 9, 3, .4, s).rotation.x = Math.PI / 2;
      [-3, 3].forEach(x => { box(4, 10, 1, '#b91c1c', 8 + x, 0, 2.4, .35, s).rotation.z = x * .07; });
    } else if (type === 'folder') {
      box(46, 30, 4, '#b45309', 0, 15, -6);
      box(18, 7, 4, '#b45309', -13, 33, -6);
      box(36, 24, 2, '#f8fafc', 0, 18, -1, .45);
      box(46, 24, 4, '#f59e0b', 0, 12, 6, .35).rotation.x = .28;
    } else if (type === 'pipe') {                         // an open tube on two stands
      const c = cyl(13, 13, 48, '#64748b', 0, 18, 0, .3, g, true); c.rotation.z = Math.PI / 2; c.material.side = T.DoubleSide;
      [-24, 24].forEach(x => { ring(13, 3, '#475569', x, 18, 0, .3).rotation.y = Math.PI / 2; });
      [-14, 14].forEach(x => box(7, 8, 16, '#334155', x, 3, 0));
    } else if (type === 'mailbox') {
      box(6, 18, 6, '#7c2d12', 0, 9, 0);
      box(34, 14, 22, '#2563eb', 0, 24, 0, .3);
      const top = add(new T.CylinderGeometry(11, 11, 34, 24, 1, false, 0, Math.PI), '#3b82f6', 0, 31, 0, .3); top.rotation.z = Math.PI / 2;
      box(2.5, 18, 2.5, '#b91c1c', 18, 36, 6, .4); box(10, 7, 2.5, '#b91c1c', 23, 42, 6, .4);
    } else if (type === 'shield') {
      const s = new T.Shape();
      s.moveTo(-18, 36); s.lineTo(18, 36); s.quadraticCurveTo(18, 10, 0, 0); s.quadraticCurveTo(-18, 10, -18, 36);
      add(new T.ExtrudeGeometry(s, { depth: 9, bevelEnabled: false }), '#15803d', 0, 2, -4, .3);
      box(5, 12, 2, '#f8fafc', -5, 19, 6.5, .5).rotation.z = .75; box(5, 22, 2, '#f8fafc', 5, 23, 6.5, .5).rotation.z = -.65;
    } else if (type === 'globe') {
      ball(17, '#2563eb', 0, 24, 0, .3);
      ring(17.6, 1.3, '#86efac', 0, 24, 0, .5); ring(17.6, 1.3, '#86efac', 0, 24, 0, .5).rotation.y = Math.PI / 2;
      ring(17.6, 1.3, '#86efac', 0, 24, 0, .5).rotation.x = Math.PI / 2;
      cyl(9, 12, 6, '#475569', 0, 3, 0);
    } else if (type === 'router') {
      box(46, 12, 28, '#475569', 0, 7, 0);
      [-17, 17].forEach(x => { cyl(1.8, 1.8, 26, '#1f2937', x, 25, -10).rotation.z = x < 0 ? .25 : -.25; });
      [-10, -2, 6].forEach(x => box(4, 3, 2, '#22c55e', x, 8, 14.5, 1));
    } else if (type === 'parcel') {
      box(30, 26, 28, '#d97706', 0, 13, 0, .3);
      box(7, 26.8, 28.8, '#fde68a', 0, 13, 0, .4); box(30.8, 26.8, 7, '#fde68a', 0, 13, 0, .4);
    } else if (type === 'salt') {
      cyl(11, 13, 26, '#e5e7eb', 0, 13, 0, .35);
      cyl(11, 11, 9, '#94a3b8', 0, 30, 0, .3);
      [[-4, 0], [4, 0], [0, -4], [0, 4]].forEach(([x, z]) => ball(1.5, '#1f2937', x, 35, z));
    } else if (type === 'gear') {
      const w = new T.Group(); w.position.y = 24; g.add(w);
      cyl(15, 15, 10, '#64748b', 0, 0, 0, .3, w).rotation.x = Math.PI / 2;
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; box(8, 9, 10, '#64748b', Math.cos(a) * 17, Math.sin(a) * 17, 0, .3, w).rotation.z = a - Math.PI / 2; }
      cyl(5, 5, 12, '#1f2937', 0, 0, 0, .2, w).rotation.x = Math.PI / 2;
    } else if (type === 'book') {
      box(32, 40, 5, '#7c3aed', 0, 20, -5, .3); box(32, 40, 5, '#7c3aed', 0, 20, 7, .3);
      box(28, 36, 7, '#f8fafc', 2, 20, 1, .45); box(5, 40, 17, '#6d28d9', -15, 20, 1, .3);
      box(16, 4, 1, '#fde68a', 1, 29, 10, .6);
    } else if (type === 'grinder') {                      // a hash: anything goes in, a fixed size comes out
      cyl(18, 7, 18, '#94a3b8', 0, 31, 0, .3);
      box(26, 20, 24, '#334155', 0, 11, 0);
      box(14, 5, 1, '#f59e0b', 0, 8, 12.6, .7);
      ring(7, 1.8, '#b91c1c', 17, 14, 4, .35);
    } else if (type === 'fork') {
      box(5, 24, 4, '#cbd5e1', 0, 12, 0, .35);
      box(18, 5, 4, '#cbd5e1', 0, 26, 0, .35);
      [-7, 0, 7].forEach(x => box(3.6, 14, 4, '#cbd5e1', x, 35, 0, .35));
    } else if (type === 'coins') {
      [0, 1, 2, 3].forEach(i => cyl(15, 15, 6, i % 2 ? '#eab308' : '#d4a017', 0, 3 + i * 7.5, 0, .4));
    } else if (type === 'clock') {
      const w = new T.Group(); w.position.y = 23; g.add(w);
      cyl(17, 17, 6, '#f8fafc', 0, 0, 0, .45, w).rotation.x = Math.PI / 2;
      ring(17.5, 2.6, '#b45309', 0, 0, 2, .3, w);
      box(2.6, 12, 1.5, '#1f2937', 0, 5.5, 4, .2, w); box(9, 2.6, 1.5, '#1f2937', 4, 0, 4, .2, w);
    } else if (type === 'bin') {
      cyl(15, 12, 30, '#64748b', 0, 15, 0, .3);
      cyl(17, 17, 4, '#475569', 0, 32, 0);
      box(10, 4, 4, '#475569', 0, 36, 0);
    } else if (type === 'cake') {
      cyl(18, 18, 14, '#f9a8d4', 0, 7, 0, .35); cyl(13, 13, 11, '#fbcfe8', 0, 19.5, 0, .4);
      [-6, 0, 6].forEach(x => { box(2.4, 10, 2.4, '#3b82f6', x, 30, 0, .4); ball(2.4, '#f59e0b', x, 37, 0, 1); });
    } else if (type === 'server') {
      box(46, 62, 30, '#33415c', 0, 31, 0);
      [12, 28, 44].forEach(y => { box(36, 10, 2, '#51607f', 0, y, 16); box(5, 4, 2, '#22c55e', 12, y, 17.5, 1); });
    } else if (type === 'laptop') {
      box(58, 4, 38, '#9aa3b2', 0, 2, 4);
      const lid = new T.Group(); lid.position.set(0, 4, -14); lid.rotation.x = -.22; g.add(lid);
      box(56, 36, 3, '#1f2937', 0, 19, 0, .15, lid);
      box(48, 29, 1, '#3b82f6', 0, 19, 2, .9, lid);
    } else if (type === 'disk') {                       // an open hard drive: tray, platter, hub, read arm
      box(52, 12, 46, '#475569', 0, 6, 0);
      add(new T.CylinderGeometry(19, 19, 3, 32), '#cbd5e1', -4, 14, 0, .3);
      add(new T.CylinderGeometry(5, 5, 5, 20), '#64748b', -4, 16, 0);
      box(26, 3, 4, '#f59e0b', 11, 18, 9, .45).rotation.y = .6;
      box(5, 3, 3, '#22c55e', 19, 13, 20, 1);
    } else if (type === 'person' || type === 'person2') {
      const f = flatGroup();
      disc(f, 17, type === 'person' ? '#2563eb' : '#7c3aed', 0, -16, 3, Math.PI / 2, Math.PI);   // shoulders
      disc(f, 11, '#e8a87c', 0, 9, 5);
      [-4, 4].forEach(x => disc(f, 1.8, '#1f2937', x, 10, 9));
    } else if (type === 'ghost') {
      const f = flatGroup();
      disc(f, 15, '#94a3b8', 0, 3, 4, Math.PI / 2, Math.PI);
      box(30, 17, 5, '#94a3b8', 0, -5.5, 4, .35, f);
      [-10, 0, 10].forEach(x => disc(f, 5, '#94a3b8', x, -14, 4));
      [-6, 6].forEach(x => disc(f, 3.2, '#1f2937', x, 4, 8));
    } else if (type === 'bell') {
      const f = flatGroup();
      disc(f, 13, '#d4a017', 0, 3, 4, Math.PI / 2, Math.PI);
      box(26, 11, 5, '#d4a017', 0, -2, 4, .35, f);
      box(36, 5, 6, '#b45309', 0, -10, 4, .35, f);
      disc(f, 4.5, '#7c2d12', 0, -16, 4);
      disc(f, 3.5, '#b45309', 0, 18, 4);
    } else if (type === 'lock' || type === 'lock-shut') {
      const shut = type === 'lock-shut', f = flatGroup();
      const bow = new T.Group(); bow.position.set(shut ? 0 : 7, shut ? 3 : 9, 4); f.add(bow);
      add(new T.TorusGeometry(10, 3.2, 10, 24, Math.PI), '#64748b', 0, 0, 0, .35, bow);
      [-10, 10].forEach(x => box(6.4, 8, 5, '#64748b', x, -3, 0, .35, bow));
      box(32, 25, 7, shut ? '#b45309' : '#eab308', 0, -11, 5, .35, f);
      disc(f, 3.5, '#1f2937', 0, -9, 10);
      box(3, 8, 5, '#1f2937', 0, -14, 7, .2, f);
    } else if (type === 'door' || type === 'door-open') {   // drawn face up, so it reads as a door from above
      const flat = flatGroup();
      const open = type === 'door-open';
      box(40, 50, 4, '#7c2d12', 0, 0, 2, .2, flat);
      box(30, 43, 2, open ? '#fde68a' : '#d97706', 0, -2, 5, open ? .9 : .3, flat);
      if (open) box(11, 47, 3, '#d97706', -17, -4, 7, .35, flat).rotation.z = -.12;
      box(4, 4, 3, open ? '#7c2d12' : '#fde68a', open ? -14 : 9, -4, 9, .6, flat);
    } else if (type === 'key' || type === 'key-private') {
      const c = type === 'key' ? '#d4a017' : '#b91c1c';
      add(new T.TorusGeometry(9, 3.6, 10, 24), c, -15, 18, 0, .35);
      box(30, 6, 6, c, 7, 18, 0, .35);
      [14, 20].forEach(x => box(4, 9, 6, c, x, 11.5, 0, .35));
      g.scale.setScalar(1.3);
    }
    return g;
  }

  // The thing that travels along new arrows in story diagrams (lies flat, like the diagram).
  function envelope(T) {
    const g = new T.Group();
    const part = (w, h, d, color, x, y, z, turn = 0) => {
      const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color }));
      m.position.set(x, y, z); m.rotation.z = turn; g.add(m);
    };
    g.scale.setScalar(.85);
    part(33, 23, 1, '#b45309', 0, 0, 0);
    part(30, 20, 2, '#fffbeb', 0, 0, .5);
    [-1, 1].forEach(a => part(18.5, 2, 1, '#b45309', a * 7.2, 3.6, 2, a * .6));
    return g;
  }

  function build(shape, pal, vb) {
    const T = THREE, obj = new T.Group(), mats = [];
    let curve = null, bob = null;
    const mat = (m, opacity = 1) => { m.transparent = true; m.userData.target = opacity; m.opacity = opacity; mats.push(m); return m; };
    const X = x => x - vb.cx, Y = y => vb.cy - y;     // SVG y points down, 3D y points up
    let pos = new T.Vector3();

    if (shape.tag === 'rect') {
      const outline = roundedShape(T, shape.w, shape.h, shape.r || 8);
      const geo = new T.ExtrudeGeometry(outline, { depth: shape.depth, bevelEnabled: false, curveSegments: 5 });
      const o = shape.dim ? .55 : 1;
      const full = shape.role && !shape.band && (STATE[shape.kind] || ROLE[shape.role]);
      const face = full || pal.face[shape.kind], side = full || (shape.role ? STATE[shape.kind] || ROLE[shape.role] : pal.side[shape.kind]);
      const mesh = new T.Mesh(geo, [
        mat(new T.MeshLambertMaterial({ color: face, emissive: face, emissiveIntensity: .38 }), o),
        mat(new T.MeshLambertMaterial({ color: side }), o),
      ]);
      mesh.castShadow = true; mesh.receiveShadow = false;
      obj.add(mesh);
      const rim = new T.BufferGeometry().setFromPoints(outline.getPoints(5).map(p => new T.Vector3(p.x, p.y, shape.depth + .3)));
      obj.add(new T.LineLoop(rim, mat(new T.LineBasicMaterial({ color: side }), o)));
      if (shape.band) {
        const head = new T.Mesh(new T.ExtrudeGeometry(roundedShape(T, shape.w, shape.band, shape.r || 8), { depth: .8, bevelEnabled: false, curveSegments: 5 }),
          mat(new T.MeshLambertMaterial({ color: side, emissive: side, emissiveIntensity: .38 }), o));
        head.position.set(0, shape.h / 2 - shape.band / 2, shape.depth); obj.add(head);
      }
      pos.set(X(shape.x + shape.w / 2), Y(shape.y + shape.h / 2), shape.base);
    } else if (shape.tag === 'obj') {
      const m = model(T, shape.type, m2 => mat(m2));
      m.rotation.x = Math.PI / 2; m.scale.multiplyScalar(shape.id.startsWith('k:') ? 1.3 : 1); obj.add(m);   // upright; scene models are bigger
      if (/\ba\b/.test(shape.cls)) bob = m;                   // the one doing something bobs
      pos.set(X(shape.x), Y(shape.y), shape.z);
    } else if (shape.tag === 'text') {
      const c = shape.cls, mono = /\bm\b/.test(c), small = /\bs\b/.test(c), bold = /\bb\b/.test(c);
      const colour = shape.white ? '#ffffff' : /\bbad\b/.test(c) ? pal.text.bad : /\bok\b/.test(c) ? pal.text.ok : /\ba\b/.test(c) ? pal.text.a : bold ? pal.text.b : small && !shape.onBox ? pal.text.s : pal.text.plain;
      const size = (mono ? 14.5 : small ? 13.5 : 15.5) * 1.23;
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
      if (shape.tag === 'line') {
        const [a, b] = shape.pts;
        const p0 = new T.Vector3(X(a[0]), Y(a[1]), shape.z0), p2 = new T.Vector3(X(b[0]), Y(b[1]), shape.z1);
        const lift = shape.head ? Math.min(14, p0.distanceTo(p2) * .16) : 0;
        const p1 = p0.clone().add(p2).multiplyScalar(.5); p1.z = Math.max(p0.z, p2.z) + lift * 2;
        curve = new T.QuadraticBezierCurve3(p0, p1, p2);
      } else {
        curve = new T.CatmullRomCurve3(shape.pts.map((p, i) => {
          const u = i / (shape.pts.length - 1);
          return new T.Vector3(X(p[0]), Y(p[1]), shape.z0 + (shape.z1 - shape.z0) * u + Math.sin(Math.PI * u) * 16);
        }));
      }
      if (!shape.head) pos.z = -7;              // plain lines lie on the floor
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
    return { obj, mats, pos, bob, sig: shape.sig, tag: shape.tag, flow: shape.head ? curve : null };
  }

  function free(item) {
    item.obj.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    item.mats.forEach(m => { if (m.map) m.map.dispose(); m.dispose(); });
  }

  // ── One 3D view inside a container ──
  // Soft round patch of ground that fades out at the edges.
  function floorTexture(T, dark) {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 20, 128, 128, 128);
    const rgb = dark ? '58,58,66' : '232,220,201';
    gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(.72, `rgba(${rgb},.9)`); gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    return new T.CanvasTexture(c);
  }

  // The smallest box holding everything in every frame, so the camera can come close without jumping.
  function bounds(frames) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, tall = 18;
    const add = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
    frames.forEach(f => parseFrame(f).forEach(s => {
      if (s.tag === 'rect') { add(s.x, s.y); add(s.x + s.w, s.y + s.h); }
      else if (s.tag === 'text') {
        const half = s.text.length * (/\bs\b/.test(s.cls) ? 4.4 : 5.4), cx = s.anchor === 'start' ? s.x + half : s.anchor === 'end' ? s.x - half : s.x;
        add(cx - half, s.y - 18); add(cx + half, s.y + 6);
      }
      else if (s.tag === 'obj') { add(s.x - 30, s.y - 30); add(s.x + 30, s.y + 14); tall = 52; }
      else if (s.pts) s.pts.forEach(q => add(q[0], q[1]));
      else { add(s.x - s.r, s.y - s.r); add(s.x + s.r, s.y + s.r); }
    }));
    const w = Math.max(x1 - x0 + 16, 340), h = y1 - y0 + 16, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    return { x: cx - w / 2, y: cy - h / 2, w, h, cx, cy, tall };
  }

  function create(el, viewBox, opts = {}) {
    const letter = !!opts.letter;
    sweep();
    const T = THREE;
    const [vx, vy, bw, bh] = viewBox.split(/\s+/).map(Number);
    const vb = opts.frames?.length ? bounds(opts.frames) : { x: vx, y: vy, w: bw, h: bh, cx: vx + bw / 2, cy: vy + bh / 2, tall: 18 };
    const vw = vb.w, vh = vb.h;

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
    sun.position.set(-160, 460, 220);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -vw * .7, right: vw * .7, top: vh, bottom: -vh, near: 10, far: 1400 });
    sun.shadow.bias = -.0015;
    scene.add(sun);

    // Shapes are built facing +z; the whole set is tipped back so it lies on the floor.
    const root = new T.Group(); scene.add(root);
    root.rotation.x = -Math.PI / 2;
    const floorMat = new T.MeshLambertMaterial({ transparent: true, emissiveIntensity: .35, depthWrite: false });
    const floor = new T.Mesh(new T.PlaneGeometry(vw * 1.5, vh * 1.9), floorMat);
    floor.rotation.x = -Math.PI / 2; floor.position.set(0, -.5, -30); floor.receiveShadow = true; scene.add(floor);

    const HOME = { yaw: 0, pitch: .92, zoom: 1.05 };    // tipped enough to show depth, not so much that words get squashed
    let yaw = HOME.yaw, pitch = HOME.pitch, zoom = 1;
    // The traveller (a dot, or a letter for messages) visits each arrow that is new in this step, in order.
    let flows = [];
    const dot = letter ? envelope(T) : new T.Mesh(new T.SphereGeometry(7.5, 20, 14), new T.MeshBasicMaterial({ color: '#f59e0b' }));
    dot.visible = false; root.add(dot);
    let bobs = [];
    const moving = () => (flows.length > 0 || bobs.length > 0) && !reduced() && el.offsetParent !== null;
    let items = new Map(), pal = palette(), frame = '', tweens = [], raf = null, dead = false;

    const paintStage = () => {
      if (floorMat.map) floorMat.map.dispose();
      floorMat.map = floorTexture(T, document.documentElement.getAttribute('data-theme') === 'dark');
      floorMat.emissive.set('#ffffff'); floorMat.emissiveMap = floorMat.map; floorMat.needsUpdate = true;
    };

    function placeCamera() {
      const target = new T.Vector3(0, 0, -14);
      const dir = new T.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      const right = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
      const up = new T.Vector3().crossVectors(dir, right);
      const tanV = Math.tan(camera.fov * Math.PI / 360), tanH = tanV * camera.aspect;
      let dist = 100;
      [-1, 1].forEach(a => [-1, 1].forEach(b => [0, 1].forEach(top => {
        const p = new T.Vector3(a * (vw / 2), top ? vb.tall : 0, b < 0 ? -(vh / 2) - 4 : vh / 2 - 4).sub(target);
        dist = Math.max(dist, p.dot(dir) + Math.abs(p.dot(right)) / tanH, p.dot(dir) + Math.abs(p.dot(up)) / tanV);
      })));
      camera.position.copy(target).addScaledVector(dir, dist / zoom);
      camera.lookAt(target);
    }

    function render() { if (!dead) { placeCamera(); renderer.render(scene, camera); } }
    const kick = () => { if (!raf && !dead && moving()) raf = requestAnimationFrame(loop); };

    function loop(now) {
      raf = null;
      if (dead) return;
      tweens = tweens.filter(tw => {
        const p = Math.min(1, (now - tw.t0) / tw.ms);
        tw.step(ease(Math.max(0, p)));
        if (p >= 1 && tw.done) tw.done();
        return p < 1;
      });
      if (moving()) bobs.forEach(m => { m.position.z = Math.abs(Math.sin(now / 300)) * 7; });
      dot.visible = moving() && flows.length > 0;
      if (dot.visible) {
        const t = (now / 1400) % (flows.length + .4), i = Math.floor(t);
        if (i < flows.length) { dot.position.copy(flows[i].getPointAt(t - i)); if (letter) dot.position.z += 8; } else dot.visible = false;
      }
      render();
      if (tweens.length || moving()) raf = requestAnimationFrame(loop);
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
      const next = new Map(), old = items, fresh = [];
      shapes.forEach((s, i) => {
        let id = s.id;
        while (next.has(id)) id += '#' + i;
        const prev = old.get(id);
        if (prev && prev.sig === s.sig) { next.set(id, prev); old.delete(id); return; }
        const item = build(s, pal, vb);
        if (item.flow) fresh.push(item.flow);
        root.add(item.obj);
        next.set(id, item);
        if (prev) {                      // same keyed token, new place: glide there
          old.delete(id);
          const from = prev.obj.position.clone();
          root.remove(prev.obj); free(prev);
          if (!instant) {
            const hop = from.distanceTo(item.pos) > 6 ? 34 : 0;
            item.obj.position.copy(from);
            animate(560, p => { item.obj.position.lerpVectors(from, item.pos, p); item.obj.position.z += Math.sin(Math.PI * p) * hop; });
          }
        } else if (!instant) {           // new shape: fade in and rise from the board
          fade(item, 0, 1)(0);
          const flat = item.tag === 'rect';
          if (flat) item.obj.scale.z = .05;
          animate(420, p => { fade(item, 0, 1)(p); if (flat) item.obj.scale.z = .05 + .95 * p; });
        }
      });
      old.forEach(item => {
        const drop = () => { root.remove(item.obj); free(item); };
        if (instant) drop(); else animate(240, fade(item, 1, 0), drop);
      });
      items = next;
      flows = fresh;
      bobs = [...next.values()].map(i => i.bob).filter(Boolean);
      dot.visible = false;
      render();
      kick();
    }

    function setView(to, ms) {
      const from = { yaw, pitch, zoom };
      animate(ms, p => { yaw = from.yaw + (to.yaw - from.yaw) * p; pitch = from.pitch + (to.pitch - from.pitch) * p; zoom = from.zoom + (to.zoom - from.zoom) * p; });
    }

    // Drag to rotate; pinch (or ctrl/cmd + scroll) to zoom. Plain scrolling still scrolls the page.
    const cv = renderer.domElement, ptrs = new Map();
    let pinch = 0;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const sideways = () => !!el.closest('.viz-full') && window.matchMedia('(orientation: portrait) and (max-width: 699px)').matches;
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
        pitch = clamp(pitch + dy * .006, .4, 1.4);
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
      const h = full ? el.clientHeight : Math.round(clamp(w * vh / vw * 1.15, Math.min(270, w * .62), 580));
      if (!full) el.style.height = h + 'px'; else el.style.height = '';
      renderer.setSize(w, h || 220, false);
      kick();
      camera.aspect = w / (h || 220);
      camera.updateProjectionMatrix();
      render();
    }
    const ro = window.ResizeObserver ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(el);

    const mo = new MutationObserver(() => {
      pal = palette(); paintStage();
      items.forEach(item => { root.remove(item.obj); free(item); });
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
        dot.traverse(o => { if (o.geometry) { o.geometry.dispose(); o.material.dispose(); } });
        if (floorMat.map) floorMat.map.dispose();
        floorMat.dispose();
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
