// CMPT201 LAB — "From lecture": the clicker questions and coding activities in the lecture slides,
// reworded, with worked answers and a step-by-step picture. The content is in lecture-*.js.

const LECTURE = {};   // lesson id -> exercises

const Lecture = (() => {
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  // ── Pictures ────────────────────────────────────────────────────
  // A frame is [cards, arrows, sentence, exam words].
  //   card:  [slot, kind, title, state, look]   slot: L C R (top) or BL BC BR (bottom); look: a, ok, bad, dim
  //   arrow: [from slot, to slot, label, look]
  const SLOTS = { L: [20, 24], C: [160, 24], R: [300, 24], BL: [20, 150], BC: [160, 150], BR: [300, 150] };
  const W = 160;
  const text = (x, y, s, cls, anchor = 'middle') => `<text x="${x}" y="${y}" class="vz-t ${cls}" text-anchor="${anchor}">${esc(s)}</text>`;

  function svg([cards, arrows]) {
    const h = {};
    let out = cards.map(([slot, kind, title, state = '', look = '']) => {
      const [x, y] = SLOTS[slot];
      h[slot] = state ? 58 : 40;
      return `<rect x="${x}" y="${y}" width="${W}" height="${h[slot]}" rx="8" class="vz-box k-${kind} ${look}"/>`
        + text(x + W / 2, y + 25, title, 'b')
        + (state ? text(x + W / 2, y + 48, state, 'b ' + (look === 'ok' || look === 'bad' ? look : '')) : '');
    }).join('');
    out += arrows.map(([from, to, label = '', look = 'a']) => {
      const [ax, ay] = SLOTS[from], [bx, by] = SLOTS[to];
      let x1, y1, x2, y2;
      if (ay === by) {
        const right = ax < bx;
        x1 = right ? ax + W : ax; x2 = right ? bx - 5 : bx + W + 5; y1 = y2 = ay + 29;
      } else {
        const down = ay < by;
        x1 = ax + W / 2; x2 = bx + W / 2;
        y1 = down ? ay + (h[from] || 58) : ay - 2; y2 = down ? by - 5 : by + (h[to] || 58) + 5;
      }
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, left = x1 !== x2 && mx < 240;
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="vz-line ${look}" marker-end="url(#vz-ar-${look})"/>`
        + (label ? (ay === by ? text(mx, my - 10, label, 'b ' + look) : text(left ? mx - 10 : mx + 10, my + 5, label, 'b ' + look, left ? 'end' : 'start')) : '');
    }).join('');
    return out;
  }

  function addPictures(lessonId) {
    LECTURE[lessonId].forEach((ex, i) => {
      const bottom = ex.frames.some(f => f[0].some(c => c[0][0] === 'B'));
      VIZ_STORIES[`lec-${lessonId}-${i}`] = {
        title: 'Picture it', vb: `0 0 480 ${bottom ? 230 : 110}`,
        frames: () => ex.frames.map(f => ({ svg: svg(f), cap: f[2], term: f[3] || '' })),
      };
    });
  }

  // ── The tab ─────────────────────────────────────────────────────
  const at = {}, tried = {};   // which exercise per lesson; what has been answered or revealed
  let lesson = null, host = null;

  const key = i => `${lesson.id}-${i}`;
  const seen = i => (tried[key(i)] = tried[key(i)] || { wrong: [] });
  const block = code => `<div class="code-block">${esc(code)}</div>`;
  const picture = i => `<div data-viz="lec-${key(i)}"></div>`;

  function question(ex, i, s) {
    return `${ex.code ? block(ex.code) : ''}
      <div class="mcq-opts">${ex.opts.map((o, n) => `<button class="mcq-opt${s.solved && n === ex.ans ? ' cor' : ''}${s.wrong.includes(n) ? ' wrg' : ''}" ${s.solved || s.wrong.includes(n) ? 'disabled' : ''} onclick="Lecture.answer(${n})"><span class="mcq-ol">${'ABCD'[n]}</span><span>${esc(o)}</span></button>`).join('')}</div>
      ${s.solved ? `<div class="mcq-fb c">✓ ${ex.exp}</div>${picture(i)}` : s.wrong.length ? '<div class="mcq-fb w">Not that one. Try another.</div>' : ''}`;
  }

  // The functions the solution calls, in the order it first calls them.
  function used(files) {
    const code = files.map(f => f.code).join('\n');
    return Object.keys(FUNCS).map(name => [name, code.search(new RegExp(`\\b${name}\\s*\\(`))])
      .filter(([, where]) => where >= 0).sort((a, b) => a[1] - b[1]).map(([name]) => name);
  }
  // One function: its signature, and on tap what the parameters mean.
  function reference(name, open) {
    const [header, signature, args, returns] = FUNCS[name];
    return `<details data-fn="${name}"${open ? ' open' : ''}><summary><code>${esc(signature)}</code></summary>
      <p class="fn-inc">#include &lt;${header}&gt;</p>
      ${args.length ? `<dl>${args.map(([arg, meaning]) => `<dt><code>${esc(arg)}</code></dt><dd>${esc(meaning)}</dd>`).join('')}</dl>` : '<p>No parameters.</p>'}
      <p><strong>Returns:</strong> ${esc(returns)}</p></details>`;
  }

  // With the functions open, their panel shares the space with the code so both stay on screen:
  // beside it on wide screens, pinned above it on narrow ones (see .fn-panel in style.css).
  function activity(ex, i, s) {
    const files = ex.files || [{ code: ex.code || '' }];
    const names = used(files);
    const work = `${CodeRun.can(ex) ? CodeRun.html(ex) : ''}
      <div class="lec-reveal">
        <button class="btn btn-secondary btn-sm" onclick="Lecture.reveal('hint')">${s.hint ? 'Hide the hint' : 'Show a hint'}</button>
        <button class="btn btn-secondary btn-sm" onclick="Lecture.reveal('sol')">${s.sol ? 'Hide the solution' : 'Show a solution'}</button>
      </div>
      ${s.hint ? `<div class="tip-box">${ex.hint}</div>` : ''}
      ${s.sol ? `${files.map(f => `${f.name ? `<div class="step-label">${f.name}</div>` : ''}${block(f.code)}`).join('')}
        ${ex.run ? `<div class="step-label">Run it</div>${block(ex.run)}` : ''}
        <div class="step-label">What you should see</div><p>${ex.see}</p>${picture(i)}` : ''}`;
    if (!names.length) return work;
    return `<div class="lec-reveal"><button class="btn btn-secondary btn-sm" aria-expanded="${!!s.funcs}" onclick="Lecture.reveal('funcs')">${s.funcs ? 'Hide the functions' : `Functions you’ll need (${names.length})`}</button></div>
      ${!s.funcs ? work : `<div class="fn-split">
        <aside class="fn-panel" aria-label="Functions you’ll need">
          <div class="fn-head">Tap a function for its parameters<button class="fn-close" onclick="Lecture.reveal('funcs')" aria-label="Hide the functions">✕</button></div>
          <div class="fn-list">${names.map(name => reference(name, s.open?.includes(name))).join('')}</div>
        </aside>
        <div class="fn-work">${work}</div>
      </div>`}`;
  }

  function render(el, l) {
    host = el; lesson = l;
    const list = LECTURE[l.id], i = Math.min(at[l.id] || 0, list.length - 1), ex = list[i], s = seen(i);
    el.innerHTML = `<div class="step-wrap lec${!ex.opts && s.funcs ? ' has-fn' : ''}">
      <div class="step-top"><span class="step-count">Exercise ${i + 1} of ${list.length}</span>
        <div class="progress-bar step-bar"><div class="progress-fill" style="width:${Math.round((i + 1) / list.length * 100)}%"></div></div></div>
      <div class="learn-content step-card">
        <div class="step-kicker">${ex.opts ? 'Clicker question' : 'Coding activity'} · slide ${ex.slide}</div>
        <h3>${ex.title}</h3>
        <p>${ex.q}</p>
        ${ex.opts ? question(ex, i, s) : activity(ex, i, s)}
      </div>
      <div class="step-nav">
        <button class="btn btn-secondary" onclick="Lecture.go(-1)" ${i === 0 ? 'disabled' : ''}>← Back</button>
        <button class="btn btn-primary" onclick="Lecture.go(1)" ${i === list.length - 1 ? 'disabled' : ''}>Next →</button>
      </div>
      <p class="lec-note">Reworded from lecture ${esc(l.deck)}. The slides give no answers, so the answers and solutions are this app's own. Check anything doubtful with your instructor.</p>
    </div>`;
    VIZ.mountAll(el);
    CodeRun.mount(el, ex);
    // opening a hint or the solution redraws the page, so remember which functions were open
    el.querySelectorAll('[data-fn]').forEach(d => d.ontoggle = () => {
      s.open = [...el.querySelectorAll('[data-fn][open]')].map(o => o.dataset.fn);
    });
  }

  const current = () => Math.min(at[lesson.id] || 0, LECTURE[lesson.id].length - 1);
  function answer(n) {
    const i = current(), s = seen(i);
    const ex = LECTURE[lesson.id][i], right = n === ex.ans;
    // the first answer ever given decides, so reloading and guessing again pays nothing
    earnCoins(`clicker:${lesson.id}:${ex.title}`, right ? STUDY_COINS.clicker : 0, 'first try');
    if (right) s.solved = true; else s.wrong.push(n);
    render(host, lesson);
  }
  function reveal(what) { const s = seen(current()); s[what] = !s[what]; render(host, lesson); }
  function go(d) { at[lesson.id] = Math.max(0, current() + d); render(host, lesson); window.scrollTo(0, 0); }

  return { render, answer, reveal, go, addPictures, used, reference };
})();
