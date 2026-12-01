// ── Visualize 3D: Sockets & network (socket/bind/listen/accept/connect/send/recv/close) ──
Lab.register({
  id: 'net', title: 'Sockets', icon: 'globe',
  make(ctx) {
    const W = ctx.world, esc = ctx.esc;
    const COL = { NEW: 0x94a3b8, BOUND: 0x3b82f6, LISTEN: 0x22c55e, CONNECTING: 0xeab308, ESTAB: 0xf97316, PEER_CLOSED: 0xa855f7, QUEUED: 0xeab308 };
    const ACOL = ['#38bdf8', '#f472b6', '#facc15', '#4ade80', '#c084fc', '#fb923c', '#22d3ee', '#f87171'];
    let procs, actors, code, sel, inflight, nClient, sig, told = false, progVars = null;
    const form = { port: 8080, backlog: 2, text: 'hello', n: 64 };

    // ── scene objects ──
    const num = h => parseInt(h.slice(1), 16);
    function reset() {
      W.clear(); W.makeGrid();
      W.view(Math.PI / 4, 0.95, 17, 0, 0, -1.5);
      procs = []; actors = []; code = []; inflight = 0; told = false; nClient = 0; sig = ''; ctx.seq.clear();
      W.router();
      W.label('network', { pos: [0, 2.9, 0], scale: 0.72 });
      addProc('server'); addProc('client');
      sel = actors[0];
      layout(); refresh(true);
    }

    function addProc(kind) {
      const server = kind === 'server';
      const p = { kind, id: server ? 'S' : 'C' + (++nClient), name: server ? 'Server' : 'Client ' + nClient, socks: [], nextFd: 3, actors: [], x: 0, z: 0 };
      p.box = W.rbox(server ? 6 : 3.8, 0.3, server ? 10.2 : 3.6, server ? 0x3b4557 : 0x6b6359, 0, 0.15, 0, 0.12);
      if (server) { p.models = [W.server(), W.server()]; }
      else { p.models = [W.laptop()]; }
      p.title = W.label(p.name + (server ? ' (process)' : ''), { scale: 0.72 });
      procs.push(p); syncLanes();
      p.cable = W.rod(() => ({ x: p.x, y: 0.12, z: p.z }), () => ({ x: 0, y: 0.12, z: 0 }), 0x64748b, 0.1);
      addActor(p, 'main');
      layout();
      return p;
    }
    function addActor(p, nm) {
      const idx = p.actors.length, cidx = actors.length;
      const a = { id: p.kind === 'server' ? 'S' + idx : p.id, proc: p, name: nm, idx, blocked: null, selFd: null, cidx };
      a.body = W.worker(num(ACOL[cidx % 8]));
      a.lbl = W.label('', { scale: 0.6 });
      p.actors.push(a); actors.push(a);
      if (idx > 0) ctx.seq.add({ from: p.name, to: p.name, text: 'pthread_create → ' + nm, kind: 'call', focus: { x: p.x, z: p.z } });
      layout();
      return a;
    }
    const syncLanes = () => ctx.seq.lanes(procs.map(p => p.name));
    const callShort = (name, a) => { const f = a.fd != null ? 'fd' + a.fd : ''; switch (name) { case 'bind': case 'connect': return name + '(' + f + ', :' + a.port + ')'; case 'listen': return 'listen(' + f + ', ' + a.backlog + ')'; case 'send': return 'send(' + f + ', "' + String(a.text).replace(/\n/g, '\\n').slice(0, 8) + '")'; case 'recv': return 'recv(' + f + ', ' + a.n + ')'; default: return name + '(' + f + ')'; } };
    const aName = a => (a.proc.kind === 'server' ? 'Server·' : a.proc.name + '·') + a.name;

    function layout() {
      const clients = procs.filter(p => p.kind === 'client'), n = clients.length;
      procs.forEach(p => {
        const sv = p.kind === 'server';
        if (sv) { p.x = -6.6; p.z = 0; }
        else { const i = clients.indexOf(p); p.x = 6.6; p.z = (i - (n - 1) / 2) * (n > 2 ? 4.6 : 5.6); }
        W.move(p.box, p.x, 0.15, p.z);
        if (sv) { p.models[0].position.set(p.x - 1.7, 0, p.z - 6.6); p.models[1].position.set(p.x + 1.7, 0, p.z - 6.6); }
        else W.move(p.models[0], p.x + 0.3, 0.3, p.z - 0.9);
        W.move(p.title, p.x, 0.7, p.z + (sv ? 5.9 : 2.7));
        p.actors.forEach((a, i) => {
          const wx = sv ? p.x + 3.9 : p.x - 2.7, wz = sv ? p.z - 3.8 + i * 1.7 : p.z;
          W.move(a.body, wx, 0, wz); W.move(a.lbl, wx, 3.0, wz);
        });
        p.socks.forEach(s => { if (s.mesh) placeSock(s); });
      });
    }
    function live(p) { return p.socks.filter(s => s.fd != null && s.state !== 'CLOSED'); }
    function sockPos(s) {
      const p = s.proc, L = live(p), i = Math.max(0, L.indexOf(s));
      if (p.kind === 'server') { const col = i % 2, row = Math.floor(i / 2); return { x: p.x + (col ? 1.5 : -1.5), y: 0.3, z: p.z - 3.6 + row * 1.8 }; }
      return { x: p.x + (i - (L.length - 1) / 2) * 1.2, y: 0.3, z: p.z + 0.9 };
    }
    function placeSock(s) {
      const q = sockPos(s), L = live(s.proc), i = L.indexOf(s);
      const col = s.proc.kind === 'server' ? (i % 2 ? 1.1 : -1.1) : 0;
      W.move(s.mesh, q.x, q.y, q.z);
      W.move(s.lbl, q.x + col, q.y + 1.6 + (s.proc.kind === 'server' ? 0 : (i % 2) * 0.55), q.z);
      (s.qm || []).forEach((c, k) => W.move(c, q.x + (s.proc.kind === 'server' ? (i % 2 ? 1.2 : -1.2) : 0), q.y + 0.2 + k * 0.16, q.z + (s.proc.kind === 'server' ? 0.95 : 1.0)));
    }
    function newSock(p, state) {
      const s = { fd: p.nextFd++, proc: p, state: state || 'NEW', port: 0, backlog: 0, peer: null, rbuf: '', queue: [], qm: [] };
      p.socks.push(s);
      s.mesh = W.jack();
      s.lbl = W.label('', { scale: 0.6 });
      s.mesh.position.set(p.x, 3, p.z); s.lbl.position.set(p.x, 4, p.z);
      placeSock(s); W.pulse(s.mesh);
      return s;
    }
    function hideSock(s) {
      if (s.line) { const l = s.line; l.stop(); if (s.peer && s.peer.line === l) s.peer.line = null; s.line = null; }
      (s.qm || []).forEach(c => W.remove(c)); s.qm = [];
      if (s.mesh) { W.remove(s.mesh); W.remove(s.lbl); s.mesh = s.lbl = null; }
    }
    // name of the C variable (typed code) that holds this socket's fd
    function varName(s) {
      const v = prog && prog.vars && prog.vars[s.proc.id]; if (!v) return '';
      for (const k in v) if (v[k] === s.fd) return k;
      return '';
    }
    function paint(s) {
      if (!s.mesh) return;
      W.setJack(s.mesh, COL[s.state] || COL.NEW);
      const SH = { PEER_CLOSED: 'PEER CLOSED', ESTAB: 'ESTABLISHED' };
      const vn = varName(s);
      let t = (vn ? vn + ' (fd' + s.fd + ') ' : 'fd' + s.fd + ' ') + (SH[s.state] || s.state) + (s.port && s.state !== 'ESTAB' ? ' :' + s.port : '');
      if (s.state === 'LISTEN' && s.queue.length) t += ' · ' + s.queue.length + ' waiting';
      if (s.rbuf) t += ' "' + s.rbuf.slice(0, 6).replace(/\n/g, '\\n') + (s.rbuf.length > 6 ? '..' : '') + '"';
      s.lbl.setText(t, '#fff');
      while (s.qm.length < s.queue.length) { const c = W.envelope(0xeab308); c.scale.setScalar(0.8); c.position.set(s.mesh.position.x, 3, s.mesh.position.z); W.root.add(c); s.qm.push(c); W.pulse(c); }
      while (s.qm.length > s.queue.length) W.remove(s.qm.pop());
      placeSock(s);
    }
    function allSocks() { return procs.flatMap(p => p.socks).filter(s => s.fd != null && s.state !== 'CLOSED'); }
    const pos = s => { const o = (s.mesh ? (s.mesh.userData.to || s.mesh.position) : (s.listener && s.listener.mesh ? s.listener.mesh.position : { x: s.proc.x, y: 0.3, z: s.proc.z })); return { x: o.x, y: o.y, z: o.z }; };
    function packet(from, to, color, text, cb) {
      inflight++;
      const a = pos(from), b = pos(to);
      ctx.seq.add({ from: from.proc.name, to: to.proc.name, text, kind: 'pkt', focus: { x: b.x, z: b.z } });
      W.fly([{ x: a.x, y: a.y + 1, z: a.z }, { x: a.x, y: 2.8, z: a.z }, { x: 0, y: 3.4, z: 0 }, { x: b.x, y: 2.8, z: b.z }, { x: b.x, y: b.y + 1, z: b.z }], color, text, () => { inflight--; if (cb) cb(); refresh(); });
    }
    function link(a, b) {
      if (!a.mesh || !b.mesh || a.line) return;
      const up = o => ({ x: o.position.x, y: o.position.y + 0.9, z: o.position.z });
      const l = W.stream(() => a.mesh && up(a.mesh), () => b.mesh && up(b.mesh), 0xf97316, 8, 2.4, 'TCP connection');
      if (!told) { told = true; ctx.msg('<b>ESTABLISHED</b> = the 3-way handshake (SYN, SYN-ACK, ACK) is done, so both sides can <code>send()</code> and <code>recv()</code>. The orange dotted line is that TCP connection: the bytes you send flow along it.', 'info'); }
      a.line = b.line = l;
    }

    // ── system calls ──
    const E = (err, why) => ({ err, why });
    function getSock(ac, fd) {
      if (fd == null) return E('EBADF', 'there is no socket yet. Call <code>socket()</code> first.');
      const s = ac.proc.socks.find(x => x.fd === fd && x.state !== 'CLOSED');
      return s || E('EBADF', 'fd ' + fd + ' is not an open socket in ' + esc(ac.proc.name) + '. Did you call socket()/accept() first, or already close() it?');
    }
    const H = {
      socket(ac) { const s = newSock(ac.proc); ac.selFd = s.fd; paint(s); return { ret: s.fd }; },
      bind(ac, a) {
        const s = getSock(ac, a.fd); if (s.err) return s;
        if (s.state !== 'NEW') return E('EINVAL', 'fd' + s.fd + ' is already ' + s.state + '. bind() only works on a fresh socket().');
        const used = allSocks().find(x => x !== s && x.port === a.port && (x.state === 'BOUND' || x.state === 'LISTEN'));
        if (used) return E('EADDRINUSE', 'port ' + a.port + ' is already taken by fd' + used.fd + ' of ' + esc(used.proc.name) + '. A restarted server hits this too until TIME_WAIT ends: set SO_REUSEADDR.');
        s.port = a.port; s.state = 'BOUND'; paint(s); return { ret: 0 };
      },
      listen(ac, a) {
        const s = getSock(ac, a.fd); if (s.err) return s;
        if (s.state === 'NEW') return E('EINVAL', 'call <code>bind()</code> before <code>listen()</code>: the socket has no port yet.');
        if (s.state !== 'BOUND') return E('EINVAL', 'fd' + s.fd + ' is ' + s.state + ', not BOUND.');
        s.backlog = Math.max(1, a.backlog | 0); s.state = 'LISTEN'; paint(s); W.pulse(s.mesh, 1.6);
        return { ret: 0 };
      },
      accept(ac, a) {
        const s = getSock(ac, a.fd); if (s.err) return s;
        if (s.state !== 'LISTEN') return E('EINVAL', 'accept() needs a listening socket (socket, bind, listen). fd' + s.fd + ' is ' + s.state + '.');
        const take = () => {
          const pend = s.queue.shift();
          pend.fd = ac.proc.nextFd++; ac.proc.socks.push(pend);
          if (pend.state === 'QUEUED') pend.state = 'ESTAB';
          pend.mesh = W.jack(); pend.mesh.position.copy(s.mesh.position);
          pend.lbl = W.label('', { scale: 0.6 }); pend.qm = [];
          placeSock(pend); W.pulse(pend.mesh, 1.5);
          link(pend, pend.peer); paint(pend); paint(s); layout();
          ac.selFd = pend.fd;
          return { ret: pend.fd };
        };
        if (s.queue.length) return take();
        return { block: { cond: () => s.queue.length > 0 || s.state === 'CLOSED', finish: () => s.state === 'CLOSED' ? E('EBADF', 'the listening socket was closed') : take() } };
      },
      connect(ac, a) {
        const s = getSock(ac, a.fd); if (s.err) return s;
        if (s.state === 'ESTAB') return E('EISCONN', 'fd' + s.fd + ' is already connected.');
        if (s.state !== 'NEW' && s.state !== 'BOUND') return E('EINVAL', 'fd' + s.fd + ' is ' + s.state + '. Use a fresh socket().');
        const L = allSocks().find(x => x.state === 'LISTEN' && x.port === a.port);
        const server = procs.find(p => p.kind === 'server');
        if (!L) {
          const st = { done: false };
          s.state = 'CONNECTING'; paint(s);
          packet(s, { proc: server, state: 'x' }, 0xeab308, 'SYN', () => packet({ proc: server, state: 'x' }, s, 0xef4444, 'RST', () => { s.state = 'NEW'; st.done = true; pump(); }));
          return { block: { cond: () => st.done, finish: () => E('ECONNREFUSED', 'nobody is listening on port ' + a.port + ': the server\'s kernel answered with RST. Start the server (socket, bind, listen) first.') } };
        }
        const handshake = () => {
          const st = { done: false };
          s.state = 'CONNECTING'; paint(s);
          packet(s, L, 0xeab308, 'SYN', () => {
            const pend = { fd: null, proc: L.proc, state: 'QUEUED', port: L.port, backlog: 0, peer: s, rbuf: '', queue: [], qm: [], listener: L };
            packet(L, s, 0xeab308, 'SYN-ACK', () => {
              s.state = 'ESTAB'; s.peer = pend; s.port = s.port || 40000 + (Math.random() * 20000 | 0); paint(s); st.done = true; pump();
              packet(s, L, 0xeab308, 'ACK', () => {
                if (L.state === 'LISTEN') { L.queue.push(pend); paint(L); pump(); }
                else s.state = 'PEER_CLOSED';
              });
            });
          });
          return { block: { cond: () => st.done, finish: () => ({ ret: 0 }) } };
        };
        if (L.queue.length >= L.backlog) {
          ctx.msg('The accept queue of fd' + L.fd + ' is full (' + L.queue.length + '/' + L.backlog + '). The SYN is dropped, so <code>connect()</code> keeps waiting until the server calls <code>accept()</code>.', 'warn');
          return { block: { cond: () => L.state !== 'LISTEN' || L.queue.length < L.backlog, finish: () => L.state !== 'LISTEN' ? E('ECONNREFUSED', 'the listener went away') : handshake() } };
        }
        return handshake();
      },
      send(ac, a) {
        const s = getSock(ac, a.fd); if (s.err) return s;
        if (s.state === 'PEER_CLOSED') return E('EPIPE', 'the peer already closed. send() raises SIGPIPE (kills your process) unless you ignore it or pass MSG_NOSIGNAL.');
        if (s.state !== 'ESTAB') return E('ENOTCONN', 'fd' + s.fd + ' is ' + s.state + ', not connected. Use connect() (client) or accept() (server) first.');
        const txt = String(a.text || ''); if (!txt) return { ret: 0 };
        const peer = s.peer;
        packet(s, peer, 0xf97316, '"' + txt.slice(0, 10) + '"', () => { peer.rbuf += txt; paint(peer); pump(); });
        return { ret: txt.length };
      },
      recv(ac, a) {
        const s = getSock(ac, a.fd); if (s.err) return s;
        if (s.state === 'LISTEN') return E('EINVAL', 'recv() on a listening socket. Listeners only accept().');
        if (s.state !== 'ESTAB' && s.state !== 'PEER_CLOSED') return E('ENOTCONN', 'fd' + s.fd + ' is ' + s.state + ', not connected.');
        const n = Math.max(1, a.n | 0);
        const take = () => {
          if (!s.rbuf) return { ret: 0, note: 'EOF: the peer closed, so recv() returns 0. Close your side too.' };
          const chunk = s.rbuf.slice(0, n); s.rbuf = s.rbuf.slice(n); paint(s);
          return { ret: chunk.length, data: chunk, note: chunk.length === n && s.rbuf ? 'TCP is a byte stream: ' + s.rbuf.length + ' byte(s) are still buffered, call recv() again.' : '' };
        };
        if (s.rbuf || s.state === 'PEER_CLOSED') return take();
        return { block: { cond: () => s.rbuf.length > 0 || s.state === 'PEER_CLOSED' || s.state === 'CLOSED', finish: () => s.state === 'CLOSED' ? E('EBADF', 'the socket was closed by another thread') : take() } };
      },
      close(ac, a) {
        const s = getSock(ac, a.fd); if (s.err) return s;
        const peer = s.peer;
        if (s.state === 'LISTEN') { s.queue.forEach(pd => { if (pd.peer) pd.peer.state = 'PEER_CLOSED'; }); s.queue = []; }
        else if (peer && (s.state === 'ESTAB' || s.state === 'PEER_CLOSED')) {
          packet(s, peer, 0xa855f7, 'FIN', () => { if (peer.state !== 'CLOSED') { peer.state = 'PEER_CLOSED'; paint(peer); } pump(); });
        }
        s.state = 'CLOSED'; hideSock(s); layout();
        if (ac.selFd === s.fd) ac.selFd = null;
        return { ret: 0 };
      }
    };

    // ── executing a call ──
    function settle(ln, r) {
      if (ln.ev) ctx.seq.update(ln.ev, r.err ? { kind: 'err', text: ln.evText + ' → ' + r.err } : { kind: 'call', text: ln.evText + ' → ' + (r.data ? '"' + String(r.data).slice(0, 8) + '"' : r.ret) });
      if (r.err) { ln.res = '-1 ' + r.err; ctx.msg((ln.line ? 'Line ' + ln.line + ': ' : '') + '<b>' + r.err + '</b>: ' + r.why, 'err'); if (ln.line && prog) prog.errLines.add(ln.line); }
      else {
        ln.res = r.ret; ln.data = r.data; if (r.note) ctx.msg(r.note, 'info');
        if (ln.bind && prog && typeof r.ret === 'number') { (prog.vars[ln.bind.proc] || (prog.vars[ln.bind.proc] = {}))[ln.bind.name] = r.ret; prog.notes[ln.line] = ln.bind.name + ' = fd ' + r.ret; }
      }
    }
    function run(ac, name, a, bind, line) {
      if (ac.blocked) { ctx.msg('<b>' + esc(aName(ac)) + '</b> is stuck in <code>' + ac.blocked.name + '()</code>. A blocked thread can do nothing else. That is why servers use one thread per client, or epoll.', 'err'); return; }
      const ln = { ac, name, a: Object.assign({}, a), res: undefined, bind, line };
      code.push(ln);
      ln.evText = (ac.proc.kind === 'server' && ac.proc.actors.length > 1 ? ac.name + ' ' : '') + callShort(name, a);
      ln.ev = ctx.seq.add({ from: ac.proc.name, to: ac.proc.name, text: ln.evText, kind: 'call', focus: { x: ac.proc.x, z: ac.proc.z } });
      W.focusAt(ac.proc.x, 0, ac.proc.z);
      let r;
      try { r = H[name](ac, a); } catch (e) { r = E('EINVAL', String(e)); }
      if (r.block) { ac.blocked = Object.assign({ name, ln }, r.block); ln.res = 'blocked'; ctx.seq.update(ln.ev, { kind: 'block', text: ln.evText + ' ⏸ blocks' }); }
      else settle(ln, r);
      pump();
    }
    function pump() {
      let again = true;
      while (again) {
        again = false;
        for (const ac of actors) {
          const b = ac.blocked;
          if (b && b.cond()) {
            ac.blocked = null;
            const r = b.finish();
            if (r.block) { ac.blocked = Object.assign({ name: b.name, ln: b.ln }, r.block); }
            else { settle(b.ln, r); }
            again = true;
          }
        }
      }
      refresh();
    }

    // ── UI ──
    function lineText(ln) {
      const a = ln.a, f = 'fd' + a.fd, r = ln.res;
      const res = r === undefined ? '' : r === 'blocked' ? '  // blocked...' : (typeof r === 'string' ? '  // ' + r : '  // = ' + r + (ln.data ? ' "' + ln.data.replace(/\n/g, '\\n') + '"' : ''));
      switch (ln.name) {
        case 'socket': return 'int fd' + r + ' = socket(AF_INET, SOCK_STREAM, 0);  // kernel returns the lowest free fd (0,1,2 = stdin/out/err)';
        case 'bind': return 'bind(' + f + ', &addr /* :' + a.port + ' */, sizeof addr);' + res;
        case 'listen': return 'listen(' + f + ', ' + a.backlog + ');' + res;
        case 'accept': return (typeof r === 'number' ? 'int fd' + r + ' = ' : '') + 'accept(' + f + ', NULL, NULL);' + (typeof r === 'number' ? '  // NEW socket for this client; fd' + a.fd + ' keeps listening' : res);
        case 'connect': return 'connect(' + f + ', &addr /* 127.0.0.1:' + a.port + ' */, sizeof addr);' + res;
        case 'send': return 'send(' + f + ', "' + String(a.text).replace(/\n/g, '\\n') + '", ' + String(a.text).length + ', 0);' + res;
        case 'recv': return 'n = recv(' + f + ', buf, ' + a.n + ', 0);' + res;
        case 'close': return 'close(' + f + ');' + res;
        case 'thread': return 'pthread_create(&t' + a.k + ', NULL, worker, NULL);';
      }
      return ln.name;
    }
    function renderCode() {
      ctx.setCode(code.map(ln => '<div class="lc"><span class="lt" style="color:' + ACOL[ln.ac.cidx % 8] + '">' + esc(aName(ln.ac)) + '</span><code>' + esc(lineText(ln)) + '</code></div>').join(''));
      const el = document.getElementById('labCode'); if (el) el.scrollTop = el.scrollHeight;
    }
    function drawActors() {
      actors.forEach(a => {
        const bl = !!a.blocked, t = (a === sel ? '> ' : '') + a.name + (bl ? '  ⏸ ' + a.blocked.name + '()' : '');
        W.setWorker(a.body, bl ? 0xdc2626 : num(ACOL[a.cidx % 8]), bl ? 'wait' : 'idle');
        a.lbl.setText(t, bl ? '#fecaca' : ACOL[a.cidx % 8], bl ? 'rgba(127,29,29,.9)' : undefined);
      });
      procs.forEach(p => { const bl = p.actors.some(a => a.blocked); W.setColor(p.box, bl ? 0x7f1d1d : (p.kind === 'server' ? 0x3b4557 : 0x6b6359)); if (p.kind === 'client') p.models[0].userData.screen.material.color.set(bl ? 0xdc2626 : 0x2563eb), p.models[0].userData.screen.material.emissive.set(bl ? 0xdc2626 : 0x2563eb); });
    }
    function hud() {
      const leg = [['NEW', 'NEW: socket() made'], ['BOUND', 'BOUND: has a port'], ['LISTEN', 'LISTEN: waits for clients'], ['ESTAB', 'ESTABLISHED: connected, send/recv OK'], ['PEER_CLOSED', 'PEER CLOSED: other side called close()']]
        .map(([k, t]) => '<span class="lchip"><i style="background:#' + COL[k].toString(16).padStart(6, '0') + '"></i>' + t + '</span>').join('')
        + '<span class="lchip"><i style="background:#f97316;border-radius:50%"></i>dotted line = TCP connection</span>'
        + '<span class="lchip"><i style="background:#eab308"></i>yellow envelope = handshake packet / waiting in accept queue</span>';
      const bl = actors.filter(a => a.blocked).map(a => '<span class="lchip bad">' + esc(aName(a)) + ' ⏸ ' + a.blocked.name + '()</span>').join('');
      ctx.hud('<div class="lchips">' + leg + '</div>' + (bl ? '<div class="lchips">' + bl + '</div>' : ''));
    }
    function buildUI(force) {
      const sigNow = actors.map(a => a.id + (a.blocked ? 'b' : '') + (a === sel ? '*' : '')).join(',') + '|' + (sel ? live(sel.proc).map(s => s.fd + s.state + s.port).join(',') : '') + '|' + (sel && sel.selFd);
      if (!force && sigNow === sig) return; sig = sigNow;
      const L = live(sel.proc);
      if (sel.selFd == null || !L.find(s => s.fd === sel.selFd)) sel.selFd = L.length ? L[L.length - 1].fd : null;
      const calls = [['socket', 'socket()'], ['bind', 'bind(port)'], ['listen', 'listen(backlog)'], ['accept', 'accept()'], ['connect', 'connect(port)'], ['send', 'send(text)'], ['recv', 'recv(n)'], ['close', 'close()']];
      ctx.build.innerHTML =
        '<div class="lab-sec-title">Build</div>' +
        '<div class="lab-sub">1. Who makes the call?</div><div class="lab-actors">' +
        actors.map(a => '<button class="lab-actor' + (a === sel ? ' on' : '') + (a.blocked ? ' blk' : '') + '" data-actor="' + a.cidx + '" style="--c:' + ACOL[a.cidx % 8] + '">' + esc(aName(a)) + (a.blocked ? ' ⏸' : '') + '</button>').join('') + '</div>' +
        '<div class="lab-row"><button class="btn btn-secondary btn-sm" data-add="client"' + (procs.length > 4 ? ' disabled' : '') + '>+ client</button>' +
        '<button class="btn btn-secondary btn-sm" data-add="thread"' + (sel.proc.kind !== 'server' || sel.proc.actors.length > 4 ? ' disabled' : '') + '>+ thread (pthread_create)</button></div>' +
        '<div class="lab-sub">2. Which socket? <select id="nSock" class="lab-input">' + (L.length ? L.map(s => '<option value="' + s.fd + '"' + (s.fd === sel.selFd ? ' selected' : '') + '>fd' + s.fd + ' ' + s.state + (s.port ? ' :' + s.port : '') + '</option>').join('') : '<option value="">(none yet)</option>') + '</select></div>' +
        '<div class="lab-fields">' +
        '<label>port<input class="lab-input" data-f="port" type="number" value="' + form.port + '"></label>' +
        '<label>backlog<input class="lab-input" data-f="backlog" type="number" min="1" value="' + form.backlog + '"></label>' +
        '<label>text<input class="lab-input" data-f="text" type="text" value="' + esc(form.text) + '"></label>' +
        '<label>recv bytes<input class="lab-input" data-f="n" type="number" min="1" value="' + form.n + '"></label></div>' +
        '<div class="lab-sub">3. Call it</div><div class="lab-calls">' + calls.map(([k, t]) => '<button class="btn btn-secondary btn-sm lab-call" data-call="' + k + '">' + t + '</button>').join('') + '</div>';
    }
    function refresh(force) { allSocks().forEach(paint); layout(); drawActors(); hud(); renderCode(); if (sel) buildUI(force); }

    ctx.build.addEventListener('click', e => {
      const t = e.target.closest('button'); if (!t || !inst.alive) return;
      if (t.dataset.actor != null) { sel = actors[+t.dataset.actor]; refresh(true); return; }
      if (t.dataset.add === 'client') { const p = addProc('client'); sel = p.actors[0]; layout(); refresh(true); return; }
      if (t.dataset.add === 'thread') {
        const p = sel.proc, a = addActor(p, 'T' + p.actors.length);
        code.push({ ac: sel, name: 'thread', a: { k: p.actors.length - 1 }, res: undefined }); sel = a; refresh(true); return;
      }
      if (t.dataset.call) {
        const ns = document.getElementById('nSock'); sel.selFd = ns && ns.value !== '' ? +ns.value : sel.selFd;
        run(sel, t.dataset.call, { fd: sel.selFd, port: +form.port, backlog: +form.backlog, text: form.text, n: +form.n });
      }
    });
    ctx.build.addEventListener('input', e => { const f = e.target.dataset.f; if (f) form[f] = e.target.type === 'number' ? +e.target.value : e.target.value; });
    ctx.build.addEventListener('change', e => { if (e.target.id === 'nSock') { sel.selFd = +e.target.value; } });

    // ── presets ──
    const P = (id, name, a) => () => { const ac = actors.find(x => x.id === id); sel = ac; if (a && a.fd != null) ac.selFd = a.fd; run(ac, name, Object.assign({ fd: ac.selFd, port: 8080, backlog: 5, text: 'hello', n: 64 }, a)); };
    const ADDC = () => { const p = addProc('client'); sel = p.actors[0]; refresh(true); };
    const ADDT = () => { const p = procs[0], a = addActor(p, 'T' + p.actors.length); code.push({ ac: a, name: 'thread', a: { k: p.actors.length - 1 }, res: undefined }); sel = a; refresh(true); };
    const serverSetup = [
      { say: 'The server creates a socket: fd 3 (0,1,2 are stdin/stdout/stderr).', do: P('S0', 'socket') },
      { say: 'bind() gives the socket a port: 8080.', do: P('S0', 'bind', { fd: 3, port: 8080 }) },
      { say: 'listen() turns it into a listening socket with an accept queue.', do: P('S0', 'listen', { fd: 3, backlog: 5 }) }
    ];
    const presets = [
      {
        name: 'Echo: one client talks to the server', desc: 'The full life of one TCP connection: handshake, data, EOF.',
        steps: () => [].concat(serverSetup, [
          { say: 'accept() blocks: no client yet, so the main thread is stuck here.', do: P('S0', 'accept', { fd: 3 }), wait: 1500 },
          { say: 'The client creates its own socket.', do: P('C1', 'socket') },
          { say: 'connect() sends SYN, gets SYN-ACK, sends ACK. The kernel finishes the handshake before accept() even returns.', do: P('C1', 'connect', { fd: 3, port: 8080 }), wait: 800 },
          { say: 'accept() unblocks and returns a NEW socket (fd 4) for this client. fd 3 keeps listening.', do: () => { }, wait: 1500 },
          { say: 'The client sends "hello".', do: P('C1', 'send', { fd: 3, text: 'hello' }) },
          { say: 'The server reads it from fd 4 (not fd 3).', do: P('S0', 'recv', { fd: 4, n: 64 }) },
          { say: 'The server echoes it back.', do: P('S0', 'send', { fd: 4, text: 'hello' }) },
          { say: 'The client reads the echo.', do: P('C1', 'recv', { fd: 3, n: 64 }) },
          { say: 'The client closes: a FIN is sent.', do: P('C1', 'close', { fd: 3 }) },
          { say: 'recv() now returns 0 = EOF. That is how a server learns the client left.', do: P('S0', 'recv', { fd: 4, n: 64 }) },
          { say: 'The server closes its end too. Always close every fd you accept().', do: P('S0', 'close', { fd: 4 }) }
        ])
      },
      {
        name: 'Problem: one thread, two clients', desc: 'Why a single-threaded server cannot serve clients at the same time.',
        steps: () => [].concat(serverSetup, [
          { say: 'Client 1 connects.', do: P('C1', 'socket') },
          { say: '', do: P('C1', 'connect', { fd: 3, port: 8080 }), wait: 500 },
          { say: 'The server accepts it as fd 4.', do: P('S0', 'accept', { fd: 3 }) },
          { say: 'The server waits for data from client 1. It is now stuck inside recv().', do: P('S0', 'recv', { fd: 4, n: 64 }), wait: 1200 },
          { say: 'Client 2 arrives.', do: ADDC },
          { say: '', do: P('C2', 'socket') },
          { say: 'The handshake succeeds (the kernel does that), but the connection just sits in the accept queue.', do: P('C2', 'connect', { fd: 3, port: 8080 }), wait: 1200 },
          { say: 'Server·main cannot call accept(): it is blocked in recv(). Client 2 waits. Fix: add a thread.', do: () => { }, wait: 2200 },
          { say: 'pthread_create: a second thread. It shares the same fd table.', do: ADDT },
          { say: 'The new thread accepts client 2 while main is still waiting on client 1.', do: P('S1', 'accept', { fd: 3 }), wait: 1500 },
          { say: 'Client 2 sends data. The new thread can serve it independently.', do: P('C2', 'send', { fd: 3, text: 'hi from 2' }) },
          { say: '', do: P('S1', 'recv', { fd: 5, n: 64 }) }
        ])
      },
      {
        name: 'Chat room: thread per client + broadcast', desc: 'The shape of Assignment 11: one worker thread per client, relaying messages.',
        steps: () => [].concat(serverSetup, [
          { say: 'Two clients connect.', do: ADDC },
          { say: '', do: P('C1', 'socket') },
          { say: '', do: P('C1', 'connect', { fd: 3, port: 8080 }), wait: 600 },
          { say: '', do: P('C2', 'socket') },
          { say: '', do: P('C2', 'connect', { fd: 3, port: 8080 }), wait: 800 },
          { say: 'Main thread accepts client 1 (fd 4)...', do: P('S0', 'accept', { fd: 3 }) },
          { say: '...and hands it to a worker thread.', do: ADDT },
          { say: 'Worker 1 waits for data from client 1.', do: P('S1', 'recv', { fd: 4, n: 64 }) },
          { say: 'Main accepts client 2 (fd 5)...', do: P('S0', 'accept', { fd: 3 }) },
          { say: '...and starts worker 2.', do: ADDT },
          { say: 'Worker 2 waits for client 2.', do: P('S2', 'recv', { fd: 5, n: 64 }) },
          { say: 'Client 1 says hi to the room.', do: P('C1', 'send', { fd: 3, text: 'hi all' }), wait: 1500 },
          { say: 'Worker 1 woke up with the message and relays it to client 2 through fd 5. The client list is shared, so it needs a mutex (see the Threads tab).', do: P('S1', 'send', { fd: 5, text: 'hi all' }) },
          { say: 'Client 2 receives the broadcast.', do: P('C2', 'recv', { fd: 3, n: 64 }) }
        ])
      },
      {
        name: 'Errors: wrong order and no server', desc: 'The mistakes that show up in every networking assignment.',
        steps: () => [
          { say: 'connect() before any server exists.', do: P('C1', 'socket') },
          { say: 'ECONNREFUSED: nobody listens on 8080.', do: P('C1', 'connect', { fd: 3, port: 8080 }), wait: 1500 },
          { say: 'Server: listen() without bind().', do: P('S0', 'socket') },
          { say: 'EINVAL: the socket has no port yet.', do: P('S0', 'listen', { fd: 3, backlog: 5 }) },
          { say: 'Now bind properly.', do: P('S0', 'bind', { fd: 3, port: 8080 }) },
          { say: 'accept() on a socket that is not listening.', do: P('S0', 'accept', { fd: 3 }) },
          { say: 'A second socket tries the same port: EADDRINUSE.', do: P('S0', 'socket') },
          { say: '', do: P('S0', 'bind', { fd: 4, port: 8080 }) },
          { say: 'send() on a socket that is not connected: ENOTCONN.', do: P('C1', 'send', { fd: 3, text: 'hi' }) }
        ]
      }
    ];

    function skeleton() {
      const out = ['#include <sys/socket.h>', '#include <netinet/in.h>', '#include <unistd.h>', '#include <pthread.h>', '', '// struct sockaddr_in addr = {.sin_family = AF_INET, .sin_port = htons(PORT), .sin_addr.s_addr = INADDR_ANY};', ''];
      procs.forEach(p => {
        out.push('// ===== ' + p.name + ' (separate process' + (p.kind === 'server' ? ', threads share the fd table' : '') + ') =====');
        p.actors.forEach(a => {
          out.push('// --- thread ' + a.name + ' ---');
          code.filter(l => l.ac === a).forEach(l => out.push(lineText(l)));
          out.push('');
        });
      });
      return out.join('\n');
    }

    // ── Type code (C-lite) ──
    const SAMPLES = [
      { name: 'Echo: server + one client', code: `// server
int s = socket(AF_INET, SOCK_STREAM, 0);
bind(s, 8080);
listen(s, 5);
int c = accept(s, NULL, NULL);
recv(c, 64);
send(c, "echo!");
close(c);

// client 1
int fd = socket(AF_INET, SOCK_STREAM, 0);
connect(fd, 8080);
send(fd, "hello");
recv(fd, 64);
close(fd);
` },
      { name: 'Thread per client', code: `// server
int s = socket(AF_INET, SOCK_STREAM, 0);
bind(s, 8080);
listen(s, 5);
int c1 = accept(s);
pthread_create(&t1, NULL, worker, NULL);
int c2 = accept(s);
pthread_create(&t2, NULL, worker, NULL);

// thread T1
recv(c1, 64);
send(c1, "ack 1");

// thread T2
recv(c2, 64);
send(c2, "ack 2");

// client 1
int a = socket(AF_INET, SOCK_STREAM, 0);
connect(a, 8080);
send(a, "hi from 1");
recv(a, 64);

// client 2
int b = socket(AF_INET, SOCK_STREAM, 0);
connect(b, 8080);
send(b, "hi from 2");
recv(b, 64);
` },
      { name: 'Bug: one thread, two clients', code: `// server
int s = socket(AF_INET, SOCK_STREAM, 0);
bind(s, 8080);
listen(s, 5);
int c1 = accept(s);
recv(c1, 64);        // client 1 never sends: stuck here
int c2 = accept(s);  // never reached

// client 1
int a = socket(AF_INET, SOCK_STREAM, 0);
connect(a, 8080);

// client 2
int b = socket(AF_INET, SOCK_STREAM, 0);
connect(b, 8080);
send(b, "hello?");
` },
      { name: 'Mistakes: wrong order', code: `// client 1
int fd = socket(AF_INET, SOCK_STREAM, 0);
connect(fd, 8080);   // no server yet

// server
int s = socket(AF_INET, SOCK_STREAM, 0);
listen(s, 5);        // forgot bind
bind(s, 8080);
accept(s);           // bound, but not listening
int t = socket(AF_INET, SOCK_STREAM, 0);
bind(t, 8080);       // port already used
send(t, "x");        // not connected
` }
    ];
    const HELP = 'Start each block with <code>// server</code>, <code>// client 2</code> or <code>// thread T1</code> (who runs it). Blocks run top to bottom; when one blocks, the next runnable block continues. Supported: <code>socket bind listen accept connect send recv close pthread_create</code>, variables like <code>int c = accept(s);</code>, and simple <code>for (int i = 0; i < 3; i++) { ... }</code>. Not a real compiler: no pointers, structs or your own functions.';
    let pending = null, prog = null;
    function splitArgs(s) {
      const out = []; let cur = '', q = false, d = 0;
      for (const ch of s) {
        if (ch === '"') q = !q;
        if (!q) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && d === 0) { out.push(cur.trim()); cur = ''; continue; } }
        cur += ch;
      }
      if (cur.trim()) out.push(cur.trim());
      return out;
    }
    const FN = new Set(['socket', 'bind', 'listen', 'accept', 'connect', 'send', 'recv', 'close']);
    const IGN = /^(return\b|#include|int\s+main|void\s*\*?\s*\w+\s*\(|char\b|struct\b|pthread_join|printf|sleep|usleep|else\b)/;
    function parse(text) {
      const lines = text.split('\n'), errors = [], notes = [], secs = [], loops = []; let cur = null;
      const section = (kind, idx, n) => {
        let s = secs.find(x => x.kind === kind && x.idx === idx);
        if (!s) { s = { kind, idx, stmts: [], pc: 0, label: kind === 'server' ? 'S' : kind === 'client' ? 'C' + idx : 'T' + idx }; secs.push(s); }
        cur = s;
      };
      lines.forEach((raw, i) => {
        const n = i + 1;
        const h = raw.match(/^\s*\/\/\s*(server|client|thread)\b\s*[A-Za-z]*\s*(\d+)?/i);
        if (h) { const k = h[1].toLowerCase(); section(k, k === 'server' ? 0 : (+h[2] || 1), n); loops.length = 0; return; }
        const t = raw.replace(/\/\/.*$/, '').trim(); if (!t) return;
        const fm = t.match(/^for\s*\(.*?<\s*(\d+)\s*;.*\)\s*\{?\s*$/);
        if (fm) { loops.push({ count: +fm[1], start: cur ? cur.stmts.length : 0 }); return; }
        if (t === '}') { if (loops.length && cur) { const L = loops.pop(), body = cur.stmts.slice(L.start); for (let k = 1; k < L.count; k++) body.forEach(b => cur.stmts.push(Object.assign({}, b))); } return; }
        if (t === '{' || IGN.test(t)) return;
        const m = t.match(/^(?:(?:int|ssize_t|long)\s+)?(?:(\w+)\s*=\s*)?(\w+)\s*\((.*)\)\s*;?$/);
        if (!m) { notes.push('Line ' + n + ' ignored (not a function call): ' + t); return; }
        const fn = m[2];
        if (!cur) { errors.push({ line: n, msg: 'Start with a comment like "// server" or "// client 1" so I know who runs this line.' }); return; }
        if (fn === 'pthread_create') { cur.stmts.push({ n, fn: 'spawn', args: [], bind: null }); return; }
        if (!FN.has(fn)) { errors.push({ line: n, msg: '"' + fn + '" is not supported here. Supported: socket, bind, listen, accept, connect, send, recv, close, pthread_create.' }); return; }
        cur.stmts.push({ n, fn, args: splitArgs(m[3]), bind: m[1] || null });
      });
      if (!secs.length && !errors.length) errors.push({ line: 1, msg: 'Nothing to run. Start with "// server" and add some calls.' });
      return { errors, notes, secs };
    }
    function spawn(p, by) {
      if (p.actors.length >= 6) return null;
      const a = addActor(p, 'T' + p.actors.length);
      code.push({ ac: by || p.actors[0], name: 'thread', a: { k: p.actors.length - 1 }, res: undefined }); sel = a;
      return a;
    }
    function actorOf(sec) {
      if (sec.kind === 'server') return actors.find(a => a.id === 'S0');
      if (sec.kind === 'client') return actors.find(a => a.id === 'C' + sec.idx);
      return actors.find(a => a.id === 'S' + sec.idx);
    }
    const numIn = s => { const m = String(s == null ? '' : s).match(/\d+/); return m ? +m[0] : null; };
    function exec(sec, ac) {
      const st = sec.stmts[sec.pc++], vars = prog.vars[ac.proc.id] || (prog.vars[ac.proc.id] = {});
      if (st.fn === 'spawn') { spawn(ac.proc, ac); refresh(true); return; }
      const val = tok => tok == null ? undefined : /^-?\d+$/.test(tok) ? +tok : vars[tok];
      let fd = null;
      if (st.fn !== 'socket') {
        fd = val(st.args[0]);
        if (fd == null) { prog.errLines.add(st.n); ctx.msg('Line ' + st.n + ': <code>' + esc(st.args[0] || '?') + '</code> has no value yet. Assign it first, e.g. <code>int s = socket(...)</code> or <code>int c = accept(s)</code>.', 'err'); return; }
      }
      const a = { fd, port: numIn(st.args[1]) || 8080, backlog: numIn(st.args[1]) || 5, text: 'x', n: 64 };
      if (st.fn === 'send') { const m = String(st.args[1] || '').match(/^"(.*)"$/); a.text = m ? m[1].replace(/\\n/g, '\n') : (st.args[1] || 'x'); }
      if (st.fn === 'recv') a.n = /^\d+$/.test(st.args[1] || '') ? +st.args[1] : (numIn(st.args[2]) || 64);
      ac.selFd = fd; sel = ac;
      run(ac, st.fn, a, st.bind ? { proc: ac.proc.id, name: st.bind } : null, st.n);
    }
    function stepOnce() {
      if (!prog || prog.stopped) return 'done';
      for (const sec of prog.secs) {
        if (sec.pc >= sec.stmts.length) continue;
        const ac = actorOf(sec); if (!ac || ac.blocked) continue;
        exec(sec, ac); return 'ran';
      }
      if (inflight > 0) return 'wait';
      const left = prog.secs.filter(s => s.pc < s.stmts.length);
      if (actors.some(a => a.blocked)) return 'stuck';
      return left.length ? 'unspawned' : 'done';
    }
    function finish(r) {
      prog.done = true;
      if (r === 'stuck') ctx.msg('<b>Stuck</b>: ' + actors.filter(a => a.blocked).map(a => esc(aName(a)) + ' is stuck in ' + a.blocked.name + '()').join(', ') + '. Nobody can make progress.', 'err');
      else if (r === 'unspawned') ctx.msg('Some <code>// thread</code> blocks never ran because no <code>pthread_create()</code> started them.', 'warn');
      else ctx.msg('Program finished. Edit the code and run again, or switch to <b>Build with buttons</b> to continue from this state.', 'ok');
      refresh(true);
    }
    function loop() {
      if (!prog || prog.stopped || !prog.auto) return;
      if (inflight > 0) { prog.timer = setTimeout(loop, 150); return; }
      const r = stepOnce();
      if (r === 'ran') prog.timer = setTimeout(loop, 750);
      else if (r === 'wait') prog.timer = setTimeout(loop, 150);
      else finish(r);
    }
    const codeApi = {
      samples: SAMPLES, help: HELP,
      compile(text) { const r = parse(text); pending = r.errors.length ? null : r; return { errors: r.errors, notes: r.notes }; },
      start(auto) {
        codeApi.stop(); reset();
        const maxC = Math.max(1, ...pending.secs.filter(s => s.kind === 'client').map(s => s.idx));
        while (nClient < maxC && procs.length < 6) addProc('client');
        const hasSpawn = pending.secs.some(s => s.stmts.some(x => x.fn === 'spawn'));
        if (!hasSpawn) pending.secs.filter(s => s.kind === 'thread').forEach(s => { while (procs[0].actors.length <= s.idx) spawn(procs[0]); });
        sel = actors[0]; refresh(true);
        prog = { secs: pending.secs, vars: {}, notes: {}, errLines: new Set(), auto: !!auto, stopped: false, timer: null };
        if (auto) loop();
      },
      step() { if (!prog || prog.stopped || prog.done) return; const r = stepOnce(); if (r === 'stuck' || r === 'done' || r === 'unspawned') finish(r); },
      stop() { if (prog) { prog.stopped = true; if (prog.timer) clearTimeout(prog.timer); } },
      marks() {
        if (!prog) return [];
        const out = [];
        prog.secs.forEach(sec => {
          const ac = actorOf(sec), bl = !!(ac && ac.blocked);
          const st = bl ? sec.stmts[sec.pc - 1] : sec.stmts[sec.pc];
          if (st) out.push({ line: st.n, color: ACOL[(ac ? ac.cidx : 0) % 8], label: sec.label, blocked: bl });
        });
        return out;
      },
      errorLines() { return prog ? [...prog.errLines] : []; },
      notes() { return prog ? Object.keys(prog.notes).map(k => ({ line: +k, text: prog.notes[k] })) : []; }
    };

    const views = () => procs.map(p => ({ label: p.name, x: p.x, z: p.z, zoom: 0.55 }));
    const inst = { alive: true, views, codeApi, presets, reset, busy: () => inflight > 0, skeleton, dispose() { inst.alive = false; } };
    return inst;
  }
});
