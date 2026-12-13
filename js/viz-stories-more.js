// CMPT201 LAB — More lesson pictures, for virtual memory, scheduling and fork/exec.
// Same format as viz-stories.js. STEP_PICTURES at the bottom says which Learn step shows which story.

(() => {
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const t = (x, y, s, cls = '', anchor = 'middle') => `<text x="${x}" y="${y}" class="vz-t ${cls}" text-anchor="${anchor}">${esc(s)}</text>`;
  const box = (x, y, w, h, cls = '', r = 8) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" class="vz-box ${cls}"/>`;
  const line = (x1, y1, x2, y2, cls = 'a') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="vz-line ${cls}" marker-end="url(#vz-ar-${cls})"/>`;
  const card = (x, y, w, kind, title, state = '', cls = '') => {
    const h = state ? 58 : 40;
    return box(x, y, w, h, `k-${kind} ${cls}`) + t(x + w / 2, y + 25, title, 'b') + (state ? t(x + w / 2, y + 49, state, 'b') : '');
  };
  const say = (x, y, s, cls = '') => t(x, y, s, 'b ' + cls);
  const note = (x, y, s) => t(x, y, s, 's');
  const obj = (type, icon, x, y) => `<text x="${x}" y="${y}" class="vz-t vz-obj" data-obj="${type}" text-anchor="middle">${icon}</text>`;
  // Keyed things glide from where they were to where they are now.
  const tok = (k, x, y, w, h, label, cls = 'a') =>
    `<rect data-k="${k}" x="${x}" y="${y}" width="${w}" height="${h}" rx="8" class="vz-box ${cls}"/>` +
    `<text data-k="${k}-t" x="${x + w / 2}" y="${y + h / 2 + 5}" class="vz-t b" text-anchor="middle">${esc(label)}</text>`;
  const step = (svg, cap, term) => ({ svg, cap, term });

  // ── fork and exec ─────────────────────────────────────────────
  function addrspace() {
    const side = (x, who, v, cls) => card(x, 25, 170, 'proc', who) + card(x + 15, 90, 140, 'mem', 'int x', v, cls);
    const one = side(30, 'Parent', '5');
    return [
      step(one, 'A process keeps its things in its own memory. Here x is 5.', 'Each process has its own address space.'),
      step(one + side(280, 'Child', '5', 'a') + line(206, 45, 274, 45), 'fork() gives the child its own copy of everything.', 'Same values, separate memory'),
      step(one + side(280, 'Child', '9', 'ok'), 'The child changes x to 9.', 'x = 9;  in the child'),
      step(side(30, 'Parent', '5', 'ok') + side(280, 'Child', '9'), 'The parent still sees 5. The child changed only its own box.', 'A change in one process is not seen in the other.'),
      step(one + side(280, 'Child', '9') + card(170, 190, 140, 'kernel', 'Kernel', 'pipe, signal') + line(115, 152, 176, 186) + line(365, 152, 304, 186),
        'To tell each other anything, both must go through the OS.', 'Inter-process communication'),
    ];
  }

  function forktree() {
    // the processes in one row; each keeps its key, so a copy slides out from its parent
    const row = (list, y) => list.map(([k, label, cls], i) => {
      const slot = 480 / list.length, w = Math.min(90, slot - 10);
      return tok(k, slot * i + (slot - w) / 2, y, w, 44, label, cls);
    }).join('');
    const code = n => say(240, 40, Array(n).fill('fork();').join(' ') || 'no fork yet', 'a');
    const count = n => say(240, 215, n + (n === 1 ? ' process' : ' processes'), 'ok');
    return [
      step(code(0) + row([['p1', 'P1']], 110) + count(1), 'Until fork() there is only one process.', 'One process'),
      step(code(1) + row([['p1', 'P1'], ['p2', 'P2', 'ok']], 110) + count(2), 'One fork() makes it two. Both go on from the same line.', '1 fork: 2 processes'),
      step(code(2) + row([['p1', 'P1'], ['p3', 'P3', 'ok'], ['p2', 'P2'], ['p4', 'P4', 'ok']], 110) + count(4), 'Both of them run the next fork(), so two becomes four.', '2 forks: 4 processes'),
      step(code(3) + row(['p1', 'p5', 'p3', 'p6', 'p2', 'p7', 'p4', 'p8'].map((k, i) => [k, k.toUpperCase(), i % 2 ? 'ok' : 'a']), 110) + count(8),
        'Every fork() doubles the crowd.', 'n forks in a row: 2 to the n processes'),
      step(card(40, 80, 180, 'proc', 'Parent', 'getpid(): 100') + card(260, 80, 180, 'proc', 'Child', 'getpid(): 101') + note(350, 170, 'getppid(): 100') + line(224, 109, 254, 109),
        'Each one can ask who it is, and who made it. They may print in any order.', 'getpid() and getppid()'),
    ];
  }

  function execStory() {
    const proc = (name, cls) => box(150, 20, 190, 215, 'k-proc ' + cls) + t(245, 45, name, 'b');
    const rows = list => list.map(([label, cls], i) => tok('row' + i, 165, 62 + i * 56, 160, 42, label, cls)).join('');
    const disk = cls => card(10, 90, 110, 'file', 'on disk', 'ls', cls) + obj('disk', '💽', 62, 200);
    return [
      step(proc('process 101', '') + rows([['print "Hi"', 'ok'], ['exec(ls)', ''], ['print "Bye"', '']]) + disk(''),
        'A process is running your code. It has printed "Hi".', 'PID 101 runs your program.'),
      step(proc('process 101', '') + rows([['print "Hi"', ''], ['exec(ls)', 'a'], ['print "Bye"', '']]) + disk('a') + line(124, 119, 144, 119),
        'exec() fetches another program from disk.', 'exec() loads a new program into this process.'),
      step(proc('process 101', 'ok') + rows([['ls code', 'ok'], ['ls code', 'ok'], ['ls code', 'ok']]) + disk(''),
        'The old code is thrown away. Same process, new brain.', 'The PID stays 101.'),
      step(proc('process 101', '') + rows([['ls code', ''], ['ls code', ''], ['ls code', '']]) + disk('') + say(415, 110, 'no "Bye"', 'bad') + say(415, 140, 'ever', 'bad'),
        'The line after exec() no longer exists, so "Bye" is never printed.', 'exec() returns only if it failed (-1).'),
    ];
  }

  function argvStory() {
    const slot = (i, name, value, cls) => card(15 + i * 155, 140, 140, 'mem', name, value, cls);
    const call = say(240, 35, 'execl("/bin/ls", "/bin/ls", "-a", NULL)', 'a');
    const file = cls => card(165, 55, 150, 'file', 'run this file', '/bin/ls', cls);
    return [
      step(call + file('a'), 'First, say which file to run.', '1st argument: the program to execute'),
      step(call + file('') + slot(0, 'args[0]', '/bin/ls', 'a'), 'Then the new program’s own list. It starts with its name.', 'args[0] (arg0) is the program name.'),
      step(call + file('') + slot(0, 'args[0]', '/bin/ls') + slot(1, 'args[1]', '-a', 'a'), 'After the name come the real options.', 'args[1] and on are the other arguments.'),
      step(call + file('') + slot(0, 'args[0]', '/bin/ls') + slot(1, 'args[1]', '-a') + slot(2, 'the end', 'NULL', 'ok'), 'NULL says the list is finished.', '(char *)NULL ends the list.'),
      step(say(240, 35, 'execl("/bin/ls", "-a", NULL)', 'bad') + file('') + slot(0, 'args[0]', '-a', 'bad') + slot(1, 'args[1]', 'NULL') + say(240, 228, '"-a" was taken as the name', 'bad'),
        'Leave the name out and your first option is swallowed.', 'A common exam mistake'),
    ];
  }

  // ── Scheduling ────────────────────────────────────────────────
  function ctxswitch() {
    const AT = { cpu: [210, 50], left: [50, 176], right: [370, 176] };
    const f = (p1, p2, cpu, mem, cap, term) => step(
      card(165, 20, 150, 'kernel', 'CPU', ' ', cpu) + card(20, 148, 120, 'proc', 'P1', ' ') + card(340, 148, 120, 'client', 'P2', ' ') +
      (mem ? card(165, 148, 150, 'mem', 'saved', mem, 'a') : '') +
      tok('j1', ...AT[p1], 60, 26, 'P1', p1 === 'cpu' ? 'ok' : '') + tok('j2', ...AT[p2], 60, 26, 'P2', p2 === 'cpu' ? 'ok' : ''), cap, term);
    return [
      f('cpu', 'right', 'ok', '', 'One CPU, two programs. Only one can run at this moment: P1.', 'The scheduler decides whose turn it is.'),
      f('left', 'right', 'a', 'P1: line 7', 'The kernel stops P1 and writes down exactly where it was.', 'Context switch: save the state'),
      f('left', 'cpu', 'ok', 'P1: line 7', 'Now P2 gets the CPU.', 'Context switch: load the next process'),
      f('cpu', 'right', 'ok', 'P2: line 3', 'Later P1 comes back and carries on from line 7, as if nothing happened.', 'A stopped process resumes exactly where it left off.'),
      f('left', 'right', 'bad', 'switching…', 'Each switch takes time where no program moves forward.', 'Context switch overhead: do not switch too often.'),
    ];
  }

  function lifecycle() {
    const P = { disk: [10, 20], ready: [180, 20], cpu: [350, 20], done: [180, 175], io: [350, 175] };
    const names = { disk: ['file', 'on disk'], ready: ['mem', 'ready queue'], cpu: ['kernel', 'CPU'], done: ['proc', 'done'], io: ['client', 'I/O queue'] };
    const f = (at, from, cap, term) => {
      let s = Object.entries(P).map(([k, [x, y]]) => box(x, y, 120, 88, `k-${names[k][0]} ${k === at ? 'a' : ''}`) + t(x + 60, y + 25, names[k][1], 'b')).join('');
      if (from) {
        const [ax, ay] = P[from], [bx, by] = P[at];
        if (ay === by) s += line(ax < bx ? ax + 122 : ax - 2, ay + 44, ax < bx ? bx - 6 : bx + 126, by + 44);
        else s += line(ax + 60, ay < by ? ay + 90 : ay - 2, bx + 60, ay < by ? by - 6 : by + 94);
      }
      return step(s + tok('job', P[at][0] + 30, P[at][1] + 40, 60, 34, 'P', 'ok'), cap, term);
    };
    return [
      f('disk', '', 'A program starts as a file on disk.', 'Program'),
      f('ready', 'disk', 'Loaded into memory, it waits in line for the CPU.', 'Ready queue'),
      f('cpu', 'ready', 'The scheduler picks it. Now it is executing.', 'Scheduler: picks the next process'),
      f('ready', 'cpu', 'The kernel takes the CPU back before it has finished.', 'Preempted: back to the ready queue'),
      f('cpu', 'ready', 'It gets another turn.', 'Running again'),
      f('io', 'cpu', 'It needs something slow, like the disk, so it gives up the CPU and waits.', 'Waiting for I/O'),
      f('ready', 'io', 'The data arrives. It joins the line again, not the CPU.', 'I/O done: back to ready'),
      f('done', '', 'After one last turn it finishes.', 'Terminated'),
    ];
  }

  function metrics() {
    const X = v => 40 + v * 40;
    const axis = [0, 2, 4, 6, 8, 10].map(v => note(X(v), 160, String(v))).join('') + note(240, 182, 'time');
    const wait = box(X(0), 90, X(5) - X(0), 46, 'k-mem') + say((X(0) + X(5)) / 2, 119, 'waiting');
    const run = box(X(5), 90, X(9) - X(5), 46, 'k-proc ok') + say((X(5) + X(9)) / 2, 119, 'running');
    const span = (a, b, y, label, cls = 'a') => line(X(a), y, X(b), y, cls) + say((X(a) + X(b)) / 2, y - 10, label, cls);
    return [
      step(axis + say(X(0) + 30, 75, 'arrives', 'a'), 'A job arrives at time 0 and asks for the CPU.', 'Submission'),
      step(axis + wait + say(240, 45, 'waiting time = 5', 'a'), 'It stands in line for 5.', 'Waiting time: time in the ready queue'),
      step(axis + wait + run + span(0, 6, 60, 'response = 6'), 'At 6 it shows its first result.', 'Response time: request until first response'),
      step(axis + wait + run + span(0, 9, 60, 'turnaround = 9', 'ok'), 'It is finished at 9.', 'Turnaround time = waiting 5 + running 4'),
      step(card(30, 60, 200, 'kernel', 'make bigger', 'CPU use, jobs done', 'ok') + card(250, 60, 200, 'proc', 'make smaller', 'all three waits', 'a'),
        'A good scheduler keeps the CPU busy and the waiting short.', 'Maximize utilization and throughput. Minimize turnaround, waiting, response.'),
    ];
  }

  function rrqueue() {
    const Q = i => [30 + i * 150, 185], CPU = [180, 68], DONE = i => [30 + i * 60, 66];
    const f = (cpu, queue, done, clock, cap, term) => {
      let s = box(165, 20, 150, 96, 'k-kernel a') + t(240, 45, 'CPU', 'b') + note(240, 150, 'ready queue (front on the left)') + say(400, 45, 'time ' + clock, 'a');
      if (cpu) s += tok(cpu[0], ...CPU, 120, 36, `${cpu[0]}: ${cpu[1]} left`, 'ok');
      queue.forEach(([p, left], i) => { s += tok(p, ...Q(i), 120, 36, `${p}: ${left} left`, ''); });
      done.forEach((p, i) => { s += tok(p, ...DONE(i), 48, 36, p, 'a'); });
      return step(s, cap, term);
    };
    return [
      f(null, [['A', 5], ['B', 3], ['C', 2]], [], 0, 'Three jobs wait in line. Each turn is 2 long.', 'Quantum = 2'),
      f(['A', 5], [['B', 3], ['C', 2]], [], 0, 'The front job takes the CPU.', 'Round Robin takes the first in the queue.'),
      f(['B', 3], [['C', 2], ['A', 3]], [], 2, 'A’s turn is over. It goes to the back of the line, and B runs.', 'Preemption at the end of the quantum'),
      f(['C', 2], [['A', 3], ['B', 1]], [], 4, 'B goes to the back. C runs.', 'Turns go round and round.'),
      f(['A', 3], [['B', 1]], ['C'], 6, 'C is finished, so it leaves. A runs again.', 'A finished job does not rejoin the queue.'),
      f(['B', 1], [['A', 1]], ['C'], 8, 'B needs only 1 more.', 'It may finish before its quantum ends.'),
      f(['A', 1], [], ['C', 'B'], 9, 'B is done. A takes its last bit.', 'No one is left waiting.'),
      f(null, [], ['C', 'B', 'A'], 10, 'All done. Nobody waited long for a first turn.', 'Good response time, but more switches'),
    ];
  }

  function starve() {
    const Q = i => [20 + i * 115, 150];
    const f = (running, queue, cap, term, stuck) => {
      let s = card(165, 20, 150, 'kernel', 'CPU', ' ') + note(240, 130, 'waiting');
      if (running) s += tok(running[0], 190, 50, 100, 26, running[1], 'ok');
      queue.forEach(([k, label, cls], i) => { s += tok(k, ...Q(i), 100, 40, label, cls || ''); });
      if (stuck) s += say(240, 232, 'the low one never runs', 'bad');
      return step(s, cap, term);
    };
    return [
      f(null, [['h1', 'priority 1'], ['h2', 'priority 2'], ['low', 'priority 9']], 'Each job carries a number. Smaller means more important.', 'Smaller number = higher priority'),
      f(['h1', 'priority 1'], [['h2', 'priority 2'], ['low', 'priority 9']], 'The most important job runs first.', 'Priority scheduling'),
      f(['h2', 'priority 2'], [['h3', 'priority 1', 'a'], ['low', 'priority 9']], 'A new important job arrives and goes ahead of the low one.', 'New arrivals can overtake.'),
      f(['h3', 'priority 1'], [['h4', 'priority 2', 'a'], ['h5', 'priority 1', 'a'], ['low', 'priority 9', 'bad']], 'They keep coming. The low one just waits and waits.', 'Starvation', true),
      step(card(30, 60, 200, 'proc', 'hard real-time', 'must not be late', 'bad') + card(250, 60, 200, 'client', 'soft real-time', 'a bit late is OK', 'a') + note(130, 150, 'airplane control') + note(350, 150, 'video playback'),
        'Some jobs have deadlines. For some, being late is a disaster.', 'Hard vs soft real-time'),
    ];
  }

  function mlfq() {
    const rows = [['Q0', 'turns of 8'], ['Q1', 'turns of 16'], ['Q2', 'first come first served']];
    const f = (row, cap, term, other) => {
      let s = rows.map(([q, how], i) => box(15, 20 + i * 80, 450, 62, i === row ? 'k-kernel a' : 'k-kernel') + t(45, 57 + i * 80, q, 'b') + note(370, 57 + i * 80, how)).join('');
      if (other !== undefined) s += tok('b', 180, 29 + other * 80, 64, 44, 'job B', '');
      return step(s + tok('a', 90, 29 + row * 80, 64, 44, 'job A', 'ok'), cap, term);
    };
    return [
      f(0, 'A new job starts in the top queue, the most important one.', 'Every job enters Q0.'),
      f(1, 'It used all of its 8 and is still not done, so it drops down.', 'Demoted: aging'),
      f(1, 'A newer job waits at the top. It goes before job A.', 'Q1 runs only when Q0 is empty.', 0),
      f(1, 'Top queue empty again. Job A gets a longer turn: 16.', 'Q1: Round Robin, quantum 16'),
      f(2, 'Still not done. It drops to the bottom.', 'Q2: FCFS'),
      f(2, 'When the queues above are empty, it runs until it finishes.', 'Long jobs end up low, short jobs finish high.'),
    ];
  }

  function cfs() {
    const f = (jobs, running, cap, term) => {
      let s = say(240, 40, 'smallest virtual time runs next', 'a') + note(70, 190, 'least') + note(410, 190, 'most');
      jobs.forEach(([k, v], i) => { s += tok(k, 30 + i * 155, 100, 110, 56, `${k}: ${v}`, k === running ? 'ok' : ''); });
      return step(s + line(110, 186, 370, 186, 'n'), cap, term);
    };
    return [
      f([['A', 10], ['B', 14], ['C', 20]], '', 'CFS keeps a score for every job: how long it has run, adjusted.', 'Virtual run time'),
      f([['A', 10], ['B', 14], ['C', 20]], 'A', 'A has the smallest score, so A runs.', 'CFS picks the smallest virtual run time.'),
      f([['B', 14], ['A', 16], ['C', 20]], 'B', 'Running raised A’s score, so A moves back. B is now smallest.', 'The jobs are kept sorted in a red-black tree.'),
      f([['A', 16], ['C', 20], ['B', 29]], 'A', 'B has low priority: its score shot up much faster.', 'Lower priority = bigger decay = less CPU'),
    ];
  }

  // ── Virtual memory ────────────────────────────────────────────
  function earlymem() {
    const part = (i, label, cls) => box(40, 20 + i * 54, 200, 48, cls, 4) + say(140, 50 + i * 54, label);
    const fixed = (a, b, c) => part(0, 'OS', 'k-kernel') + part(1, 'Process A', 'k-proc ' + a) + part(2, 'Process B', 'k-client ' + b) + part(3, 'Process C', 'k-file ' + c);
    return [
      step(part(0, 'OS', 'k-kernel') + box(40, 74, 200, 156, 'k-proc', 4) + say(140, 157, 'one program') + say(360, 130, 'no room', 'bad') + say(360, 160, 'for others', 'bad'),
        'At first, memory held the OS and just one program.', 'One user at a time: the machine sits idle a lot.'),
      step(fixed('', '', '') + say(360, 130, 'fixed slices', 'a'), 'Next idea: cut memory into equal slices, one per program.', 'Early sharing: fixed regions'),
      step(fixed('bad', '', '') + say(360, 100, 'A needs', 'bad') + say(360, 130, 'more room', 'bad'), 'A program bigger than its slice is out of luck.', 'Problem 1: small, fixed-size region'),
      step(fixed('a', 'bad', '') + line(262, 98, 248, 152, 'b') + say(365, 130, 'bad pointer', 'bad'), 'A wrong pointer in A can scribble on B.', 'Problem 2: no isolation'),
    ];
  }

  function locality() {
    const cells = hot => say(240, 35, 'memory') + Array.from({ length: 14 }, (_, i) => box(16 + i * 32, 80, 30, 46, hot[i] || '', 4) + say(31 + i * 32, 109, String(i))).join('');
    const f = (hot, label, cap, term) => step(cells(hot) + say(240, 185, label, 'a'), cap, term);
    return [
      f({ 6: 'a', 12: 'a' }, 'just used: 6 and 12', 'A program has just used boxes 6 and 12. What next?', 'Locality'),
      f({ 5: 'ok', 6: 'a', 7: 'ok', 11: 'ok', 12: 'a', 13: 'ok' }, 'likely: 5, 7, 11, 13', 'Probably their neighbours, like the next item of an array.', 'Spatial locality: near what was just used'),
      f({ 6: 'ok', 12: 'ok' }, 'likely: 6 and 12 again', 'And probably the same boxes again, like a loop counter.', 'Temporal locality: the same data again soon'),
      f({ 0: 'ok', 1: 'ok', 2: 'ok', 3: 'a' }, 'code runs in order', 'Code is mostly read one line after another.', 'This is why keeping a little in fast memory works.'),
    ];
  }

  function vspace() {
    const AREAS = [['stack', 'k-proc'], ['', ''], ['heap', 'k-mem'], ['data', 'k-file'], ['code', 'k-kernel']];
    const wall = hit => say(95, 22, 'what you see') + AREAS.map(([n, k], i) => box(30, 34 + i * 48, 130, 44, hit === i ? (n ? 'ok' : 'bad') : k, 4) + say(95, 62 + i * 48, n || 'empty')).join('');
    const frames = say(385, 22, 'real memory') + [0, 1, 2, 3].map(i => box(320, 34 + i * 48, 130, 44, '', 4) + note(385, 62 + i * 48, 'frame ' + i)).join('');
    const map = (from, to, cls = 'a') => line(164, 56 + from * 48, 314, 56 + to * 48, cls);
    const all = map(0, 2) + map(2, 0) + map(3, 3) + map(4, 1);
    return [
      step(wall(-1), 'A process sees one enormous wall of addresses, all its own.', 'Virtual address space: 0 to 2^64 - 1'),
      step(wall(-1) + frames + all, 'Only a few spots have a real panel behind them.', 'Pages in use are mapped to page frames.'),
      step(wall(2) + frames + all + say(240, 280, 'works', 'ok'), 'Touch a spot with a panel and it just works.', 'The hardware translates the address.'),
      step(wall(1) + frames + all + say(240, 280, 'page fault!', 'bad'), 'Touch a spot with nothing behind it and you are stopped.', 'Page fault'),
    ];
  }

  function swapStory() {
    const F = i => [30 + i * 110, 110], DISK = [368, 190];
    const f = (pages, cap, term, label) => {
      let s = note(195, 90, 'physical memory: 3 frames') + card(360, 20, 110, 'file', 'swap', 'on disk') + obj('disk', '💽', 415, 130);
      s += [0, 1, 2].map(i => box(F(i)[0], F(i)[1], 100, 56, '', 6)).join('');
      pages.forEach(([k, at, name, cls]) => { s += at === 'disk' ? tok(k, ...DISK, 90, 40, name, 'bad') : tok(k, F(at)[0] + 5, F(at)[1] + 8, 90, 40, name, cls || ''); });
      return step(s + say(200, 215, label || '', 'a'), cap, term);
    };
    return [
      f([['a1', 0, 'A: page 1'], ['b1', 1, 'B: page 1'], ['a2', 2, 'A: page 2']], 'Two programs share the real memory. Each thinks it is alone.', 'A process only sees its own address space.', 'memory is full'),
      f([['a1', 'disk', 'A: page 1'], ['b1', 1, 'B: page 1'], ['a2', 2, 'A: page 2']], 'B needs room. An old page of A is moved out to disk.', 'Swapping out to swap space', 'save the old one'),
      f([['a1', 'disk', 'A: page 1'], ['b2', 0, 'B: page 2', 'ok'], ['b1', 1, 'B: page 1'], ['a2', 2, 'A: page 2']], 'Its frame is reused for B.', 'The frame is free to hold another page.', 'B fits now'),
      f([['a2', 'disk', 'A: page 2'], ['b2', 0, 'B: page 2'], ['b1', 1, 'B: page 1'], ['a1', 2, 'A: page 1', 'ok']], 'When A wants that page again, it comes back, into any frame.', 'Reload and remap. The program never knows.', 'A never notices'),
    ];
  }

  function perproc() {
    const table = (x, who, kind, frame, cls) => card(x, 20, 160, kind, who, 'page 00') + card(x, 100, 160, 'kernel', 'its page table', '00 → ' + frame, cls);
    const real = (hi0, hi1) => card(15, 215, 160, 'mem', 'frame 01', hi1 ? 'B’s data' : 'B’s data', hi1) + card(305, 215, 160, 'mem', 'frame 11', 'A’s data', hi0);
    return [
      step(table(15, 'Process A', 'proc', '11') + table(305, 'Process B', 'client', '01'),
        'Two programs both use page 00. Each has its own lookup table.', 'One page table per process, kept by the kernel.'),
      step(table(15, 'Process A', 'proc', '11', 'a') + table(305, 'Process B', 'client', '01') + real('a', '') + line(140, 162, 340, 210),
        'A’s page 00 leads to frame 11.', 'Page number → frame number. The offset is kept.'),
      step(table(15, 'Process A', 'proc', '11') + table(305, 'Process B', 'client', '01', 'a') + real('', 'a') + line(340, 162, 140, 210),
        'The very same page number in B leads somewhere else.', 'Same virtual address, different physical address'),
      step(table(15, 'Process A', 'proc', '11') + table(305, 'Process B', 'client', '01') + real('ok', 'ok') + say(240, 195, 'kept apart', 'ok'),
        'So A cannot even name B’s memory.', 'Isolation'),
    ];
  }

  function fragment() {
    const mem = list => { let x = 20; return list.map(([w, label, cls]) => { const s = box(x, 90, w * 4.4, 60, cls, 4) + say(x + w * 2.2, 126, label); x += w * 4.4; return s; }).join(''); };
    const used = w => [w, 'used', 'k-file'], free = w => [w, String(w), 'k-mem'];
    const holes = mem([used(20), free(24), used(15), free(24), used(17)]);
    return [
      step(say(240, 40, 'segments: pieces of any size') + holes, 'Pieces of different sizes leave holes behind.', 'Segmentation'),
      step(say(240, 40, 'now I need 40', 'a') + holes + say(240, 195, '48 free, but no hole holds 40', 'bad'),
        'There is enough room in total, but not in one place.', 'External fragmentation'),
      step(say(240, 40, 'pages: all the same size') + mem([[25, 'used', 'k-file'], [25, 'free', 'k-mem ok'], [25, 'used', 'k-file'], [25, 'free', 'k-mem ok']]) + say(240, 195, 'any free frame fits any page', 'ok'),
        'Cut everything into equal pages, and every hole is the right size.', 'Paging has no external fragmentation.'),
      step(say(240, 40, 'one 4 KB page') + box(110, 90, 165, 60, 'k-file', 4) + say(192, 126, 'your data') + box(275, 90, 95, 60, 'bad', 4) + say(322, 126, 'wasted') + say(240, 195, 'the price of fixed sizes', 'a'),
        'But the last page is rarely full.', 'Internal fragmentation: smaller pages waste less.'),
    ];
  }

  function faultStory() {
    const F = i => [180, 40 + i * 58];
    const f = (inMem, onDisk, table, cap, term, say1, cls) => {
      let s = card(15, 40, 120, 'proc', 'program', say1, cls) + note(240, 25, 'memory: 3 frames') + card(350, 40, 115, 'file', 'disk') + obj('disk', '💽', 408, 250);
      s += [0, 1, 2].map(i => box(F(i)[0], F(i)[1], 120, 50, '', 6)).join('');
      inMem.forEach(([p, i, c]) => { s += tok('p' + p, F(i)[0] + 15, F(i)[1] + 8, 90, 34, 'page ' + p, c || ''); });
      onDisk.forEach((p, i) => { s += tok('p' + p, 362, 92 + i * 44, 90, 34, 'page ' + p, ''); });
      return step(s + say(240, 245, table, 'a'), cap, term);
    };
    return [
      f([[0, 0], [1, 1], [2, 2]], [3], 'in memory: 0, 1, 2', 'Only some pages are in memory. Page 3 is still on disk.', 'Demand paging: load a page only when used', 'running'),
      f([[0, 0], [1, 1], [2, 2]], [3], 'page 3 is not here', 'The program touches page 3. The hardware cannot find it.', 'Page fault', 'wants 3', 'bad'),
      f([[0, 0], [2, 2]], [3, 1], 'no free frame', 'Memory is full, so one page is thrown out to disk.', 'The page replacement algorithm chooses the victim.', 'waits', 'a'),
      f([[0, 0], [3, 1, 'ok'], [2, 2]], [1], 'in memory: 0, 3, 2', 'Page 3 is brought into the empty frame and the table is updated.', 'Swap in, then map', 'waits', 'a'),
      f([[0, 0], [3, 1], [2, 2]], [1], 'try again: found', 'The program runs the same instruction again. This time it works.', 'The program never notices, apart from the delay.', 'running', 'ok'),
    ];
  }

  function fifoStory() {
    const SEQ = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5];
    const F = i => 80 + i * 85;
    const strip = at => SEQ.map((p, i) => box(12 + i * 38, 20, 34, 34, i === at ? 'a' : '', 4) + say(29 + i * 38, 42, String(p))).join('');
    const slots = [0, 1, 2, 3].map(i => box(F(i), 105, 70, 56, '', 6) + note(F(i) + 35, 182, 'frame ' + i)).join('');
    const held = [], order = [];
    let faults = 0;
    const out = SEQ.map((p, at) => {
      const hit = held.includes(p);
      let cap = `Page ${p} is already in memory.`;
      if (!hit) {
        faults++;
        if (held.length < 4) { held.push(p); cap = `Page ${p} is not there. There is an empty frame, so load it.`; }
        else {
          const old = order.shift();
          held[held.indexOf(old)] = p;
          cap = `Page ${p} is missing. Page ${old} came in first, so it goes.`;
        }
        order.push(p);
      }
      const s = strip(at) + slots + held.map((v, i) => tok('pg' + v, F(i) + 10, 115, 50, 36, String(v), v === p ? (hit ? 'ok' : 'bad') : '')).join('');
      return step(s + say(240, 222, `page faults: ${faults}`, hit ? 'ok' : 'bad'), cap, hit ? 'Hit' : 'Page fault');
    });
    out.push(step(say(240, 50, 'the same 12 requests') + card(40, 90, 180, 'mem', 'FIFO', '10 faults', 'bad') + card(260, 90, 180, 'mem', 'Optimal', '6 faults', 'ok'),
      'Optimal throws out the page needed furthest in the future. Nobody can know that, so it is only a yardstick.', 'Optimal is the best possible; FIFO ignores locality.'));
    return out;
  }

  function chance() {
    const X = i => 20 + i * 115;
    const f = (pages, bits, at, cap, term, cls = []) => step(
      say(240, 35, 'second chance') + pages.map((p, i) => card(X(i), 85, 100, 'mem', 'page ' + p, 'bit ' + bits[i], cls[i] || '')).join('') +
      tok('hand', X(at) + 20, 185, 60, 34, 'hand', 'a') + line(X(at) + 50, 182, X(at) + 50, 149), cap, term);
    return [
      step(card(30, 70, 200, 'mem', 'LRU', 'unused the longest') + card(250, 70, 200, 'mem', 'Second chance', 'one bit per page', 'a'),
        'LRU throws out what you have not touched for the longest. Tracking that exactly is costly.', 'Second chance is a cheap imitation of LRU.'),
      f(['A', 'B', 'C', 'D'], [1, 1, 0, 1], 0, 'A hand points at the next candidate. A’s bit is 1: it was used lately.', 'Reference bit', ['a']),
      f(['A', 'B', 'C', 'D'], [0, 1, 0, 1], 1, 'So A is spared. Its bit is wiped to 0 and the hand moves on.', 'Bit 1: clear it, skip the page'),
      f(['A', 'B', 'C', 'D'], [0, 0, 0, 1], 2, 'B is spared the same way. C’s bit is already 0.', 'Bit 0: this is the victim', ['', '', 'bad']),
      f(['A', 'B', 'E', 'D'], [0, 0, 1, 1], 3, 'C leaves, the new page E takes its place, and the hand moves on.', 'The victim is replaced.', ['', '', 'ok']),
      step(card(30, 70, 200, 'proc', 'program', 'touches everything') + card(250, 70, 200, 'file', 'disk', 'busy nonstop', 'bad') + line(234, 99, 244, 99, 'b'),
        'If a program needs far more pages than fit, the computer only swaps.', 'Thrashing'),
    ];
  }

  const def = (title, h, frames) => ({ title, vb: `0 0 480 ${h}`, frames });
  Object.assign(VIZ_STORIES, {
    addrspace: def('Two processes, two memories', 260, addrspace),
    forktree:  def('Every fork() doubles the processes', 240, forktree),
    exec:      def('exec(): same process, new program', 250, execStory),
    argv:      def('What exec() is given', 245, argvStory),
    ctxswitch: def('A context switch', 225, ctxswitch),
    lifecycle: def('The life of a process', 275, lifecycle),
    metrics:   def('Waiting, response and turnaround', 195, metrics),
    rrqueue:   def('Round Robin, turn by turn', 245, rrqueue),
    starve:    def('Priorities and starvation', 250, starve),
    mlfq:      def('Multilevel feedback queue', 260, mlfq),
    cfs:       def('The Completely Fair Scheduler', 210, cfs),
    earlymem:  def('Sharing memory the old way', 245, earlymem),
    locality:  def('Locality', 205, locality),
    vspace:    def('The virtual address space', 295, vspace),
    swap:      def('Swapping pages to disk', 240, swapStory),
    perproc:   def('One page table per process', 285, perproc),
    fragment:  def('Two kinds of wasted memory', 215, fragment),
    fault:     def('A page fault, step by step', 265, faultStory),
    fifo:      def('FIFO page replacement', 240, fifoStory),
    chance:    def('Second chance', 235, chance),
  });

  // ── Which Learn step shows which story ────────────────────────
  const STEP_PICTURES = {
    forkexec: { 'Separate address spaces': 'addrspace', 'After the fork': 'forktree', 'exec() replaces the program': 'exec', 'Arguments start with the program name': 'argv' },
    scheduling: { 'Why we need a scheduler': 'ctxswitch', 'The process lifecycle and preemption': 'lifecycle', 'Scheduling criteria': 'metrics', 'Round Robin (RR)': 'rrqueue',
      'Priority scheduling and real-time': 'starve', 'Multilevel queues and MLFQ': 'mlfq', 'Linux CFS and process types': 'cfs' },
    virtmem: { 'The problem virtual memory solves': 'earlymem', 'Locality': 'locality', 'The virtual address space': 'vspace', 'Why virtual memory is useful': 'swap',
      'The page table and translation': 'perproc', 'Segmentation and fragmentation': 'fragment', 'Running out of memory: demand paging': 'fault',
      'Optimal and FIFO replacement': 'fifo', 'LRU, Second-Chance and thrashing': 'chance' },
  };
  CHAPTERS.forEach(ch => ch.lessons.forEach(l => l.steps.forEach(s => {
    const name = STEP_PICTURES[l.id]?.[s.title];
    if (name) s.viz = name;
  })));
})();
