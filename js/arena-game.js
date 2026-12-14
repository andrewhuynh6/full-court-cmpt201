// FULL COURT — the court, the hoops and a game that plays itself on it.
// The whole game is worked out from the time alone, so it needs no state and can be paused anywhere.

const ArenaGame = (() => {
  const RIM_X = 12.43, RIM_Y = 3.05, LENGTH = 8;   // rim spot, and seconds per possession

  // ── Floor ────────────────────────────────────────────────────────
  // 28 x 15 court with a run-off, painted at 64 points per metre.
  // `pro` is the signature floor you can buy: parquet squares, deep red lanes and gold trim.
  const floorTexture = pro => ArenaKit.once(pro ? 'floor pro' : 'floor', () => ArenaKit.texture(2048, 1216, (ctx, W, H) => {
    const S = 64, X = x => (x + 16) * S, Z = z => (z + 9.5) * S;
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let y = 0; y < H; y += 11) {                 // maple boards
      for (let x = -rnd() * 160; x < W;) {
        const len = 70 + rnd() * 170, tone = rnd();
        ctx.fillStyle = `rgb(${196 + tone * 34}, ${140 + tone * 30}, ${82 + tone * 24})`;
        ctx.fillRect(x, y, len, 11);
        ctx.strokeStyle = `rgba(110, 64, 28, ${0.12 + rnd() * 0.16})`;
        ctx.lineWidth = 1;
        for (let i = 0; i < 3; i++) {
          const gy = y + 2 + rnd() * 7;
          ctx.beginPath(); ctx.moveTo(x, gy); ctx.bezierCurveTo(x + len * 0.3, gy + rnd() * 3 - 1.5, x + len * 0.7, gy + rnd() * 3 - 1.5, x + len, gy); ctx.stroke();
        }
        ctx.fillStyle = 'rgba(70, 38, 15, .35)'; ctx.fillRect(x, y, 1, 11);
        x += len;
      }
    }
    if (pro) for (let col = 0, px = 0; px < W; col++, px += 96) for (let row = 0, py = 0; py < H; row++, py += 96) {
      const across = (col + row) % 2, base = rnd();
      for (let i = 0; i < 8; i++) {
        const tone = base * 0.6 + rnd() * 0.4;
        ctx.fillStyle = `rgb(${178 + tone * 62}, ${116 + tone * 58}, ${60 + tone * 40})`;
        if (across) ctx.fillRect(px, py + i * 12, 96, 12); else ctx.fillRect(px + i * 12, py, 12, 96);
        ctx.fillStyle = 'rgba(70, 38, 15, .28)';
        if (across) ctx.fillRect(px, py + i * 12, 96, 1); else ctx.fillRect(px + i * 12, py, 1, 96);
      }
    }
    ctx.fillStyle = pro ? 'rgba(8, 8, 12, .95)' : 'rgba(15, 23, 62, .9)';           // run-off around the court
    ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.rect(X(-14), Z(-7.5), 28 * S, 15 * S); ctx.fill('evenodd');

    const line = (w = 4) => { ctx.strokeStyle = '#fbf7ee'; ctx.lineWidth = w; };
    const circle = (x, z, r, a = 0, b = Math.PI * 2, ccw) => { ctx.beginPath(); ctx.arc(X(x), Z(z), r * S, a, b, ccw); };
    [-1, 1].forEach(s => {
      ctx.fillStyle = pro ? 'rgba(146, 16, 24, .93)' : 'rgba(178, 58, 22, .86)';       // painted lane
      const left = s < 0 ? X(-14) : X(14 - 5.8);
      ctx.fillRect(left, Z(-2.45), 5.8 * S, 4.9 * S);
      line(); ctx.strokeRect(left, Z(-2.45), 5.8 * S, 4.9 * S);
      circle(s * 8.2, 0, 1.8); ctx.stroke();
      ctx.beginPath();                                // three-point line
      const hoop = s * RIM_X, reach = Math.sqrt(7.24 ** 2 - 6.6 ** 2), edge = Math.asin(6.6 / 7.24);
      ctx.moveTo(X(s * 14), Z(-6.6)); ctx.lineTo(X(hoop - s * reach), Z(-6.6));
      ctx.arc(X(hoop), Z(0), 7.24 * S, s > 0 ? Math.PI + edge : -edge, s > 0 ? Math.PI - edge : edge, s > 0);
      ctx.lineTo(X(s * 14), Z(6.6)); ctx.stroke();
      circle(hoop, 0, 1.25, s > 0 ? Math.PI / 2 : -Math.PI / 2, s > 0 ? Math.PI * 1.5 : Math.PI / 2); ctx.stroke();
    });
    line(5);
    ctx.strokeRect(X(-14), Z(-7.5), 28 * S, 15 * S);
    ctx.beginPath(); ctx.moveTo(X(0), Z(-7.5)); ctx.lineTo(X(0), Z(7.5)); ctx.stroke();
    ctx.fillStyle = pro ? 'rgba(8, 8, 12, .95)' : 'rgba(15, 23, 62, .88)'; circle(0, 0, pro ? 2.6 : 1.85); ctx.fill(); ctx.stroke();
    if (pro) {                                                            // gold rings and corner stars
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 12; circle(0, 0, 2.45); ctx.stroke(); circle(0, 0, 1.95); ctx.lineWidth = 4; ctx.stroke();
      ctx.fillStyle = '#fbbf24'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = "bold 74px 'Bebas Neue', Impact, sans-serif";
      [[-11, -5.6], [11, -5.6], [-11, 5.6], [11, 5.6], [-3.6, 0], [3.6, 0]].forEach(([x, z]) => ctx.fillText('★', X(x), Z(z)));
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 10; ctx.strokeRect(X(-14) - 14, Z(-7.5) - 14, 28 * S + 28, 15 * S + 28);
    }
    ctx.strokeStyle = pro ? '#fbbf24' : '#fb923c'; ctx.lineWidth = 7;     // logo: a ball
    circle(0, -0.35, 0.85); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X(-0.85), Z(-0.35)); ctx.lineTo(X(0.85), Z(-0.35)); ctx.moveTo(X(0), Z(-1.2)); ctx.lineTo(X(0), Z(0.5)); ctx.stroke();
    circle(-1.25, -0.35, 0.95, -0.75, 0.75); ctx.stroke();
    circle(1.25, -0.35, 0.95, Math.PI - 0.75, Math.PI + 0.75); ctx.stroke();
    ctx.fillStyle = '#fbf7ee'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = "bold 62px 'Bebas Neue', Impact, sans-serif"; ctx.fillText('CMPT 201', X(0), Z(1.05));
    ctx.font = "bold 64px 'Bebas Neue', Impact, sans-serif";
    ctx.fillText('CMPT 201 ARENA', X(0), Z(8.5)); ctx.fillText('SIMON FRASER', X(0), Z(-8.5));
    [-1, 1].forEach(s => { ctx.save(); ctx.translate(X(s * 15), Z(0)); ctx.rotate(-s * Math.PI / 2); ctx.fillText('HOME COURT', 0, 0); ctx.restore(); });
  }));

  // `playing` holds the boards themselves, so a bought floor can be tapped.
  function floor(group, pro, playing = group) {
    const { mesh, G, once, std, lit } = ArenaKit;
    // Slightly see-through so the mirrored players under it read as reflections on a polished floor.
    const wood = once(pro ? 'wood pro' : 'wood', () => new THREE.MeshStandardMaterial({ map: floorTexture(pro), roughness: pro ? 0.16 : 0.24, metalness: 0, transparent: true, opacity: 0.84 }));
    const court = mesh(playing, new THREE.PlaneGeometry(32, 19), wood);
    court.rotation.x = -Math.PI / 2;
    court.receiveShadow = true;
    court.renderOrder = 1;
    mesh(group, new THREE.PlaneGeometry(32, 19), lit('#120c08'), 0, -3.4, 0).rotation.x = -Math.PI / 2;
    [[0, -24, 90, 29], [0, 24, 90, 29], [-30.5, 0, 29, 19], [30.5, 0, 29, 19]].forEach(([x, z, w, d]) =>
      mesh(group, G.box(w, 0.1, d), std('#151a26', 0.95), x, -0.06, z));
  }

  // ── Hoops ────────────────────────────────────────────────────────
  function hoop(group, s) {   // s: -1 left end, 1 right end
    const { mesh, G, std, lit, solid, bit, once, texture, color } = ArenaKit;
    const x = s * RIM_X, board = s * 12.82;
    solid(group, [
      bit(G.box(1.5, 0.5, 1.1), '#1d2a6b', [s * 15.5, 0.25, 0]),
      bit(G.box(0.3, 3.1, 0.35), '#1f2937', [s * 15.2, 1.8, 0], [0, 0, s * 0.16]),
      bit(G.box(2.2, 0.22, 0.22), '#1f2937', [s * 13.95, 3.32, 0]),
      bit(G.box(0.55, 1.7, 1.15), '#1d2a6b', [s * 15.1, 1.35, 0], [0, 0, s * 0.16]),
      bit(G.box(0.1, 0.12, 1.86), '#c2410c', [board, 2.88, 0]),
      bit(G.box(Math.abs(board - x) - 0.2, 0.06, 0.12), '#ea580c', [(board + x) / 2 + s * 0.1, RIM_Y, 0]),
      bit(G.box(0.18, 0.3, 0.5), '#111827', [board + s * 0.06, 4.2, 0]),
    ], true);
    const glass = once('glass', () => new THREE.MeshPhysicalMaterial({ color: color('#cfe8ff'), roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.22, side: THREE.DoubleSide }));
    mesh(group, G.box(0.04, 1.07, 1.83), glass, board, 3.45, 0);
    const edge = (h, d, y, z) => mesh(group, G.box(0.06, h, d), lit('#f8fafc'), board - s * 0.005, y, z);
    edge(0.05, 1.83, 3.985, 0); edge(0.05, 1.83, 2.915, 0); edge(1.07, 0.05, 3.45, -0.9); edge(1.07, 0.05, 3.45, 0.9);
    edge(0.04, 0.6, 3.51, 0); edge(0.04, 0.6, 3.09, 0); edge(0.45, 0.04, 3.3, -0.29); edge(0.45, 0.04, 3.3, 0.29);
    mesh(group, new THREE.TorusGeometry(0.23, 0.018, 8, 32), std('#ff5a0a', 0.35, 0.6), x, RIM_Y, 0, true).rotation.x = Math.PI / 2;

    const points = [], levels = [[0.225, 0], [0.19, -0.15], [0.155, -0.3], [0.15, -0.44]], N = 14;
    const at = (level, i) => new THREE.Vector3(levels[level][0] * Math.cos((i + level / 2) / N * Math.PI * 2), levels[level][1], levels[level][0] * Math.sin((i + level / 2) / N * Math.PI * 2));
    for (let l = 0; l < levels.length - 1; l++) for (let i = 0; i < N; i++) points.push(at(l, i), at(l + 1, i), at(l, i + 1), at(l + 1, i));
    const net = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points), once('net', () => new THREE.LineBasicMaterial({ color: '#ffffff' })));
    net.position.set(x, RIM_Y, 0);
    group.add(net);

    const clock = texture(128, 80, (ctx, W, H, value = 24) => {
      ctx.fillStyle = '#05070f'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#ff4d2e'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = "bold 64px 'Bebas Neue', Impact, sans-serif"; ctx.fillText(String(value), W / 2, H / 2 + 3);
    });
    const face = mesh(group, new THREE.PlaneGeometry(0.46, 0.28), new THREE.MeshBasicMaterial({ map: clock, toneMapped: false }), board - s * 0.04, 4.2, 0);
    face.rotation.y = -s * Math.PI / 2;
    return { net, clock };
  }

  // ── The game, as a function of time ──────────────────────────────
  const SPOTS = [[5.4, 0], [7.8, 5.1], [7.6, -5.1], [11.9, 6.3], [10.7, -2.6]];
  const hash = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = v => v * v * (3 - 2 * v);
  const mix = (a, b, k) => a + (b - a) * k;
  const odd = k => ((k % 2) + 2) % 2;
  const direction = k => odd(k) ? -1 : 1;           // which hoop is attacked

  function spot(team, i, k) {
    const dir = direction(k);
    const x = dir * (SPOTS[i][0] + (hash(k, i) - 0.5) * 1.6), z = dir * SPOTS[i][1] + (hash(i, k) - 0.5) * 1.6;
    if (team === odd(k)) return [x, z];
    return [mix(x, dir * RIM_X, 0.24), z * 0.76];   // defenders stand between their man and the hoop
  }
  function where(team, i, t) {
    const k = Math.floor(t / LENGTH), p = t - k * LENGTH;
    const from = spot(team, i, k - 1), to = spot(team, i, k), e = smooth(clamp(p / (2.5 + hash(i, team) * 0.8)));
    const drift = Math.sin(clamp((p - 2.8) / 1.5) * Math.PI / 2);
    return [mix(from[0], to[0], e) + Math.sin(t * 1.7 + i * 2 + team) * 0.3 * drift, mix(from[1], to[1], e) + Math.cos(t * 1.3 + i * 3 + team) * 0.3 * drift];
  }

  // Everything fixed about one possession.
  function play(k) {
    const wing = 1 + (hash(k, 11) < 0.5 ? 0 : 1), shooter = [0, 3, 4, 3 - wing][Math.floor(hash(k, 12) * 4)];
    const made = hash(k, 13) < 0.68, dir = direction(k);
    const from = spot(odd(k), shooter, k);
    const points = made ? (Math.hypot(dir * RIM_X - from[0], from[1]) > 7.1 ? 3 : 2) : 0;
    const landing = made ? [dir * (RIM_X - 0.1), 0.15] : [dir * (RIM_X - 1.4), (hash(k, 14) - 0.5) * 3.4];
    return { team: odd(k), dir, holders: [0, wing, shooter], made, points, landing };
  }

  const hands = (team, i, t) => { const [x, z] = where(team, i, t); return [x, 1.55, z]; };
  const arc = (a, b, k, peak) => [mix(a[0], b[0], k), mix(a[1], b[1], k) + peak * 4 * k * (1 - k), mix(a[2], b[2], k)];

  // Where the ball is, and who has it.
  function ballAt(t) {
    const k = Math.floor(t / LENGTH), p = t - k * LENGTH, now = play(k), [a, b, c] = now.holders, team = now.team;
    const dribbling = (i, from) => {
      const [x, z] = where(team, i, t), bounce = Math.abs(Math.sin((t - from) * 5.2));
      return { at: [x + now.dir * 0.42, 0.12 + (1 - bounce) * 0.88, z + 0.32 * now.dir], holder: i, bounce };
    };
    if (p < 1.2) {
      const last = play(k - 1), loose = [last.landing[0], 0.15, last.landing[1]];
      if (p < 0.35) return { at: loose };
      return { at: arc(loose, hands(team, a, k * LENGTH + 1.2), (p - 0.35) / 0.85, 1.6) };
    }
    if (p < 3.4) return dribbling(a, 1.2);
    if (p < 3.85) return { at: arc(hands(team, a, t), hands(team, b, t), (p - 3.4) / 0.45, 0.35), passer: a };
    if (p < 4.7) return dribbling(b, 3.85);
    if (p < 5.15 && c !== b) return { at: arc(hands(team, b, t), hands(team, c, t), (p - 4.7) / 0.45, 0.35), passer: b };
    if (p < 6.0) { const [x, z] = where(team, c, t); return { at: [x, 1.5 + smooth(clamp((p - 5.55) / 0.45)) * 0.95, z], holder: c, still: true }; }
    const from = where(team, c, k * LENGTH + 6), rim = [now.dir * RIM_X, RIM_Y + 0.12, 0];
    if (p < 7.05) return { at: arc([from[0], 2.45, from[1]], rim, (p - 6) / 1.05, 2.1) };
    const q = (p - 7.05) / 0.95;
    if (now.made) {
      if (q < 0.4) return { at: [rim[0], mix(rim[1], 2.4, q / 0.4), 0] };
      const fall = (q - 0.4) / 0.6;
      return { at: [mix(rim[0], now.landing[0], fall), mix(2.4, 0.15, fall * fall), mix(0, now.landing[1], fall)] };
    }
    return { at: arc(rim, [now.landing[0], 0.15, now.landing[1]], q, 1.1) };
  }

  // Score and clocks for the scoreboard. A game is 24 possessions.
  function board(t) {
    const k = Math.floor(t / LENGTH), p = t - k * LENGTH, start = Math.floor(k / 24) * 24, score = [0, 0];
    for (let n = start; n <= k; n++) {
      if (n === k && p < 7.05) break;
      const was = play(n);
      score[was.team] += was.points;
    }
    const done = ((k - start) * LENGTH + p) / (24 * LENGTH), left = Math.max(0, (1 - (done * 4 % 1)) * 720);
    return { score, quarter: Math.min(4, 1 + Math.floor(done * 4)), clock: `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`, shot: Math.max(0, Math.ceil(24 - p * 3.4)) };
  }

  // ── Players on the floor ─────────────────────────────────────────
  const KITS = [
    { shirt: '#f4f4f5', trim: '#c2410c', club: 'CMPT201', shoes: '#c2410c' },
    { shirt: '#1d3a8a', trim: '#fbbf24', club: 'VISITORS', shoes: '#111827' },
  ];

  // Adds the ten players, the ball and the referee. `roster` is your starting five.
  function create(group, roster, rival) {
    const { person, pose, basketball } = ArenaKit;
    const mirror = new THREE.Group();     // everything again, upside down under the floor
    mirror.scale.y = -1;
    group.add(mirror);
    const players = [0, 1].flatMap(team => [0, 1, 2, 3, 4].map(i => {
      const mine = team === 0 ? roster[i] : null;
      const man = person({
        ...KITS[team], club: team ? (rival || 'VISITORS').toUpperCase() : 'CMPT201',
        number: mine ? mine.num : [4, 11, 21, 33, 45][i],
        name: mine ? String(mine.name).split(' ').slice(1).join(' ').toUpperCase() : '',
        seed: team * 7 + i * 5 + 1, height: [0.96, 0.99, 1.02, 1.05, 1.1][i],
      });
      group.add(man.root);
      const twin = man.root.clone();      // shares the shapes; only its joints are copied each frame
      twin.traverse(o => { o.castShadow = o.receiveShadow = false; });
      mirror.add(twin);
      const joints = [], copies = [];
      man.root.traverse(o => joints.push(o));
      twin.traverse(o => copies.push(o));
      return { man, team, i, joints, copies };
    }));
    const ref = person({ shirt: '#d4d4d8', trim: '#111827', shorts: '#111827', pants: false, sleeves: true, shoes: '#111827', number: '', club: '| | |', seed: 3 });
    group.add(ref.root);
    const ball = basketball(group), ballTwin = ball.clone();
    ballTwin.castShadow = false;
    mirror.add(ballTwin);

    function update(t) {
      const k = Math.floor(t / LENGTH), p = t - k * LENGTH, now = play(k), state = ballAt(t), [bx, by, bz] = state.at;
      ball.position.set(bx, by, bz);
      ball.rotation.set(t * 6, t * 2, 0);
      ballTwin.position.copy(ball.position);
      players.forEach(({ man, team, i, joints, copies }) => {
        const [x, z] = where(team, i, t), [nx, nz] = where(team, i, t + 0.08), [px, pz] = where(team, i, t - 0.08);
        const vx = (nx - px) / 0.16, vz = (nz - pz) / 0.16, speed = Math.hypot(vx, vz), running = clamp((speed - 0.4) / 2.4);
        const toBall = Math.atan2(bx - x, bz - z) + (Math.hypot(bx - x, bz - z) < 0.6 ? Math.atan2(now.dir * RIM_X - x, -z) - Math.atan2(bx - x, bz - z) : 0);
        const travel = Math.atan2(vx, vz), turn = Math.atan2(Math.sin(travel - toBall), Math.cos(travel - toBall));
        man.root.position.set(x, 0, z);
        man.root.rotation.y = toBall + turn * clamp((speed - 1) / 2);
        const attacking = team === now.team, mine = state.holder === i && attacking;
        const shooting = attacking && i === now.holders[2] && p > 5.55 && p < 6.8;
        const rebound = p > 7.05 && p < 7.7 && Math.hypot(x - now.dir * RIM_X, z) < 4.5;
        const jump = shooting ? Math.sin(clamp((p - 5.75) / 0.8) * Math.PI) * 0.45 : rebound ? Math.sin((p - 7.05) / 0.65 * Math.PI) * 0.4 : 0;
        pose(man, {
          stride: running, phase: t * (7 + running * 4) + i * 1.7 + team,
          crouch: shooting || rebound ? 0.15 : (attacking ? 0.3 : 0.85) * (1 - running),
          up: shooting ? clamp((p - 5.55) / 0.3) : rebound ? 0.9 : !attacking && Math.abs(p - 6.1) < 0.4 && i === now.holders[2] ? 0.9 : 0,
          reach: state.passer === i && attacking ? 1 : mine && state.still && !shooting ? 0.65 : 0,
          wide: !attacking ? (1 - running) * 0.75 : 0,
          dribble: mine && !state.still ? state.bounce : null,
          lift: jump,
        });
        for (let n = 0; n < joints.length; n++) { copies[n].position.copy(joints[n].position); copies[n].quaternion.copy(joints[n].quaternion); }
      });
      const rx = bx * 0.7 + 2.5, speed = Math.abs(where(0, 0, t + 0.1)[0] - where(0, 0, t - 0.1)[0]) / 0.2;
      ref.root.position.set(rx, 0, -6.7);
      ref.root.rotation.y = Math.atan2(bx - rx, bz + 6.7);
      pose(ref, { stride: clamp((speed - 0.8) / 3), phase: t * 9 });
      return { now, p, state };
    }
    return { update };
  }

  return { floor, hoop, create, board, ballAt, play, hash, LENGTH, RIM_X, RIM_Y };
})();
