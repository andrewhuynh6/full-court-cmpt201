// ── Visualize 3D: Security & crypto (hash, signature, encryption, tampering, replay) ──
// Toy parameters so every number is checkable by hand. Real systems use SHA-256 and 2048+ bit RSA.
Lab.register({
  id: 'crypto', title: 'Security', icon: 'shield-check',
  make(ctx) {
    const W = ctx.world, esc = ctx.esc;
    // Alice signs with (N_A, D_A) and everyone verifies with (N_A, E_A). Bob decrypts with (N_B, D_B).
    const NA = 4331, EA = 11, DA = 2291, NB = 3233, EB = 17, DB = 2753, WINDOW = 5;
    const mpow = (b, e, m) => { let r = 1; b %= m; while (e > 0) { if (e & 1) r = r * b % m; b = b * b % m; e >>= 1; } return r; };
    const fnv = s => { let h = 0x811c9dc5; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; };
    const hex = h => h.toString(16).padStart(8, '0');
    const num = h => parseInt(h.slice(1), 16);
    let alice, bob, mallory, clock, last, seen, lines, inflight, resultLbl, malLbl, sig;
    const form = { msg: 'Pay Bob $10', sign: true, enc: false, mal: 'none' };

    // ── scene ──
    function keyModel(color) {
      const g = new THREE.Group();
      const head = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.09, 10, 20), W.mat(color, { metalness: 0.6, roughness: 0.3 })); head.position.set(-0.45, 0, 0); g.add(head);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.0, 10), W.mat(color, { metalness: 0.6, roughness: 0.3 })); shaft.rotation.z = Math.PI / 2; shaft.position.set(0.2, 0, 0); g.add(shaft);
      [0.35, 0.58].forEach(x => { const t = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, 0.1), W.mat(color, { metalness: 0.6 })); t.position.set(x, -0.16, 0); g.add(t); });
      W.root.add(g);
      W.frames.push((dt, now) => { g.rotation.y = now / 900; });
      return g;
    }
    function reset() {
      W.clear(); W.makeGrid(); W.view(Math.PI / 4, 0.95, 15, 0, 0, 0.5);
      clock = 100; last = null; seen = 0; lines = []; inflight = 0; sig = '';
      ctx.seq.lanes(['Alice', 'Mallory', 'Bob']); ctx.seq.clear();
      [['Alice', -7.2, 0xf472b6, 1], ['Bob', 7.2, 0x38bdf8, -1]].forEach(([n, x, col, dir]) => {
        W.rbox(5, 0.3, 4.2, 0x3b4557, x, 0.15, -0.5, 0.12);
        const pc = W.laptop(); pc.position.set(x, 0.3, -1.5);
        const w = W.worker(col); w.position.set(x - dir * 2.9, 0, 0.5);
        W.label(n, { pos: [x - dir * 2.9, 3, 0.5], scale: 0.7 });
        if (n === 'Alice') alice = { pc, w, x };
        else bob = { pc, w, x };
      });
      W.router().position.set(0, 0, 0);
      W.label('the network (untrusted)', { pos: [0, 3.2, 1.4], scale: 0.6 });
      mallory = W.worker(0x7f1d1d); mallory.position.set(0, 0, -2.2);
      W.setWorker(mallory, 0x7f1d1d, 'idle', 0x111827);
      W.label('Mallory (attacker)', { pos: [0, 3, -2.2], scale: 0.62 });
      malLbl = W.label('sees nothing yet', { pos: [0, 4.0, -2.2], scale: 0.55 });
      resultLbl = W.label('', { pos: [4.6, 6.2, -1.5], scale: 0.9 });
      resultLbl.visible = false;
      // key rings
      [[-7.2, 0xfbbf24, 'Alice private key (secret)', -1], [-7.2, 0xcbd5e1, 'Bob public key', 1], [7.2, 0xfbbf24, 'Bob private key (secret)', -1], [7.2, 0xcbd5e1, 'Alice public key', 1]].forEach(([x, c, t, k], i) => {
        const key = keyModel(c); key.position.set(x + k * 1.3, 4.2 + (i % 2 ? 0.1 : 0.7), -1.2);
        W.label(t, { pos: [x + k * 1.3, 4.2 + (i % 2 ? 0.1 : 0.7) + 0.8, -1.2], scale: 0.5 });
      });
      renderAll();
    }

    // ── protocol ──
    const tamper = m => /\d+/.test(m) ? m.replace(/\d+/, d => d + '00') : m + '!';
    function digestOf(m, ts) { return fnv(m + '|' + ts) % NA; }
    function step(ok, text) { lines.push({ ok, text }); }
    function send(replay) {
      if (inflight) return;
      lines = [];
      let p;
      if (replay) {
        if (!last) { ctx.msg('Send a message first, so Mallory has something to replay.', 'info'); return; }
        p = JSON.parse(JSON.stringify(last)); step('info', 'Mallory re-sends the exact packet she recorded earlier (ts=' + p.ts + ').');
      } else {
        const msg = form.msg || ' ';
        p = { msg, ts: clock };
        step('info', 'Alice writes "' + msg + '" with timestamp ' + clock + '.');
        if (form.sign) { p.digest = digestOf(msg, clock); p.sig = mpow(p.digest, DA, NA); step('ok', 'hash(msg|ts) = ' + hex(fnv(msg + '|' + clock)) + '  (reduced mod ' + NA + ' = ' + p.digest + ')'); step('ok', 'signature = ' + p.digest + '^d mod ' + NA + ' = ' + p.sig + '   (needs Alice\'s PRIVATE key)'); }
        if (form.enc) { p.ct = [...msg].map(c => mpow(c.charCodeAt(0) % 256, EB, NB)); step('ok', 'ciphertext = each byte^' + EB + ' mod ' + NB + ' = ' + p.ct.slice(0, 5).join(' ') + (p.ct.length > 5 ? ' ...' : '') + '   (uses Bob\'s PUBLIC key)'); delete p.msg; }
        last = JSON.parse(JSON.stringify(p));
      }
      clock += 1;
      const sq = (f, t, text, kind, x) => ctx.seq.add({ from: f, to: t, text, kind: kind || 'call', focus: { x: x || 0, z: 0 } });
      if (!replay) { if (form.sign) sq('Alice', 'Alice', 'hash + sign (private key)', 'call', -7.2); if (form.enc) sq('Alice', 'Alice', 'encrypt (Bob public key)', 'call', -7.2); }
      const A = { x: alice.x, y: 2.2, z: 0.2 }, M = { x: 0, y: 2.4, z: -1.6 }, B = { x: bob.x, y: 2.2, z: 0.2 };
      const mid = { x: 0, y: 3.3, z: 0.8 };
      const col = p.ct ? 0xa855f7 : p.sig ? 0x22c55e : 0x94a3b8;
      const show = q => q.ct ? 'ciphertext ' + q.ct.slice(0, 3).join(' ') + '..' : '"' + q.msg + '"';
      inflight++; W.setWorker(alice.w, 0xf472b6, 'busy'); W.focusAt(-7.2, 0, 0);
      sq('Alice', 'Mallory', show(p), 'pkt', -3);
      W.fly([A, mid, M], col, show(p), () => {
        W.setWorker(alice.w, 0xf472b6, 'idle');
        // Mallory
        const seenTxt = p.ct ? 'only numbers: ' + p.ct.slice(0, 4).join(' ') + '..' : 'reads: "' + p.msg + '"';
        malLbl.setText('Mallory ' + seenTxt, p.ct ? '#e9d5ff' : '#fecaca', 'rgba(60,20,20,.9)');
        step(p.ct ? 'ok' : 'warn', p.ct ? 'Mallory sees only ciphertext numbers: confidentiality holds.' : 'Mallory can READ the whole message. Nothing here is secret.');
        if (!replay && form.mal === 'edit') {
          W.setWorker(mallory, 0x7f1d1d, 'busy', 0x111827);
          if (p.ct) { p.ct[0] = (p.ct[0] + 1) % NB; step('warn', 'Mallory flips one ciphertext number.'); } else { const old = p.msg; p.msg = tamper(p.msg); step('warn', 'Mallory edits the message: "' + old + '" -> "' + p.msg + '".'); }
        } else if (!replay && form.mal === 'forge') {
          W.setWorker(mallory, 0x7f1d1d, 'busy', 0x111827);
          const fm = tamper(form.msg || ' '); p.msg = fm; delete p.ct; p.ts = p.ts;
          const dMal = 1103; p.sig = mpow(digestOf(fm, p.ts), dMal, NA);
          step('warn', 'Mallory writes her own message "' + fm + '", hashes it, and signs with HER key (she does not have Alice\'s).');
        }
        sq('Mallory', 'Mallory', form.mal === 'edit' && !replay ? 'edits the message' : form.mal === 'forge' && !replay ? 'forges own message + sig' : replay ? 'replays old packet' : (p.ct ? 'sees only numbers' : 'reads the message'), form.mal !== 'none' || replay ? 'block' : 'call', 0);
        sq('Mallory', 'Bob', show(p), 'pkt', 3);
        setTimeout(() => W.setWorker(mallory, 0x7f1d1d, 'idle', 0x111827), 900);
        W.fly([M, mid, B], col, show(p), () => { inflight--; verify(p, replay); }, 15);
      }, 15);
      renderAll();
    }
    function verify(p, replay) {
      W.setWorker(bob.w, 0x38bdf8, 'busy');
      let msg = p.msg, okAll = true, why = '';
      if (p.ct) { msg = String.fromCharCode(...p.ct.map(x => mpow(x, DB, NB))); step('info', 'Bob decrypts with his PRIVATE key: "' + msg.replace(/[^\x20-\x7e]/g, '?') + '"'); }
      if (p.sig == null) { step('warn', 'No signature: Bob cannot tell who sent this or whether it changed. He has to accept or reject blindly.'); }
      else {
        const h = digestOf(msg, p.ts), back = mpow(p.sig, EA, NA);
        step('info', 'Bob hashes what he received: hash(msg|ts) mod ' + NA + ' = ' + h);
        step('info', 'Bob opens the signature with Alice\'s PUBLIC key: sig^e mod ' + NA + ' = ' + back);
        if (h !== back) { okAll = false; why = 'the hash and the signature disagree: the message was changed, or the signer is not Alice'; step('bad', 'MISMATCH (' + h + ' != ' + back + '): ' + why + '.'); }
        else step('ok', 'Match: the message is unchanged and was signed by the owner of Alice\'s private key.');
        if (okAll) {
          if (clock - p.ts > WINDOW + 1) { okAll = false; why = 'expired: older than the ' + WINDOW + ' minute validity window'; step('bad', 'Expired: sent ' + (clock - 1 - p.ts) + ' min ago, but the validity window is ' + WINDOW + ' min.'); }
          else if (p.ts <= seen) { okAll = false; why = 'replay: this timestamp (' + p.ts + ') was already accepted'; step('bad', 'Replay detected: ts ' + p.ts + ' <= last accepted ts ' + seen + '.'); }
          else { seen = p.ts; step('ok', 'Timestamp is fresh (inside the ' + WINDOW + ' minute window) and new.'); }
        }
      }
      const edited = !replay && (form.mal === 'edit') && p.sig == null;
      resultLbl.visible = true; W.focusAt(7.2, 0, 0);
      ctx.seq.add({ from: 'Bob', to: 'Bob', text: okAll ? (p.sig == null ? 'accepts (unverified)' : 'verify ✓ accepted') : 'verify ✗ rejected', kind: okAll ? (p.sig == null ? 'block' : 'ret') : 'err', focus: { x: 7.2, z: 0 } });
      if (!okAll) { resultLbl.setText('REJECTED: ' + why.split(':')[0], '#fecaca', 'rgba(127,29,29,.95)'); ctx.msg('Bob <b>rejected</b> the packet: ' + why + '.', 'ok'); }
      else if (p.sig == null) { resultLbl.setText('ACCEPTED (unverified)', '#fde68a', 'rgba(120,80,0,.95)'); ctx.msg('Bob accepted "' + esc(msg) + '"' + (edited ? ', <b>including Mallory\'s edit</b>' : '') + '. Without a signature there is no integrity or authenticity.', 'err'); }
      else { resultLbl.setText('VALID: "' + msg + '"', '#bbf7d0', 'rgba(20,83,45,.95)'); ctx.msg('Bob accepted a message that is intact, authentic and fresh.', 'ok'); }
      setTimeout(() => W.setWorker(bob.w, 0x38bdf8, 'idle'), 900);
      renderAll();
    }
    function waitMin(n) { clock += n; step('info', 'Time passes: the clock is now ' + clock + '.'); ctx.msg('Waited ' + n + ' minutes. Bob\'s clock is ' + clock + '.', 'info'); renderAll(); }

    // ── UI ──
    function renderCode() {
      const L = [];
      L.push('// Alice');
      if (form.sign) L.push('digest = sha256(msg || ts);', 'sig    = rsa_sign(digest, alice_private);');
      if (form.enc) L.push('ct     = rsa_encrypt(msg, bob_public);');
      L.push('send(sock, packet);', '', '// Bob');
      if (form.enc) L.push('msg = rsa_decrypt(ct, bob_private);');
      if (form.sign) L.push('ok = (sha256(msg || ts) == rsa_verify(sig, alice_public));', 'if (!ok)             reject();', 'if (ts <= last_ts)   reject();   // replay', 'if (now - ts > 300)  reject();   // validity window');
      else L.push('accept(msg);   // nothing proves who sent it');
      return L;
    }
    function renderAll() {
      ctx.setCode(renderCode().map(l => '<div class="lc"><code>' + esc(l) + '</code></div>').join(''));
      ctx.hud('<div class="lchips"><span class="lchip"><i style="background:#22c55e"></i>signed</span><span class="lchip"><i style="background:#a855f7"></i>encrypted</span><span class="lchip"><i style="background:#94a3b8"></i>plain</span><span class="lchip">clock ' + clock + ' min</span></div>');
      if (sig !== 'built') { buildUI(); sig = 'built'; }
      const box = document.getElementById('cLog'); if (box) box.innerHTML = lines.length ? lines.map(l => '<div class="lab-m ' + (l.ok === 'ok' ? 'ok' : l.ok === 'bad' ? 'err' : l.ok === 'warn' ? 'warn' : '') + '">' + l.text.replace(/</g, '&lt;') + '</div>').join('') : '<div class="lab-empty">Press Send to see every step.</div>';
      const pv = document.getElementById('cPrev');
      if (pv) { const m = form.msg || ' ', alt = m.slice(0, -1) + String.fromCharCode(m.charCodeAt(m.length - 1) ^ 1); pv.innerHTML = 'hash("' + esc(m) + '") = <b>' + hex(fnv(m)) + '</b><br>change 1 letter &rarr; <b>' + hex(fnv(alt)) + '</b>'; }
    }
    function buildUI() {
      const ck = (k, t) => '<label class="lab-inline"><input type="checkbox" data-f="' + k + '"' + (form[k] ? ' checked' : '') + '> ' + t + '</label>';
      ctx.build.innerHTML =
        '<div class="lab-sec-title">Build</div>' +
        '<div class="lab-sub">1. Alice\'s message</div><div class="lab-row"><input class="lab-input" style="flex:1" data-f="msg" value="' + esc(form.msg) + '"></div>' +
        '<div class="lab-desc" id="cPrev"></div>' +
        '<div class="lab-sub">2. What does Alice add?</div><div class="lab-row">' + ck('sign', 'Signature (integrity + authenticity)') + ck('enc', 'Encrypt for Bob (confidentiality)') + '</div>' +
        '<div class="lab-sub">3. What does Mallory do?</div><div class="lab-row"><select class="lab-input" data-f="mal">' +
        [['none', 'nothing (just watches)'], ['edit', 'edits the message in transit'], ['forge', 'forges her own message + signature']].map(([v, t]) => '<option value="' + v + '"' + (form.mal === v ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></div>' +
        '<div class="lab-row"><button class="btn btn-primary btn-sm" data-act="send">Send</button><button class="btn btn-secondary btn-sm" data-act="replay">Mallory replays the old packet</button><button class="btn btn-secondary btn-sm" data-act="wait">Wait 10 min</button></div>' +
        '<div class="lab-sub">What happened</div><div id="cLog"></div>';
    }
    ctx.build.addEventListener('click', e => {
      if (!inst.alive) return;
      const b = e.target.closest('button[data-act]'); if (!b) return;
      if (b.dataset.act === 'send') { resultLbl.visible = false; send(false); }
      else if (b.dataset.act === 'replay') { resultLbl.visible = false; send(true); }
      else if (b.dataset.act === 'wait') waitMin(10);
    });
    ctx.build.addEventListener('input', e => { const f = e.target.dataset.f; if (!f) return; form[f] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; if (f === 'msg') { const pv = document.getElementById('cPrev'); if (pv) renderAll(); } else renderAll(); });
    ctx.build.addEventListener('change', e => { const f = e.target.dataset.f; if (f === 'mal' || f === 'sign' || f === 'enc') { form[f] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; renderAll(); } });

    // ── presets ──
    const set = o => () => { Object.assign(form, o); sig = ''; renderAll(); };
    const go = () => { resultLbl.visible = false; send(false); };
    const presets = [
      {
        name: 'No protection: Mallory edits the message', desc: 'Plain text over an untrusted network. Then add a signature.',
        steps: () => [
          { say: 'Alice sends "Pay Bob $10" with no signature. Mallory sits on the network path.', do: set({ msg: 'Pay Bob $10', sign: false, enc: false, mal: 'edit' }), wait: 1500 },
          { say: 'Mallory edits it in transit: $10 becomes $1000.', do: go, wait: 800 },
          { say: 'Bob accepts the edited message. Nothing told him it changed.', do: () => { }, wait: 3800 },
          { say: 'Same attack, but now Alice SIGNS the message.', do: set({ sign: true }), wait: 1200 },
          { say: '', do: go, wait: 800 },
          { say: 'Bob\'s hash no longer matches the signature: REJECTED. The signature protects integrity.', do: () => { } }
        ]
      },
      {
        name: 'Forgery: Mallory signs with her own key', desc: 'She can hash and sign a new message, but not as Alice.',
        steps: () => [
          { say: 'Alice\'s messages are signed. Mallory writes her own message and signs it with HER private key.', do: set({ msg: 'Pay Bob $10', sign: true, enc: false, mal: 'forge' }), wait: 1500 },
          { say: '', do: go, wait: 800 },
          { say: 'Bob checks the signature with ALICE\'s public key: it does not match. A signature proves who signed (authenticity), because only Alice holds her private key.', do: () => { } }
        ]
      },
      {
        name: 'Confidentiality: encrypt for Bob', desc: 'With encryption, Mallory only sees numbers.',
        steps: () => [
          { say: 'Plain signed message first: Mallory can read it.', do: set({ msg: 'PIN is 4821', sign: true, enc: false, mal: 'none' }), wait: 1400 },
          { say: '', do: go, wait: 800 },
          { say: 'Now Alice also encrypts with Bob\'s PUBLIC key. Only Bob\'s private key can decrypt.', do: set({ enc: true }), wait: 5000 },
          { say: '', do: go, wait: 800 },
          { say: 'Mallory sees only numbers. Bob decrypts and verifies. That is confidentiality + integrity + authenticity: the CIA triad.', do: () => { } }
        ]
      },
      {
        name: 'Replay attack and the validity window', desc: 'A valid signed packet can still be misused later.',
        steps: () => [
          { say: 'Alice sends a valid signed packet. Bob accepts.', do: set({ msg: 'Open door 7', sign: true, enc: false, mal: 'none' }), wait: 1400 },
          { say: '', do: go, wait: 800 },
          { say: 'Mallory recorded it and sends the exact same packet again.', do: () => { }, wait: 4200 },
          { say: '', do: () => { resultLbl.visible = false; send(true); }, wait: 800 },
          { say: 'The signature is still valid, but Bob remembers this timestamp: replay REJECTED.', do: () => { }, wait: 4200 },
          { say: 'Ten minutes later Bob has forgotten nothing, but old packets also expire: the validity window.', do: () => waitMin(10) },
          { say: '', do: () => { resultLbl.visible = false; send(true); } }
        ]
      }
    ];

    function skeleton() { return '// Pseudo-C: the protocol you built (toy RSA, n=' + NA + '; real systems use SHA-256 + 2048-bit RSA)\n' + renderCode().join('\n'); }
    const views = () => [{ label: 'Alice', x: -7.2, z: 0, zoom: 0.55 }, { label: 'Mallory', x: 0, z: -1, zoom: 0.55 }, { label: 'Bob', x: 7.2, z: 0, zoom: 0.55 }];
    const inst = { alive: true, views, presets, reset, busy: () => inflight > 0, skeleton, dispose() { inst.alive = false; } };
    return inst;
  }
});
