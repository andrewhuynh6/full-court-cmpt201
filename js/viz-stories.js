// CMPT201 LAB — The lesson diagrams, told as stories.
// Each step shows only what is happening now, with a plain sentence (cap) and the real C names or
// exam words under the picture (term). viz.js draws the frames in 2D, viz3d.js in 3D.
//
// A "card" is a thing in the story; its kind picks the header colour: proc (a program or thread),
// client, mem (memory), kernel (locks and other kernel things) or file.

const VIZ_STORIES = (() => {
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const t = (x, y, s, cls = '', anchor = 'middle') =>
    `<text x="${x}" y="${y}" class="vz-t ${cls}" text-anchor="${anchor}">${esc(s)}</text>`;
  const box = (x, y, w, h, cls = '', r = 8) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" class="vz-box ${cls}"/>`;
  const line = (x1, y1, x2, y2, cls = '', head = true) =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="vz-line ${cls}"${head ? ` marker-end="url(#vz-ar-${cls.split(' ')[0] || 'n'})"` : ''}/>`;

  // A titled thing, with an optional second line saying what state it is in.
  const card = (x, y, w, kind, title, state = '', cls = '', stateCls = '') => {
    const h = state ? 58 : 40;
    return box(x, y, w, h, `k-${kind} ${cls}`) + t(x + w / 2, y + 25, title, 'b') + (state ? t(x + w / 2, y + 49, state, 'b ' + stateCls) : '');
  };
  // An arrow with its label at the middle (dx, dy move the label).
  const go = (x1, y1, x2, y2, label, cls = 'a', dx = 0, dy = -18) =>
    line(x1, y1, x2, y2, cls) + (label ? t((x1 + x2) / 2 + dx, (y1 + y2) / 2 + dy, label, 'b ' + cls) : '');
  const say = (x, y, s, cls = '') => t(x, y, s, 'b ' + cls);
  const note = (x, y, s) => t(x, y, s, 's');
  // A real-looking object standing at (x, y): the 3D view builds it, the 2D view shows the emoji.
  const ICON = { server: '🗄️', laptop: '💻', disk: '💽', door: '🚪', 'door-open': '🚪', lock: '🔓', 'lock-shut': '🔒', key: '🔑', 'key-private': '🗝️', person: '🧑', person2: '🧒', ghost: '👻', bell: '🔔' };
  const obj = (type, x, y) => `<text x="${x}" y="${y}" class="vz-t vz-obj" data-obj="${type}" text-anchor="middle">${ICON[type]}</text>`;
  // Keyed things glide from where they were to where they are now.
  const ball = (k, x, y) => `<circle data-k="${k}" cx="${x}" cy="${y}" r="13" class="vz-ball"/>`;
  const tok = (k, x, y, w, h, label, cls = 'a') =>
    `<rect data-k="${k}" x="${x}" y="${y}" width="${w}" height="${h}" rx="8" class="vz-box ${cls}"/>` +
    `<text data-k="${k}-t" x="${x + w / 2}" y="${y + h / 2 + 5}" class="vz-t b" text-anchor="middle">${esc(label)}</text>`;

  const step = (svg, cap, term) => ({ svg, cap, term });

  // ── Memory and pointers ───────────────────────────────────────
  function memory() {
    const x = (v, cls) => card(20, 110, 140, 'mem', 'int x', v, cls);
    const p = v => card(320, 110, 140, 'mem', 'int *p', v);
    const arr = (v, cls) => card(20, 110, 140, 'mem', 'int *arr', v, cls);
    const heap = (state, cls, sc) => card(300, 110, 160, 'mem', 'heap box', state, cls, sc);
    return [
      step(x('42', 'a') + note(90, 196, 'address 100'),
        'x is a box with a number in it. Every box has a house number: its address.', 'In C: int x = 42;   (x lives on the stack)'),
      step(x('42') + note(90, 196, 'address 100') + p('100') + go(316, 139, 166, 139, 'points to'),
        'p is a note that says where x lives. That kind of note is a pointer.', 'In C: int *p = &x;'),
      step(x('7', 'ok') + note(90, 196, 'address 100') + p('100') + go(316, 139, 166, 139, 'write 7', 'ok'),
        'Follow the note to the box and change what is inside. x is now 7.', 'In C: *p = 7;'),
      step(arr('500') + heap('16 bytes') + go(166, 139, 294, 139, 'points to') + note(380, 196, 'address 500'),
        'Need more room? Ask the heap for a new box. arr remembers where it is.', 'In C: arr = malloc(4 * sizeof(int));'),
      step(arr('500', 'bad') + heap('given back', 'bad', 'bad') + go(166, 139, 294, 139, 'old note!', 'b'),
        'You give the box back, but arr still remembers it. Never follow that note!', 'In C: free(arr);   arr is now a dangling pointer'),
      step(arr('NULL', 'ok') + note(240, 144, 'points nowhere'),
        'Erase the note. Now arr points nowhere, so a mistake is easy to catch.', 'In C: arr = NULL;'),
    ];
  }

  function ptrarith() {
    const X = i => 30 + i * 150;
    const f = (p, cap, term, o = {}) => {
      let s = '';
      [10, 20, 30].forEach((v, i) => {
        s += card(X(i), 110, 120, 'mem', `a[${i}]`, String(v), o.hi === i ? 'ok' : '') + note(X(i) + 60, 196, 'address ' + (100 + i * 4));
      });
      s += tok('ptr', X(p) + 30, 30, 60, 34, 'p') + line(X(p) + 60, 68, X(p) + 60, 104, 'a');
      if (o.peek) s += tok('peek', X(o.peek) + 24, 30, 72, 34, 'p + 1', 'ok') + line(X(o.peek) + 60, 68, X(o.peek) + 60, 104, 'ok');
      if (o.jump) s += say(165, 230, '+ 4 bytes (one int)', 'a');
      return step(s, cap, term);
    };
    return [
      f(0, 'Three boxes sit side by side. p points at the first one.', 'In C: int a[3] = {10, 20, 30};  int *p = a;'),
      f(1, 'p++ jumps one whole box. The address grows by 4, not by 1.', 'p++ moves by sizeof(*p) bytes', { jump: 1 }),
      f(1, 'Look inside the box p points at. It holds 20.', '*p is a[1].  p[1] means *(p + 1)', { hi: 1 }),
      f(1, 'p + 1 peeks at the next box. p itself does not move.', 'A char * jumps 1 byte. A double * jumps 8.', { peek: 2 }),
    ];
  }

  // ── Processes ─────────────────────────────────────────────────
  function forkViz() {
    const parent = (state, cls) => card(30, 130, 160, 'proc', 'Parent', state, cls) + obj('person', 110, 110);
    const child = (state, cls, who = 'person2') => card(290, 130, 160, 'proc', 'Child', state, cls) + obj(who, 370, 110);
    return [
      step(card(160, 130, 160, 'proc', 'Program', 'number 100') + obj('person', 240, 110),
        'One program is running. It is about to make a copy of itself.', 'In C: pid = fork();   (this process has PID 100)'),
      step(parent('gets 101') + child('gets 0') + go(196, 159, 284, 159, 'copy'),
        'fork() makes a twin. Now two of them run the same code.', "The parent gets the child's PID (101). The child gets 0."),
      step(parent('waiting', 'a') + child('working', 'ok'),
        'The parent waits while the child does its job.', 'In C: waitpid(pid, &status, 0);'),
      step(parent('busy') + child('zombie', 'bad', 'ghost') + say(240, 230, 'done, but not collected', 'bad'),
        'The child finished, but nobody has checked on it yet. It is a zombie.', 'A zombie keeps its entry in the process table until the parent waits for it.'),
      step(parent('got the news', 'ok') + say(240, 230, 'zombie gone', 'ok'),
        'The parent hears how it went, and the zombie disappears.', 'waitpid() returns 101. WEXITSTATUS(status) is the exit code, 0.'),
    ];
  }

  // ── Threads ───────────────────────────────────────────────────
  function race() {
    const board = (v, cls) => card(165, 20, 150, 'mem', 'counter', v, cls);
    const A = (state, cls) => card(15, 175, 160, 'proc', 'Thread A', state, cls) + obj('person', 95, 155);
    const B = (state, cls) => card(305, 175, 160, 'proc', 'Thread B', state, cls) + obj('person2', 385, 155);
    const readA = go(185, 84, 135, 138, 'read 0', 'a', -50, 0), readB = go(295, 84, 345, 138, 'read 0', 'a', 50, 0);
    return [
      step(board('0') + A('add 1') + B('add 1'),
        'Two threads share one number. Each one wants to add 1.', 'Both run counter++'),
      step(board('0') + A('has 0', 'a') + B('waiting') + readA,
        'A reads the number. It sees 0.', 'Step 1 of counter++: load'),
      step(board('0') + A('has 0') + B('has 0', 'a') + readB,
        'Before A writes anything, B reads too. B also sees 0.', 'The scheduler can switch threads between any two steps.'),
      step(board('0') + A('0 + 1 = 1', 'a') + B('has 0'),
        'A works out 0 plus 1.', 'Step 2: add'),
      step(board('1', 'ok') + A('done', 'ok') + B('has 0') + go(135, 138, 185, 84, 'write 1', 'ok', -52, 0),
        'A writes 1 on the board. So far so good.', 'Step 3: store'),
      step(board('1') + A('done') + B('0 + 1 = 1', 'a'),
        'B still thinks the number is 0, so B also gets 1.', 'B is using an old (stale) copy.'),
      step(board('1, not 2', 'bad') + A('done') + B('done') + go(345, 138, 295, 84, 'write 1', 'b', 52, 0),
        'B writes 1 too. We added twice but only got 1. That is a race.', 'Lost update: load, add and store are three separate steps.'),
    ];
  }

  function mutex() {
    const f = (o, cap, term) => {
      const held = o.lock;
      let s = card(165, 20, 150, 'kernel', 'mutex', held ? 'held by ' + held : 'free', held ? 'a' : 'ok') + obj(held ? 'lock-shut' : 'lock', 125, 62);
      s += card(165, 105, 150, 'mem', 'counter', o.n);
      s += card(10, 185, 165, 'proc', 'Thread A', o.a, o.aCls || '') + card(305, 185, 165, 'proc', 'Thread B', o.b, o.bCls || '');
      s += held === 'A' ? ball('ball', 92, 165) : held === 'B' ? ball('ball', 388, 165) : ball('ball', 345, 48);
      return step(s, cap, term);
    };
    return [
      f({ n: '0', a: 'ready', b: 'ready' }, 'There is one ball. Only the thread holding it may touch the counter.', 'The ball is a mutex: pthread_mutex_t m;'),
      f({ lock: 'A', n: '0', a: 'has the ball', aCls: 'ok', b: 'ready' }, 'A grabs the ball first.', 'In C: pthread_mutex_lock(&m);'),
      f({ lock: 'A', n: '0', a: 'has the ball', aCls: 'ok', b: 'asleep', bCls: 'bad' }, 'B wants it too, but has to wait. B goes to sleep.', 'B is blocked inside pthread_mutex_lock()'),
      f({ lock: 'A', n: '1', a: 'adds 1', aCls: 'ok', b: 'asleep', bCls: 'bad' }, 'A adds 1 while nobody else can touch it.', 'This protected part is the critical section.'),
      f({ n: '1', a: 'done', b: 'wakes up', bCls: 'a' }, 'A puts the ball back, and B wakes up.', 'In C: pthread_mutex_unlock(&m);'),
      f({ lock: 'B', n: '1', a: 'done', b: 'has the ball', bCls: 'ok' }, 'Now B takes the ball.', 'pthread_mutex_lock() returns in B'),
      f({ lock: 'B', n: '2', a: 'done', b: 'adds 1', bCls: 'ok' }, 'B adds 1 to the newest number. Now it is 2.', 'Only one thread at a time is inside the critical section.'),
      f({ n: '2', a: 'done', b: 'done' }, 'Both added, and the answer is right: 2.', 'Mutual exclusion: no lost update'),
    ];
  }

  function deadlock() {
    const l1 = cls => card(170, 40, 140, 'kernel', 'Lock 1', '', cls) + obj(cls ? 'lock-shut' : 'lock', 345, 70);
    const l2 = cls => card(170, 235, 140, 'kernel', 'Lock 2', '', cls) + obj(cls ? 'lock-shut' : 'lock', 345, 265);
    const T1 = (state, cls) => card(10, 130, 150, 'proc', 'Thread 1', state, cls);
    const T2 = (state, cls) => card(320, 130, 150, 'proc', 'Thread 2', state, cls);
    const has1 = go(170, 66, 105, 124, 'has', 'ok', -30, -4), has2 = go(310, 255, 380, 194, 'has', 'ok', 30, 6);
    const wants2 = cls => go(105, 194, 170, 250, 'wants', cls, -42, 6), wants1 = cls => go(380, 124, 314, 66, 'wants', cls, 56, -2);
    return [
      step(l1('') + l2('') + T1('needs both') + T2('needs both'),
        'Two threads, two locks. Each thread needs BOTH locks to finish.', 'Think of two kids who each need both toys.'),
      step(l1('ok') + l2('') + T1('has lock 1', 'ok') + T2('needs both') + has1,
        'Thread 1 takes lock 1.', 'T1: pthread_mutex_lock(&m1);'),
      step(l1('ok') + l2('ok') + T1('has lock 1', 'ok') + T2('has lock 2', 'ok') + has1 + has2,
        'Thread 2 takes lock 2.', 'T2: pthread_mutex_lock(&m2);'),
      step(l1('ok') + l2('ok') + T1('waiting', 'a') + T2('has lock 2', 'ok') + has1 + has2 + wants2('a'),
        'Thread 1 now wants lock 2, but it is taken. So it waits.', 'T1 sleeps while still holding lock 1.'),
      step(l1('bad') + l2('bad') + T1('waiting', 'bad') + T2('waiting', 'bad') + wants2('b') + wants1('b') + say(240, 168, 'STUCK!', 'bad'),
        'Thread 2 wants lock 1. Each waits for the other, forever.', 'Deadlock: a cycle of threads waiting for each other'),
      step(l1('ok') + l2('') + T1('has lock 1', 'ok') + T2('waiting', 'a') + has1 + wants1('a') + say(240, 168, 'no circle', 'ok'),
        'The fix: everyone takes lock 1 first. Then nobody gets stuck.', 'Always lock in the same order in every thread.'),
    ];
  }

  function semaphore() {
    const f = (n, maker, mCls, taker, tCls, cap, term, taken) => {
      let s = note(240, 40, 'a shelf with 4 spaces');
      for (let i = 0; i < 4; i++) s += box(92 + i * 76, 55, 68, 56);
      n.forEach((v, i) => { s += tok('it' + v, 98 + i * 76, 61, 56, 44, '#' + v); });
      if (taken) s += tok('it' + taken, 360, 125, 56, 44, '#' + taken, 'ok');
      s += say(130, 150, 'free spaces: ' + (4 - n.length)) + say(350, 190, 'things: ' + n.length);
      s += card(20, 205, 170, 'proc', 'Maker', maker, mCls) + card(290, 205, 170, 'client', 'Taker', taker, tCls);
      return step(s, cap, term);
    };
    return [
      f([], 'ready', '', 'waiting', '', 'A maker puts things on a shelf. A taker takes them off.', 'Two semaphores: empty = 4, full = 0'),
      f([1], 'puts #1', 'ok', 'waiting', '', 'The maker puts one thing on the shelf.', 'sem_wait(&empty); add item; sem_post(&full);'),
      f([1, 2, 3, 4], 'puts #4', 'ok', 'waiting', '', 'It keeps going until every space is used.', 'Now empty = 0 and full = 4'),
      f([1, 2, 3, 4], 'must wait', 'bad', 'waiting', '', 'No space left, so the maker has to wait. It sleeps.', 'sem_wait(&empty) blocks while empty is 0'),
      f([2, 3, 4], 'wakes up', 'a', 'takes #1', 'ok', 'The taker takes one. That frees a space and wakes the maker.', 'sem_wait(&full); take item; sem_post(&empty);', 1),
      f([2, 3, 4, 5], 'puts #5', 'ok', 'busy', '', 'Now the maker can add number 5.', 'The semaphores stop overflow and stop taking from an empty shelf.'),
    ];
  }

  function condvar() {
    const f = (o, cap, term) => {
      let s = card(165, 20, 150, 'mem', 'ready', o.ready ? 'yes' : 'no', o.ready ? 'ok' : '', o.ready ? 'ok' : 'bad');
      s += say(240, 120, o.lock ? 'lock: ' + o.lock : 'lock: free', o.lock ? 'a' : 'ok') + obj(o.lock ? 'lock-shut' : 'lock', 125, 62);
      s += card(10, 175, 165, 'proc', 'Waiter', o.w, o.wCls || '') + obj('person', 92, 155);
      s += card(305, 175, 165, 'proc', 'Signaler', o.s, o.sCls || '') + obj('person2', 388, 155);
      if (o.wake) s += go(300, 204, 180, 204, 'wake up!', 'a');
      return step(s, cap, term);
    };
    return [
      f({ w: 'needs ready', s: 'busy' }, 'The Waiter needs something to be ready. Asking again and again wastes time.', 'In C: while (!ready) { ... }'),
      f({ lock: 'Waiter', w: 'looks: no', wCls: 'a', s: 'busy' }, 'The Waiter takes the lock and looks. Not ready yet.', 'pthread_mutex_lock(&m);  then check ready'),
      f({ w: 'asleep zzz', s: 'busy' }, 'So it gives the lock back and goes to sleep.', 'pthread_cond_wait(&cv, &m) unlocks AND sleeps in one step'),
      f({ lock: 'Signaler', ready: 1, w: 'asleep zzz', s: 'gets it ready', sCls: 'ok' }, 'The Signaler takes the lock and gets the thing ready.', 'lock(&m);  ready = true;'),
      f({ ready: 1, wake: 1, w: 'asleep zzz', s: 'calls out', sCls: 'a' }, 'Then it calls out to the Waiter: wake up!', 'pthread_cond_signal(&cv);  unlock(&m);'),
      f({ lock: 'Waiter', ready: 1, w: 'checks: yes!', wCls: 'ok', s: 'done' }, 'The Waiter wakes, takes the lock again and checks once more. Ready!', 'It re-checks, which is why it is a while loop and not an if.'),
    ];
  }

  // ── Files ─────────────────────────────────────────────────────
  function fdtable() {
    const slot = (n, label, cls) => card(15, 25 + n * 66, 130, 'kernel', `${n} ${label}`, '', cls);
    const screen = card(320, 40, 145, 'client', 'Screen') + obj('laptop', 392, 135);
    const file = (state, cls) => card(320, 190, 145, 'file', 'log.txt', state, cls) + obj('disk', 285, 262);
    const std = slot(0, 'keyboard') + slot(1, 'output') + slot(2, 'errors');
    const to1 = (cls, label) => go(150, 111, 314, 60, label, cls, 0, -14), to2 = line(150, 177, 314, 66, 'n');
    return [
      step(std + screen + to1('n') + to2,
        'A program has numbered slots. Slots 1 and 2 write to the screen.', '0 = stdin, 1 = stdout, 2 = stderr'),
      step(std + slot(3, 'new', 'a') + screen + file('empty') + to1('n') + to2 + go(150, 243, 314, 222, 'opened', 'a'),
        'Open a file and it gets the lowest free slot: number 3.', 'In C: fd = open("log.txt", O_WRONLY | O_CREAT, 0644);'),
      step(std + slot(3, 'file') + screen + file('empty') + to2 + line(150, 243, 314, 222, 'n') + go(150, 111, 314, 205, 'now here', 'a', 40, -10),
        'Now point slot 1 at the file too.', 'In C: dup2(fd, 1);'),
      step(std + slot(3, 'file') + screen + file('says hi', 'ok') + go(150, 111, 314, 205, 'hi', 'ok', 30, -12),
        'Print "hi". It lands in the file, not on the screen.', 'printf("hi") writes to descriptor 1 (stdout)'),
      step(std + screen + file('says hi', 'ok') + line(150, 111, 314, 205, 'a'),
        'Close slot 3. Slot 1 still reaches the file.', 'In C: close(fd);   This is how > works in a shell.'),
    ];
  }

  function links() {
    const data = card(300, 105, 160, 'file', 'the data', 'inode 77') + obj('disk', 380, 215);
    const name = (y, label, cls) => card(40, y, 130, 'file', label, '', cls);
    const a = name(70, 'a.txt'), b = name(160, 'b.txt');
    const la = go(175, 92, 294, 122, '', 'a'), lb = go(175, 180, 294, 148, '', 'a');
    const post = (cls, state) => card(40, 240, 130, 'client', 'c.txt', state, cls);
    // the signpost's path runs up the left side to the name it was told to look for
    const follow = line(38, 269, 18, 269, 'n', false) + line(18, 269, 18, 90, 'n', false) + line(18, 90, 37, 90, 'n');
    return [
      step(a + data + la,
        'A file is a box of data. a.txt is only a name tag stuck on it.', 'The box is the inode. A directory maps names to inodes. nlink = 1.'),
      step(a + b + data + la + lb,
        'ln sticks a second name tag on the same box.', 'ln a.txt b.txt   (hard link: nlink = 2)'),
      step(a + b + data + la + lb + post('', 'go to a.txt') + follow,
        'ln -s makes a signpost that says: go and look for a.txt.', 'ln -s a.txt c.txt   (symlink: its own inode, which stores a path)'),
      step(b + data + lb + post('bad', 'lost') + follow + say(300, 285, 'a.txt is gone', 'bad'),
        'Remove a.txt. b.txt still reaches the data, but the signpost is lost.', 'rm a.txt: nlink = 1, the data stays. c.txt is now a dangling link.'),
    ];
  }

  // ── Networking ────────────────────────────────────────────────
  function tcpflow() {
    const f = (s, cap, term) => {
      let o = card(20, 94, 130, 'proc', 'Server', s.open ? 'door open' : 'door shut', '', s.open ? 'ok' : 'bad') + obj('server', 85, 78) + obj(s.open ? 'door-open' : 'door', 85, 188);
      o += card(330, 94, 130, 'client', 'Client', 'visitor') + obj('laptop', 395, 80);
      if (s.line) o += line(156, 135, 324, 135, 'ok', false) + say(240, 162, 'private line', 'ok');
      (s.send || []).forEach(([to, label, y, cls]) => { o += to === 'server' ? go(324, y, 156, y, label, cls) : go(156, y, 324, y, label, cls); });
      return step(o, cap, term);
    };
    return [
      f({}, 'Two computers want to talk. The server waits for visitors. The client comes to visit.', 'server and client'),
      f({ open: 1 }, 'The server opens its door and waits.', 'In C: socket(), bind(), listen()'),
      f({ open: 1, send: [['server', 'Knock knock!', 112, 'a']] }, 'The client knocks on the door.', 'In C: socket(), connect()'),
      f({ open: 1, send: [['server', 'Can you hear me?', 62, 'a'], ['client', 'Yes! Can you?', 122, 'a'], ['server', 'Yes!', 182, 'a']] },
        'They check that they can hear each other. Three short messages.', 'Exam words: SYN, SYN-ACK, ACK (the TCP handshake). It finishes before accept() returns.'),
      f({ open: 1, line: 1 }, 'The server gives this visitor a private line. The door stays open for the next one.', 'In C: accept() returns a new descriptor, fd 4'),
      f({ open: 1, line: 1, send: [['server', 'hello', 108, 'ok']] }, 'The client sends a letter that says hello. The server reads it.', 'In C: the client calls write(), the server calls read(4)'),
      f({ open: 1, line: 1, send: [['client', 'hi!', 108, 'ok']] }, 'The server writes back: hi! When they are done, either one can hang up.', 'In C: write(), read(), then close()'),
    ];
  }

  function clients() {
    const who = (state) => ['A', 'B', 'C'].map((n, i) => card(325, 20 + i * 85, 140, 'client', 'Client ' + n, state[i][0], state[i][1])).join('');
    const server = (title, state) => card(20, 105, 160, 'proc', title, state) + obj('server', 100, 88);
    return [
      step(server('Server', 'busy with A') + who([['talking', 'ok'], ['waiting', 'bad'], ['waiting', 'bad']]) + go(184, 134, 319, 50, 'only A', 'ok', -20, -8),
        'One server, one visitor at a time. B and C are stuck outside.', 'The server is blocked in read() for client A.'),
      step(card(10, 105, 120, 'proc', 'Parent', 'at door') + [0, 1, 2].map(i => card(165, 20 + i * 85, 125, 'proc', 'Child ' + 'ABC'[i], '', 'ok') + line(134, 134, 160, 40 + i * 85, 'a') + line(295, 40 + i * 85, 320, 40 + i * 85, 'ok')).join('') +
        who([['served', 'ok'], ['served', 'ok'], ['served', 'ok']]),
        'Idea 1: make a helper for each visitor. Everyone is served at once.', 'fork() for each client. The parent goes back to accept().'),
      step(server('One server', 'watching all') + who([['quiet', ''], ['knocks!', 'ok'], ['quiet', '']]) + line(184, 134, 319, 50, 'n') + go(319, 134, 184, 134, 'B is ready', 'ok') + line(184, 134, 319, 220, 'n'),
        'Idea 2: one server watches everyone and answers whoever is ready.', 'select() watches many descriptors without extra processes.'),
    ];
  }

  function pipe() {
    const tube = (cls, state) => card(175, 105, 130, 'kernel', 'pipe', state, cls);
    const P = (state, cls, title = 'Parent') => card(10, 105, 125, 'proc', title, state, cls);
    const C = (state, cls) => card(345, 105, 125, 'proc', 'Child', state, cls);
    return [
      step(P('in + out', '', 'Program') + tube('', 'empty') + say(240, 200, 'in: fd[1]   out: fd[0]'),
        'A pipe is a tube. Put words in one end and they come out the other.', 'In C: pipe(fd);   a one-way buffer inside the kernel'),
      step(P('in + out') + C('in + out') + tube('', 'empty') + go(139, 134, 169, 134, '') + go(341, 134, 311, 134, ''),
        'fork() makes a child. Now both of them hold both ends.', 'After fork() there are 4 open ends.'),
      step(P('only IN', 'a') + C('only OUT', 'a') + tube('', 'empty'),
        'The parent keeps only the IN end. The child keeps only the OUT end.', 'Parent: close(fd[0]);   Child: close(fd[1]);'),
      step(P('writes', 'ok') + C('waiting') + tube('a', 'holds "Hi!"') + go(139, 134, 169, 134, '', 'ok') + say(155, 90, 'Hi!', 'ok'),
        'The parent drops a note into the tube.', 'In C: write(fd[1], "Hi!", 3);'),
      step(P('only IN') + C('got "Hi!"', 'ok') + tube('', 'empty') + go(311, 134, 341, 134, '', 'ok') + say(325, 90, 'Hi!', 'ok'),
        'The child pulls the note out. Now the tube is empty again.', 'In C: read(fd[0], buf, sizeof buf) returns 3'),
      step(P('closed', 'bad') + C('hears: the end', 'a') + tube('dim', 'no writer'),
        'The parent closes its end. The child learns nothing more is coming.', 'read() returns 0 (EOF). If any write end stays open, read() waits forever.'),
    ];
  }

  function shm() {
    const f = (o, cap, term) => {
      let s = card(165, 175, 150, 'mem', 'shared page', o.val || 'blank', o.cls || '');
      s += card(10, 30, 175, 'proc', 'Process 1', o.m1 ? 'can see it' : 'cannot see') + card(295, 30, 175, 'proc', 'Process 2', o.m2 ? 'can see it' : 'cannot see');
      if (o.w) s += go(98, 94, 185, 170, 'write 42', 'ok', -48, 0); else if (o.m1) s += line(98, 94, 185, 170, 'a');
      if (o.r) s += go(295, 170, 382, 94, 'reads 42', 'ok', 48, 0); else if (o.m2) s += line(382, 94, 295, 170, 'a');
      return step(s, cap, term);
    };
    return [
      f({}, 'Two processes can share one whiteboard. First, make the whiteboard.', 'shm_open("/myshm", ...) then ftruncate(fd, 4096)'),
      f({ m1: 1 }, 'Process 1 opens a window onto the whiteboard.', 'mmap(..., MAP_SHARED, fd, 0) in Process 1'),
      f({ m1: 1, m2: 1 }, 'Process 2 opens its own window onto the SAME whiteboard.', 'Different virtual addresses, same physical page'),
      f({ m1: 1, m2: 1, w: 1, val: '42' }, 'Process 1 writes 42 on it.', '*p = 42;   no system call and no copy'),
      f({ m1: 1, m2: 1, r: 1, val: '42' }, 'Process 2 sees the 42 straight away.', 'Shared memory is the fastest kind of IPC.'),
      f({ m1: 1, m2: 1, val: 'messy', cls: 'bad' }, 'If both write at the same time, it gets messy. So take turns with a lock.', 'Put a process-shared mutex or semaphore inside the page.'),
    ];
  }

  // ── Scheduling and memory management ──────────────────────────
  function schedViz() {
    const KIND = { P1: 'proc', P2: 'client', P3: 'mem', P4: 'file' };
    const gantt = (segs, title, avg, cap, term) => {
      let s = say(240, 40, title);
      segs.forEach(([p, a, b]) => { s += box(16 + a * 28, 90, (b - a) * 28, 52, 'k-' + KIND[p], 4) + say(16 + (a + b) * 14, 122, p); });
      for (let i = 0; i <= 16; i += 4) s += note(16 + i * 28, 170, i + ' ms');
      s += say(240, 215, avg, 'a');
      return step(s, cap, term);
    };
    const jobs = [['P1', 7, 0], ['P2', 4, 2], ['P3', 1, 4], ['P4', 4, 5]].map((p, i) =>
      card(8 + i * 119, 80, 108, KIND[p[0]], p[0], p[1] + ' ms') + note(62 + i * 119, 170, 'comes at ' + p[2])).join('');
    return [
      step(say(240, 40, 'one CPU, four jobs') + jobs,
        'Four jobs want one CPU. Each comes at a different time and needs a different time.', 'Run times 7, 4, 1, 4 ms. Arrival times 0, 2, 4, 5 ms.'),
      gantt([['P1', 0, 7], ['P2', 7, 11], ['P3', 11, 12], ['P4', 12, 16]], 'First come, first served', 'average wait: 4.75 ms',
        'Like a queue at a shop: whoever came first goes first.', 'FCFS, non-preemptive. Waits 0 + 5 + 7 + 7 = 19.'),
      gantt([['P1', 0, 7], ['P3', 7, 8], ['P2', 8, 12], ['P4', 12, 16]], 'Shortest job next', 'average wait: 4 ms',
        'When the CPU is free, pick the quickest waiting job.', 'SJF, non-preemptive. Waits 0 + 6 + 3 + 7 = 16.'),
      gantt([['P1', 0, 2], ['P2', 2, 4], ['P3', 4, 5], ['P2', 5, 7], ['P4', 7, 11], ['P1', 11, 16]], 'Shortest time left', 'average wait: 3 ms',
        'A quicker job may push in and interrupt the one running.', 'SRTF, preemptive. Total wait 12.'),
      gantt([['P1', 0, 3], ['P2', 3, 6], ['P1', 6, 9], ['P3', 9, 10], ['P4', 10, 13], ['P2', 13, 14], ['P1', 14, 15], ['P4', 15, 16]], 'Take turns (3 ms each)', 'average wait: 7 ms',
        'Everyone gets 3 ms, then goes to the back of the line. Fair, but slower here.', 'Round Robin, quantum 3. Total wait 28.'),
    ];
  }

  function freelistViz() {
    const X = a => 12 + a * 1.78;
    const blk = (a, b, used) => box(X(a), 90, X(b) - X(a), 62, used ? 'k-file' : 'k-mem', 4) +
      say((X(a) + X(b)) / 2, 115, used ? 'used' : 'free') + say((X(a) + X(b)) / 2, 141, String(b - a));
    const f = (blocks, head, cap, term) => step(say(240, 55, '256 bytes of memory') + blocks + say(240, 205, head, 'a'), cap, term);
    return [
      f(blk(0, 256), 'free pieces: 1', 'Memory is one long empty shelf of 256 bytes.', 'free list: head → [0: 256]'),
      f(blk(0, 116, 1) + blk(116, 256), 'free pieces: 1', 'You ask for 100. It cuts off 116: your 100 plus a 16 byte label.', 'malloc(100). free list: head → [116: 140]'),
      f(blk(0, 116, 1) + blk(116, 182, 1) + blk(182, 256), 'free pieces: 1', 'You ask for 50 more, so it cuts off 66.', 'malloc(50). free list: head → [182: 74]'),
      f(blk(0, 116) + blk(116, 182, 1) + blk(182, 256), 'free pieces: 2', 'Give the first piece back. Now the empty space is in two separate spots.', 'free(). External fragmentation. List: [0: 116] → [182: 74]'),
      f(blk(0, 116) + blk(116, 182) + blk(182, 256), 'free pieces: 3', 'Give the second back too. Three empty pieces sit side by side.', 'List: [116: 66] → [0: 116] → [182: 74]'),
      f(blk(0, 256), 'free pieces: 1', 'Glue the neighbours together: one big empty shelf again.', 'Coalescing. free list: head → [0: 256]'),
    ];
  }

  function pagingViz() {
    const addr = (y, a, b, ca, cb, la) => box(15, y, 80, 46, ca) + say(55, y + 30, a) + box(95, y, 110, 46, cb) + say(150, y + 30, b) + note(55, y + 66, la) + note(150, y + 66, 'offset');
    const table = hi => say(370, 30, 'page table') + [['00', '01'], ['01', '11'], ['10', '00'], ['11', '10']].map((r, i) =>
      box(285, 45 + i * 46, 170, 40, hi === r[0] ? 'a' : '', 4) + say(370, 72 + i * 46, r[0] + '  →  ' + r[1])).join('');
    return [
      step(say(110, 30, 'an address') + addr(45, '10', '1011', 'a', '', 'page'),
        'An address has two parts: which page, and where on that page.', '101011 = page number 10, offset 1011 (16 byte pages)'),
      step(say(110, 30, 'an address') + addr(45, '10', '1011', 'a', '', 'page') + table('10') + go(62, 132, 279, 157, 'look up', 'a', 6, -10),
        'Look the page up in the table, like a name in a phone book.', 'Page 10 is stored in page frame 00.'),
      step(addr(45, '10', '1011', '', '', 'page') + table('10') + say(110, 160, 'swap 10 for 00', 'ok') + addr(180, '00', '1011', 'ok', 'ok', 'frame') + say(110, 275, 'real address', 'ok'),
        'Swap the page number for the frame number. The offset stays the same.', 'Physical address = 001011'),
    ];
  }

  // ── Operating system ──────────────────────────────────────────
  function osstack() {
    const layer = (y, kind, name, sub, cls) => card(120, y, 220, kind, name, sub, cls);
    const f = (a, k, h) => layer(30, 'proc', 'Your program', 'user mode', a) + layer(130, 'kernel', 'Kernel', 'kernel mode', k) + layer(230, 'file', 'Hardware', 'the machine', h) + obj('laptop', 70, 82) + obj('server', 70, 285);
    return [
      step(f('', '', ''), 'Programs on top, the kernel in the middle, the machine at the bottom.', 'Three layers: user programs, kernel, hardware'),
      step(f('a', '', '') + go(230, 92, 230, 124, 'please print', 'a', 80, 6),
        'A program is not allowed to touch the machine. It has to ask the kernel.', 'The question is a system call, for example write()'),
      step(f('', 'a', 'a') + go(230, 192, 230, 224, 'do it', 'a', 55, 6),
        'The kernel is allowed, so it does the job.', 'The kernel runs in kernel mode and uses a device driver.'),
      step(f('ok', '', '') + go(230, 124, 230, 92, 'done!', 'ok', 55, 6),
        'The answer comes back. Having the kernel in between keeps everyone safe.', 'The call returns and the program continues in user mode.'),
    ];
  }

  function signalsViz() {
    const P = (state, cls) => card(20, 40, 165, 'proc', 'Parent', state, cls) + obj('person', 102, 150);
    const C = (state, cls) => card(295, 40, 165, 'proc', 'Child', state, cls) + obj('person2', 378, 150);
    const K = cls => card(185, 215, 110, 'kernel', 'Kernel', '', cls);
    return [
      step(P('naps', 'a') + C('searching') + K('') + say(102, 190, '"ring = do this"'),
        'The parent says: if someone rings, do this. Then it takes naps.', 'sigaction(SIGINT, handler), then a loop with sleep()'),
      step(P('naps') + C('found it!', 'ok') + K('a') + obj('bell', 300, 170) + go(378, 165, 300, 225, 'ring!', 'a', 40, 10),
        'The child finds the ticket and rings the bell.', 'kill(getppid(), SIGINT)'),
      step(P('wakes!', 'ok') + C('searching') + K('a') + go(180, 225, 102, 165, 'tap tap', 'a', -48, 10),
        'The kernel taps the parent. It stops napping and does its special job.', 'The handler runs, using write(), which is signal safe.'),
      step(P('naps again') + C('searching') + K(''),
        'Then the parent goes back to exactly what it was doing.', 'A signal can arrive at any moment (it is asynchronous).'),
    ];
  }

  function bufio() {
    const f = (full, o, cap, term) => {
      let s = card(10, 70, 135, 'proc', 'Program', o.prog, o.progCls || '') + card(165, 70, 150, 'mem', 'bucket', full + ' of 8', full === 8 ? 'a' : '');
      for (let i = 0; i < 8; i++) s += box(170 + i * 18, 142, 15, 34, i < full ? 'a' : 'dim', 3);
      s += card(340, 70, 130, 'kernel', 'Kernel', o.kern || 'waiting', o.kern ? 'ok' : '');
      if (o.drop) s += go(148, 99, 160, 99, '', 'a');
      if (o.pour) s += go(318, 99, 335, 99, '', 'ok') + say(326, 50, 'all at once', 'ok');
      s += say(240, 225, o.trips);
      return step(s, cap, term);
    };
    return [
      f(1, { prog: 'writes "a"', drop: 1, trips: 'trips: 0' }, 'Carrying one letter at a time is slow, so letters go into a bucket first.', 'fputc() copies into the stdio buffer. No system call yet.'),
      f(5, { prog: 'writes more', drop: 1, trips: 'trips: 0' }, 'The bucket fills up. Still no trip to the kernel.', 'The buffer lives in your own program (user space).'),
      f(8, { prog: 'full!', progCls: 'a', trips: 'trips: 0' }, 'Now the bucket is full.', 'A full buffer is flushed.'),
      f(0, { prog: 'carries on', kern: '4096 bytes', pour: 1, trips: 'trips: 1' }, 'Pour the whole bucket in one trip.', 'One write() system call hands over the whole buffer.'),
      f(0, { prog: 'no bucket', progCls: 'bad', kern: '1 byte', trips: 'trips: 4096' }, 'Without a bucket, 4096 letters would need 4096 trips.', 'Unbuffered write(fd, &c, 1) costs one system call per byte.'),
    ];
  }

  function offsetViz() {
    const fd = (y, n, cls) => card(10, y, 90, 'kernel', 'fd ' + n, '', cls);
    const mark = (y, n, page, cls) => card(170, y, 160, 'mem', 'bookmark ' + n, 'at byte ' + page, cls);
    const book = card(360, 125, 110, 'file', 'data.txt') + obj('disk', 415, 235);
    const L = (y1, y2, cls) => line(104, y1, 165, y2, cls), R = y => line(334, y, 355, 145, 'n');
    return [
      step(fd(60, 3, 'a') + mark(50, 1, 0) + book + L(80, 79, 'a') + R(79),
        'Opening a file gives you a bookmark. The bookmark remembers where you are.', 'open("data.txt") makes an open file description. The offset lives there.'),
      step(fd(60, 3) + fd(210, 4, 'a') + mark(50, 1, 0) + mark(200, 2, 0, 'a') + book + L(80, 79, 'n') + L(230, 229, 'a') + R(79) + R(229),
        'Open the same file again and you get a second, separate bookmark.', 'A second open() gives its own offset.'),
      step(fd(60, 3, 'a') + fd(210, 4) + mark(50, 1, 5, 'a') + mark(200, 2, 0) + book + L(80, 79, 'a') + L(230, 229, 'n') + R(79) + R(229),
        'Reading with number 3 moves only its own bookmark.', 'read(3, buf, 5): bookmark 1 moves to 5, fd 4 is still at 0.'),
      step(fd(60, 3) + fd(135, 5, 'a') + fd(210, 4) + mark(50, 1, 5) + mark(200, 2, 0) + book + L(80, 79, 'n') + L(155, 95, 'a') + L(230, 229, 'n') + R(79) + R(229),
        'dup makes number 5 share the SAME bookmark as number 3.', 'dup(3) returns 5. Both point to one open file description.'),
      step(fd(60, 3, 'ok') + fd(135, 5, 'a') + fd(210, 4) + mark(50, 1, 10, 'ok') + mark(200, 2, 0) + book + L(80, 79, 'n') + L(155, 95, 'a') + L(230, 229, 'n') + R(79) + R(229),
        'Reading with 5 moves that bookmark, so 3 sees the change too.', 'read(5, buf, 5): the offset is now 10. fork() shares offsets the same way.'),
    ];
  }

  function epollViz() {
    const f = (ready, extra, boss, cap, term) => {
      let s = '';
      const doors = extra ? [3, 4, 5, 6, 7] : [3, 4, 5, 6];
      doors.forEach((n, i) => {
        const on = ready === n;
        s += obj(on ? 'door-open' : 'door', 56 + i * 92, 70) + card(14 + i * 92, 110, 84, n === 3 ? 'proc' : 'client', 'fd ' + n, '', on ? 'ok' : '');
        s += line(56 + i * 92, 154, 56 + i * 92, 196, on ? 'a' : 'n', !!on);
      });
      s += card(14, 200, 452, 'kernel', 'one watcher (epoll)', boss, ready ? 'ok' : '');
      return step(s, cap, term);
    };
    return [
      f(0, false, 'asleep', 'One watcher looks after many doors. Nothing is happening, so it sleeps.', 'epoll_wait() blocks until a watched descriptor is ready.'),
      f(5, false, 'go to 5!', 'Someone knocks at door 5. The watcher wakes and goes only there.', 'epoll_wait() returns just the ready ones: [fd 5]'),
      f(0, false, 'asleep', 'Job done, so it goes back to sleep.', 'Quiet connections cost nothing.'),
      f(3, false, 'new visitor!', 'A new visitor arrives at the front door, number 3.', 'fd 3 is the listening socket: call accept(), not read().'),
      f(0, true, 'watching 5', 'The new visitor gets door 7, and the watcher adds it to its list.', 'epoll_ctl(EPOLL_CTL_ADD, 7, ...)'),
    ];
  }

  function mmapViz() {
    const disk = (state, cls) => card(20, 105, 150, 'file', 'data.bin', state, cls) + obj('disk', 95, 220);
    const mem = (x, title, state, cls) => card(x, 105, 150, 'mem', title, state, cls);
    return [
      step(disk('says Hi', 'a') + mem(310, 'your memory', 'says Hi', 'a') + go(176, 134, 304, 134, 'mmap', 'a'),
        'mmap makes a file show up in your memory, like a poster on your desk.', 'File mapping: mmap(..., fd, 0)'),
      step(disk('says Xi', 'ok') + mem(310, 'your memory', 'says Xi', 'ok') + go(304, 134, 176, 134, 'saved', 'ok'),
        'Scribble on the poster, and the file changes too.', "p[0] = 'X' with MAP_SHARED changes the file."),
      step(mem(165, 'blank sheet', 'all zeros', 'a') + say(240, 205, 'no file behind it'),
        'You can also get a blank sheet that comes from no file.', 'Anonymous mapping: MAP_ANONYMOUS, fd = -1'),
      step(mem(20, 'Parent', 'sees 42', 'ok') + mem(310, 'Child', 'sees 42', 'ok') + go(176, 134, 304, 134, 'shared', 'ok'),
        'Make the sheet before fork(), and parent and child share it.', 'MAP_SHARED | MAP_ANONYMOUS, then fork()'),
    ];
  }

  function pingpong() {
    const f = (o, cap, term) => {
      let s = card(20, 110, 160, 'proc', 'ping thread', o.a, o.aCls || '') + obj('person', 100, 90);
      s += card(300, 110, 160, 'proc', 'pong thread', o.b, o.bCls || '') + obj('person2', 380, 90);
      s += o.turn === 'ping' ? ball('ticket', 100, 190) : o.turn === 'pong' ? ball('ticket', 380, 190) : '';
      if (o.pass) s += o.pass === 'pong' ? go(184, 139, 296, 139, 'ticket') : go(296, 139, 184, 139, 'ticket');
      s += say(240, 235, 'on screen: ' + (o.out || ''));
      return step(s, cap, term);
    };
    return [
      f({ turn: 'ping', a: 'has ticket', aCls: 'ok', b: 'waiting' }, 'To speak you need the ticket. Ping starts with it.', 'sem_ping = 1, sem_pong = 0'),
      f({ a: 'says ping', aCls: 'ok', b: 'waiting', out: 'ping' }, 'Ping uses up its ticket and says "ping".', 'sem_wait(&sem_ping) takes it from 1 to 0.'),
      f({ pass: 'pong', turn: 'pong', a: 'waiting', b: 'has ticket', bCls: 'ok', out: 'ping' }, 'Then ping hands pong a ticket.', 'sem_post(&sem_pong): post the OTHER semaphore.'),
      f({ a: 'waiting', b: 'says pong', bCls: 'ok', out: 'ping pong' }, 'Pong uses the ticket and says "pong".', 'sem_wait(&sem_pong) lets pong through.'),
      f({ pass: 'ping', turn: 'ping', a: 'has ticket', aCls: 'ok', b: 'waiting', out: 'ping pong' }, 'Pong hands one back, so they always take turns.', 'sem_post(&sem_ping). Output: ping pong ping pong ...'),
    ];
  }

  // ── Security ──────────────────────────────────────────────────
  const alice = state => card(10, 120, 135, 'client', 'Alice', state) + obj('person', 77, 100);
  const bob = state => card(335, 120, 135, 'client', 'Bob', state) + obj('person2', 402, 100);

  function keysViz() {
    return [
      step(alice('has key') + bob('has key') + obj('key', 77, 215) + obj('key', 402, 215) + go(150, 149, 330, 149, 'locked box'),
        'Secret key: one key locks and unlocks. Both friends need a copy of it.', 'Symmetric (secret-key) encryption. Fast, but the key must be shared safely.'),
      step(alice('gets padlock') + bob('keeps key') + obj('key-private', 402, 215) + obj('lock', 240, 90) + go(330, 149, 150, 149, 'open padlock', 'ok'),
        'Public key: Bob hands out open padlocks and keeps the only key.', 'Public key = the padlock. Private key = the key, which never leaves Bob.'),
      step(alice('locks it') + bob('keeps key') + obj('key-private', 402, 215) + obj('lock-shut', 240, 90) + go(150, 149, 330, 149, 'secret letter'),
        "Alice snaps Bob's padlock shut on her letter and sends it.", "Encrypt with Bob's PUBLIC key. A spy only sees scrambled text."),
      step(alice('done') + bob('opens it') + obj('key-private', 402, 215) + obj('lock', 330, 215) + say(240, 160, 'only Bob can read it', 'ok'),
        "Only Bob's key opens it.", "Decrypt with Bob's PRIVATE key."),
    ];
  }

  function signViz() {
    const photo = (state, cls) => card(10, 110, 135, 'file', 'photo', state, cls);
    const print = (v, cls) => card(185, 110, 125, 'mem', 'fingerprint', v, cls);
    const right = (title, state, cls) => card(350, 110, 120, 'kernel', title, state, cls);
    return [
      step(photo('original', 'a') + print('9f3a', 'a') + go(149, 139, 181, 139, ''),
        'Make a fingerprint of the photo. Change one dot and the fingerprint changes.', 'hash(photo) = 9f3a...'),
      step(photo('original') + print('9f3a') + right('seal', 'signed', 'a') + go(314, 139, 346, 139, '') + obj('key-private', 410, 100),
        'Seal the fingerprint with your private key. That seal is your signature.', 'signature = Sign(hash, private key)'),
      step(photo('posted') + card(185, 110, 125, 'kernel', 'seal', 'signature') + card(350, 110, 120, 'kernel', 'public key', 'to check') + obj('key', 410, 100),
        'Share the photo, the seal and your public key.', 'Anyone can download all three.'),
      step(photo('downloaded') + print('9f3a', 'ok') + right('seal says', '9f3a', 'ok') + say(240, 220, 'they match: real', 'ok'),
        'A friend checks that the fingerprints match. They do, so the photo is real.', 'Verify the signature with your public key: VALID'),
      step(photo('edited!', 'bad') + print('71c0', 'bad') + right('seal says', '9f3a', '') + say(240, 220, 'no match: rejected', 'bad'),
        'Someone changes the photo. Now the fingerprints do not match.', 'REJECTED. Nobody can make a new seal without your private key.'),
    ];
  }

  function byteOrder() {
    const cell = (k, x, y, v, cls) => tok(k, x, y, 90, 50, v, cls);
    const row = (y, name) => say(70, y + 32, name) + note(205, y + 74, 'first') + note(305, y + 74, 'second');
    const f = (net, cap, term) => step(say(240, 32, 'the number 0x3039') + row(55, 'You') + row(165, 'Network') +
      cell('h-lo', 160, 55, '39', 'a') + cell('h-hi', 260, 55, '30', 'ok') +
      (net ? cell('n-hi', 160, 165, '30', 'ok') + cell('n-lo', 260, 165, '39', 'a') : box(160, 165, 90, 50, 'dim') + box(260, 165, 90, 50, 'dim')) +
      (net === 2 ? go(405, 190, 405, 80, 'swap', 'a', 40, 0) : net ? go(405, 80, 405, 190, 'swap', 'a', 40, 0) : ''), cap, term);
    return [
      f(0, 'This number has two halves, 30 and 39. Your computer stores the small half first.', 'Port 12345 = 0x3039. Your machine is little-endian.'),
      f(1, 'The network wants the big half first, so swap them before sending.', 'htons(): host to network order (big-endian)'),
      f(2, 'The other computer swaps back into its own order. Single letters never need this.', 'ntohs(): network to host order'),
    ];
  }

  function certChain() {
    const os = (state, cls) => card(8, 125, 140, 'proc', 'Your OS', state, cls) + obj('laptop', 78, 105);
    const ca = (state, cls) => card(170, 125, 140, 'kernel', 'DigiCert', state, cls);
    const site = (state, cls) => card(332, 125, 140, 'client', 'Instagram', state, cls) + obj('server', 402, 105);
    return [
      step(os('unsure') + site('shows ID card', 'a') + go(328, 154, 152, 154, 'trust me?', 'a'),
        'Instagram shows an ID card. Why should you believe it?', 'A certificate says: this public key belongs to Instagram.'),
      step(os('') + ca('stamps it', 'a') + site('ID card') + say(240, 215, 'trusted office', 'a'),
        'A trusted office called DigiCert has stamped that card.', "DigiCert signed the certificate with DigiCert's private key."),
      step(os('knows stamp', 'ok') + ca('stamp is good', 'ok') + site('trusted', 'ok') + say(240, 215, 'verified', 'ok'),
        "Your computer already knows DigiCert's stamp, so it checks it and trusts the card.", "Your OS ships with the certificate authority's public key."),
      step(os('hacked', 'bad') + ca('?') + site('?') + say(240, 215, 'trust nothing', 'bad'),
        'But if your own computer is hacked, you cannot trust anything.', 'The OS is the root of trust.'),
    ];
  }

  const def = (title, h, frames, o = {}) => ({ title, vb: `0 0 480 ${h}`, frames, ...o });
  return {
    memory:    def('Stack, heap and pointers', 220, memory),
    ptrarith:  def('Pointer arithmetic steps by element size', 250, ptrarith),
    fork:      def('fork(), wait() and zombies', 250, forkViz),
    race:      def('Race condition: a lost update', 250, race),
    mutex:     def('A mutex serializes the critical section', 260, mutex),
    deadlock:  def('Deadlock: a cycle of waiting', 290, deadlock),
    semaphore: def('Semaphores: producer and consumer', 280, semaphore),
    condvar:   def('Condition variable: wait, signal, wake', 250, condvar),
    fdtable:   def('File descriptors and dup2', 285, fdtable),
    links:     def('Hard links vs symbolic links', 310, links),
    tcpflow:   def('A TCP conversation', 250, tcpflow, { letter: true }),
    clients:   def('Serving many clients', 265, clients, { letter: true }),
    pipe:      def('A pipe between parent and child', 230, pipe, { letter: true }),
    shm:       def('Shared memory between two processes', 250, shm),
    sched:     def('CPU scheduling: the same four processes', 230, schedViz),
    freelist:  def('A heap allocator and its free list', 230, freelistViz),
    paging:    def('Paging: virtual to physical address', 290, pagingViz),
    osstack:   def('The OS stack and a system call', 305, osstack),
    signals:   def('A signal from child to parent', 270, signalsViz, { letter: true }),
    bufio:     def('Buffered I/O: many writes, one system call', 240, bufio),
    offset:    def('File offsets: separate open vs dup', 270, offsetViz),
    epoll:     def('epoll: only the ready descriptors', 265, epollViz),
    mmap:      def('mmap: file mapping vs anonymous mapping', 235, mmapViz),
    pingpong:  def('Ping-pong with two semaphores', 250, pingpong),
    keys:      def('Secret key vs public key', 240, keysViz, { letter: true }),
    sign:      def('Hash and digital signature', 240, signViz),
    byteorder: def('Byte order: host vs network', 260, byteOrder),
    certchain: def('Certificates and the chain of trust', 235, certChain),
  };
})();
