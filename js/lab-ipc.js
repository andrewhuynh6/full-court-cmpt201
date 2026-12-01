// ── Visualize 3D: IPC (pipe, read/write, closing unused ends, shared memory + semaphores) ──
Lab.register({
  id: 'ipc', title: 'IPC', icon: 'share-2',
  make(ctx) {
    const W = ctx.world, esc = ctx.esc;
    const CAP = 8, NCELL = 6;
    const AC = ['#38bdf8', '#f472b6'];
    const num = h => parseInt(h.slice(1), 16);
    const WCOL = 0xf97316, RCOL = 0x22d3ee, OFF = 0x64748b;
    let procs, pipe, shm, sems, code, sel, inflight, sig;
    const form = { text: 'hello', n: 4, cell: 0, val: '42', sem: 's1' };

    // ── scene ──
    function reset() {
      W.clear(); W.makeGrid(); W.view(Math.PI / 4, 0.95, 16, 0, 0, 2);
      code = []; inflight = 0; sig = ''; pipe = null; shm = null;
      ctx.seq.lanes(['A', 'pipe', 'B', 'shared mem']); ctx.seq.clear();
      procs = [];
      [['A', 'Process A (parent)', -9], ['B', 'Process B (child)', 9]].forEach(([id, name, x], i) => {
        const p = { id, name, x, fds: {}, blocked: null, ports: {}, ci: i };
        p.plat = W.rbox(5, 0.3, 4.2, 0x3b4557, x, 0.15, -0.5, 0.12);
        p.pc = W.laptop(); p.pc.position.set(x, 0.3, -1.5);
        p.body = W.worker(num(AC[i])); p.body.position.set(x + (i ? -2.9 : 2.9), 0, 0.5);
        p.lbl = W.label('', { scale: 0.6 }); p.lbl.position.set(x + (i ? -2.9 : 2.9), 3, 0.5);
        p.title = W.label(name, { pos: [x, 0.7, 2.2], scale: 0.7 });
        procs.push(p);
      });
      sems = { s1: 0, s2: 0 };
      ['s1', 's2'].forEach((k, i) => {
        const x = -2.2 + i * 4.4, t = W.rbox(1.9, 0.5, 1.3, 0x475569, x, 0.25, 8.6, 0.15);
        const l = W.label('', { pos: [x, 1.4, 8.6], scale: 0.55 }); sems[k + 'L'] = l; sems[k + 'T'] = t;
      });
      refresh(true);
    }
    function makePipe() {
      pipe = { q: [], blocks: [], writers: 2, readers: 2 };
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 8.4, 28, 1, true), new THREE.MeshStandardMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.28, side: THREE.DoubleSide, roughness: 0.2 }));
      tube.rotation.z = Math.PI / 2; tube.position.set(0, 1.2, -3.2); W.add(tube);
      [[-4.2, WCOL], [4.2, RCOL]].forEach(([x, c]) => { const r = W.ring(0.9, 0.12, c, x, 1.2, -3.2); r.rotation.y = Math.PI / 2; });
      W.label('write end', { pos: [-4.2, 2.8, -3.2], scale: 0.55 }); W.label('read end', { pos: [4.2, 2.8, -3.2], scale: 0.55 });
      pipe.lbl = W.label('', { pos: [0, 2.9, -3.2], scale: 0.55 });
      procs.forEach(p => {
        [[3, 'r', RCOL], [4, 'w', WCOL]].forEach(([fd, end, col], k) => {
          const j = W.jack(); j.position.set(p.x + (k ? 1.2 : -1.2) + 0, 0.3, 1.0); W.setJack(j, col);
          const l = W.label('fd' + fd + (end === 'r' ? ' read' : ' write'), { scale: 0.5 }); l.position.set(j.position.x, 1.8, 1.0 + 0);
          p.fds[fd] = { pipe, end }; p.ports[fd] = { j, l, col };
        });
      });
      W.pulse(tube, 1.1, 500);
    }
    function makeShm() {
      shm = { cells: [], by: [], ok: [] };
      W.rbox(9.6, 0.3, 2, 0x3b4557, 0, 0.15, 4.8, 0.12);
      for (let i = 0; i < NCELL; i++) {
        const m = W.rbox(1.3, 0.45, 1.3, 0x94a3b8, -3.75 + i * 1.5, 0.52, 4.8, 0.18), g = W.glyph(0.95); g.position.set(m.position.x, 1.25, 4.8); g.setCh('·');
        W.label('[' + i + ']', { pos: [m.position.x, 0.2, 6.1], scale: 0.36 });
        shm.cells.push({ v: '', m, g });
      }
      W.label('shared memory (mmap)', { pos: [0, 1.9, 6.4], scale: 0.62 });
      procs.forEach(p => { p.shmLine = W.stream(() => ({ x: p.x, y: 1.6, z: 0.8 }), () => ({ x: p.x * 0.4, y: 0.9, z: 4.8 }), p.ci ? 0xf472b6 : 0x38bdf8, 6, 1.2, 'maps shared memory'); });
    }
    function syncPipe() {
      if (!pipe) return;
      while (pipe.blocks.length < pipe.q.length) { const m = W.rbox(0.72, 0.72, 0.72, WCOL, -3.4, 1.2, -3.2, 0.16), g = W.glyph(0.7); g.position.set(-3.4, 1.2, -3.2); pipe.blocks.push({ m, g }); }
      while (pipe.blocks.length > pipe.q.length) { const b = pipe.blocks.shift(); W.remove(b.m); W.remove(b.g); }
      pipe.q.forEach((c, i) => { const b = pipe.blocks[i], x = 3.3 - i * 0.82; W.move(b.m, x, 1.2, -3.2); W.move(b.g, x, 1.2, -3.2); b.g.setCh(c); });
      pipe.lbl.setText('buffer ' + pipe.q.length + '/' + CAP + '   writers ' + pipe.writers + '   readers ' + pipe.readers, '#fff');
    }
    function drawAll() {
      procs.forEach(p => {
        const bl = p.blocked;
        W.setWorker(p.body, bl ? 0xdc2626 : num(AC[p.ci]), bl ? 'wait' : 'idle');
        p.lbl.setText((p === sel ? '> ' : '') + p.id + (bl ? '  ⏸ ' + bl.name + '()' : ''), bl ? '#fecaca' : AC[p.ci], bl ? 'rgba(127,29,29,.9)' : undefined);
        W.setColor(p.plat, bl ? 0x7f1d1d : 0x3b4557);
        const s = p.pc.userData.screen; s.material.color.set(bl ? 0xdc2626 : 0x2563eb); s.material.emissive.set(bl ? 0xdc2626 : 0x2563eb);
        Object.keys(p.ports).forEach(fd => { const e = p.fds[fd], po = p.ports[fd]; W.setJack(po.j, e ? po.col : OFF); po.l.setText('fd' + fd + (e ? (e.end === 'r' ? ' read' : ' write') : ' closed'), e ? '#fff' : '#94a3b8', e ? undefined : 'rgba(18,18,22,.55)'); });
      });
      ['s1', 's2'].forEach(k => { sems[k + 'L'].setText(k + ' = ' + sems[k], sems[k] ? '#bbf7d0' : '#fff', sems[k] ? 'rgba(20,83,45,.9)' : undefined); });
      if (shm) shm.cells.forEach(c => { c.g.setCh(c.v || '·'); W.setColor(c.m, c.v ? 0xf97316 : 0x94a3b8); });
    }
    function packet(from, to, color, text, cb) {
      inflight++;
      W.fly([from, { x: (from.x + to.x) / 2, y: 3.4, z: (from.z + to.z) / 2 }, to], color, text, () => { inflight--; if (cb) cb(); refresh(); });
    }

    // ── calls ──
    const E = (err, why) => ({ err, why });
    const act = id => procs.find(p => p.id === id);
    const getFd = (p, fd) => { const e = p.fds[fd]; return e || E('EBADF', 'fd ' + fd + ' is not open in process ' + p.id + '. It is either closed or never existed (call <code>pipe()</code> first).'); };
    const H = {
      pipe(p) {
        if (pipe) return E('EMFILE', 'this sandbox keeps one pipe. Press Clear scene to start over.');
        makePipe();
        return { ret: 0, note: 'pipe() made one buffer with two ends: read end fd 3, write end fd 4. After fork() the child has BOTH ends too, so the pipe now has 2 writers and 2 readers.' };
      },
      write(p, a) {
        const e = getFd(p, a.fd); if (e.err) return e;
        if (e.end !== 'w') return E('EBADF', 'fd ' + a.fd + ' is the READ end of the pipe. Write to fd 4.');
        const txt = String(a.text || ''); if (!txt) return { ret: 0 };
        const total = txt.length;
        const wr = rem => {
          if (pipe.readers === 0) return E('EPIPE', 'no process has the read end open any more: SIGPIPE would kill you. Readers must stay open until writers are done.');
          while (rem.length && pipe.q.length < CAP) pipe.q.push(rem.shift());
          syncPipe();
          if (rem.length) return { block: { cond: () => pipe.q.length < CAP || pipe.readers === 0, finish: () => wr(rem) } };
          return { ret: total };
        };
        const r = wr([...txt]);
        if (r.block) ctx.msg('The pipe buffer is full (' + CAP + ' bytes here, 64 KB on Linux). <code>write()</code> blocks until the reader makes room.', 'warn');
        return r;
      },
      read(p, a) {
        const e = getFd(p, a.fd); if (e.err) return e;
        if (e.end !== 'r') return E('EBADF', 'fd ' + a.fd + ' is the WRITE end of the pipe. Read from fd 3.');
        const take = () => {
          if (!pipe.q.length) return { ret: 0, data: '', note: 'EOF: the buffer is empty AND no process holds the write end, so read() returns 0.' };
          const got = pipe.q.splice(0, Math.max(1, a.n | 0)); syncPipe();
          return { ret: got.length, data: got.join('') };
        };
        if (pipe.q.length || pipe.writers === 0) return take();
        return { block: { cond: () => pipe.q.length > 0 || pipe.writers === 0, finish: take } };
      },
      close(p, a) {
        const e = getFd(p, a.fd); if (e.err) return e;
        delete p.fds[a.fd];
        if (e.end === 'w') pipe.writers--; else pipe.readers--;
        syncPipe();
        return { ret: 0, note: e.end === 'w' ? (pipe.writers ? 'One write end is closed, but ' + pipe.writers + ' other write end(s) stay open, so the reader still will not see EOF.' : 'Last write end closed: a reader waiting on an empty pipe now gets EOF.') : (pipe.readers ? 'Read end closed here; ' + pipe.readers + ' reader(s) remain.' : 'No readers left: further write() calls fail with EPIPE.') };
      },
      shm(p) {
        if (shm) return E('EEXIST', 'the shared region already exists and is mapped in both processes.');
        makeShm();
        return { ret: 0, note: 'shm_open + ftruncate + mmap(MAP_SHARED): both processes see the SAME memory. No system call is needed to read or write it, but you must synchronise yourself.' };
      },
      store(p, a) {
        if (!shm) return E('EFAULT', 'nothing is mapped yet. Call <code>shm_open()/mmap()</code> first.');
        const i = a.cell | 0; if (i < 0 || i >= NCELL) return E('EFAULT', 'cell ' + i + ' is outside the mapping (0 to ' + (NCELL - 1) + ').');
        const prev = shm.by[i], v = String(a.val).slice(0, 3);
        let note = '';
        if (prev && prev !== p.id && !shm.ok[i]) note = 'Both processes wrote cell ' + i + ' with no semaphore between the writes: the last writer simply wins. That is a data race.';
        shm.cells[i].v = v; shm.by[i] = p.id; shm.ok[i] = false;
        W.pulse(shm.cells[i].m, 1.3, 400);
        return { ret: 0, note };
      },
      load(p, a) {
        if (!shm) return E('EFAULT', 'nothing is mapped yet.');
        const i = a.cell | 0; if (i < 0 || i >= NCELL) return E('EFAULT', 'cell ' + i + ' is outside the mapping.');
        const v = shm.cells[i].v;
        return { ret: v ? 1 : 0, data: v || '(empty)', note: v && shm.by[i] !== p.id && !shm.ok[i] ? 'You read data written by the other process without waiting on a semaphore. You may see it half-written or too early.' : '' };
      },
      sem_post(p, a) { sems[a.sem]++; W.pulse(sems[a.sem + 'T'], 1.3, 400); return { ret: 0, note: a.sem + ' is now ' + sems[a.sem] + '. A process blocked in sem_wait(' + a.sem + ') can continue.' }; },
      sem_wait(p, a) {
        const k = a.sem, go = () => { sems[k]--; if (shm) shm.ok = shm.ok.map(() => true); W.pulse(sems[k + 'T'], 1.3, 400); return { ret: 0 }; };
        if (sems[k] > 0) return go();
        return { block: { cond: () => sems[k] > 0, finish: go } };
      }
    };

    function run(p, name, a) {
      if (p.blocked) { ctx.msg('<b>' + p.id + '</b> is stuck in <code>' + p.blocked.name + '()</code>. It cannot do anything else until that call returns.', 'err'); return; }
      if (name !== 'pipe' && name !== 'shm' && !name.startsWith('sem') && name !== 'store' && name !== 'load' && !pipe) { ctx.msg('Call <code>pipe()</code> first.', 'err'); return; }
      const ln = { p, name, a: Object.assign({}, a), res: undefined }; code.push(ln);
      const res = /^(pipe|write|read|close)$/.test(name) ? 'pipe' : 'shared mem';
      const brief = { pipe: 'pipe() + fork()', write: 'write(fd' + a.fd + ', "' + String(a.text).slice(0, 6) + '")', read: 'read(fd' + a.fd + ', ' + a.n + ')', close: 'close(fd' + a.fd + ')', shm: 'mmap(shared)', store: 'm[' + a.cell + '] = ' + a.val, load: 'x = m[' + a.cell + ']', sem_post: 'sem_post(' + a.sem + ')', sem_wait: 'sem_wait(' + a.sem + ')' }[name] || name;
      ln.res_ = res; ln.ev = ctx.seq.add({ from: p.id, to: res, text: brief, kind: 'call', focus: { x: p.x, z: 0 } });
      W.focusAt(p.x, 0, 0);
      let r; try { r = H[name](p, a); } catch (e) { r = E('EINVAL', String(e)); }
      if (r.block) { p.blocked = Object.assign({ name, ln }, r.block); ln.res = 'blocked'; ctx.seq.update(ln.ev, { kind: 'block', text: ctx0(ln) + ' ⏸ blocks' }); } else settle(ln, r);
      pump();
    }
    const ctx0 = ln => { const e = ctx.seq._q.ev.find(x => x.id === ln.ev); return e ? e.text.replace(/ ⏸ blocks$/, '') : ln.name; };
    function settle(ln, r) {
      ctx.seq.add({ from: ln.res_, to: ln.p.id, text: r.err ? r.err : '→ ' + (r.data ? '"' + String(r.data).slice(0, 8) + '"' : r.ret), kind: r.err ? 'err' : 'ret', focus: { x: ln.p.x, z: 0 } });
      if (r.err) { ln.res = '-1 ' + r.err; ctx.msg('<b>' + r.err + '</b>: ' + r.why, 'err'); }
      else { ln.res = r.ret; ln.data = r.data; if (r.note) ctx.msg(r.note, 'info'); }
    }
    function pump() {
      let again = true;
      while (again) {
        again = false;
        for (const p of procs) {
          const b = p.blocked;
          if (b && b.cond()) { p.blocked = null; const r = b.finish(); if (r.block) p.blocked = Object.assign({ name: b.name, ln: b.ln }, r.block); else settle(b.ln, r); again = true; }
        }
      }
      refresh();
    }

    // ── UI ──
    function lineText(ln) {
      const a = ln.a, r = ln.res, f = 'fd' + a.fd;
      const res = r === undefined ? '' : r === 'blocked' ? '  // blocked...' : typeof r === 'string' ? '  // ' + r : '  // = ' + r + (ln.data ? ' "' + ln.data + '"' : '');
      switch (ln.name) {
        case 'pipe': return 'int fds[2]; pipe(fds); if (fork() == 0) { /* child */ }  // fds[0]=3 read, fds[1]=4 write';
        case 'write': return 'write(' + f + ', "' + a.text + '", ' + String(a.text).length + ');' + res;
        case 'read': return 'n = read(' + f + ', buf, ' + a.n + ');' + res;
        case 'close': return 'close(' + f + ');' + res;
        case 'shm': return 'int *m = mmap(NULL, 4096, PROT_READ|PROT_WRITE, MAP_SHARED, shm_fd, 0);';
        case 'store': return 'm[' + a.cell + '] = "' + a.val + '";' + res;
        case 'load': return 'x = m[' + a.cell + '];' + (ln.data ? '  // ' + ln.data : '');
        case 'sem_post': return 'sem_post(&' + a.sem + ');' + res;
        case 'sem_wait': return 'sem_wait(&' + a.sem + ');' + res;
      }
      return ln.name;
    }
    function renderCode() {
      ctx.setCode(code.map(ln => '<div class="lc"><span class="lt" style="color:' + AC[ln.p.ci] + '">' + ln.p.id + '</span><code>' + esc(lineText(ln)) + '</code></div>').join(''));
      const el = document.getElementById('labCode'); if (el) el.scrollTop = el.scrollHeight;
    }
    function hud() {
      const bl = procs.filter(p => p.blocked).map(p => '<span class="lchip bad">' + p.id + ' ⏸ ' + p.blocked.name + '()</span>').join('');
      ctx.hud('<div class="lchips"><span class="lchip"><i style="background:#f97316"></i>write end</span><span class="lchip"><i style="background:#22d3ee"></i>read end</span><span class="lchip"><i style="background:#64748b"></i>closed</span></div>' + (bl ? '<div class="lchips">' + bl + '</div>' : ''));
    }
    function ui(force) {
      const sigNow = procs.map(p => p.id + (p === sel ? '*' : '') + (p.blocked ? 'b' : '') + Object.keys(p.fds).join('')).join('|') + (pipe ? 'p' : '') + (shm ? 's' : '');
      if (!force && sigNow === sig) return; sig = sigNow;
      const fdOpts = ['3', '4'].map(fd => '<option value="' + fd + '">fd' + fd + (fd === '3' ? ' (read end)' : ' (write end)') + '</option>').join('');
      ctx.build.innerHTML =
        '<div class="lab-sec-title">Build</div><div class="lab-sub">1. Who makes the call?</div><div class="lab-actors">' +
        procs.map(p => '<button class="lab-actor' + (p === sel ? ' on' : '') + (p.blocked ? ' blk' : '') + '" data-actor="' + p.ci + '" style="--c:' + AC[p.ci] + '">' + esc(p.name) + (p.blocked ? ' ⏸' : '') + '</button>').join('') + '</div>' +
        '<div class="lab-sub">2. Pipe</div><div class="lab-row"><button class="btn btn-secondary btn-sm lab-call" data-call="pipe">pipe() + fork()</button><select class="lab-input" id="iFd">' + fdOpts + '</select></div>' +
        '<div class="lab-fields"><label>write text<input class="lab-input" data-f="text" value="' + esc(form.text) + '"></label><label>read bytes<input class="lab-input" type="number" min="1" data-f="n" value="' + form.n + '"></label></div>' +
        '<div class="lab-calls"><button class="btn btn-secondary btn-sm lab-call" data-call="write">write(text)</button><button class="btn btn-secondary btn-sm lab-call" data-call="read">read(n)</button><button class="btn btn-secondary btn-sm lab-call" data-call="close">close(fd)</button></div>' +
        '<div class="lab-sub">3. Shared memory + semaphores</div><div class="lab-row"><button class="btn btn-secondary btn-sm lab-call" data-call="shm">shm_open + mmap</button></div>' +
        '<div class="lab-fields"><label>cell (0-5)<input class="lab-input" type="number" min="0" max="5" data-f="cell" value="' + form.cell + '"></label><label>value (3 chars)<input class="lab-input" data-f="val" value="' + esc(form.val) + '"></label></div>' +
        '<div class="lab-row"><button class="btn btn-secondary btn-sm lab-call" data-call="store">m[cell] = value</button><button class="btn btn-secondary btn-sm lab-call" data-call="load">x = m[cell]</button></div>' +
        '<div class="lab-row"><select class="lab-input" id="iSem"><option value="s1"' + (form.sem === 's1' ? ' selected' : '') + '>s1</option><option value="s2"' + (form.sem === 's2' ? ' selected' : '') + '>s2</option></select><button class="btn btn-secondary btn-sm lab-call" data-call="sem_post">sem_post</button><button class="btn btn-secondary btn-sm lab-call" data-call="sem_wait">sem_wait</button></div>';
    }
    function refresh(force) { syncPipe(); drawAll(); hud(); renderCode(); if (sel) ui(force); }
    ctx.build.addEventListener('click', e => {
      if (!inst.alive) return;
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.actor != null) { sel = procs[+b.dataset.actor]; refresh(true); return; }
      if (b.dataset.call) {
        const fd = document.getElementById('iFd'), sm = document.getElementById('iSem');
        run(sel, b.dataset.call, { fd: fd ? +fd.value : 3, text: form.text, n: +form.n, cell: +form.cell, val: form.val, sem: sm ? sm.value : 's1' });
      }
    });
    ctx.build.addEventListener('input', e => { const f = e.target.dataset.f; if (f) form[f] = e.target.type === 'number' ? +e.target.value : e.target.value; });
    ctx.build.addEventListener('change', e => { if (e.target.id === 'iSem') form.sem = e.target.value; });

    // ── presets ──
    const P = (id, name, a) => () => { const p = act(id); sel = p; run(p, name, Object.assign({ fd: 3, text: 'hello', n: 4, cell: 0, val: '42', sem: 's1' }, a)); };
    const presets = [
      {
        name: 'Pipe: parent writes, child reads', desc: 'The textbook pattern: each side closes the pipe end it does not use.',
        steps: () => [
          { say: 'pipe() then fork(): both processes now hold both ends (2 writers, 2 readers).', do: P('A', 'pipe') },
          { say: 'The parent only writes, so it closes its read end (fd 3).', do: P('A', 'close', { fd: 3 }) },
          { say: 'The child only reads, so it closes its write end (fd 4). Forgetting this is the #1 pipe bug.', do: P('B', 'close', { fd: 4 }) },
          { say: 'The parent writes "hello": the bytes enter the buffer.', do: P('A', 'write', { fd: 4, text: 'hello' }) },
          { say: 'The child reads 4 bytes. read() returns what is there, up to n.', do: P('B', 'read', { fd: 3, n: 4 }) },
          { say: 'The parent is done: it closes the write end.', do: P('A', 'close', { fd: 4 }) },
          { say: 'The child reads the last byte...', do: P('B', 'read', { fd: 3, n: 4 }) },
          { say: '...and reads again: no data and no writers left, so read() returns 0 = EOF.', do: P('B', 'read', { fd: 3, n: 4 }) }
        ]
      },
      {
        name: 'Bug: reader hangs forever', desc: 'The reader never sees EOF because someone still holds a write end.',
        steps: () => [
          { say: 'pipe() + fork(): 2 writers, 2 readers.', do: P('A', 'pipe') },
          { say: 'The parent writes and closes its write end, like a good citizen.', do: P('A', 'write', { fd: 4, text: 'hi' }) },
          { say: '', do: P('A', 'close', { fd: 4 }) },
          { say: 'The child reads "hi" fine...', do: P('B', 'read', { fd: 3, n: 8 }) },
          { say: '...then reads again. The buffer is empty, but the CHILD ITSELF still holds a write end, so the kernel must assume more data may come. Blocked forever.', do: P('B', 'read', { fd: 3, n: 8 }), wait: 1500 },
          { say: 'Fix: the child should close(fd 4) right after fork(). Press "Clear scene" and run the first preset to see the right way.', do: () => { } }
        ]
      },
      {
        name: 'Full pipe: the writer blocks', desc: 'A pipe buffer is finite. Here it holds 8 bytes (64 KB on Linux).',
        steps: () => [
          { say: 'Set up the pipe.', do: P('A', 'pipe') },
          { say: 'The parent writes 12 bytes into an 8-byte buffer...', do: P('A', 'write', { fd: 4, text: 'ABCDEFGHIJKL' }), wait: 1600 },
          { say: 'The buffer is full: write() blocks with 4 bytes still to send.', do: () => { }, wait: 1200 },
          { say: 'The child reads 6 bytes, making room.', do: P('B', 'read', { fd: 3, n: 6 }) },
          { say: 'The blocked write() wakes up and finishes. This is how a slow reader slows down a fast writer (backpressure).', do: () => { } }
        ]
      },
      {
        name: 'Shared memory + semaphores: ping-pong', desc: 'Two semaphores force strict turn-taking over shared memory.',
        steps: () => [
          { say: 'Both processes map the same memory region.', do: P('A', 'shm') },
          { say: 'A writes "ping" into cell 0. Plain memory write: no system call.', do: P('A', 'store', { cell: 0, val: 'png' }) },
          { say: 'A signals B: sem_post(s1) means "your turn".', do: P('A', 'sem_post', { sem: 's1' }) },
          { say: 'B waits on s1, so it only continues after A posted.', do: P('B', 'sem_wait', { sem: 's1' }) },
          { say: 'B reads the cell: guaranteed to see A\'s data.', do: P('B', 'load', { cell: 0 }) },
          { say: 'B answers in cell 1 and signals A through the second semaphore.', do: P('B', 'store', { cell: 1, val: 'pg' }) },
          { say: '', do: P('B', 'sem_post', { sem: 's2' }) },
          { say: 'A waits for s2, then reads the answer.', do: P('A', 'sem_wait', { sem: 's2' }) },
          { say: '', do: P('A', 'load', { cell: 1 }) }
        ]
      },
      {
        name: 'Shared memory without sync: a race', desc: 'Two writers, no semaphore: whoever writes last wins.',
        steps: () => [
          { say: 'Map the shared region.', do: P('A', 'shm') },
          { say: 'A stores "AAA" in cell 0.', do: P('A', 'store', { cell: 0, val: 'AAA' }) },
          { say: 'B stores "BBB" in the SAME cell, with nothing ordering the two writes.', do: P('B', 'store', { cell: 0, val: 'BBB' }) },
          { say: 'A reads back: not what A wrote. Shared memory is fast precisely because the kernel does not protect you.', do: P('A', 'load', { cell: 0 }) }
        ]
      }
    ];

    function skeleton() {
      const out = ['#include <unistd.h>', '#include <sys/mman.h>', '#include <semaphore.h>', '', '// One block per process (after fork). Order within a process matters.'];
      procs.forEach(p => { out.push('', '// ===== ' + p.name + ' ====='); code.filter(l => l.p === p).forEach(l => out.push(lineText(l))); });
      return out.join('\n');
    }
    const views = () => [{ label: 'Process A', x: -9, z: 0, zoom: 0.55 }, { label: 'Pipe', x: 0, z: -3.2, zoom: 0.5 }, { label: 'Process B', x: 9, z: 0, zoom: 0.55 }, { label: 'Shared mem', x: 0, z: 5.5, zoom: 0.5 }];
    const inst = { alive: true, views, presets, reset: () => { sel = null; reset(); sel = procs[0]; refresh(true); }, busy: () => inflight > 0, skeleton, dispose() { inst.alive = false; } };
    return inst;
  }
});
