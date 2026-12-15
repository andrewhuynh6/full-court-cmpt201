// CMPT201 LAB — Labs 8 and 9: threads with a shared hash table, and a threaded socket server.

(() => {
  const c = String.raw;
  const HEAD = c`#include <fcntl.h>
#include <pthread.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
static void ok(int pass, const char *what) { printf("%s %s\n", pass ? "✓" : "✗", what); fflush(stdout); }
`;

  // ── Lab 8 ───────────────────────────────────────────────────────
  // The online compiler has no uthash, so this stands in for it: same macro names, kept as a linked list.
  // ut_pause() and ut_unlock() are defined by the test program, to watch how the lock is used.
  const UTHASH = { file: 'uthash.h', code: c`#ifndef UTHASH_H
#define UTHASH_H
#include <string.h>
#include <pthread.h>
typedef struct UT_hash_handle { void *next; const char *key; } UT_hash_handle;
void ut_pause(int where);                 // 0 = after a find, 1 = before an add
int ut_unlock(pthread_mutex_t *m);         // pthread_mutex_unlock, with a counter
#define pthread_mutex_unlock(m) ut_unlock(m)
#define UT_NEXT(head, e) ((__typeof__(head))(e)->hh.next)
#define HASH_FIND_STR(head, findstr, out) do {                        \
    __typeof__(head) ut_e = (head);                                   \
    while (ut_e && strcmp(ut_e->hh.key, (findstr)) != 0)              \
      ut_e = UT_NEXT(head, ut_e);                                     \
    ut_pause(0);                                                      \
    (out) = ut_e;                                                     \
  } while (0)
#define HASH_ADD_STR(head, field, add) do {                           \
    ut_pause(1);                                                       \
    (add)->hh.key = (add)->field;                                     \
    (add)->hh.next = NULL;                                            \
    if (!(head)) (head) = (add);                                      \
    else {                                                            \
      __typeof__(head) ut_t = (head);                                 \
      while (ut_t->hh.next) ut_t = UT_NEXT(head, ut_t);               \
      ut_t->hh.next = (add);                                          \
    }                                                                 \
  } while (0)
#define HASH_COUNT(head) ({ unsigned ut_n = 0;                        \
    for (__typeof__(head) ut_c = (head); ut_c; ut_c = UT_NEXT(head, ut_c)) ut_n++; \
    ut_n; })
#define HASH_ITER(h, head, el, tmp)                                   \
  for ((el) = (head), (tmp) = (el) ? (__typeof__(head))(el)->h.next : NULL; (el); \
       (el) = (tmp), (tmp) = (el) ? (__typeof__(head))(el)->h.next : NULL)
#define HASH_SORT(head, cmp) do {                                     \
    __typeof__(head) ut_done = NULL;                                  \
    while (head) {                                                    \
      __typeof__(head) ut_e = (head);                                 \
      (head) = UT_NEXT(head, ut_e);                                   \
      __typeof__(head) *ut_at = &ut_done;                             \
      while (*ut_at && (cmp)(*ut_at, ut_e) <= 0)                      \
        ut_at = (__typeof__(head) *)&(*ut_at)->hh.next;               \
      ut_e->hh.next = *ut_at;                                         \
      *ut_at = ut_e;                                                  \
    }                                                                 \
    (head) = ut_done;                                                 \
  } while (0)
#endif
` };

  const WORDS = c`#define WORD_LEN 32

struct word_count {
  char word[WORD_LEN];   // the key
  int count;
  UT_hash_handle hh;     // makes the struct hashable
};
`;

  const sortStarter = c`#include <string.h>
#include "uthash.h"

` + WORDS + c`
// Negative if a goes first, positive if b goes first, 0 if equal.
int by_word(struct word_count *a, struct word_count *b) {
  // TODO
  return 0;
}

void sort_table(struct word_count **table) {
  // TODO: sort *table with by_word
}
`;

  const sortSolution = c`#include <string.h>
#include "uthash.h"

` + WORDS + c`
int by_word(struct word_count *a, struct word_count *b) {
  return strcmp(a->word, b->word);
}

void sort_table(struct word_count **table) {
  HASH_SORT(*table, by_word);
}
`;

  const joinStarter = c`#include <pthread.h>
#include <stdio.h>

struct job {
  const char **words;   // the first word of this job
  int n;                // how many words it has
};

void *count_chunk(void *arg);   // given: counts the words of one struct job

// Split words[0..n) between nthreads threads running count_chunk,
// then wait for them all. nthreads is at most 8.
void count_parallel(const char **words, int n, int nthreads) {
  // TODO
}
`;

  const joinSolution = c`#include <pthread.h>
#include <stdio.h>

struct job {
  const char **words;
  int n;
};

void *count_chunk(void *arg);

void count_parallel(const char **words, int n, int nthreads) {
  pthread_t threads[8];
  struct job jobs[8];                // one per thread, alive until the joins
  int size = n / nthreads;
  for (int i = 0; i < nthreads; i++) {
    jobs[i].words = words + i * size;
    jobs[i].n = i == nthreads - 1 ? n - i * size : size;   // last one takes the rest
    pthread_create(&threads[i], NULL, count_chunk, &jobs[i]);
  }
  for (int i = 0; i < nthreads; i++)
    pthread_join(threads[i], NULL);
}
`;

  const safeTop = c`#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include "uthash.h"

` + WORDS + c`
struct job {
  const char **words;
  int n;
  struct word_count **table;   // shared by every thread
  pthread_mutex_t *lock;       // shared by every thread
};
`;

  const safeBody = (before, after) => c`
void *count_chunk(void *arg) {
  struct job *job = arg;
  for (int i = 0; i < job->n; i++) {` + before + c`
    struct word_count *w = NULL;
    HASH_FIND_STR(*job->table, job->words[i], w);
    if (w) {
      w->count++;
    } else {
      w = malloc(sizeof *w);
      snprintf(w->word, WORD_LEN, "%s", job->words[i]);
      w->count = 1;
      HASH_ADD_STR(*job->table, word, w);
    }` + after + c`
  }
  return NULL;
}
`;

  Labs.add({
    n: 8, title: 'Threads and a shared hash table', url: 'https://cmpt201.cs.sfu.ca/cmpt-201/labs/lab8-uthash/',
    ideas: `<ul>
      <li><strong>uthash</strong> gives C a hash table through macros. Put a <code>UT_hash_handle hh</code> in your struct.</li>
      <li><code>HASH_FIND_STR</code> looks a word up, <code>HASH_ADD_STR</code> adds it, <code>HASH_SORT</code> orders the table.</li>
      <li>One thread per chunk of words: <code>pthread_create</code> with its own argument, then <code>pthread_join</code> them all.</li>
      <li>The table is shared, so "find, then add or count" must happen under one lock. Lock per word, not for the whole loop.</li>
      <li><strong>ThreadSanitizer</strong> (<code>-fsanitize=thread</code>) reports two threads touching the same data with no lock.</li>
    </ul>
    <div class="code-block">WARNING: ThreadSanitizer: data race
  Write of size 4 by thread T2:
    #0 count_chunk lab8.c:31
  Previous write of size 4 by thread T1:
    #0 count_chunk lab8.c:31</div>
    <p class="crs-note">The online compiler has neither uthash nor ThreadSanitizer. These tasks use a small stand-in with the same macro names, and test your locking themselves.</p>`,
    tasks: [
      {
        name: 'Sort the table',
        ask: '<p>Sort the word table alphabetically: write the compare function, then sort with it.</p>',
        hint: '<code>strcmp</code> already returns negative, zero or positive. <code>HASH_SORT</code> takes the head of the table and the compare function.',
        checks: 5, yes: 'The table comes out in alphabetical order.',
        headers: [UTHASH],
        files: [{ name: 'sort.c', starter: sortStarter }],
        driver: HEAD + '#include "uthash.h"\n' + WORDS + c`void ut_pause(int where) {}
int ut_unlock(pthread_mutex_t *m) { return (pthread_mutex_unlock)(m); }
int by_word(struct word_count *, struct word_count *);
void sort_table(struct word_count **);
int main(void) {
  struct word_count x = {"ant", 1, {0, 0}}, y = {"bee", 1, {0, 0}};
  ok(by_word(&x, &y) < 0, "by_word(ant, bee) is negative");
  ok(by_word(&y, &x) > 0, "by_word(bee, ant) is positive");
  ok(by_word(&x, &x) == 0, "by_word(ant, ant) is 0");
  const char *in[] = {"the", "quick", "brown", "fox", "jumps", "over", "lazy", "dog"};
  int counts[] = {4, 1, 2, 2, 1, 1, 1, 1};
  struct word_count *table = NULL, *e, *tmp;
  for (int i = 0; i < 8; i++) {
    struct word_count *w = malloc(sizeof *w);
    strcpy(w->word, in[i]);
    w->count = counts[i];
    HASH_ADD_STR(table, word, w);
  }
  sort_table(&table);
  char words[300] = "", all[400] = "";
  HASH_ITER(hh, table, e, tmp) {
    sprintf(words + strlen(words), "%s ", e->word);
    sprintf(all + strlen(all), "%s:%d ", e->word, e->count);
  }
  char msg[400];
  snprintf(msg, sizeof msg, "sorted order, got: %s", words);
  ok(!strcmp(words, "brown dog fox jumps lazy over quick the "), msg);
  ok(!strcmp(all, "brown:2 dog:1 fox:2 jumps:1 lazy:1 over:1 quick:1 the:4 "), "every word kept its count");
}
`,
        solution: [sortSolution],
      },
      {
        name: 'Start and join',
        ask: '<p>Count the words on <code>nthreads</code> threads. Every word must be counted exactly once, even when the words do not divide evenly, and no thread may still be running when you return.</p>',
        hint: 'Give each thread its <em>own</em> <code>struct job</code> (an array of them), and let the last one take the remainder. Create them all first, then join them all.',
        checks: 6, yes: 'Every word counted once, on your own threads, all joined.',
        files: [{ name: 'parallel.c', starter: joinStarter }],
        driver: HEAD + c`struct job { const char **words; int n; };
void count_parallel(const char **, int, int);
static pthread_mutex_t m = PTHREAD_MUTEX_INITIALIZER;
static pthread_t main_thread;
static int seen[32], calls, done, own, stray, total;
void *count_chunk(void *arg) {
  struct job *job = arg;
  pthread_mutex_lock(&m);
  calls++;
  if (!pthread_equal(pthread_self(), main_thread)) own++;
  pthread_mutex_unlock(&m);
  usleep(20000);
  pthread_mutex_lock(&m);
  for (int i = 0; i < job->n && i < 64; i++) {
    int w = atoi(job->words[i] + 1);
    if (w >= 0 && w < total) seen[w]++; else stray++;
  }
  done++;
  pthread_mutex_unlock(&m);
  return NULL;
}
static void test(int n, int threads) {
  static char text[32][8];
  static const char *words[32];
  for (int i = 0; i < n; i++) { sprintf(text[i], "w%d", i); words[i] = text[i]; }
  memset(seen, 0, sizeof seen);
  calls = done = own = stray = 0;
  total = n;
  count_parallel(words, n, threads);
  int finished = done;
  usleep(100000);
  int once = !stray;
  for (int i = 0; i < n; i++) if (seen[i] != 1) once = 0;
  char msg[160];
  snprintf(msg, sizeof msg, "%d words, %d threads: every word counted exactly once", n, threads);
  ok(once, msg);
  snprintf(msg, sizeof msg, "%d words, %d threads: %d new threads, all finished before you returned", n, threads, threads);
  ok(calls == threads && own == threads && finished == threads, msg);
}
int main(void) {
  main_thread = pthread_self();
  test(8, 2);
  test(10, 3);
  test(3, 4);
}
`,
        solution: [joinSolution],
      },
      {
        name: 'Make it thread-safe',
        ask: '<p>This works with one thread and breaks with several. Add the locking to <code>count_chunk</code>.</p>',
        hint: 'Lock <code>job-&gt;lock</code> at the start of each pass through the loop and unlock it at the end. Finding and adding must be under the same hold.',
        checks: 5, yes: 'The shared table is safe: one entry per word, every count right.',
        headers: [UTHASH],
        files: [{ name: 'safe.c', starter: safeTop + safeBody('', '') }],
        driver: HEAD + '#include "uthash.h"\n' + WORDS + c`struct job { const char **words; int n; struct word_count **table; pthread_mutex_t *lock; };
void *count_chunk(void *);
static pthread_mutex_t lock = PTHREAD_MUTEX_INITIALIZER;
static int strict, slow, unlocked, unlocks_seen, at_find, split;
int ut_unlock(pthread_mutex_t *m) { unlocks_seen++; return (pthread_mutex_unlock)(m); }
void ut_pause(int where) {
  if (strict && pthread_mutex_trylock(&lock) == 0) { unlocked++; (pthread_mutex_unlock)(&lock); }
  if (strict) { if (where == 0) at_find = unlocks_seen; else if (unlocks_seen != at_find) split++; }
  if (slow) usleep(200);
}
int main(void) {
  const char *five[] = {"ant", "bee", "cat", "dog", "eel"};
  static const char *words[100];
  for (int i = 0; i < 100; i++) words[i] = five[i % 5];
  struct word_count *table = NULL, *e, *tmp;
  struct job one = {words, 25, &table, &lock};
  strict = 1;
  count_chunk(&one);
  strict = 0;
  ok(unlocked == 0, "the table is only touched while the lock is held");
  ok(unlocks_seen > 0 && split == 0, "a word is looked up and added under one hold of the lock");
  int free_again = pthread_mutex_trylock(&lock) == 0;
  ok(free_again, "the lock is free again when the job ends");
  if (free_again) (pthread_mutex_unlock)(&lock);
  else return 0;
  table = NULL;
  slow = 1;
  pthread_t t[4];
  struct job jobs[4];
  for (int i = 0; i < 4; i++) {
    jobs[i] = (struct job){words + i * 25, 25, &table, &lock};
    pthread_create(&t[i], NULL, count_chunk, &jobs[i]);
  }
  for (int i = 0; i < 4; i++) pthread_join(t[i], NULL);
  int entries = 0, right = 0;
  HASH_ITER(hh, table, e, tmp) { entries++; if (e->count == 20) right++; }
  char msg[120];
  snprintf(msg, sizeof msg, "4 threads: each of the 5 words stored once, found %d entries", entries);
  ok(entries == 5, msg);
  ok(entries == 5 && right == 5, "4 threads: every word counted 20 times");
}
`,
        solution: [safeTop + safeBody(c`
    pthread_mutex_lock(job->lock);`, c`
    pthread_mutex_unlock(job->lock);`)],
      },
    ],
    quiz: [
      { q: 'ThreadSanitizer shows a "Write by thread T2" and a "Previous write by thread T1" at the same line. What does that mean?', opts: ['The line has a syntax error', 'One thread was joined twice', 'Two threads changed the same data with nothing ordering them', 'The program ran out of memory'], ans: 2, exp: 'That is a data race: protect that data with one lock.' },
      { q: 'Why is it not enough to lock inside the find and, separately, inside the add?', opts: ['Two threads can both find nothing, then both add the same word', 'Locks can only be used once', 'HASH_ADD_STR takes its own lock', 'It is enough'], ans: 0, exp: 'The gap between find and add is the race, so one hold must cover both.' },
    ],
  });

  // ── Lab 9 ───────────────────────────────────────────────────────
  const NET_HEAD = HEAD + c`#include <arpa/inet.h>
#include <sys/socket.h>
#include <sys/wait.h>
struct client { int fd; int id; };
static int has(const char *all, const char *s) { return strstr(all, s) != NULL; }
static void take(int fd, char *out, size_t cap) {
  size_t n = 0; ssize_t r;
  while (n + 1 < cap && (r = read(fd, out + n, cap - 1 - n)) > 0) n += r;
  out[n] = 0;
}
static void show(const char *out) {
  printf("Your program printed:\n");
  for (const char *p = out; *p && *p != 1;) {
    const char *end = strchr(p, '\n');
    int len = end ? (int)(end - p) : (int)strlen(p);
    printf("  %.*s\n", len, p);
    p += len + (end != NULL);
  }
}
`;

  const handleTop = c`#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>

struct client {
  int fd;   // the socket for this client
  int id;
};

static int total = 0;   // messages from all clients together
static pthread_mutex_t lock = PTHREAD_MUTEX_INITIALIZER;
`;

  const serverTop = c`#include <arpa/inet.h>
#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include <sys/socket.h>
#include <unistd.h>

#define PORT 9000

struct client {
  int fd;
  int id;
};

// Given: prints this client's messages, then closes fd and frees arg.
void *handle_client(void *arg);
`;

  Labs.add({
    n: 9, title: 'Socket programming', url: 'https://cmpt201.cs.sfu.ca/cmpt-201/labs/lab9-socket-programming/',
    ideas: `<ul>
      <li>Server: <code>socket</code> → <code>bind</code> → <code>listen</code> → <code>accept</code>. Client: <code>socket</code> → <code>connect</code>.</li>
      <li><code>accept</code> returns a <strong>new</strong> socket for that one client. The listening one keeps listening.</li>
      <li>One thread per client, so a quiet client never blocks the others.</li>
      <li><code>read</code> returns 0 when the other side has closed. That is the thread's cue to finish.</li>
    </ul>
    <p>Read this client, then try the quiz:</p>
    <div class="code-block">int main(void) {
  int fd = socket(AF_INET, SOCK_STREAM, 0);
  struct sockaddr_in addr = {0};
  addr.sin_family = AF_INET;
  addr.sin_port = htons(9000);
  inet_pton(AF_INET, "127.0.0.1", &amp;addr.sin_addr);
  connect(fd, (struct sockaddr *)&amp;addr, sizeof addr);

  char line[256];
  while (fgets(line, sizeof line, stdin) &amp;&amp; strlen(line) > 1)
    write(fd, line, strlen(line));

  close(fd);
}</div>`,
    tasks: [
      {
        name: 'handle_client',
        ask: `<p>Write the thread for one client. <code>arg</code> is a <code>struct client *</code> that was <code>malloc</code>'d for you.</p>
          <ul><li>Read until the client disconnects.</li>
          <li>For each message add 1 to <code>total</code> (under the lock) and print <code>Msg #3; Client 2: hello</code></li>
          <li>Then print <code>Ending thread for client 2</code>, close the socket and free <code>arg</code>.</li></ul>`,
        hint: 'Read into <code>sizeof buf - 1</code> bytes and set <code>buf[n] = \'\\0\'</code>: what arrives has no terminator.',
        checks: 5, yes: 'Two clients handled at once, numbered and cleaned up.',
        files: [{ name: 'handle.c', starter: handleTop + c`
void *handle_client(void *arg) {
  // TODO
  return NULL;
}
` }],
        driver: NET_HEAD + c`void *handle_client(void *);
static void say(int fd, const char *s) { send(fd, s, strlen(s), MSG_NOSIGNAL); usleep(60000); }
int main(void) {
  int p[2], status;
  if (pipe(p)) return 1;
  pid_t child = fork();
  if (child == 0) {
    dup2(p[1], 1); close(p[0]); close(p[1]);
    int a[2], b[2];
    socketpair(AF_UNIX, SOCK_SEQPACKET, 0, a);
    socketpair(AF_UNIX, SOCK_SEQPACKET, 0, b);
    struct client *x = malloc(sizeof *x), *y = malloc(sizeof *y);
    x->fd = a[1]; x->id = 1; y->fd = b[1]; y->id = 2;
    pthread_t s, t;
    pthread_create(&s, NULL, handle_client, x);
    pthread_create(&t, NULL, handle_client, y);
    say(a[0], "alpha"); say(b[0], "bravo, the long one"); say(a[0], "charlie"); say(b[0], "hi");
    close(a[0]); usleep(60000); close(b[0]);
    pthread_join(s, NULL);
    pthread_join(t, NULL);
    printf("\001returned %d %d\n", fcntl(a[1], F_GETFD) == -1, fcntl(b[1], F_GETFD) == -1);
    fflush(stdout);
    _exit(0);
  }
  close(p[1]);
  static char out[4000];
  take(p[0], out, sizeof out);
  waitpid(child, &status, 0);
  ok(has(out, "Msg #1; Client 1: alpha\n") && has(out, "Msg #3; Client 1: charlie\n"), "client 1's messages show their number, ID and text");
  ok(has(out, "Msg #2; Client 2: bravo, the long one\n") && has(out, "Msg #4; Client 2: hi\n"), "client 2's too, with nothing left over from the longer message");
  ok(has(out, "Ending thread for client 1\n") && has(out, "Ending thread for client 2\n"), "each thread says it is ending");
  ok(has(out, "\001returned"), "both threads return once their client disconnects");
  ok(has(out, "\001returned 1 1"), "both sockets were closed");
  show(out);
}
`,
        solution: [handleTop + c`
void *handle_client(void *arg) {
  struct client *c = arg;
  char buf[256];
  ssize_t n;
  while ((n = read(c->fd, buf, sizeof buf - 1)) > 0) {
    buf[n] = '\0';
    pthread_mutex_lock(&lock);
    printf("Msg #%d; Client %d: %s\n", ++total, c->id, buf);
    pthread_mutex_unlock(&lock);
  }
  printf("Ending thread for client %d\n", c->id);
  close(c->fd);
  free(c);
  return NULL;
}
`],
      },
      {
        name: 'The server',
        ask: `<p>Listen on <code>127.0.0.1</code>, port <code>PORT</code>, and serve clients forever.</p>
          <ul><li>For each one, print <code>New client 1</code> (then 2, 3, …).</li>
          <li><code>malloc</code> its own <code>struct client</code> with the socket and ID.</li>
          <li>Run <code>handle_client</code> on a new thread and detach it.</li></ul>`,
        hint: 'A thread per client means <code>accept</code> is called again straight away. Never pass the address of a variable the next loop will overwrite.',
        checks: 6, yes: 'Your server handles several clients at once and keeps accepting.',
        files: [{ name: 'server.c', starter: serverTop + c`
int main(void) {
  // TODO
}
` }],
        driver: NET_HEAD + c`int student_main(int, char **);
void *handle_client(void *arg) {
  usleep(150000);
  struct client c = *(struct client *)arg;
  char buf[200];
  ssize_t n;
  while ((n = read(c.fd, buf, sizeof buf - 1)) > 0) { buf[n] = 0; printf("Client %d: %s\n", c.id, buf); fflush(stdout); }
  printf("Ending thread for client %d\n", c.id); fflush(stdout);
  close(c.fd);
  free(arg);
  return NULL;
}
static int dial(void) {
  struct sockaddr_in a = {0};
  a.sin_family = AF_INET; a.sin_port = htons(9000);
  inet_pton(AF_INET, "127.0.0.1", &a.sin_addr);
  for (int i = 0; i < 40; i++) {
    int fd = socket(AF_INET, SOCK_STREAM, 0);
    if (connect(fd, (struct sockaddr *)&a, sizeof a) == 0) return fd;
    close(fd);
    usleep(25000);
  }
  return -1;
}
static void say(int fd, const char *s) { if (fd >= 0) send(fd, s, strlen(s), MSG_NOSIGNAL); usleep(200000); }
int main(void) {
  int p[2];
  if (pipe(p)) return 1;
  pid_t server = fork();
  if (server == 0) {
    dup2(p[1], 1); dup2(p[1], 2); close(p[0]); close(p[1]);
    char *v[] = {"server", NULL};
    student_main(1, v);
    printf("(main returned, so the server is gone)\n");
    exit(0);
  }
  close(p[1]);
  int a = dial(), b = a >= 0 ? dial() : -1;
  usleep(300000);
  say(a, "from A"); say(b, "from B"); say(a, "A again");
  if (a >= 0) close(a);
  if (b >= 0) close(b);
  usleep(300000);
  int d = a >= 0 ? dial() : -1;
  say(d, "from C"); say(d, "");
  if (d >= 0) close(d);
  usleep(200000);
  kill(server, SIGKILL);
  static char out[4000];
  take(p[0], out, sizeof out);
  waitpid(server, NULL, 0);
  ok(a >= 0 && b >= 0, "two clients can connect on port 9000");
  ok(has(out, "New client 1\n") && has(out, "New client 2\n"), "each new client is announced with its ID");
  char *busy = strstr(out, "Client 2: from B"), *left = strstr(out, "Ending thread for client 1");
  ok(busy && (!left || busy < left), "client 2 is served while client 1 is still connected");
  ok(has(out, "Client 1: A again\n"), "client 1 is still served afterwards");
  ok(has(out, "Ending thread for client 1\n") && has(out, "Ending thread for client 2\n"), "each client's thread ends when it leaves");
  ok(has(out, "New client 3\n") && has(out, "Client 3: from C\n"), "the server keeps accepting new clients");
  show(out);
}
`,
        solution: [serverTop + c`
int main(void) {
  int server = socket(AF_INET, SOCK_STREAM, 0);
  if (server == -1) { perror("socket"); exit(1); }
  int yes = 1;
  setsockopt(server, SOL_SOCKET, SO_REUSEADDR, &yes, sizeof yes);

  struct sockaddr_in addr = {0};
  addr.sin_family = AF_INET;
  addr.sin_port = htons(PORT);
  inet_pton(AF_INET, "127.0.0.1", &addr.sin_addr);
  if (bind(server, (struct sockaddr *)&addr, sizeof addr) == -1) { perror("bind"); exit(1); }
  if (listen(server, 16) == -1) { perror("listen"); exit(1); }

  int next_id = 1;
  while (1) {
    int fd = accept(server, NULL, NULL);
    if (fd == -1) { perror("accept"); continue; }
    struct client *c = malloc(sizeof *c);   // one each, never shared
    c->fd = fd;
    c->id = next_id++;
    printf("New client %d\n", c->id);
    pthread_t t;
    pthread_create(&t, NULL, handle_client, c);
    pthread_detach(t);
  }
}
`],
      },
    ],
    quiz: [
      { q: 'Which server does that client connect to?', opts: ['Any address, port 80', '127.0.0.1, port 9000', '0.0.0.0, port 256', 'It waits to be connected to'], ans: 1, exp: 'sin_port is htons(9000) and inet_pton gives 127.0.0.1, this same machine.' },
      { q: 'Is it TCP or UDP, and how can you tell?', opts: ['UDP, because it uses write', 'UDP, because it has no bind', 'TCP, because of AF_INET', 'TCP, because the socket type is SOCK_STREAM'], ans: 3, exp: 'SOCK_STREAM is TCP. AF_INET only says IPv4.' },
      { q: 'When does the client program end?', opts: ['On an empty line or end of input', 'After one message', 'When the server replies', 'Never'], ans: 0, exp: 'The loop stops when fgets fails (end of input) or the line is just the newline.' },
    ],
  });
})();
