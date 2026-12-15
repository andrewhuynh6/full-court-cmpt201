// CMPT201 LAB — Mock Final: lectures 7 to 12 and labs 5 to 11, open without unlocking anything.
// The questions are the app's own, written from the course's published topic list.
// It runs on the exam screens in exam.js; answers are kept in this browser so a closed tab can resume.

const MOCK = { minutes: 120, store: 'fc_mock' };

// ch: topic for the score breakdown. lesson: where "Study" sends you after a miss.
const MOCK_QUESTIONS = (() => {
  const mc = (ch, lesson, q, code, opts, ans, exp) => ({ ch, lesson, pts: 1, q, code: code && H_esc(code), opts, ans, exp });
  const short = (ch, lesson, q, model, points) => ({ ch, lesson, pts: 2, type: 'short', q, model, points });
  const long = (ch, lesson, type, q, model, points) => ({ ch, lesson, pts: 4, type, long: true, q, model, points });

  return [
    // ── Multiple choice ──
    mc('t3', 'threads', 'What does this print?',
`int g = 0;
void *f(void *arg) { g++; return NULL; }

int main(void) {
  pthread_t t;
  pthread_create(&t, NULL, f, NULL);
  pthread_join(t, NULL);
  if (fork() == 0) { g++; exit(0); }
  wait(NULL);
  printf("%d\\n", g);
}`, ['0', '1', '2', '3'], 1, 'The thread shares <code>g</code> with main, so it becomes 1. The child gets its own copy, so its <code>g++</code> is not seen by the parent.'),

    mc('t3', 'patterns', 'Why is <code>pthread_cond_wait()</code> called inside a <code>while</code> loop rather than an <code>if</code>?', '',
      ['It returns without holding the mutex', 'The condition can be false again by the time the thread runs', 'A signal always wakes every waiting thread', 'It does not release the mutex, so it must be retried'], 1,
      'A woken thread must take the mutex again first. Another thread may have changed things by then, and wakeups can be spurious, so it checks again.'),

    mc('t3', 'mutex', 'Every thread now takes the mutexes in the same fixed order. Which condition for deadlock does this break?', '',
      ['Mutual exclusion', 'Hold and wait', 'No preemption', 'Circular wait'], 3,
      'With one global order, no cycle of threads waiting on each other can form. They still hold one lock while waiting for the next.'),

    mc('t3', 'patterns', 'Thread B is created first, then thread A. What can this print?',
`sem_t s;                      // sem_init(&s, 0, 0);
void *a(void *x) { printf("A"); sem_post(&s); return NULL; }
void *b(void *x) { sem_wait(&s); printf("B"); return NULL; }`,
      ['AB every time', 'BA every time', 'Either AB or BA', 'Nothing: it deadlocks'], 0,
      'The semaphore starts at 0, so B waits until A posts, whichever thread starts first.'),

    mc('t4', 'fileio', 'What ends up in <code>buf</code>?',
`int fd = open("f", O_RDWR | O_CREAT | O_TRUNC | O_APPEND, 0600);
write(fd, "abcdef", 6);
lseek(fd, 2, SEEK_SET);
write(fd, "XY", 2);
lseek(fd, 0, SEEK_SET);
read(fd, buf, 6);`, ['abXYef', 'XYcdef', 'abcdef', 'cdefXY'], 2,
      'With <code>O_APPEND</code> every write goes to the end, whatever <code>lseek</code> did. The file is <code>abcdefXY</code> and you read its first 6 bytes.'),

    mc('t4', 'filesys', 'After these commands, which names still show the text?',
`echo hi > a
ln a b
ln -s a c
rm a`, ['b only', 'c only', 'Both b and c', 'Neither'], 0,
      '<code>b</code> is a second name for the same i-node. <code>c</code> only stores the path <code>a</code>, which is now gone, so it dangles.'),

    mc('t5', 'afinet', 'A server has called <code>listen()</code> but has not called <code>accept()</code> yet. A TCP client calls <code>connect()</code>. What normally happens?', '',
      ['connect() fails: connection refused', 'connect() succeeds, and the connection waits in the server’s queue', 'connect() blocks until the server calls accept()', 'The server process is terminated'], 1,
      'The kernel completes the connection and holds it in the backlog until <code>accept()</code> takes it.'),

    mc('t5', 'multiclient', 'A socket is non-blocking. The peer is still connected but has sent nothing. What does <code>recv()</code> do?', '',
      ['Returns 0', 'Waits for data', 'Returns -1 and sets errno to EAGAIN or EWOULDBLOCK', 'Returns -1 and closes the socket'], 2,
      'Returning 0 means the peer closed. "Nothing yet" is -1 with <code>EAGAIN</code> or <code>EWOULDBLOCK</code>.'),

    mc('t6', 'pipes', 'What happens?',
`int fd[2]; char c;
pipe(fd);
if (fork() == 0) {
  close(fd[1]);
  while (read(fd[0], &c, 1) > 0) {}
  exit(0);
}
close(fd[0]);
write(fd[1], "hi", 2);
wait(NULL);
close(fd[1]);`, ['The child exits after reading hi', 'The parent gets SIGPIPE', 'The child’s first read() returns 0', 'Both processes wait forever'], 3,
      'The child only sees end of file when every write end is closed. The parent still holds one while it waits for the child.'),

    mc('t7', 'crypto-apps', 'Alice sends Bob a message that only Bob can read, and that Bob can check came from Alice. Which keys does Alice use?', '',
      ['Encrypt with her public key, sign with Bob’s private key', 'Sign with her private key, encrypt with Bob’s public key', 'Sign with her public key, encrypt with Bob’s private key', 'Encrypt and sign with her private key'], 1,
      'Only Alice has her private key, so her signature proves it is her. Only Bob has the private key that opens what was encrypted with his public key.'),

    // ── Short answer ──
    short('t3', 'threads', 'Two threads each run <code>x++</code> 1000 times on a shared <code>x</code> that starts at 0. Why can the result be less than 2000?',
      '<code>x++</code> is several steps: load x, add 1, store it. The threads can interleave, so both load the same old value and one store overwrites the other. A mutex around it (or an atomic) fixes it.',
      ['x++ is load, add, store (not one step)', 'The threads interleave and one update is lost', 'Fix: a mutex or an atomic']),

    short('t3', 'mutex', 'Name the three conditions a solution to the critical section problem must satisfy, and say what each means.',
      'Mutual exclusion: only one thread is in the critical section at a time. Progress: if nobody is in it, one of the threads that wants in gets in without being held up. Bounded waiting: a waiting thread gets its turn after a limited number of others.',
      ['Mutual exclusion: one at a time', 'Progress: a free section gets taken by someone who wants it', 'Bounded waiting: no thread waits forever']),

    short('t3', 'mutex', 'What is the difference between a thread-safe function and a reentrant one? Give one way to make a function reentrant.',
      'A thread-safe function works correctly when several threads call it at once, often by locking. A reentrant function can also be interrupted and called again before it finishes, such as from a signal handler. Keep no static or global state: let the caller pass the buffer, as <code>strtok_r()</code> does.',
      ['Thread-safe: correct with concurrent callers (may lock)', 'Reentrant: safe to call again before the first call finishes', 'No static or global state; the caller passes it in']),

    short('t7', 'crypto-apps', 'In a block chain, someone edits the data in an old block. Why is that noticed?',
      'Each block stores the hash of the block before it. Editing a block changes its hash, so the next block no longer matches. To hide the change, every later block would have to be redone.',
      ['Each block stores the previous block’s hash', 'The edit changes the hash, so the link breaks', 'All later blocks would have to be redone']),

    short('t4', 'fileio', 'Why is writing with <code>fprintf()</code> often cheaper than many small <code>write()</code> calls, and what is the risk?',
      'Each <code>write()</code> is a system call that switches into the kernel. <code>fprintf()</code> collects text in a buffer and writes it in bigger pieces. The risk: data still in the buffer is not in the file yet and can be lost if the program dies.',
      ['System calls are costly (switching into the kernel)', 'Buffering makes fewer, larger writes', 'Unflushed data can be missing or lost']),

    short('t5', 'afinet', 'Why do you write <code>addr.sin_port = htons(8000)</code> and not just <code>8000</code>?',
      'Network byte order is big-endian, while x86 machines are little-endian. <code>htons()</code> swaps the bytes when needed. Without it the server would use a different port (16415).',
      ['The network uses big-endian byte order', 'The host may be little-endian, and htons converts', 'Without it you get a different port number']),

    short('t6', 'shm', 'When would you use <code>shm_open()</code> instead of <code>MAP_ANONYMOUS</code> memory, and why do you then call <code>ftruncate()</code>?',
      '<code>shm_open()</code> gives the memory a name, so unrelated processes can map the same memory. Anonymous memory is only shared with processes forked afterwards. A new shared memory object has size 0, so <code>ftruncate()</code> sets its size.',
      ['A name lets unrelated processes share it', 'Anonymous shared memory only reaches forked relatives', 'A new object is size 0; ftruncate sets the size']),

    short('t6', 'pipes', 'What does <code>dup2()</code> do, and how does a shell use it for <code>ls | wc</code>?',
      '<code>dup2(old, new)</code> makes <code>new</code> refer to the same open file as <code>old</code>. The shell makes a pipe and forks twice. In the <code>ls</code> child it copies the write end onto standard output; in the <code>wc</code> child it copies the read end onto standard input. Unused ends are closed.',
      ['new ends up referring to the same thing as old', 'ls: write end onto stdout', 'wc: read end onto stdin', 'Close the unused ends']),

    short('t7', 'crypto-apps', 'Why does a system store a salted hash instead of the password, and what does the salt protect against?',
      'A hash is one way, so a stolen file does not show the passwords. The salt is random for each user and stored with the hash. The same password then gives different hashes, so a precomputed rainbow table is useless.',
      ['Hashes are one way; passwords are never stored', 'Salt is random per user and stored with the hash', 'Defeats rainbow tables (same password, different hash)']),

    short('t7', 'crypto-apps', 'What is a digital certificate, and how does a browser decide to trust one?',
      'It ties a public key to an identity and is signed by a certificate authority. The browser checks that signature with the authority’s public key, and that authority’s certificate in turn, up to a root it already trusts.',
      ['It binds a public key to an identity', 'A certificate authority signs it', 'Signatures are checked up a chain to a trusted root']),

    // ── Write, trace and explain ──
    long('t3', 'patterns', 'code', 'Threads share a queue with room for <code>N</code> ints. Using one mutex and two condition variables, write <code>void put(int v)</code> and <code>int get(void)</code>. <code>put</code> waits while the queue is full; <code>get</code> waits while it is empty.',
`int q[N], count = 0, head = 0, tail = 0;
pthread_mutex_t m = PTHREAD_MUTEX_INITIALIZER;
pthread_cond_t not_full = PTHREAD_COND_INITIALIZER;
pthread_cond_t not_empty = PTHREAD_COND_INITIALIZER;

void put(int v) {
  pthread_mutex_lock(&m);
  while (count == N)
    pthread_cond_wait(&not_full, &m);
  q[tail] = v;
  tail = (tail + 1) % N;
  count++;
  pthread_cond_signal(&not_empty);
  pthread_mutex_unlock(&m);
}

int get(void) {
  pthread_mutex_lock(&m);
  while (count == 0)
    pthread_cond_wait(&not_empty, &m);
  int v = q[head];
  head = (head + 1) % N;
  count--;
  pthread_cond_signal(&not_full);
  pthread_mutex_unlock(&m);
  return v;
}`, ['Both lock the mutex and unlock it on the way out', 'Waits are in while loops on the right condition', 'pthread_cond_wait is given the mutex', 'Each signals the other side after changing the queue']),

    long('t5', 'multiclient', 'code', '<code>lfd</code> is a TCP socket that is already listening. Write the loop that accepts clients, and a thread function that sends each client back whatever it sends, until it disconnects.',
`void *echo(void *arg) {
  int fd = *(int *)arg;
  free(arg);
  char buf[256];
  ssize_t n;
  while ((n = read(fd, buf, sizeof buf)) > 0)
    write(fd, buf, n);
  close(fd);
  return NULL;
}

void serve(int lfd) {
  for (;;) {
    int fd = accept(lfd, NULL, NULL);
    if (fd == -1) continue;
    int *p = malloc(sizeof *p);
    *p = fd;
    pthread_t t;
    pthread_create(&t, NULL, echo, p);
    pthread_detach(t);
  }
}`, ['accept() in a loop, using the new descriptor for that client', 'One thread per client, each given its own copy of the descriptor', 'Read until 0 or an error, writing back the number of bytes read', 'Close the descriptor, and detach (or join) the thread']),

    long('t6', 'pipes', 'code', 'Write a program where the child runs <code>wc -l</code> and the parent sends it two lines of text through a pipe. The parent waits for the child.',
`int main(void) {
  int fd[2];
  pipe(fd);
  pid_t p = fork();
  if (p == 0) {
    dup2(fd[0], STDIN_FILENO);
    close(fd[0]);
    close(fd[1]);
    execlp("wc", "wc", "-l", (char *)NULL);
    perror("execlp");
    exit(1);
  }
  close(fd[0]);
  write(fd[1], "one\\ntwo\\n", 8);
  close(fd[1]);
  waitpid(p, NULL, 0);
}`, ['pipe() before fork()', 'Child: dup2 the read end onto stdin, then exec wc', 'Both ends closed where unused (child closes the write end)', 'Parent writes, closes the write end, then waits']),

    long('t2', 'alloc', 'short', `The free list, head first, holds these blocks (ignore header sizes):${codeBlock(`A: starts at 0,   size 20
B: starts at 40,  size 40
C: starts at 90,  size 8
D: starts at 120, size 16`)}(a) Which block do first fit, best fit and worst fit each choose for a request of 14? (b) Instead, the block at 80 with size 10 is freed. Show the list after coalescing.`,
      '(a) First fit: A. Best fit: D (smallest that fits). Worst fit: B (largest).<br>(b) B ends at 80 and the freed block ends at 90, where C starts, so all three merge: A (0, 20), then (40, 58), then D (120, 16).',
      ['First fit: A', 'Best fit: D', 'Worst fit: B', 'B, the freed block and C become one block at 40 of size 58']),

    long('t7', 'crypto-apps', 'short', 'Describe how a document is signed and then verified. What happens at verification if the message, the signature or the public key is changed by even one character?',
      'The signer hashes the document and signs the digest with their private key; the signature travels with the document. The verifier hashes the document received and checks the signature against that digest with the signer’s public key. A changed message gives a different digest; a changed signature or a different key no longer matches it. In each case verification fails (in OpenSSL: <code>EVP_DigestVerifyInit</code>, <code>Update</code>, then <code>Final</code> returns something other than 1).',
      ['Sign: hash, then sign the digest with the private key', 'Verify: hash again and check with the public key', 'A changed message gives a different digest', 'Changed signature or key also fails']),
  ];
})();

MOCK_QUESTIONS.forEach((q, i) => {
  q.id = `mock:${i}`;
  QUESTION_INDEX[q.id] = { q, lessonId: q.lesson };   // misses join the review queue
});

// The function list handed out with the real exam. Prototypes only.
const MOCK_REFERENCE = `// Threads
int pthread_create(pthread_t *thread, pthread_attr_t *attr, void *(*funct)(void *), void *arg);
void pthread_exit(void *retval);
int pthread_join(pthread_t thread, void **retval);
int pthread_detach(pthread_t thread);
pthread_t pthread_self(void);

// Mutex, condition variables, semaphores, read-write locks
pthread_mutex_t lock = PTHREAD_MUTEX_INITIALIZER;
int pthread_mutex_lock(pthread_mutex_t *m);
int pthread_mutex_trylock(pthread_mutex_t *m);
int pthread_mutex_unlock(pthread_mutex_t *m);
pthread_cond_t cond = PTHREAD_COND_INITIALIZER;
pthread_cond_wait(pthread_cond_t *c, pthread_mutex_t *m);
pthread_cond_signal(pthread_cond_t *c);
pthread_cond_broadcast(pthread_cond_t *c);
int sem_init(sem_t *s, int pshared, unsigned int value);   // pshared 0: threads, 1: processes
int sem_wait(sem_t *s);
int sem_post(sem_t *s);
int pthread_rwlock_rdlock(pthread_rwlock_t *l);
int pthread_rwlock_wrlock(pthread_rwlock_t *l);

// Unbuffered I/O
int open(const char *path, int flags);                 // O_RDONLY O_WRONLY O_RDWR O_APPEND O_CREAT O_NONBLOCK
int open(const char *path, int flags, mode_t mode);    // S_IRWXU S_IRUSR S_IWUSR S_IRWXG
ssize_t read(int fd, void *buf, size_t count);
ssize_t write(int fd, const void *buf, size_t count);
int close(int fd);
off_t lseek(int fd, off_t offset, int whence);         // SEEK_SET SEEK_CUR SEEK_END
int fcntl(int fd, int op, ...);

// Buffered I/O
FILE *fopen(const char *path, const char *mode);
int fclose(FILE *f);
int fprintf(FILE *f, const char *format, ...);
int fscanf(FILE *f, const char *format, ...);
int fputc(int c, FILE *f);
int fputs(const char *s, FILE *f);
int fgetc(FILE *f);
char *fgets(char *s, int size, FILE *f);
FILE *fdopen(int fd, const char *mode);
int fileno(FILE *f);
int fflush(FILE *f);

// Sockets
int socket(int domain, int type, int protocol);        // AF_UNIX AF_INET AF_INET6, SOCK_STREAM SOCK_DGRAM
int bind(int s, const struct sockaddr *addr, socklen_t len);
int listen(int s, int backlog);
int accept(int s, struct sockaddr *addr, socklen_t *len);
int connect(int s, const struct sockaddr *addr, socklen_t len);
ssize_t send(int s, const void *buf, size_t len, int flags);                 // MSG_DONTWAIT
ssize_t recv(int s, void *buf, size_t len, int flags);                       // MSG_DONTWAIT MSG_PEEK
ssize_t sendto(int s, const void *msg, size_t len, int flags, const struct sockaddr *to, socklen_t tolen);
ssize_t recvfrom(int s, void *buf, size_t len, int flags, struct sockaddr *from, socklen_t *fromlen);
struct sockaddr_un { sa_family_t sun_family; char sun_path[108]; };
struct sockaddr_in { sa_family_t sin_family; in_port_t sin_port; struct in_addr sin_addr; };
struct in_addr { in_addr_t s_addr; };                  // INADDR_LOOPBACK INADDR_ANY

// IPC
int pipe(int fds[2]);
int dup2(int oldfd, int newfd);
int mkfifo(const char *path, mode_t mode);
int unlink(const char *path);
void *mmap(void *addr, size_t len, int prot, int flags, int fd, off_t offset);
     // PROT_READ PROT_WRITE, MAP_SHARED MAP_PRIVATE MAP_ANONYMOUS
int munmap(void *addr, size_t len);
int shm_open(const char *name, int oflag, mode_t mode);
int ftruncate(int fd, off_t length);
int shm_unlink(const char *name);

// General
void *memset(void *s, int c, size_t n);
char *strncpy(char *dst, const char *src, size_t n);
int toupper(int c);   int tolower(int c);
int isalpha(int c);   int isdigit(int c);   int isspace(int c);
int rand(void);
unsigned int sleep(unsigned int seconds);
void *malloc(size_t size);
void free(void *ptr);`;

// ── Saving an unfinished attempt ───────────────────────────────────

function readMock() {
  try {
    const s = JSON.parse(localStorage.getItem(MOCK.store));
    return s && Array.isArray(s.answers) && s.endsAt ? s : null;
  } catch { return null; }
}
function saveMock() {
  const { answers, idx, endsAt, startedAt } = examState;
  try { localStorage.setItem(MOCK.store, JSON.stringify({ answers, idx, endsAt, startedAt })); } catch { /* storage full */ }
}
function clearMock() { localStorage.removeItem(MOCK.store); }

// ── Screens ────────────────────────────────────────────────────────

const mockTotal = () => MOCK_QUESTIONS.reduce((n, q) => n + q.pts, 0);

function mockCardHtml() {
  const rec = AppState.mock || {}, saved = readMock();
  return `<div class="champ-card ready">
    <div class="champ-trophy">${icon('book-open', 34)}</div>
    <div class="round-info">
      <div class="round-label">MOCK FINAL · OPEN NOW</div>
      <div class="round-title">Lectures 7–12 and labs 5–11</div>
      <div class="round-sub">${MOCK_QUESTIONS.length} questions · ${MOCK.minutes / 60} hours${saved ? ' · one attempt in progress' : rec.attempts ? ` · best ${rec.best}%` : ''}</div>
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end">
      <button class="btn btn-gold" onclick="${saved ? 'resumeMock()' : 'showMockIntro()'}">${saved ? 'Resume' : rec.attempts ? 'Retake' : 'Start'}</button>
      ${saved ? '<button class="btn btn-secondary btn-sm" onclick="showMockIntro()">Start over</button>' : ''}
    </div>
  </div>`;
}

function showMockIntro() {
  stopExamTimer(); examState = null;
  activateView('playoffs');
  const count = pts => MOCK_QUESTIONS.filter(q => q.pts === pts).length;
  document.getElementById('view-playoffs').innerHTML = `
    <div class="topbar"><div class="topbar-title">${icon('book-open', 22)} MOCK FINAL</div>
      <div class="topbar-actions"><button class="btn btn-secondary btn-sm" onclick="renderPlayoffs()">← Back</button></div></div>
    <div class="page-wrap"><div class="step-wrap">
      <div class="page-hdr"><h2>Mock final</h2><p>Practice for the real one. These are this app’s own questions, not the course’s.</p></div>
      <div class="panel">
        <ul class="exam-rules">
          <li><strong>${count(1)} multiple choice</strong> (1 pt), <strong>${count(2)} short answers</strong> (2 pts, 2–3 sentences) and <strong>${count(4)} code or reasoning</strong> (4 pts). ${mockTotal()} points.</li>
          <li><strong>${MOCK.minutes / 60} hours</strong>, closed book, with a reference page of function prototypes.</li>
          <li>Multiple choice is marked for you, and the right answer shows straight away. For the rest, tick the key points you covered at the end, or tap Show model answer to peek.</li>
          <li>Your answers are kept on this device, so you can resume. The clock keeps running.</li>
        </ul>
        <button class="btn btn-gold btn-lg" style="margin-top:16px" onclick="startMock()">Begin exam</button>
      </div></div></div>`;
}

// saved: an unfinished attempt to carry on with.
function startMock(saved) {
  if (!saved) clearMock();
  const items = MOCK_QUESTIONS.map(q => ({ q, chId: q.ch, pts: q.pts, self: q.pts > 1 }));
  beginExam({ kind: 'mock', title: 'MOCK FINAL', minutes: MOCK.minutes, items });
  document.getElementById('exam-body').insertAdjacentHTML('beforebegin',
    `<details class="panel mock-ref"><summary>Reference page (function prototypes)</summary>${codeBlock(MOCK_REFERENCE)}</details>`);
  if (saved) {
    const { answers, idx, endsAt, startedAt } = saved;
    Object.assign(examState, { answers, idx: Math.min(idx, items.length - 1), endsAt, startedAt });
    renderExamQuestion();
    saveMock();
    examTick();   // time may have run out while away
  }
}

function resumeMock() {
  const saved = readMock();
  if (saved) startMock(saved); else showMockIntro();
}
