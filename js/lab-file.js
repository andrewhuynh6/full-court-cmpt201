// ── Visualize 3D: File I/O (open/read/write/lseek/dup/fsync/close, fd table vs open-file table vs disk) ──
Lab.register({
  id: 'file', title: 'File I/O', icon: 'folder',
  make(ctx) {
    const W = ctx.world, esc = ctx.esc;
    const OCOL = [0x38bdf8, 0xf472b6, 0xfacc15, 0x4ade80, 0xc084fc, 0xfb923c];
    const MAXB = 32, MAXFD = 8, MAXF = 3;
    const CLEAN = 0x94a3b8, DIRTY = 0xf97316, HOLE = 0x475569;
    let files, ofds, fdt, code, inflight, sig, procBuf, bufLbl, termLbl, slots, colorN;
    const form = { path: 'hello.txt', mode: 'O_RDWR', creat: false, trunc: false, app: false, n: 5, text: 'CMPT', off: 7, whence: 'SEEK_SET' };

    // ── scene ──
    const BUF = { x: -9, y: 4.6, z: -6.8 };
    const cellPos = (f, i) => ({ x: 3 + (i % 16) * 0.82, y: 0.43, z: f.z + Math.floor(i / 16) * 0.95 });
    function glyph() {
      const cv = document.createElement('canvas'); cv.width = cv.height = 64;
      const tex = new THREE.CanvasTexture(cv);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
      sp.scale.set(0.74, 0.74, 1); sp.renderOrder = 15;
      sp.setCh = c => {
        const g = cv.getContext('2d'); g.clearRect(0, 0, 64, 64);
        const t = c === '\0' ? '·' : c === '\n' ? '↵' : c === ' ' ? '␣' : c;
        g.font = '700 40px ui-monospace,Menlo,monospace'; g.fillStyle = '#fff'; g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 5; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.strokeText(t, 32, 34); g.fillText(t, 32, 34); tex.needsUpdate = true;
      };
      return W.add(sp);
    }
    function reset() {
      W.clear(); W.makeGrid(); W.view(Math.PI / 4, 0.95, 26, 4.5, 0, 0);
      ctx.seq.lanes(['process', 'kernel', 'disk']); ctx.seq.clear();
      files = []; ofds = []; fdt = [{ std: 'stdin' }, { std: 'stdout' }, { std: 'stderr' }]; code = []; inflight = 0; sig = ''; colorN = 0;
      W.rbox(5, 0.3, 10.4, 0x3b4557, -9, 0.15, 0, 0.12);
      W.server().position.set(-9, 0, -7);
      W.label('your process', { pos: [-9, 0.7, 6.3], scale: 0.62 });
      W.label('kernel: open file table', { pos: [-2.4, 0.9, 5.6], scale: 0.55 });
      const dk = W.disk(); dk.position.set(19.2, 0, 0);
      W.label('disk', { pos: [19.2, 2.2, 0], scale: 0.62 });
      bufLbl = W.label('buf: (empty)', { pos: [-9, 5.6, -7], scale: 0.55 });
      termLbl = W.label('stdout: (nothing printed)', { pos: [-9, 6.4, -7], scale: 0.55 });
      slots = [];
      for (let i = 0; i < MAXFD; i++) {
        const b = W.rbox(1.9, 0.5, 1.0, 0x64748b, -9, 0.55, -4.4 + i * 1.25, 0.15);
        const l = W.label('', { scale: 0.5 });
        l.position.set(-11.2, 1.1, -4.4 + i * 1.25);
        slots.push({ b, l });
      }
      addFile('hello.txt', 'Hello, CMPT201!');
      refresh(true);
    }
    function addFile(name, text) {
      const f = { name, bytes: [...text].map(c => ({ c, d: false })), cells: [], z: -3.6 + files.length * 4.2 };
      W.rbox(14, 0.25, 2.5, 0x3b4557, 9.1, 0.12, f.z + 0.48, 0.1);
      f.lbl = W.label(name, { pos: [3 + 3.2, 0.9, f.z - 1.4], scale: 0.6 });
      files.push(f); return f;
    }
    function syncCells(f) {
      while (f.cells.length < f.bytes.length) {
        const i = f.cells.length, p = cellPos(f, i);
        const m = W.rbox(0.74, 0.36, 0.74, CLEAN, p.x, p.y, p.z, 0.14), g = glyph(); g.position.set(p.x, 0.98, p.z);
        W.pulse(m, 1.3, 300); f.cells.push({ m, g });
      }
      while (f.cells.length > f.bytes.length) { const c = f.cells.pop(); W.remove(c.m); W.remove(c.g); }
      f.bytes.forEach((b, i) => {
        const c = f.cells[i]; if (c.last !== b.c) { c.g.setCh(b.c); c.last = b.c; }
        W.setColor(c.m, b.c === '\0' ? HOLE : b.d ? DIRTY : CLEAN);
      });
    }
    function liveOfds() { return ofds.filter(o => o.refs > 0); }
    function layoutOfds() {
      liveOfds().forEach((o, k) => {
        if (!o.plate) {
          o.plate = W.rbox(3.4, 0.4, 1.5, o.col, -2.4, 0.2, -3.6 + k * 2.1, 0.15);
          o.lbl = W.label('', { scale: 0.48 });
          o.cur = W.arrow(o.col); o.cur.position.set(-2.4, 1.5, -3.6 + k * 2.1);
          o.line = W.stream(() => o.plate && { x: o.plate.position.x, y: 0.7, z: o.plate.position.z }, () => o.cur && { x: o.cur.position.x, y: o.cur.position.y + 0.4, z: o.cur.position.z }, o.col, 6, 1.6, 'file offset');
        }
        W.move(o.plate, -2.4, 0.2, -3.6 + k * 2.1);
        W.move(o.lbl, -2.4, 1.25, -3.6 + k * 2.1);
        const i = Math.min(o.off, MAXB - 1), p = cellPos(o.f, i);
        W.move(o.cur, p.x, 1.45, p.z);
        o.lbl.setText(o.f.name + '  ' + (o.r && o.w ? 'RDWR' : o.w ? 'WRONLY' : 'RDONLY') + (o.app ? '+APPEND' : '') + '  off=' + o.off + (o.refs > 1 ? '  refs=' + o.refs : ''), '#fff');
      });
    }
    function drawSlots() {
      slots.forEach((s, i) => {
        const e = fdt[i];
        if (!e) { W.setColor(s.b, 0x334155); s.l.setText('fd' + i + ' free', '#94a3b8', 'rgba(18,18,22,.55)'); if (s.ln) { s.ln.stop(); s.ln = null; s.to = null; } return; }
        if (e.std) { W.setColor(s.b, 0x64748b); s.l.setText('fd' + i + ' ' + e.std, '#cbd5e1'); return; }
        W.setColor(s.b, e.ofd.col); s.l.setText('fd' + i, '#fff');
        if (s.to !== e.ofd) {
          if (s.ln) { s.ln.stop(); }
          const o = e.ofd; s.to = o;
          s.ln = W.stream(() => ({ x: s.b.position.x, y: 0.9, z: s.b.position.z }), () => o.plate && { x: o.plate.position.x, y: 0.7, z: o.plate.position.z }, o.col, 7, 1.4, 'points to');
        }
      });
    }
    function refresh(force) {
      files.forEach(syncCells); layoutOfds(); drawSlots(); hud(); renderCode(); ui(force);
    }
    function packet(from, to, color, text) {
      inflight++;
      W.fly([from, { x: (from.x + to.x) / 2, y: 3.2, z: (from.z + to.z) / 2 }, to], color, text, () => { inflight--; });
    }

    // ── syscalls ──
    const E = (err, why) => ({ err, why });
    function getFd(fd) {
      if (fd == null || Number.isNaN(fd)) return E('EBADF', 'no file is open yet. Call <code>open()</code> first.');
      const e = fdt[fd];
      if (!e) return E('EBADF', 'fd ' + fd + ' is not open. Did you open() it, or already close() it?');
      return e;
    }
    const lowestFree = () => { for (let i = 3; i < MAXFD; i++) if (!fdt[i]) return i; return -1; };
    const bytesStr = arr => arr.map(b => b.c).join('');
    const H = {
      open(a) {
        const path = String(a.path || '').trim();
        if (!path) return E('ENOENT', 'give a file name.');
        let f = files.find(x => x.name === path), note = '';
        if (!f) {
          if (!a.creat) return E('ENOENT', '"' + esc(path) + '" does not exist. Add <code>O_CREAT</code> to create it.');
          if (files.length >= MAXF) return E('ENOSPC', 'this sandbox only holds ' + MAXF + ' files.');
          f = addFile(path, ''); note = 'O_CREAT made a new empty file.';
        }
        if (a.trunc && a.mode !== 'O_RDONLY') { f.bytes = []; note = 'O_TRUNC threw away the old contents. Easy way to lose data!'; }
        const fd = lowestFree();
        if (fd < 0) return E('EMFILE', 'too many open files (this sandbox allows ' + (MAXFD - 3) + '). Leaking fds by forgetting close() ends like this.');
        const o = { f, r: a.mode !== 'O_WRONLY', w: a.mode !== 'O_RDONLY', app: !!a.app, off: 0, refs: 1, col: OCOL[colorN++ % 6] };
        ofds.push(o); fdt[fd] = { ofd: o };
        return { ret: fd, note: note || 'open() returns the lowest free fd number.' };
      },
      read(a) {
        const e = getFd(a.fd); if (e.err) return e;
        if (e.std) return E('EINVAL', 'stdin is not connected in this sandbox.');
        const o = e.ofd; if (!o.r) return E('EBADF', 'fd ' + a.fd + ' was opened write-only, so read() fails.');
        const n = Math.max(1, a.n | 0), got = o.f.bytes.slice(o.off, o.off + n);
        if (!got.length) return { ret: 0, data: '', note: 'EOF: nothing left after offset ' + o.off + '. read() returns 0.' };
        const from = cellPos(o.f, o.off); o.off += got.length;
        packet(from, BUF, o.col, '"' + bytesStr(got).slice(0, 8) + '"');
        procBuf = bytesStr(got); bufLbl.setText('buf: "' + procBuf.replace(/\n/g, '\\n').replace(/\0/g, '·') + '"', '#fff');
        return { ret: got.length, data: procBuf, note: got.length < n ? 'Short read: asked for ' + n + ', got ' + got.length + ' (hit EOF). Always use the return value, never assume n.' : '' };
      },
      write(a) {
        const e = getFd(a.fd); if (e.err) return e;
        const txt = String(a.text || ''); if (!txt) return { ret: 0 };
        if (e.std) {
          if (e.std === 'stdin') return E('EBADF', 'fd 0 is stdin (read-only).');
          termLbl.setText(e.std + '> ' + txt.replace(/\n/g, '\\n'), '#bbf7d0', 'rgba(20,83,45,.9)');
          return { ret: txt.length, note: 'Wrote to the terminal (fd ' + a.fd + ').' };
        }
        const o = e.ofd; if (!o.w) return E('EBADF', 'fd ' + a.fd + ' was opened read-only, so write() fails.');
        const pos = o.app ? o.f.bytes.length : o.off;
        if (pos + txt.length > MAXB) return E('EFBIG', 'files are capped at ' + MAXB + ' bytes in this sandbox.');
        while (o.f.bytes.length < pos) o.f.bytes.push({ c: '\0', d: true });
        [...txt].forEach((c, i) => { o.f.bytes[pos + i] = { c, d: true }; });
        const wasDirtyFree = true;
        o.off = pos + txt.length;
        const to = cellPos(o.f, pos);
        packet(BUF, to, o.col, '"' + txt.slice(0, 8) + '"');
        return { ret: txt.length, note: (o.app ? 'O_APPEND: the offset jumped to the end before writing. ' : '') + 'Orange = dirty: write() returned, but the bytes only sit in the kernel cache until fsync() or a later flush.' };
      },
      lseek(a) {
        const e = getFd(a.fd); if (e.err) return e;
        if (e.std) return E('ESPIPE', 'you cannot seek on a terminal.');
        const o = e.ofd, base = a.whence === 'SEEK_CUR' ? o.off : a.whence === 'SEEK_END' ? o.f.bytes.length : 0, n = base + (a.off | 0);
        if (n < 0) return E('EINVAL', 'the resulting offset would be negative (' + n + ').');
        if (n >= MAXB) return E('EINVAL', 'sandbox files are capped at ' + MAXB + ' bytes.');
        o.off = n;
        return { ret: n, note: n > o.f.bytes.length ? 'Seeking past EOF is legal. A later write() leaves a hole of zero bytes (dark cells).' : '' };
      },
      dup(a) {
        const e = getFd(a.fd); if (e.err) return e;
        if (e.std) return E('EINVAL', 'dup the standard streams in a real program; not wired up here.');
        const fd = lowestFree(); if (fd < 0) return E('EMFILE', 'too many open files.');
        fdt[fd] = { ofd: e.ofd }; e.ofd.refs++;
        return { ret: fd, note: 'fd ' + fd + ' and fd ' + a.fd + ' now share ONE open file: same offset. Reading through one moves the other.' };
      },
      fsync(a) {
        const e = getFd(a.fd); if (e.err) return e;
        if (e.std) return E('EINVAL', 'fsync on a terminal does nothing useful.');
        e.ofd.f.bytes.forEach(b => { b.d = false; });
        return { ret: 0, note: 'fsync(): all dirty bytes of this file are now on disk (grey).' };
      },
      close(a) {
        const e = getFd(a.fd); if (e.err) return e;
        if (e.std) return E('EBADF', 'this sandbox keeps fds 0 to 2 open.');
        fdt[a.fd] = null; const o = e.ofd; o.refs--;
        if (o.refs === 0) { o.line.stop(); [o.plate, o.lbl, o.cur].forEach(x => W.remove(x)); o.plate = null; o.cur = null; }
        const dirty = o.refs === 0 && o.f.bytes.some(b => b.d);
        return { ret: 0, note: dirty ? 'close() does NOT force data to disk. The orange bytes are still dirty: call fsync() before close() if it must survive a crash.' : o.refs ? 'fd closed, but the open file lives on: ' + o.refs + ' other fd(s) still point to it.' : '' };
      }
    };

    function run(name, a) {
      const ln = { name, a: Object.assign({}, a), res: undefined };
      code.push(ln);
      const brief = { open: 'open("' + a.path + '")', read: 'read(fd' + a.fd + ', ' + a.n + ')', write: 'write(fd' + a.fd + ', "' + String(a.text).slice(0, 6) + '")', lseek: 'lseek(fd' + a.fd + ', ' + a.off + ')', dup: 'dup(fd' + a.fd + ')', fsync: 'fsync(fd' + a.fd + ')', close: 'close(fd' + a.fd + ')' }[name] || name;
      ctx.seq.add({ from: 'process', to: 'kernel', text: brief, kind: 'call', focus: { x: -9, z: 0 } });
      W.focusAt(-3, 0, 0);
      let r; try { r = H[name](a); } catch (e) { r = E('EINVAL', String(e)); }
      if (r.err) { ln.res = '-1 ' + r.err; ctx.msg('<b>' + r.err + '</b>: ' + r.why, 'err'); }
      else { ln.res = r.ret; ln.data = r.data; if (r.note) ctx.msg(r.note, 'info'); }
      if (!r.err && name === 'read' && r.ret) ctx.seq.add({ from: 'disk', to: 'kernel', text: r.ret + ' byte(s)', kind: 'pkt', focus: { x: 10, z: 0 } });
      if (!r.err && name === 'fsync') ctx.seq.add({ from: 'kernel', to: 'disk', text: 'flush dirty bytes', kind: 'pkt', focus: { x: 10, z: 0 } });
      if (!r.err && name === 'write' && a.fd > 2) ctx.seq.add({ from: 'kernel', to: 'kernel', text: 'cached (dirty)', kind: 'block', focus: { x: -3, z: 0 } });
      ctx.seq.add({ from: 'kernel', to: 'process', text: r.err ? r.err : '→ ' + (r.data ? '"' + String(r.data).slice(0, 8) + '"' : r.ret), kind: r.err ? 'err' : 'ret', focus: { x: -9, z: 0 } });
      refresh();
    }

    // ── UI ──
    const flagStr = a => [a.mode, a.creat ? 'O_CREAT' : '', a.trunc ? 'O_TRUNC' : '', a.app ? 'O_APPEND' : ''].filter(Boolean).join(' | ');
    function lineText(ln) {
      const a = ln.a, r = ln.res, f = 'fd' + a.fd;
      const res = r === undefined ? '' : typeof r === 'string' ? '  // ' + r : '  // = ' + r + (ln.data ? ' "' + ln.data.replace(/\n/g, '\\n').replace(/\0/g, '\\0') + '"' : '');
      switch (ln.name) {
        case 'open': return (typeof r === 'number' ? 'int fd' + r + ' = ' : '') + 'open("' + a.path + '", ' + flagStr(a) + (a.creat ? ', 0644' : '') + ');' + (typeof r === 'number' ? '' : res);
        case 'read': return 'n = read(' + f + ', buf, ' + a.n + ');' + res;
        case 'write': return 'write(' + f + ', "' + String(a.text).replace(/\n/g, '\\n') + '", ' + String(a.text).length + ');' + res;
        case 'lseek': return 'lseek(' + f + ', ' + a.off + ', ' + a.whence + ');' + res;
        case 'dup': return (typeof r === 'number' ? 'int fd' + r + ' = ' : '') + 'dup(' + f + ');' + (typeof r === 'number' ? '' : res);
        case 'fsync': return 'fsync(' + f + ');' + res;
        case 'close': return 'close(' + f + ');' + res;
      }
      return ln.name;
    }
    function renderCode() {
      ctx.setCode(code.map(ln => '<div class="lc"><code>' + esc(lineText(ln)) + '</code></div>').join(''));
      const el = document.getElementById('labCode'); if (el) el.scrollTop = el.scrollHeight;
    }
    function hud() {
      const L = [[CLEAN, 'on disk'], [DIRTY, 'dirty (cache only)'], [HOLE, 'hole (zero byte)']].map(([c, t]) => '<span class="lchip"><i style="background:#' + c.toString(16).padStart(6, '0') + '"></i>' + t + '</span>').join('');
      ctx.hud('<div class="lchips">' + L + '<span class="lchip"><i></i>cone = file offset</span></div>');
    }
    function ui(force) {
      if (!inst.alive) return;
      const opts = fdt.map((e, i) => e ? { fd: i, t: 'fd' + i + ' ' + (e.std ? e.std : e.ofd.f.name + ' off=' + e.ofd.off) } : null).filter(Boolean);
      const sigNow = opts.map(o => o.t).join('|') + '|' + files.map(f => f.name).join(',');
      if (!force && sigNow === sig) return; sig = sigNow;
      const cur = document.getElementById('fSel') ? +document.getElementById('fSel').value : null;
      const keep = opts.find(o => o.fd === cur) ? cur : (opts.filter(o => o.fd >= 3).pop() || opts[1] || {}).fd;
      const ck = (k, t) => '<label class="lab-inline"><input type="checkbox" data-f="' + k + '"' + (form[k] ? ' checked' : '') + '> ' + t + '</label>';
      ctx.build.innerHTML =
        '<div class="lab-sec-title">Build</div>' +
        '<div class="lab-sub">1. open() a file</div>' +
        '<div class="lab-fields"><label>path<input class="lab-input" data-f="path" list="fList" value="' + esc(form.path) + '"><datalist id="fList">' + files.map(f => '<option value="' + esc(f.name) + '">').join('') + '</datalist></label>' +
        '<label>access mode<select class="lab-input" data-f="mode">' + ['O_RDONLY', 'O_WRONLY', 'O_RDWR'].map(m => '<option' + (form.mode === m ? ' selected' : '') + '>' + m + '</option>').join('') + '</select></label></div>' +
        '<div class="lab-row">' + ck('creat', 'O_CREAT') + ck('trunc', 'O_TRUNC') + ck('app', 'O_APPEND') + '</div>' +
        '<div class="lab-row"><button class="btn btn-secondary btn-sm lab-call" data-call="open">open()</button></div>' +
        '<div class="lab-sub">2. Pick an fd, then call</div>' +
        '<div class="lab-row"><select class="lab-input" id="fSel">' + opts.map(o => '<option value="' + o.fd + '"' + (o.fd === keep ? ' selected' : '') + '>' + esc(o.t) + '</option>').join('') + '</select></div>' +
        '<div class="lab-fields">' +
        '<label>read bytes<input class="lab-input" data-f="n" type="number" min="1" value="' + form.n + '"></label>' +
        '<label>write text<input class="lab-input" data-f="text" value="' + esc(form.text) + '"></label>' +
        '<label>lseek offset<input class="lab-input" data-f="off" type="number" value="' + form.off + '"></label>' +
        '<label>whence<select class="lab-input" data-f="whence">' + ['SEEK_SET', 'SEEK_CUR', 'SEEK_END'].map(m => '<option' + (form.whence === m ? ' selected' : '') + '>' + m + '</option>').join('') + '</select></label></div>' +
        '<div class="lab-calls">' + [['read', 'read(n)'], ['write', 'write(text)'], ['lseek', 'lseek()'], ['dup', 'dup()'], ['fsync', 'fsync()'], ['close', 'close()']].map(([k, t]) => '<button class="btn btn-secondary btn-sm lab-call" data-call="' + k + '">' + t + '</button>').join('') + '</div>';
    }
    ctx.build.addEventListener('click', e => {
      if (!inst.alive) return;
      const b = e.target.closest('button[data-call]'); if (!b) return;
      const s = document.getElementById('fSel');
      run(b.dataset.call, Object.assign({}, form, { fd: s && s.value !== '' ? +s.value : null }));
    });
    ctx.build.addEventListener('input', e => { const f = e.target.dataset.f; if (!f) return; form[f] = e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'number' ? +e.target.value : e.target.value; });

    // ── presets ──
    const P = (name, a) => () => run(name, Object.assign({}, form, { path: 'hello.txt', mode: 'O_RDWR', creat: false, trunc: false, app: false }, a));
    const presets = [
      {
        name: 'Reading: the offset moves', desc: 'Every read() advances the file offset. At EOF read() returns 0.',
        steps: () => [
          { say: 'hello.txt holds 15 bytes. open() returns fd 3 and a new open-file entry with offset 0.', do: P('open', { mode: 'O_RDONLY' }) },
          { say: 'read 5 bytes: "Hello". The cone (offset) moves right.', do: P('read', { fd: 3, n: 5 }) },
          { say: 'The next read continues where the last one stopped.', do: P('read', { fd: 3, n: 5 }) },
          { say: 'Ask for 100 bytes but only 5 remain: a short read.', do: P('read', { fd: 3, n: 100 }) },
          { say: 'At EOF, read() returns 0. That is your loop exit condition.', do: P('read', { fd: 3, n: 10 }) },
          { say: 'Always close what you open.', do: P('close', { fd: 3 }) }
        ]
      },
      {
        name: 'lseek + overwrite', desc: 'Jump to an offset and overwrite bytes in place. Also: dirty bytes and fsync.',
        steps: () => [
          { say: 'Open read-write.', do: P('open', {}) },
          { say: 'lseek(fd, 7, SEEK_SET) moves the offset to 7 without reading anything.', do: P('lseek', { fd: 3, off: 7, whence: 'SEEK_SET' }) },
          { say: 'write() overwrites in place from offset 7: "CMPT" becomes "SFU" + the old "T". Orange = dirty: only in the kernel cache.', do: P('write', { fd: 3, text: 'SFU' }) },
          { say: 'fsync() pushes the dirty bytes to disk.', do: P('fsync', { fd: 3 }) },
          { say: 'Rewind to 0 and read the whole file back.', do: P('lseek', { fd: 3, off: 0, whence: 'SEEK_SET' }) },
          { say: '', do: P('read', { fd: 3, n: 30 }) },
          { say: '', do: P('close', { fd: 3 }) }
        ]
      },
      {
        name: 'Two open() vs dup(): who shares the offset?', desc: 'Two open() calls = two independent offsets. dup() = one shared offset.',
        steps: () => [
          { say: 'open() the same file twice: two fds, two separate open-file entries.', do: P('open', { mode: 'O_RDONLY' }) },
          { say: '', do: P('open', { mode: 'O_RDONLY' }) },
          { say: 'Read 3 bytes through fd 3...', do: P('read', { fd: 3, n: 3 }) },
          { say: '...fd 4 still starts at 0: independent offsets.', do: P('read', { fd: 4, n: 3 }) },
          { say: 'dup(3) creates fd 5 pointing at the SAME open-file entry as fd 3 (refs=2).', do: P('dup', { fd: 3 }) },
          { say: 'Read 3 through fd 5: it continues from fd 3\'s offset ("lo,").', do: P('read', { fd: 5, n: 3 }) },
          { say: 'Now fd 3 is also at offset 6. That sharing is how dup2() redirects stdout in pipes.', do: P('read', { fd: 3, n: 3 }) }
        ]
      },
      {
        name: 'Create, hole, O_APPEND', desc: 'O_CREAT|O_TRUNC, writing past EOF leaves a hole, O_APPEND always writes at the end.',
        steps: () => [
          { say: 'Create a new file with O_CREAT | O_TRUNC.', do: P('open', { path: 'log.txt', mode: 'O_WRONLY', creat: true, trunc: true }) },
          { say: '', do: P('write', { fd: 3, text: 'abc' }) },
          { say: 'Seek to 10, past the end. This is allowed.', do: P('lseek', { fd: 3, off: 10, whence: 'SEEK_SET' }) },
          { say: 'The gap becomes a hole of zero bytes (dark cells).', do: P('write', { fd: 3, text: 'Z' }) },
          { say: 'Reopen with O_APPEND: even after lseek(0), write() goes to the end.', do: P('open', { path: 'log.txt', mode: 'O_WRONLY', app: true }) },
          { say: '', do: P('lseek', { fd: 4, off: 0, whence: 'SEEK_SET' }) },
          { say: '', do: P('write', { fd: 4, text: '!!' }) },
          { say: 'Printing is just write() to fd 1.', do: P('write', { fd: 1, text: 'done\n' }) }
        ]
      },
      {
        name: 'Errors you will hit', desc: 'ENOENT, EBADF, EINVAL and fd leaks.',
        steps: () => [
          { say: 'Opening a missing file without O_CREAT.', do: P('open', { path: 'nope.txt' }) },
          { say: 'Open read-only, then try to write.', do: P('open', { mode: 'O_RDONLY' }) },
          { say: 'EBADF: the fd was not opened for writing.', do: P('write', { fd: 3, text: 'x' }) },
          { say: 'A negative offset.', do: P('lseek', { fd: 3, off: -5, whence: 'SEEK_SET' }) },
          { say: 'Close it, then use the closed fd.', do: P('close', { fd: 3 }) },
          { say: 'EBADF again: use-after-close, a classic bug.', do: P('read', { fd: 3, n: 4 }) }
        ]
      }
    ];

    function skeleton() {
      return ['#include <fcntl.h>', '#include <unistd.h>', '', 'int main(void) {', '    char buf[64]; ssize_t n;', ...code.map(l => '    ' + lineText(l)), '    return 0;', '}'].join('\n');
    }
    const views = () => [{ label: 'Process', x: -9, z: 0, zoom: 0.55 }, { label: 'Kernel', x: -2.4, z: 0, zoom: 0.55 }, { label: 'Disk', x: 10, z: 0, zoom: 0.55 }];
    const inst = { alive: true, views, presets, reset, busy: () => inflight > 0, skeleton, dispose() { inst.alive = false; } };
    return inst;
  }
});
