// CMPT201 LAB — Short 3D scenes for lessons 07 to 12.
// A scene is a few platforms, each with a model standing on it, and a few frames that change them.
// The flat 2D view draws the same frames, with an emoji standing in for each model.
//
//   scene(lessonId, stepTitle, sceneTitle, actors, frames)
//     actors:  { slot: [model, title, kind, state] }     kind: proc, client, mem, kernel, file
//     frame:   [sentence, C words, changes, arrows, extra]
//       changes: { slot: 'state' } or { slot: [state, look, model] }  (null keeps the last one; look: a, ok, bad, dim)
//       arrows:  [[from, to, label, look]]
//       extra:   { say: 'big words on top', sayLook, chips: [[key, slot, label, look]] }
//   Slots. Three across: a b c (top), d e f (bottom). Two across: l r (top), s t (bottom). Middle: m, n.

const scene = (() => {
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const ICON = {
    thread: '🧍', thread2: '🧍', thread3: '🧍', cpu: '🔲', ram: '🧱', sheet: '📄', cert: '📜', folder: '📁', pipe: '🛢️', mailbox: '📮',
    shield: '🛡️', globe: '🌐', router: '📡', parcel: '📦', salt: '🧂', gear: '⚙️', book: '📘', grinder: '⚗️', fork: '🍴', coins: '🪙',
    clock: '⏰', bin: '🗑️', cake: '🎂', server: '🖥️', laptop: '💻', disk: '💽', person: '👤', person2: '👥', ghost: '👻', bell: '🔔',
    lock: '🔓', 'lock-shut': '🔒', door: '🚪', 'door-open': '🚪', key: '🔑', 'key-private': '🗝️',
  };
  const SLOT = {                                   // [x, row, width]
    a: [0, 0, 128], b: [160, 0, 128], c: [320, 0, 128],
    d: [0, 1, 128], e: [160, 1, 128], f: [320, 1, 128],
    l: [26, 0, 168], r: [254, 0, 168], s: [26, 1, 168], t: [254, 1, 168],
    m: [140, 0, 168], n: [140, 1, 168],
  };
  const ROW = [0, 172], H = 118;

  const text = (x, y, s, cls, key, anchor = 'middle') => `<text data-k="${key}" x="${x}" y="${y}" class="vz-t ${cls}" text-anchor="${anchor}">${esc(s)}</text>`;
  const rect = (x, y, w, h, cls, key) => `<rect data-k="${key}" x="${x}" y="${y}" width="${w}" height="${h}" rx="10" class="vz-box ${cls}"/>`;

  function station(slot, [model, title, kind], state, look) {
    const [x, row, w] = SLOT[slot], y = ROW[row], cx = x + w / 2;
    const tone = look === 'ok' || look === 'bad' ? look : '';
    return rect(x, y, w, H, `k-${kind} ${look}`, slot)
      + `<text data-k="${slot}-o" data-obj="${model}" x="${cx}" y="${y + 38}" class="vz-t vz-obj ${look === 'a' ? 'a' : ''}" text-anchor="middle">${ICON[model] || '◆'}</text>`
      + text(cx, y + 84, title, 'b', slot + '-t')
      + text(cx, y + 108, state || ' ', 'b ' + tone, slot + '-s');
  }

  function arrow([from, to, label = '', look = 'a'], i) {
    const [ax, ar, aw] = SLOT[from], [bx, br, bw] = SLOT[to];
    let x1, y1, x2, y2, tx, ty, anchor = 'middle';
    if (ar === br) {
      const right = ax < bx;
      x1 = right ? ax + aw + 2 : ax - 2; x2 = right ? bx - 3 : bx + bw + 3;
      if (Math.abs(bx - ax) > 190) { y1 = y2 = ROW[ar] + H + 16; x1 = ax + aw / 2; x2 = bx + bw / 2; }   // skips a platform: go in front
      else y1 = y2 = ROW[ar] + 58;
      tx = (x1 + x2) / 2; ty = ROW[ar] + H + (Math.abs(bx - ax) > 190 ? 36 : 22);
    } else {
      const down = ar < br;
      x1 = ax + aw / 2; x2 = bx + bw / 2;
      y1 = down ? ROW[ar] + H + 2 : ROW[ar] - 2; y2 = down ? ROW[br] - 3 : ROW[br] + H + 3;
      const left = x2 < 224 && x1 !== x2;
      tx = (x1 + x2) / 2 + (left ? -10 : 10); ty = (y1 + y2) / 2 + 6; anchor = left ? 'end' : 'start';
    }
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="vz-line ${look}" marker-end="url(#vz-ar-${look})"/>`
      + (label ? text(tx, ty, label, 'b ' + look, 'arrow' + i + '-' + from + to, anchor) : '');
  }

  function build(actors, frames) {
    const state = {}, model = {};
    Object.entries(actors).forEach(([k, a]) => { state[k] = a[3] || ''; model[k] = a[0]; });
    const rows = Math.max(...Object.keys(actors).map(k => SLOT[k][1])) + 1;
    const top = frames.some(f => f[4]?.say) ? -48 : -10;
    const below = frames.some(f => (f[3] || []).some(([a, b, l]) => l && SLOT[a][1] === rows - 1 && SLOT[b][1] === rows - 1));
    const bottom = ROW[rows - 1] + H + (below ? 46 : 14);
    const out = frames.map(([cap, term, changes = {}, arrows = [], extra = {}]) => {
      const look = {};
      Object.entries(changes).forEach(([k, v]) => {
        const [s, l, m] = Array.isArray(v) ? v : [v];
        if (s != null) state[k] = s;
        if (l) look[k] = l;
        if (m) model[k] = m;
      });
      let svg = Object.entries(actors).map(([k, a]) => station(k, [model[k], a[1], a[2]], state[k], look[k] || '')).join('');
      svg += arrows.map(arrow).join('');
      (extra.chips || []).forEach(([key, slot, label, cls = 'a']) => {
        const [x, row, w] = SLOT[slot];
        svg += rect(x + w / 2 - 44, ROW[row] - 24, 88, 28, cls, 'chip-' + key) + text(x + w / 2, ROW[row] - 5, label, 'b', 'chip-' + key + '-t');
      });
      if (extra.say) svg += text(224, -26, extra.say, 'b ' + (extra.sayLook || 'a'), 'say');
      return { svg, cap, term };
    });
    return { vb: `-8 ${top} 464 ${bottom - top}`, out };
  }

  let n = 0;
  return (lessonId, stepTitle, title, actors, frames) => {
    const step = CHAPTERS.flatMap(c => c.lessons).find(l => l.id === lessonId)?.steps.find(s => s.title === stepTitle);
    if (!step) { console.warn('No step for scene:', lessonId, stepTitle); return; }
    const name = `scene-${lessonId}-${++n}`, built = build(actors, frames);
    VIZ_STORIES[name] = { title, vb: built.vb, frames: () => built.out.map(f => ({ ...f })) };
    step.viz = name;
  };
})();
