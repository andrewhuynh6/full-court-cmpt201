// FULL COURT — Interactive visualizations (inline SVG, no libraries).
// Each viz (viz-stories.js) returns frames [{ svg, cap, term }]. The runner morphs between frames: identical elements stay put,
// elements with the same data-k glide to their new position, new ones fade in, removed ones fade out.

const VIZ = (() => {
  const defs = ['n', 'a', 'b', 'ok'].map(k =>
    `<marker id="vz-ar-${k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="vz-mk vz-mk-${k}"/></marker>`).join('');

  const DEFS = VIZ_STORIES;      // viz-stories.js

  // ── Morphing renderer ──────────────────────────────────────────
  const reduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TWEEN = { rect: ['x', 'y', 'width', 'height'], text: ['x', 'y'], line: ['x1', 'y1', 'x2', 'y2'], circle: ['cx', 'cy', 'r'] };

  function parse(svgStr) {
    const doc = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">' + svgStr + '</svg>', 'image/svg+xml');
    return [...doc.documentElement.children];
  }

  function tween(old, nn) {
    const props = TWEEN[old.tagName] || [];
    const from = {}, to = {};
    props.forEach(a => { from[a] = parseFloat(old.getAttribute(a)); to[a] = parseFloat(nn.getAttribute(a)); });
    [...nn.attributes].forEach(at => { if (!props.includes(at.name)) old.setAttribute(at.name, at.value); });
    if (old.tagName === 'text' && old.textContent !== nn.textContent) old.textContent = nn.textContent;
    if (old._raf) cancelAnimationFrame(old._raf);
    if (reduced()) { props.forEach(a => old.setAttribute(a, to[a])); return; }
    const t0 = performance.now(), D = 520;
    const step = now => {
      const p = Math.min(1, (now - t0) / D), e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      props.forEach(a => { if (!isNaN(from[a]) && !isNaN(to[a])) old.setAttribute(a, from[a] + (to[a] - from[a]) * e); });
      if (p < 1) old._raf = requestAnimationFrame(step); else old._raf = null;
    };
    old._raf = requestAnimationFrame(step);
  }

  function morph(g, svgStr, instant) {
    const nodes = parse(svgStr);
    if (instant) { g.replaceChildren(...nodes.map(n => document.importNode(n, true))); return; }
    const cur = [...g.children].filter(n => !n.classList.contains('vz-out'));
    const used = new Set(), keyed = new Map();
    cur.forEach(n => { const k = n.getAttribute('data-k'); if (k) keyed.set(k, n); });
    const next = [];
    nodes.forEach(nn => {
      const k = nn.getAttribute('data-k');
      if (k && keyed.has(k)) { const o = keyed.get(k); used.add(o); tween(o, nn); next.push(o); return; }
      const sig = nn.outerHTML;
      const same = !k && cur.find(o => !used.has(o) && !o.getAttribute('data-k') && o.outerHTML === sig);
      if (same) { used.add(same); next.push(same); return; }
      const el = document.importNode(nn, true);
      el.classList.add('vz-in');
      next.push(el);
    });
    cur.forEach(o => { if (!used.has(o)) { o.classList.add('vz-out'); setTimeout(() => o.remove(), 280); } });
    next.forEach(el => { if (el.parentNode !== g || el !== g.lastElementChild) g.appendChild(el); });
  }

  function mount(el, name) {
    const def = DEFS[name];
    if (!def) return;
    const frames = def.frames();
    let i = 0, timer = null;
    el.innerHTML = `<div class="viz">
      <div class="viz-title">${def.title}</div>
      <button class="btn btn-secondary btn-sm viz-expand" data-a="expand">Full screen</button>
      <div class="viz-stage"><svg viewBox="${def.vb}" role="img" aria-label="${def.title}"><defs>${defs}</defs><g class="vz-g"></g></svg><div class="viz-3d" hidden></div></div>
      <div class="viz-hint3d" hidden>${def.letter ? 'Watch the letter.' : 'Watch the orange dot.'} Drag to turn the picture.</div>
      <div class="viz-cap" aria-live="polite"></div>
      <div class="viz-ctl">
        <button class="btn btn-secondary btn-sm" data-a="back">Back</button>
        <button class="btn btn-secondary btn-sm" data-a="step">Step</button>
        <button class="btn btn-primary btn-sm" data-a="play">Play</button>
        <button class="btn btn-secondary btn-sm" data-a="reset">Reset</button>
        <button class="btn btn-secondary btn-sm" data-a="mode" hidden>2D view</button>
        <span class="viz-count"></span>
      </div></div>`;
    const g = el.querySelector('.vz-g'), cap = el.querySelector('.viz-cap'),
      count = el.querySelector('.viz-count'), play = el.querySelector('[data-a=play]');
    const stop = () => { clearInterval(timer); timer = null; play.textContent = i >= frames.length - 1 ? 'Replay' : 'Play'; };
    // 3D by default (needs three.js from the CDN); the flat diagram stays as the fallback and as an option.
    const svgEl = el.querySelector('svg'), host = el.querySelector('.viz-3d'),
      hint = el.querySelector('.viz-hint3d'), modeBtn = el.querySelector('[data-a=mode]');
    let view = null;
    // Read top-down: the sentence, then the picture, then the real C names.
    el.querySelector('.viz').classList.add('viz-story');
    el.querySelector('.viz-stage').before(cap);
    const term = document.createElement('div'); term.className = 'viz-term';
    el.querySelector('.viz-hint3d').before(term);
    const setMode = flat => {
      svgEl.style.display = flat ? '' : 'none';
      host.hidden = flat; hint.hidden = flat;
      modeBtn.textContent = flat ? '3D view' : '2D view';
      if (!flat) { view.resize(); view.show(frames[i].svg, true); view.intro(); }
    };
    const prefersFlat = () => { try { return localStorage.getItem('fc_viz') === '2d'; } catch (e) { return false; } };
    if (VIZ3D.supported()) {
      Lab.loadThree().then(() => {
        if (!el.isConnected && !host.isConnected) return;
        host.hidden = false;
        view = VIZ3D.create(host, def.vb, { letter: def.letter, frames: frames.map(f => f.svg) });
        modeBtn.hidden = false;
        setMode(prefersFlat());
      }).catch(() => { host.hidden = true; });
    }
    const draw = instant => {
      morph(g, frames[i].svg, instant);
      if (view && !host.hidden) view.show(frames[i].svg, instant);
      cap.textContent = frames[i].cap;
      term.textContent = frames[i].term;
      count.textContent = (i + 1) + ' / ' + frames.length;
      if (i >= frames.length - 1 && timer) stop();
    };
    el.querySelector('.viz-ctl').addEventListener('click', e => {
      const a = e.target.closest('button')?.dataset.a;
      if (!a) return;
      if (a === 'back') { stop(); i = Math.max(0, i - 1); draw(); }
      if (a === 'step') { stop(); i = Math.min(frames.length - 1, i + 1); draw(); }
      if (a === 'reset') { stop(); i = 0; draw(); play.textContent = 'Play'; if (view) view.resetView(); }
      if (a === 'mode' && view) { const flat = !host.hidden; try { localStorage.setItem('fc_viz', flat ? '2d' : '3d'); } catch (err) {} setMode(flat); }
      if (a === 'play') {
        if (timer) { stop(); return; }
        if (i >= frames.length - 1) { i = 0; draw(); }
        play.textContent = 'Pause';
        timer = setInterval(() => {
          if (!el.isConnected) { clearInterval(timer); return; }
          i++; draw();
        }, 4500);
      }
    });
    el.querySelector('.viz-expand').addEventListener('click', () => {
      const viz = el.querySelector('.viz');
      const ov = document.createElement('div');
      ov.className = 'viz-full';
      ov.innerHTML = '<button class="btn btn-secondary btn-sm viz-full-close">Close</button>';
      const close = () => { el.appendChild(viz); ov.remove(); window.removeEventListener('keydown', onKey); };
      const onKey = e => { if (e.key === 'Escape') close(); };
      ov.querySelector('button').addEventListener('click', close);
      window.addEventListener('keydown', onKey);
      ov.appendChild(viz);
      document.body.appendChild(ov);
    });
    draw(true);
  }

  function mountAll(root) {
    (root || document).querySelectorAll('[data-viz]').forEach(el => { if (!el.dataset.mounted) { el.dataset.mounted = 1; mount(el, el.dataset.viz); } });
  }

  return { mount, mountAll, names: Object.keys(DEFS), DEFS };
})();
