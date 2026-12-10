// CMPT201 LAB — Question generators and the "ask something new" picker.
// A generated question has the id "gen:<name>:<seed>", so the same numbers come back after a reload.

function seededRandom(seed) {          // mulberry32
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
  const pick = list => list[int(0, list.length - 1)];
  const shuffle = list => {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) { const j = int(0, i); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  };
  return { int, pick, shuffle };
}

// Correct answer first, then the first three different wrong ones.
function choices(right, wrong) {
  const out = [String(right)];
  for (const w of wrong.map(String)) if (out.length < 4 && !out.includes(w)) out.push(w);
  for (let d = 1; out.length < 4; d++) {                 // top up numbers that happened to collide
    const w = String(typeof right === 'number' ? right + d + 2 : right + ' ' + d);
    if (!out.includes(w)) out.push(w);
  }
  return out;
}
const near = n => [n + 1, n - 1, n + 2, n - 2, n * 2, n + 4].filter(x => x >= 0);

// ── Scheduling and paging simulators ───────────────────────────────
// jobs: [{ at, run }] in arrival order. Returns the total waiting time.
function totalWait(jobs, algo, quantum = 3) {
  const left = jobs.map(j => j.run), done = [], queue = [];
  let t = 0, arrived = 0, current = null, slice = 0;
  while (done.filter(x => x !== undefined).length < jobs.length) {
    while (arrived < jobs.length && jobs[arrived].at <= t) queue.push(arrived++);
    if (current !== null && algo === 'rr' && slice === quantum) { queue.push(current); current = null; }
    if (current !== null && algo === 'srtf' && queue.some(i => left[i] < left[current])) { queue.push(current); current = null; }
    if (current === null && queue.length) {
      let k = 0;
      if (algo === 'sjf' || algo === 'srtf') queue.forEach((i, n) => { if (left[i] < left[queue[k]]) k = n; });
      current = queue.splice(k, 1)[0];
      slice = 0;
    }
    t++;
    if (current !== null) {
      left[current]--; slice++;
      if (!left[current]) { done[current] = t; current = null; }
    }
  }
  return jobs.reduce((s, j, i) => s + done[i] - j.at - j.run, 0);
}

function pageFaults(refs, frames, algo) {
  const held = [];
  let faults = 0;
  refs.forEach((p, i) => {
    const at = held.indexOf(p);
    if (at >= 0) { if (algo === 'lru') { held.splice(at, 1); held.push(p); } return; }
    faults++;
    if (held.length === frames) {
      let out = 0;                                        // FIFO and LRU both drop the front of the list
      if (algo === 'opt') {
        const nextUse = x => { const n = refs.indexOf(x, i + 1); return n < 0 ? Infinity : n; };
        held.forEach((x, k) => { if (nextUse(x) > nextUse(held[out])) out = k; });
      }
      held.splice(out, 1);
    }
    held.push(p);
  });
  return faults;
}

// ── Generators ─────────────────────────────────────────────────────
const GENERATORS = {
  addrbits: { lesson: 'tour', make: R => {
    const kib = R.pick([64, 128, 256, 512, 1024]), parts = R.pick([4, 8, 16, 32]);
    const bits = Math.log2(kib * 1024 / parts), all = Math.log2(kib * 1024);
    return mc(`A ${kib} KiB byte-addressable memory is split into ${parts} equal regions. How many address bits pick a byte <b>inside</b> one region?`,
      choices(bits, [all, Math.log2(parts), bits + 1, bits - 1]), `${kib} KiB / ${parts} = 2<sup>${bits}</sup> bytes.`);
  } },

  outparam: { lesson: 'sleep', make: R => {
    const a = R.int(2, 6), b = R.int(7, 12), k = R.int(2, 5);
    const x = a + b, y = b + k;
    return mc('What does this print?',
      choices(`${x} ${y}`, [`${a} ${b}`, `${x} ${b}`, `${a} ${y}`, `${x} ${x + k}`]),
      '<code>*p</code> changes the caller\'s variable. Assigning to the plain parameter <code>q</code> changes only a copy.',
      `void f(int *p, int q) { *p += q; q = *p + ${k}; }
void g(int *p)        { *p += ${k}; }

int a = ${a}, b = ${b};
f(&a, b);
g(&b);
printf("%d %d\\n", a, b);`);
  } },

  forks: { lesson: 'forkexec', make: R => {
    const kinds = [['fork();', 2], ['if (fork() == 0)\n    fork();', 3], ['if (fork() > 0)\n    fork();', 3], ['fork() && fork();', 3], ['fork() || fork();', 3]];
    const used = [R.pick(kinds), R.pick(kinds)];
    if (R.int(0, 1)) used.push(kinds[0]);
    const total = used.reduce((n, k) => n * k[1], 1);
    return mc('Every fork succeeds. How many times is "x" printed?', choices(total, [2 ** used.length, total - 1, total + 3, 2 ** (used.length + 2), total * 2]),
      `Each line multiplies the process count: ${used.map(k => k[1]).join(' x ')} = ${total}.`,
      used.map(k => k[0]).join('\n') + '\nprintf("x\\n");');
  } },

  exitsum: { lesson: 'waiterrno', make: R => {
    const n = R.int(3, 5), k = R.int(2, 9), sum = k * n * (n + 1) / 2;
    return mc('Every fork succeeds. What does the parent print?', choices(sum, [k * n * (n - 1) / 2, k * n, n, ...near(sum)]),
      `The children exit with ${Array.from({ length: n }, (_, i) => k * (i + 1)).join(', ')}, and the parent adds them.`,
      `for (int i = 1; i <= ${n}; i++)
    if (fork() == 0)
        exit(i * ${k});

int st, sum = 0;
while (wait(&st) > 0)
    sum += WEXITSTATUS(st);
printf("%d\\n", sum);`);
  } },

  fnptr: { lesson: 'signals', make: R => {
    const add = R.int(2, 6), times = R.int(2, 4), start = R.int(1, 5);
    const order = R.pick([[0, 1, 0], [1, 0, 1], [0, 0, 1], [1, 1, 0], [0, 1, 1]]);
    const run = seq => seq.reduce((v, i) => i ? v * times : v + add, start);
    return mc('What does this print?', choices(run(order), [run([...order].reverse()), run(order.map(i => 1 - i)), run(order.slice(0, 2)), ...near(run(order))]),
      'Each call goes through the function stored at that index, in order.',
      `int inc(int v) { return v + ${add}; }
int mul(int v) { return v * ${times}; }

int (*op[2])(int) = { inc, mul };
int v = ${start};
v = op[${order[0]}](v);
v = op[${order[1]}](v);
v = op[${order[2]}](v);
printf("%d\\n", v);`);
  } },

  waits: { lesson: 'scheduling', make: R => {
    const algo = R.pick(['fcfs', 'sjf', 'srtf']), name = { fcfs: 'FCFS', sjf: 'non-preemptive SJF', srtf: 'SRTF' }[algo];
    const runs = R.shuffle([1, 2, 3, 4, 5, 6, 7, 8]).slice(0, 4);
    let at = 0;
    const jobs = runs.map((run, i) => ({ at: i ? (at += R.int(1, 2)) : 0, run }));
    const right = totalWait(jobs, algo);
    return mc(`Under <b>${name}</b>, what is the <b>total</b> waiting time?<br>${jobs.map((j, i) => `P${i + 1}: arrives ${j.at}, runs ${j.run}`).join('<br>')}`,
      choices(right, [...['fcfs', 'sjf', 'srtf'].map(a => totalWait(jobs, a)), ...near(right)]),
      `Waiting = finish - arrival - run time, added over all four jobs: ${right}.`);
  } },

  roundrobin: { lesson: 'scheduling', make: R => {
    const q = R.int(2, 3), jobs = R.shuffle([2, 3, 4, 5, 6, 7]).slice(0, 3).map(run => ({ at: 0, run }));
    const right = totalWait(jobs, 'rr', q);
    return mc(`Round Robin, quantum <b>${q}</b>. All arrive at time 0, queued as P1, P2, P3 with run times ${jobs.map(j => j.run).join(', ')}. What is the <b>total</b> waiting time?`,
      choices(right, [totalWait(jobs, 'fcfs'), totalWait(jobs, 'sjf'), totalWait(jobs, 'rr', q + 1), ...near(right)]),
      `Trace the slices in order; the total waiting time is ${right}.`);
  } },

  heapleft: { lesson: 'memmgmt', make: R => {
    const heap = R.pick([256, 512]), sizes = [R.int(2, 8) * 8, R.int(2, 8) * 8, R.int(1, 5) * 8];
    const used = sizes.reduce((s, n) => s + n + 16, 0), left = heap - used;
    return mc(`A ${heap}-byte heap is one free block and every block needs a 16-byte header. After malloc(${sizes[0]}), malloc(${sizes[1]}) and malloc(${sizes[2]}), how big is the free block that remains (header included)?`,
      choices(left, [left + 48, left - 16, heap - sizes.reduce((s, n) => s + n), left + 16, ...near(left)]),
      `${sizes.map(n => n + 16).join(' + ')} = ${used} used, so ${heap} - ${used} = ${left}.`);
  } },

  fitpick: { lesson: 'memmgmt', make: R => {
    const need = R.int(4, 9) * 10;
    const sizes = R.shuffle([need - R.int(1, 3) * 10, need + 10 * R.int(1, 2), need + 10 * R.int(4, 6), need + 10 * R.int(8, 10)]);
    const fits = sizes.filter(s => s >= need), algo = R.pick(['first fit', 'best fit', 'worst fit']);
    const right = algo === 'first fit' ? fits[0] : algo === 'best fit' ? Math.min(...fits) : Math.max(...fits);
    return mc(`The free list holds blocks of ${sizes.join(', ')} bytes, in that order. Which block does <b>${algo}</b> use for a ${need}-byte request?`,
      choices(right, sizes), `Big enough: ${fits.join(', ')}. ${algo === 'first fit' ? 'First fit takes the first of those.' : algo === 'best fit' ? 'Best fit takes the smallest.' : 'Worst fit takes the largest.'}`);
  } },

  translate: { lesson: 'virtmem', make: R => {
    const off = R.int(3, 5), size = 2 ** off, bin = (n, w) => n.toString(2).padStart(w, '0');
    const frames = R.shuffle([0, 1, 2, 3]), page = R.int(0, 3), offset = R.int(1, size - 2);
    const va = bin(page, 2) + bin(offset, off), right = bin(frames[page], 2) + bin(offset, off);
    return mc(`Pages are ${size} bytes. The page table maps ${frames.map((f, p) => `${bin(p, 2)}→${bin(f, 2)}`).join(', ')}. What is the physical address for virtual <b>${va}</b>?`,
      choices(right, [va, bin(frames.indexOf(page), 2) + bin(offset, off), bin(offset, off) + bin(frames[page], 2),
        bin(frames[(page + 1) % 4], 2) + bin(offset, off), bin(frames[(page + 2) % 4], 2) + bin(offset, off)]),
      `${off} offset bits, so the page is ${bin(page, 2)}. Swap it for frame ${bin(frames[page], 2)} and keep the offset.`);
  } },

  faults: { lesson: 'virtmem', make: R => {
    const algo = R.pick(['fifo', 'lru', 'opt']), name = { fifo: 'FIFO', lru: 'LRU', opt: 'Optimal' }[algo];
    const refs = [];
    while (refs.length < 10) { const p = R.int(1, 5); if (p !== refs[refs.length - 1]) refs.push(p); }
    const right = pageFaults(refs, 3, algo);
    return mc(`3 empty frames, <b>${name}</b> replacement. Accesses: ${refs.join(', ')}. How many page faults?`,
      choices(right, [...['fifo', 'lru', 'opt'].map(a => pageFaults(refs, 3, a)), ...near(right)]),
      `Tracking the three frames access by access gives ${right} faults.`);
  } },

  semcount: { lesson: 'patterns', make: R => {
    const start = R.int(1, 3), waits = R.int(7, 10), posts = R.int(1, 3), blocked = waits - start - posts;
    return mc(`A semaphore starts at ${start}. ${waits} threads each call <code>sem_wait</code>, then other code calls <code>sem_post</code> ${posts} time${posts > 1 ? 's' : ''}. How many of the ${waits} are still blocked?`,
      choices(blocked, [waits - start, waits - posts, start + posts, ...near(blocked)]),
      `${start} pass at once, ${waits - start} block, and ${posts} post${posts > 1 ? 's release' : ' releases'} ${posts}.`);
  } },

  ring: { lesson: 'patterns', make: R => {
    const size = R.pick([4, 5, 8]), taken = R.int(size, size * 2), held = R.int(1, size - 1), made = taken + held;
    const fmt = (i, o, a) => `in=${i}, out=${o}, avail=${a}`;
    const right = fmt(made % size, taken % size, size - held);
    return mc(`A bounded buffer has SIZE ${size}. Producers have added ${made} items and consumers have removed ${taken}. What are <code>in</code>, <code>out</code> and <code>avail_cnt</code> now?`,
      choices(right, [fmt(made % size, taken % size, held), fmt(taken % size, made % size, size - held), fmt(made, taken, size - held), fmt((made + 1) % size, taken % size, size - held)]),
      `in = ${made} % ${size}, out = ${taken} % ${size}, and ${held} slots are full so ${size - held} are free.`);
  } },

  offsets: { lesson: 'fileio', make: R => {
    const text = R.pick(['abcdefghijkl', 'ABCDEFGHIJKL', 'mnopqrstuvwx']);
    const share = { a: 0, b: 1, c: 0 }, pos = [0, 0], lines = [];       // c = dup(a), b is a second open
    const names = R.shuffle(['a', 'b', 'c']);
    let last = '';
    names.concat(R.pick(['a', 'b', 'c'])).forEach(fd => {
      const n = R.int(1, 2), k = share[fd];
      last = text.slice(pos[k], pos[k] + n);
      pos[k] += n;
      lines.push(`read(${fd}, buf, ${n});`);
    });
    const at = text.indexOf(last), len = last.length;
    return mc(`The file holds <code>${text}</code>. What does the <b>last</b> read get?`,
      choices(last, [text.slice(0, len), text.slice(at + 1, at + 1 + len), text.slice(at - 1 >= 0 ? at - 1 : at + 2, (at - 1 >= 0 ? at - 1 : at + 2) + len), text.slice(at + 2, at + 2 + len), text.slice(at + 3, at + 3 + len)]),
      '<code>c = dup(a)</code> shares a\'s offset; <code>b</code> was opened separately and has its own.',
      `int a = open("f", O_RDONLY);
int b = open("f", O_RDONLY);
int c = dup(a);
${lines.join('\n')}`);
  } },

  links: { lesson: 'filesys', make: R => {
    const names = ['b', 'c', 'd', 'e', 'f'], hard = ['a'], soft = [], lines = [];
    let next = 0;
    for (let i = 0; i < R.int(2, 3); i++) { const n = names[next++]; lines.push(`ln ${R.pick(hard)} ${n}`); hard.push(n); }
    const s = names[next++]; lines.push(`ln -s ${R.pick(hard)} ${s}`); soft.push(s);
    const gone = R.pick(hard); hard.splice(hard.indexOf(gone), 1); lines.push(`rm ${gone}`);
    const ask = R.pick(hard), right = hard.length;
    return mc(`<code>a</code> is a new file. After these commands, what is the link count of <code>${ask}</code>?`,
      choices(right, [right + 1, right + 2, right - 1, 1, 4]),
      `Names still pointing at the i-node: ${hard.join(', ')}. The symlink ${soft[0]} does not count.`, lines.join('\n'));
  } },

  swapport: { lesson: 'afinet', make: R => {
    const port = R.int(5, 250) * 256 + R.int(1, 250), swap = p => ((p & 255) << 8) | (p >> 8);
    const right = swap(port);
    return mc(`A little-endian machine does <code>addr.sin_port = ${port};</code> without htons. Which port number does the network side read?`,
      choices(right, [port, swap((port + 256) & 65535), swap(port + 1), right + 256]),
      `${port} is 0x${port.toString(16).padStart(4, '0').toUpperCase()}; with the bytes swapped it is 0x${right.toString(16).padStart(4, '0').toUpperCase()} = ${right}.`);
  } },

  pipereads: { lesson: 'pipes', make: R => {
    const w1 = R.int(3, 8), w2 = R.int(3, 8), total = w1 + w2, r1 = R.int(2, w1 - 1), r2 = R.int(total, total + 5);
    const right = `${r1}, ${total - r1}, 0`;
    return mc('What do the three reads return, in order?',
      choices(right, [`${r1}, ${w1 - r1}, ${w2}`, `${r1}, ${total - r1}, -1`, `${r1}, ${w2}, 0`, `${w1}, ${w2}, 0`]),
      `${total} bytes sit in the pipe. A read takes up to what it asks for, then 0 because the write end is closed.`,
      `write(fd[1], x, ${w1});
write(fd[1], y, ${w2});
close(fd[1]);
read(fd[0], buf, ${r1});
read(fd[0], buf, ${r2});
read(fd[0], buf, ${r2});`);
  } },

  mqorder: { lesson: 'pipes', make: R => {
    const prio = R.shuffle([R.int(1, 3), R.int(4, 6), R.int(7, 9)]);
    prio.splice(R.int(0, 3), 0, R.pick(prio));
    const msgs = prio.map((p, i) => ({ name: 'abcd'[i], p }));
    const str = list => list.map(m => m.name).join(', ');
    const right = str([...msgs].sort((x, y) => y.p - x.p));          // stable sort: send order inside a priority
    return mc(`Messages are sent to a POSIX message queue in this order (priority in brackets): ${msgs.map(m => `${m.name} (${m.p})`).join(', ')}. In what order are they received?`,
      choices(right, [str(msgs), str([...msgs].sort((x, y) => x.p - y.p)), str([...msgs].reverse().sort((x, y) => y.p - x.p)), str([...msgs].reverse())]),
      'Highest priority first; messages with equal priority keep their send order.');
  } },

  sharedfork: { lesson: 'shm', make: R => {
    const x = R.int(2, 5), add = R.int(3, 8), k = R.int(2, 3);
    const p = x * k, s = x + add + 1;
    return mc('<code>p</code> is MAP_PRIVATE and <code>s</code> is MAP_SHARED, both anonymous. What does the parent print?',
      choices(`${p} ${s}`, [`${(x + add) * k} ${s}`, `${p} ${x + 1}`, `${x + add} ${x + add}`, `${p} ${x + add}`]),
      'The child\'s change to <code>p</code> stays in the child. Its change to <code>s</code> is seen by the parent.',
      `*p = ${x}; *s = ${x};
if (fork() == 0) {
    *p += ${add};
    *s += ${add};
    exit(0);
}
wait(NULL);
*p *= ${k};
*s += 1;
printf("%d %d\\n", *p, *s);`);
  } },

  shift: { lesson: 'crypto-algo', make: R => {
    const word = R.pick(['FORK', 'PIPE', 'HASH', 'SALT', 'LOCK', 'PAGE', 'HEAP', 'PORT']), k = R.int(3, 11);
    const move = (w, n) => [...w].map(c => String.fromCharCode((c.charCodeAt(0) - 65 + n + 52) % 26 + 65)).join('');
    const cipher = move(word, k);
    return mc(`"${cipher}" was made with a Caesar shift of ${k}. What is the plain text?`,
      choices(word, [move(cipher, k), move(word, 1), move(word, -1), move(cipher, -k - 2)]), `Shift every letter back by ${k}.`);
  } },

  toyhash: { lesson: 'crypto-algo', make: R => {
    const n = R.pick([11, 13, 17, 19]), m = R.int(2, Math.floor(n / 2)), h = x => x * x % n;
    const twin = n * R.int(1, 2) - m;
    const wrong = R.shuffle([m + 1, m + 2, n - m - 1, n + m + 1, 2 * m + n, m + 3]).filter(x => x > 0 && x !== m && h(x) !== h(m));
    return mc(`A toy hash is <code>h(x) = (x * x) % ${n}</code>. Which message collides with ${m}?`,
      choices(twin, wrong), `h(${m}) = ${h(m)} and h(${twin}) = ${twin * twin} % ${n} = ${h(twin)}.`);
  } },
};

// ── Looking up and picking ─────────────────────────────────────────

function generatedQuestion(name, seed) {
  const g = GENERATORS[name];
  if (!g) return null;
  const q = g.make(seededRandom(seed));
  q.id = `gen:${name}:${seed}`;
  return q;
}

// Any exam or lesson question by id, as { q, lessonId }.
function questionEntry(id) {
  if (QUESTION_INDEX[id]) return QUESTION_INDEX[id];
  const [kind, name, seed] = String(id).split(':');
  const q = kind === 'gen' ? generatedQuestion(name, +seed) : null;
  return q ? { q, lessonId: GENERATORS[name].lesson } : null;
}

const seenKey = id => id.startsWith('gen:') ? id.split(':').slice(0, 2).join(':') : id;   // generators rotate by kind
const lastSeen = id => (AppState.seen || {})[seenKey(id)] || 0;
const stalestFirst = (list, idOf) => list.map(x => [x, lastSeen(idOf(x)), Math.random()]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(t => t[0]);

function markSeen(questions) {
  if (!AppState.seen) AppState.seen = {};
  questions.forEach(q => { if (q.id) AppState.seen[seenKey(q.id)] = Date.now(); });
  saveState(AppState);
}

const allExamLessons = () => CHAPTERS.flatMap(ch => ch.lessons);

// n questions from these lessons, never-seen and longest-ago first, with some freshly generated ones mixed in.
function pickExam(lessons, n, types = ['mcq', 'bug', 'blank', 'order']) {
  const ids = new Set(lessons.map(l => l.id));
  const written = stalestFirst(lessons.flatMap(l => l.exam || []).filter(q => types.includes(q.type || 'mcq')), q => q.id);
  const gens = types.includes('mcq') ? stalestFirst(Object.keys(GENERATORS).filter(k => ids.has(GENERATORS[k].lesson)), k => `gen:${k}:0`) : [];
  const share = gens.length ? Math.min(gens.length, Math.max(1, Math.round(n * 0.35))) : 0;
  const wanted = Math.max(share, gens.length ? n - written.length : 0);   // more generated ones when the bank is small
  const made = [];
  for (let i = 0; i < Math.min(wanted, n); i++) made.push(generatedQuestion(gens[i % gens.length], Math.floor(Math.random() * 1e9) + 1));
  const out = [...made, ...written.slice(0, n - made.length)];
  markSeen(out);
  return shuffled(out);
}
