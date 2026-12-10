// ── Visualize 3D: Threads & mutex (counter++ races, lock/unlock, deadlock) ──
Lab.register({
  id: 'threads', title: 'Threads', icon: 'cpu',
  make(ctx) {
    const W = ctx.world, esc = ctx.esc;
    const HEX = ['#38bdf8', '#f472b6', '#facc15', '#4ade80', '#c084fc', '#fb923c'];
    const num = h => parseInt(h.slice(1), 16);
    let S, cores, selT, running, timer, tickMs, tickNo, M = {};   // S = {th, mx, counter}

    // ── pure model ──
    function mkT(i) { return { id: i, name: 'T' + (i + 1), prog: [], pc: 0, st: 'ready', tmp: null, wait: null }; }
    function mkS() { return { th: [], mx: [], counter: 0 }; }
    function resetRun() {
      S.counter = 0;
      S.mx.forEach(m => { m.owner = null; m.waiters = []; });
      S.th.forEach(t => { t.pc = 0; t.tmp = null; t.wait = null; t.st = t.prog.length ? 'ready' : 'done'; });
    }
    const held = t => S.mx.filter(m => m.owner === t);
    function finishIfDone(S2, t, ev) {
      if (t.st === 'ready' && t.pc >= t.prog.length) {
        t.st = 'done';
        const h = S2.mx.filter(m => m.owner === t);
        if (h.length && ev) ev.warn = t.name + ' finished while still holding ' + h.map(m => m.name).join(', ') + ': everyone waiting for it is stuck forever.';
      }
    }
    // execute the next op of thread t on state S2; returns an event description
    function stepT(S2, t) {
      const op = t.prog[t.pc], ev = { t, op };
      switch (op.k) {
        case 'load': t.tmp = S2.counter; t.pc++; ev.msg = 'load: tmp = counter (' + t.tmp + ')'; break;
        case 'add': t.tmp++; t.pc++; ev.msg = 'add: tmp = ' + t.tmp; break;
        case 'store': S2.counter = t.tmp; t.pc++; ev.msg = 'store: counter = ' + t.tmp; break;
        case 'lock': {
          const m = S2.mx[op.m];
          if (m.owner == null) { m.owner = t; t.pc++; ev.msg = 'lock ' + m.name + ': acquired'; }
          else { t.st = 'blocked'; t.wait = m; m.waiters.push(t); ev.blocked = m; ev.msg = 'lock ' + m.name + ': held by ' + m.owner.name + ', waiting'; if (m.owner === t) ev.warn = t.name + ' locked ' + m.name + ' twice: a normal mutex is not recursive, this is a self-deadlock.'; }
          break;
        }
        case 'unlock': {
          const m = S2.mx[op.m];
          if (m.owner !== t) { ev.warn = t.name + ' unlocked ' + m.name + ' without holding it: undefined behaviour.'; t.pc++; break; }
          m.owner = null; t.pc++; ev.msg = 'unlock ' + m.name;
          if (m.waiters.length) { const w = m.waiters.shift(); m.owner = w; w.st = 'ready'; w.wait = null; w.pc++; ev.handoff = w; finishIfDone(S2, w, null); }
          break;
        }
      }
      finishIfDone(S2, t, ev);
      return ev;
    }
    const readyList = S2 => S2.th.filter(t => t.st === 'ready');
    const deadlocked = S2 => !readyList(S2).length && S2.th.some(t => t.st === 'blocked');
    const expected = () => S.th.reduce((n, t) => n + t.prog.filter(o => o.k === 'store').length, 0);

    // ── static checks ──
    function lint() {
      const out = [], writers = [], edges = [];
      S.th.forEach(t => {
        const h = new Set();
        t.prog.forEach(op => {
          if (op.k === 'lock') { if (h.has(op.m)) out.push(['err', t.name + ' locks ' + S.mx[op.m].name + ' twice with no unlock in between: self-deadlock.']); h.forEach(x => edges.push([x, op.m, t])); h.add(op.m); }
          else if (op.k === 'unlock') { if (!h.has(op.m)) out.push(['err', t.name + ' unlocks ' + S.mx[op.m].name + ' but never locked it.']); h.delete(op.m); }
          else if (op.k === 'store') writers.push({ t, h: new Set(h) });
        });
        if (h.size) out.push(['warn', t.name + ' ends still holding ' + [...h].map(i => S.mx[i].name).join(', ') + ' (missing unlock).']);
      });
      let race = null;
      for (const a of writers) for (const b of writers) {
        if (a.t !== b.t && !race && ![...a.h].some(x => b.h.has(x))) race = [a.t.name, b.t.name];
      }
      if (race) out.push(['err', 'Data race: ' + race[0] + ' and ' + race[1] + ' both write <code>counter</code> without a common mutex.']);
      for (const [a, b, t] of edges) for (const [c, d, u] of edges)
        if (t !== u && a === d && b === c && a < b) out.push(['warn', 'Lock-order inversion: ' + t.name + ' takes ' + S.mx[a].name + ' then ' + S.mx[b].name + ', but ' + u.name + ' takes them in the opposite order. Possible deadlock.']);
      if (!out.length && S.th.length) out.push(['ok', 'No problems found by the static checks.']);
      return out;
    }

    // ── random-schedule trials (no visuals) ──
    function trials(N) {
      const res = {}, dead = { n: 0 };
      for (let k = 0; k < N; k++) {
        const T = mkS(); T.mx = S.mx.map(m => ({ name: m.name, owner: null, waiters: [] }));
        T.th = S.th.map(t => Object.assign(mkT(t.id), { prog: t.prog, st: t.prog.length ? 'ready' : 'done' }));
        let guard = 0;
        while (guard++ < 5000) { const r = readyList(T); if (!r.length) break; stepT(T, r[Math.random() * r.length | 0]); }
        if (deadlocked(T)) dead.n++; else res[T.counter] = (res[T.counter] || 0) + 1;
      }
      return { res, dead: dead.n, N };
    }

    // ── 3D scene ──
    const bayPos = i => ({ x: (i - (S.th.length - 1) / 2) * 3.4, z: 5.5 });
    const corePos = k => ({ x: (k - (cores - 1) / 2) * 4.8, z: 1.0 });
    const gatePos = j => ({ x: (j - (S.mx.length - 1) / 2) * 6, z: -4 });
    function build() {
      W.clear(); M = { th: [], mx: [], core: [], cubes: [] };
      ctx.seq.lanes([...S.th.map(t => t.name), 'counter', ...S.mx.map(m => m.name)]); ctx.seq.clear();
      W.view(Math.PI / 4, 0.95, 14, 0, 0, -1.8);
      for (let k = 0; k < cores; k++) {
        const p = corePos(k), c = W.chip(); c.position.set(p.x, 0, p.z); M.core[k] = c;
        W.label('CORE ' + k, { pos: [p.x, 0.9, p.z + 2.2], scale: 0.6 });
      }
      W.rbox(2.6, 0.3, 2.6, 0x475569, 0, 0.15, -9, 0.12);
      M.cLabel = W.label('counter', { pos: [0, 3, -9], scale: 0.9 });
      W.label('shared memory', { pos: [0, 0.6, -7.2], scale: 0.55 });
      S.mx.forEach((m, j) => {
        const g = gatePos(j);
        m.lock = W.padlock(); m.lock.position.set(g.x, 0, g.z);
        m.lbl = W.label(m.name, { pos: [g.x, 3.2, g.z], scale: 0.68 });
      });
      S.th.forEach((t, i) => {
        const p = bayPos(i);
        t.mesh = W.worker(num(HEX[i % 6])); t.mesh.position.set(p.x, 0, p.z);
        t.lbl = W.label(t.name, { pos: [p.x, 2.9, p.z], scale: 0.62 });
        t.onCore = false;
      });
      paintAll();
    }
    function slot(t) {
      const i = S.th.indexOf(t);
      if (t.onCoreAt != null && t.onCore) { const p = corePos(t.onCoreAt); return { x: p.x, y: 0.55, z: p.z }; }
      if (t.st === 'blocked' && t.wait) {
        const j = S.mx.indexOf(t.wait), g = gatePos(j), q = t.wait.waiters.indexOf(t);
        return { x: g.x, y: 0, z: g.z + 2.4 + Math.max(0, q) * 1.8 };
      }
      const p = bayPos(i); return { x: p.x, y: 0, z: p.z };
    }
    function stackTop() { return 0.3 + Math.min(10, S.counter) * 0.95 + 0.4; }
    function paintAll() {
      S.th.forEach(t => {
        if (!t.mesh) return;
        const s = slot(t); W.move(t.mesh, s.x, s.y, s.z); W.move(t.lbl, s.x, s.y + 2.9, s.z);
        const col = num(HEX[S.th.indexOf(t) % 6]);
        W.setWorker(t.mesh, t.st === 'blocked' ? 0xdc2626 : t.st === 'done' ? 0x64748b : col, t.st === 'blocked' ? 'wait' : t.onCore ? 'busy' : 'idle');
        t.lbl.setText(t.name + (t.tmp != null ? '  tmp=' + t.tmp : '') + (t.st === 'blocked' ? '  waits ' + t.wait.name : t.st === 'done' ? '  done' : ''), t.st === 'blocked' ? '#fecaca' : '#fff', t.st === 'blocked' ? 'rgba(127,29,29,.9)' : undefined);
      });
      M.core.forEach((c, k) => c.userData.setActive(S.th.some(t => t.onCore && t.onCoreAt === k)));
      S.mx.forEach(m => {
        if (!m.lock) return;
        m.lock.userData.setLocked(!!m.owner);
        m.lbl.setText(m.name + (m.owner ? ': held by ' + m.owner.name : ': free'), m.owner ? '#fecaca' : '#bbf7d0', m.owner ? 'rgba(127,29,29,.9)' : 'rgba(20,83,45,.9)');
      });
      const n = Math.min(10, S.counter);
      while (M.cubes.length < n) { const k = M.cubes.length, c = W.rbox(0.95, 0.9, 0.95, 0xf97316, 0, 0.3 + 0.45 + k * 0.95, -9, 0.16); W.pulse(c, 1.25, 350); M.cubes.push(c); }
      while (M.cubes.length > n) W.remove(M.cubes.pop());
      M.cLabel.position.y = stackTop() + 0.9;
      M.cLabel.setText('counter = ' + S.counter + ' (want ' + expected() + ')', '#fff');
    }
    function visual(ev, coreIdx) {
      const t = ev.t, top = { x: 0, y: stackTop() + 0.3, z: -9 };
      t.onCore = true; t.onCoreAt = coreIdx % cores;
      paintAll();
      const tp = t.mesh.userData.to || t.mesh.position, me = { x: tp.x, y: tp.y + 1.2, z: tp.z };
      W.focusAt(tp.x, 0, tp.z);
      const fc = { x: tp.x, z: tp.z }, K = ev.op.k;
      if (K === 'load') ctx.seq.add({ from: 'counter', to: t.name, text: 'load → ' + t.tmp, kind: 'call', focus: fc });
      else if (K === 'add') ctx.seq.add({ from: t.name, to: t.name, text: 'add → tmp=' + t.tmp, kind: 'call', focus: fc });
      else if (K === 'store') ctx.seq.add({ from: t.name, to: 'counter', text: 'store ' + S.counter, kind: 'call', focus: fc });
      else if (K === 'lock') ctx.seq.add({ from: t.name, to: S.mx[ev.op.m].name, text: ev.blocked ? 'lock ⏸ waits for ' + S.mx[ev.op.m].owner.name : 'lock ✓', kind: ev.blocked ? 'block' : 'call', focus: fc });
      else if (K === 'unlock') ctx.seq.add({ from: t.name, to: S.mx[ev.op.m].name, text: 'unlock' + (ev.handoff ? ' → ' + ev.handoff.name + ' wakes' : ''), kind: 'ret', focus: fc });
      if (ev.op.k === 'load') W.beam(top, me, 0x38bdf8, 700);
      if (ev.op.k === 'store') { W.beam(me, top, 0xf97316, 700); }
      if (ev.op.k === 'lock' || ev.op.k === 'unlock') { const m = S.mx[ev.op.m]; W.pulse(m.lock, 1.3, 450); }
      setTimeout(() => { t.onCore = false; t.onCoreAt = null; if (M.cLabel) paintAll(); ui(); }, Math.max(350, tickMs * 0.6));
    }

    // ── running ──
    function afterEvents(evs) {
      evs.forEach(ev => { if (ev.warn) ctx.msg(ev.warn, 'warn'); });
      paintAll();
      if (!readyList(S).length) {
        stop();
        if (deadlocked(S)) { ctx.msg('<b>DEADLOCK</b>: ' + S.th.filter(t => t.st === 'blocked').map(t => t.name + ' waits for ' + t.wait.name + ' (held by ' + (t.wait.owner ? t.wait.owner.name : '?') + ')').join(', ') + '. Nobody can ever continue. ' + (S.th.some(t => t.st === 'blocked' && t.wait.owner && t.wait.owner.st === 'done') ? 'Fix: every lock needs an unlock on every code path.' : 'Fix: always lock in the same order.'), 'err'); }
        else {
          const e = expected();
          if (S.counter === e) ctx.msg('Finished: counter = <b>' + S.counter + '</b>, as expected.', 'ok');
          else ctx.msg('Finished: counter = <b>' + S.counter + '</b> but expected <b>' + e + '</b>. Updates were <b>lost</b>: two threads read the same old value. Protect counter++ with a mutex.', 'err');
        }
      }
      ui();
    }
    function stepIdx(i) {
      const t = S.th[i]; if (!t || t.st !== 'ready') return;
      const ev = stepT(S, t); visual(ev, 0); afterEvents([ev]);
    }
    function tick() {
      timer = null;
      const r = readyList(S).sort(() => Math.random() - 0.5).slice(0, cores), evs = [];
      r.forEach((t, k) => { if (t.st !== 'ready') return; const ev = stepT(S, t); evs.push(ev); visual(ev, k); });
      afterEvents(evs);
      if (running && readyList(S).length) timer = setTimeout(tick, tickMs);
    }
    function start() {
      if (running) return;
      if (S.th.every(t => t.st === 'done') || deadlocked(S)) { resetRun(); paintAll(); }
      if (!readyList(S).length) { ctx.msg('Add a thread and give it some operations first.', 'info'); return; }
      running = true; tickNo = 0; timer = setTimeout(tick, 150); ui();
    }
    function stop() { running = false; if (timer) clearTimeout(timer); timer = null; if (S) ui(); }
    function edit() { stop(); resetRun(); build(); ui(); }

    // ── UI ──
    function opChip(op, i, t) {
      const nm = op.k === 'lock' || op.k === 'unlock' ? op.k + ' ' + S.mx[op.m].name : op.k;
      const cls = 'op ' + (op.k === 'lock' || op.k === 'unlock' ? 'm' : '') + (i === t.pc && t.st !== 'done' ? ' now' : '') + (i < t.pc ? ' past' : '');
      return '<span class="' + cls + '">' + nm + '</span>';
    }
    function code() {
      if (!S.th.length) return '';
      const L = ['int counter = 0;'];
      S.mx.forEach(m => L.push('pthread_mutex_t ' + m.name + ' = PTHREAD_MUTEX_INITIALIZER;'));
      S.th.forEach(t => {
        L.push('', 'void *' + t.name.toLowerCase() + '(void *arg) {');
        for (let i = 0; i < t.prog.length; i++) {
          const o = t.prog[i];
          if (o.k === 'load' && t.prog[i + 1] && t.prog[i + 1].k === 'add' && t.prog[i + 2] && t.prog[i + 2].k === 'store') { L.push('    counter++;   // load, add, store'); i += 2; }
          else if (o.k === 'lock') L.push('    pthread_mutex_lock(&' + S.mx[o.m].name + ');');
          else if (o.k === 'unlock') L.push('    pthread_mutex_unlock(&' + S.mx[o.m].name + ');');
          else L.push('    // ' + o.k);
        }
        L.push('    return NULL;', '}');
      });
      L.push('', 'int main(void) {', '    pthread_t t[' + S.th.length + '];');
      S.th.forEach((t, i) => L.push('    pthread_create(&t[' + i + '], NULL, ' + t.name.toLowerCase() + ', NULL);'));
      L.push('    for (int i = 0; i < ' + S.th.length + '; i++) pthread_join(t[i], NULL);', '    printf("%d\\n", counter);', '}');
      return L.join('\n');
    }
    function ui() {
      if (!inst.alive) return;
      const mo = S.mx.map((m, j) => '<option value="' + j + '">' + m.name + '</option>').join('');
      const chk = lint().map(([k, t]) => '<div class="lab-m ' + (k === 'ok' ? 'ok' : k) + '">' + t + '</div>').join('');
      ctx.build.innerHTML =
        '<div class="lab-sec-title">Build</div>' +
        '<div class="lab-sub">1. Threads and mutexes</div><div class="lab-row">' +
        '<button class="btn btn-secondary btn-sm" data-act="addT"' + (S.th.length > 5 ? ' disabled' : '') + '>+ thread (pthread_create)</button>' +
        '<button class="btn btn-secondary btn-sm" data-act="addM"' + (S.mx.length > 3 ? ' disabled' : '') + '>+ mutex</button>' +
        '<label class="lab-inline">cores <select class="lab-input" data-act="cores">' + [1, 2, 3, 4].map(n => '<option' + (n === cores ? ' selected' : '') + '>' + n + '</option>').join('') + '</select></label></div>' +
        '<div class="lab-sub">2. Give the selected thread something to do</div>' +
        '<div class="lab-row"><button class="btn btn-secondary btn-sm" data-act="inc">counter++</button>' +
        '<span class="lab-inline"><button class="btn btn-secondary btn-sm" data-act="lock">lock</button><select class="lab-input" id="tM1">' + mo + '</select></span>' +
        '<span class="lab-inline"><button class="btn btn-secondary btn-sm" data-act="unlock">unlock</button><select class="lab-input" id="tM2">' + mo + '</select></span>' +
        '<button class="btn btn-secondary btn-sm" data-act="undo">remove last</button></div>' +
        '<div class="lab-progs">' + (S.th.length ? S.th.map((t, i) =>
          '<div class="lab-prog' + (i === selT ? ' on' : '') + '" style="--c:' + HEX[i % 6] + '">' +
          '<button class="lab-actor' + (i === selT ? ' on' : '') + '" data-sel="' + i + '" style="--c:' + HEX[i % 6] + '">' + t.name + '</button>' +
          '<div class="ops">' + (t.prog.length ? t.prog.map((o, k) => opChip(o, k, t)).join('') : '<span class="lab-empty">empty: add operations</span>') + '</div>' +
          '<button class="btn btn-secondary btn-sm" data-step="' + i + '"' + (t.st !== 'ready' ? ' disabled' : '') + '>' + (t.st === 'blocked' ? 'blocked' : t.st === 'done' ? 'done' : 'step') + '</button></div>').join('') : '<div class="lab-empty">No threads yet. Press "+ thread".</div>') + '</div>' +
        '<div class="lab-sub">3. Run it</div><div class="lab-row">' +
        '<button class="btn btn-primary btn-sm" data-act="run">' + (running ? 'Pause' : 'Run') + '</button>' +
        '<button class="btn btn-secondary btn-sm" data-act="rerun">Restart</button>' +
        '<label class="lab-inline">speed <select class="lab-input" data-act="speed"><option value="1100"' + (tickMs === 1100 ? ' selected' : '') + '>slow</option><option value="650"' + (tickMs === 650 ? ' selected' : '') + '>normal</option><option value="250"' + (tickMs === 250 ? ' selected' : '') + '>fast</option></select></label>' +
        '<button class="btn btn-secondary btn-sm" data-act="trials">Try 300 schedules</button>' +
        '<button class="btn btn-secondary btn-sm" data-act="clear">Clear all</button></div>' +
        '<div class="lab-sub">Static checks</div><div class="lab-checks">' + (chk || '<div class="lab-empty">Add threads to see checks.</div>') + '</div>';
      ctx.setCode(S.th.length ? '<div class="lc"><code>' + esc(code()) + '</code></div>' : '');
      ctx.hud('<div class="lchips"><span class="lchip">counter = ' + S.counter + '</span><span class="lchip">expected ' + expected() + '</span>' +
        '<span class="lchip"><i style="background:#22c55e"></i>mutex free</span><span class="lchip"><i style="background:#ef4444"></i>mutex held</span><span class="lchip"><i style="background:#b91c1c"></i>thread blocked</span></div>');
    }
    ctx.build.addEventListener('click', e => {
      if (!inst.alive) return;
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.sel != null) { selT = +b.dataset.sel; ui(); return; }
      if (b.dataset.step != null) { stepIdx(+b.dataset.step); return; }
      const act = b.dataset.act; if (!act) return;
      const sT = S.th[selT];
      const need = () => { if (!sT) { ctx.msg('Add a thread first.', 'info'); return false; } return true; };
      if (act === 'addT') { S.th.push(mkT(S.th.length)); selT = S.th.length - 1; edit(); }
      else if (act === 'addM') { S.mx.push({ name: 'm' + (S.mx.length + 1), owner: null, waiters: [] }); edit(); }
      else if (act === 'inc' && need()) { sT.prog.push({ k: 'load' }, { k: 'add' }, { k: 'store' }); edit(); }
      else if (act === 'lock' && need()) { if (!S.mx.length) { ctx.msg('Add a mutex first.', 'info'); return; } sT.prog.push({ k: 'lock', m: +document.getElementById('tM1').value }); edit(); }
      else if (act === 'unlock' && need()) { if (!S.mx.length) { ctx.msg('Add a mutex first.', 'info'); return; } sT.prog.push({ k: 'unlock', m: +document.getElementById('tM2').value }); edit(); }
      else if (act === 'undo' && need()) { const p = sT.prog, n = p.length; if (n >= 3 && p[n - 3].k === 'load' && p[n - 2].k === 'add' && p[n - 1].k === 'store') p.length -= 3; else p.pop(); edit(); }
      else if (act === 'run') { running ? stop() : start(); }
      else if (act === 'rerun') { stop(); resetRun(); build(); ctx.clearMsgs(); ui(); }
      else if (act === 'trials') {
        stop(); resetRun(); build(); ui();
        if (!S.th.length) { ctx.msg('Add threads first.', 'info'); return; }
        const r = trials(300), keys = Object.keys(r.res).sort((a, c) => a - c);
        const body = keys.map(k => '<b>counter = ' + k + '</b>: ' + r.res[k] + 'x').join(', ');
        const bad = r.dead || keys.some(k => +k !== expected());
        ctx.msg('300 random schedules: ' + (body || 'none finished') + (r.dead ? (body ? ', ' : '') + '<b>deadlock</b>: ' + r.dead + 'x' : '') + '. ' + (bad ? 'Different runs, different answers: that is what a race looks like.' : 'Always correct.'), bad ? 'err' : 'ok');
      }
      else if (act === 'clear') { stop(); S = mkS(); selT = 0; ctx.clearMsgs(); build(); ui(); }
    });
    ctx.build.addEventListener('change', e => {
      if (!inst.alive) return;
      const a = e.target.dataset.act;
      if (a === 'cores') { cores = +e.target.value; build(); ui(); }
      if (a === 'speed') { tickMs = +e.target.value; }
    });

    // ── presets ──
    function load(cfg) {
      stop(); S = mkS(); selT = 0; cores = cfg.cores || 2;
      for (let i = 0; i < cfg.m; i++) S.mx.push({ name: 'm' + (i + 1), owner: null, waiters: [] });
      cfg.t.forEach((prog, i) => {
        const t = mkT(i);
        prog.forEach(tok => { if (tok === 'inc') t.prog.push({ k: 'load' }, { k: 'add' }, { k: 'store' }); else t.prog.push({ k: tok[0] === 'L' ? 'lock' : 'unlock', m: +tok[1] }); });
        S.th.push(t);
      });
      resetRun(); ctx.clearMsgs(); build(); ui();
    }
    const stp = (i, n = 1) => () => { for (let k = 0; k < n; k++) stepIdx(i); };
    const presets = [
      {
        name: 'Race: counter++ loses updates', desc: 'Two threads, counter++ twice each. Expected 4. Step by hand and watch an update vanish.',
        steps: () => [
          { say: 'Two threads, no mutex. Each does counter++ twice, so the answer should be 4. counter++ is really 3 steps: load, add, store.', do: () => load({ m: 0, t: [['inc', 'inc'], ['inc', 'inc']] }), wait: 1800 },
          { say: 'T1 loads counter (0) into its private tmp.', do: stp(0) },
          { say: 'T2 loads too, and also sees 0. This is the stale read.', do: stp(1) },
          { say: 'T1 adds 1 and stores: counter = 1.', do: stp(0, 2), wait: 1500 },
          { say: 'T2 adds 1 to its stale 0 and stores: counter = 1 again. T1\'s update is lost!', do: stp(1, 2), wait: 1800 },
          { say: 'Finish the remaining increments.', do: stp(0, 3), wait: 1400 },
          { say: '', do: stp(1, 3), wait: 1400 },
          { say: 'Expected 4, got 3. Build it yourself has "Try 300 schedules" to show how often it goes wrong.', do: () => { } }
        ]
      },
      {
        name: 'Fix: mutex around counter++', desc: 'Same program with lock/unlock around the critical section. Always 4.',
        steps: () => [
          { say: 'Now every counter++ is wrapped in lock(m1) / unlock(m1).', do: () => load({ m: 1, t: [['L0', 'inc', 'U0', 'L0', 'inc', 'U0'], ['L0', 'inc', 'U0', 'L0', 'inc', 'U0']] }), wait: 1500 },
          { say: 'Run it: when both threads want the lock, one waits (red) until the other unlocks.', do: () => start(), wait: 600 },
          { say: 'Static checks are clean and the schedules always agree.', do: () => { }, wait: 600 },
          { say: '', do: () => { const r = trials(300), keys = Object.keys(r.res); ctx.msg('300 random schedules: ' + keys.map(k => '<b>counter = ' + k + '</b>: ' + r.res[k] + 'x').join(', ') + (r.dead ? ', deadlock ' + r.dead + 'x' : ''), r.dead || keys.length > 1 ? 'err' : 'ok'); } }
        ]
      },
      {
        name: 'Deadlock: opposite lock order', desc: 'T1 locks m1 then m2, T2 locks m2 then m1. Hand-drive them into a deadlock.',
        steps: () => [
          { say: 'T1 takes m1 then m2. T2 takes m2 then m1. Each lock alone is fine.', do: () => load({ m: 2, t: [['L0', 'L1', 'inc', 'U1', 'U0'], ['L1', 'L0', 'inc', 'U0', 'U1']] }), wait: 1800 },
          { say: 'T1 locks m1.', do: stp(0) },
          { say: 'T2 locks m2.', do: stp(1) },
          { say: 'T1 wants m2, but T2 holds it. T1 blocks.', do: stp(0), wait: 1300 },
          { say: 'T2 wants m1, but T1 holds it. T2 blocks. Each waits for the other forever.', do: stp(1), wait: 1500 },
          { say: 'Fix: every thread locks in the same global order (m1, then m2). The static checks (in Build it yourself) flag this inversion before you even run it.', do: () => { } }
        ]
      },
      {
        name: 'Forgot to unlock', desc: 'T1 never unlocks m1, so T2 waits forever.',
        steps: () => [
          { say: 'T1 locks, increments, and forgets to unlock.', do: () => load({ m: 1, t: [['L0', 'inc'], ['L0', 'inc', 'U0']] }), wait: 1500 },
          { say: 'T1 runs to completion while holding m1.', do: stp(0, 4), wait: 1400 },
          { say: 'T2 tries to lock m1 and blocks. T1 is gone, nobody will ever unlock it.', do: stp(1), wait: 1500 },
          { say: 'This is a missing unlock. Rule: every lock needs an unlock on every path (including early returns).', do: () => { } }
        ]
      }
    ];

    function reset() {
      S = mkS(); stop(); selT = 0; cores = 2; tickMs = 650; tickNo = 0;
      S.mx.push({ name: 'm1', owner: null, waiters: [] });
      S.th.push(mkT(0), mkT(1));
      S.th.forEach(t => t.prog.push({ k: 'load' }, { k: 'add' }, { k: 'store' }));
      resetRun(); build(); ui();
    }
    function skeleton() { return '#include <pthread.h>\n#include <stdio.h>\n\n' + code(); }
    // ── Type code (C-lite pthreads) ──
    const SAMPLES = [
      { name: 'Race: two threads, counter++', code: `int counter = 0;

void *worker1(void *arg) {
  for (int i = 0; i < 2; i++) {
    counter++;
  }
  return NULL;
}

void *worker2(void *arg) {
  for (int i = 0; i < 2; i++) {
    counter++;
  }
  return NULL;
}
` },
      { name: 'Fixed with a mutex', code: `int counter = 0;
pthread_mutex_t m = PTHREAD_MUTEX_INITIALIZER;

void *worker1(void *arg) {
  for (int i = 0; i < 2; i++) {
    pthread_mutex_lock(&m);
    counter++;
    pthread_mutex_unlock(&m);
  }
  return NULL;
}

void *worker2(void *arg) {
  for (int i = 0; i < 2; i++) {
    pthread_mutex_lock(&m);
    counter++;
    pthread_mutex_unlock(&m);
  }
  return NULL;
}
` },
      { name: 'Deadlock: opposite lock order', code: `int counter = 0;
pthread_mutex_t a = PTHREAD_MUTEX_INITIALIZER;
pthread_mutex_t b = PTHREAD_MUTEX_INITIALIZER;

void *t1(void *arg) {
  pthread_mutex_lock(&a);
  pthread_mutex_lock(&b);
  counter++;
  pthread_mutex_unlock(&b);
  pthread_mutex_unlock(&a);
  return NULL;
}

void *t2(void *arg) {
  pthread_mutex_lock(&b);   // opposite order!
  pthread_mutex_lock(&a);
  counter++;
  pthread_mutex_unlock(&a);
  pthread_mutex_unlock(&b);
  return NULL;
}
` },
      { name: 'Comment style: // thread T1', code: `pthread_mutex_t m;

// thread T1
pthread_mutex_lock(&m);
counter++;
counter++;
pthread_mutex_unlock(&m);

// thread T2
pthread_mutex_lock(&m);
counter++;
pthread_mutex_unlock(&m);

// thread T3
counter++;          // no lock: data race with the others
` }
    ];
    const HELP = 'Each thread is a function <code>void *name(void *arg) { ... }</code> (or a <code>// thread T1</code> comment block). Supported: <code>counter++</code> (shown as load, add, store), <code>pthread_mutex_lock(&amp;m)</code>, <code>pthread_mutex_unlock(&amp;m)</code>, declarations like <code>pthread_mutex_t m;</code>, and simple <code>for (int i = 0; i &lt; 3; i++) { ... }</code>. <b>Run</b> picks a random interleaving each time; run it again to see a different one. Not a real compiler.';
    let cpending = null, cstop = false;
    function parseT(text) {
      const errors = [], notes = [], secs = [], names = [], blocks = [];
      let cur = null, inMain = false, mainDepth = 0;
      const lines = text.split('\n');
      const mIdx = (nm, n) => { const i = names.indexOf(nm); if (i < 0) errors.push({ line: n, msg: 'mutex "' + nm + '" is not declared. Add: pthread_mutex_t ' + nm + ' = PTHREAD_MUTEX_INITIALIZER;' }); return i; };
      lines.forEach((raw, i) => {
        const n = i + 1;
        const h = raw.match(/^\s*\/\/\s*thread\b\s*[A-Za-z]*\s*(\d+)?/i);
        if (h) { cur = { label: 'T' + (h[1] || secs.length + 1), ops: [] }; secs.push(cur); blocks.length = 0; return; }
        const t = raw.replace(/\/\/.*$/, '').trim(); if (!t) return;
        if (inMain) { mainDepth += (t.match(/\{/g) || []).length - (t.match(/\}/g) || []).length; if (mainDepth <= 0) inMain = false; return; }
        const decl = t.match(/^(?:static\s+)?pthread_mutex_t\s+([^;]+);?$/);
        if (decl) { decl[1].split(',').forEach(d => { const nm = d.split('=')[0].replace(/[*&\s]/g, ''); if (nm && !names.includes(nm)) names.push(nm); }); return; }
        if (/^int\s+main\s*\(/.test(t)) { inMain = true; mainDepth = (t.match(/\{/g) || []).length - (t.match(/\}/g) || []).length; if (mainDepth <= 0 && /\{/.test(t) === false) mainDepth = 0; return; }
        const fn = t.match(/^(?:static\s+)?void\s*\*\s*(\w+)\s*\(/);
        if (fn) { cur = { label: fn[1], ops: [], isFn: true }; secs.push(cur); blocks.length = 0; if (/\{/.test(t)) blocks.push({ type: 'func' }); return; }
        const fm = t.match(/^for\s*\(.*?<\s*(\d+)\s*;.*\)\s*\{?\s*$/);
        if (fm) { blocks.push({ type: 'for', count: +fm[1], start: cur ? cur.ops.length : 0 }); return; }
        if (t === '{') { blocks.push({ type: blocks.length ? 'other' : 'func' }); return; }
        if (t === '}' || /^\}\s*;?$/.test(t)) {
          const b = blocks.pop();
          if (b && b.type === 'for' && cur) { const body = cur.ops.slice(b.start); for (let k = 1; k < b.count; k++) body.forEach(o => cur.ops.push(Object.assign({}, o))); }
          if (b && b.type === 'func' && cur && cur.isFn) cur = null;
          return;
        }
        if (/^(return\b|#include|int\s|long\s|char\s|printf|sleep|usleep|pthread_create|pthread_join|pthread_t|else\b)/.test(t)) return;
        const lk = t.match(/^pthread_mutex_(lock|unlock)\s*\(\s*&?\s*(\w+)\s*\)\s*;?$/);
        const inc = t.match(/^(?:\+\+\s*(\w+)|(\w+)\s*(?:\+\+|\+=\s*1))\s*;?$/);
        if (!lk && !inc) { notes.push('Line ' + n + ' ignored: ' + t); return; }
        if (!cur) { errors.push({ line: n, msg: 'This line is outside any thread. Put it inside a function like void *worker(void *arg) { ... } or under a "// thread T1" comment.' }); return; }
        if (lk) { const m = mIdx(lk[2], n); if (m >= 0) cur.ops.push({ k: lk[1], m, line: n }); }
        else cur.ops.push({ k: 'load', line: n }, { k: 'add', line: n }, { k: 'store', line: n });
      });
      const real = secs.filter(s => s.ops.length);
      if (!real.length && !errors.length) errors.push({ line: 1, msg: 'No thread found. Write a function like void *worker(void *arg) { counter++; return NULL; }' });
      if (real.length > 6) errors.push({ line: 1, msg: 'At most 6 threads are supported.' });
      if (names.length > 4) errors.push({ line: 1, msg: 'At most 4 mutexes are supported.' });
      return { errors, notes, secs: real, names };
    }
    const codeApi = {
      samples: SAMPLES, help: HELP,
      compile(text) { const r = parseT(text); cpending = r.errors.length ? null : r; return { errors: r.errors, notes: r.notes }; },
      start(auto) {
        stop(); cstop = false;
        S = mkS(); selT = 0;
        S.mx = cpending.names.map(nm => ({ name: nm, owner: null, waiters: [] }));
        S.th = cpending.secs.map((sec, i) => { const t = mkT(i); t.prog = sec.ops; t.label = sec.label; return t; });
        resetRun(); build(); ui();
        lint().filter(x => x[0] !== 'ok').forEach(([k, t]) => ctx.msg(t, k === 'err' ? 'err' : 'warn'));
        if (auto) start();
      },
      step() { if (cstop) return; const r = readyList(S); if (!r.length) { afterEvents([]); return; } stepIdx(S.th.indexOf(r[Math.random() * r.length | 0])); },
      stop() { cstop = true; stop(); },
      marks() {
        if (!S || !S.th) return [];
        const out = [];
        S.th.forEach((t, i) => { if (t.label == null || t.st === 'done' || t.pc >= t.prog.length) return; const op = t.prog[t.pc]; if (op && op.line) out.push({ line: op.line, color: HEX[i % 6], label: 'T' + (i + 1) + (t.label !== 'T' + (i + 1) ? ' ' + t.label : ''), blocked: t.st === 'blocked' }); });
        return out;
      },
      errorLines() { return []; }
    };

    const views = () => [{ label: 'Counter', x: 0, z: -9, zoom: 0.6 }, { label: 'Locks', x: 0, z: -4, zoom: 0.6 }, { label: 'Cores', x: 0, z: 1, zoom: 0.6 }, { label: 'Threads', x: 0, z: 5.5, zoom: 0.6 }];
    const inst = { alive: true, views, codeApi, presets, reset, busy: () => running, skeleton, dispose() { inst.alive = false; stop(); } };
    return inst;
  }
});
