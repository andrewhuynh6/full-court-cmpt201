// CMPT201 LAB — Labs 10 and 11: a server with many clients, and checking a digital signature.

(() => {
  const c = String.raw;
  const HEAD = c`#define _GNU_SOURCE
#include <errno.h>
#include <fcntl.h>
#include <pthread.h>
#include <signal.h>
#include <stdatomic.h>
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <unistd.h>
#include <arpa/inet.h>
#include <sys/socket.h>
static void ok(int pass, const char *what) { printf("%s %s\n", pass ? "✓" : "✗", what); fflush(stdout); }
// join, but give up after a second so one stuck thread does not hide every other check
static int joined(pthread_t t) {
  struct timespec until;
  clock_gettime(CLOCK_REALTIME, &until);
  until.tv_sec += 1;
  return pthread_timedjoin_np(t, NULL, &until) == 0;
}
`;

  const TOP = c`#include <errno.h>
#include <fcntl.h>
#include <pthread.h>
#include <stdatomic.h>
#include <stdbool.h>
#include <stdio.h>
#include <sys/socket.h>
#include <unistd.h>
`;

  // ── Lab 10 ──────────────────────────────────────────────────────
  const acceptTop = TOP + c`
#define MAX_CLIENTS 4

struct acceptor {
  int server_fd;       // already listening, and non-blocking
  atomic_bool run;     // set to false to stop the loop
};

struct client {
  int fd;
  atomic_bool run;
};

void *run_client(void *arg);   // given: the thread for one struct client
`;

  const clientTop = TOP + c`
struct list;           // the shared message list

struct client {
  int fd;
  atomic_bool run;     // set to false to stop this thread
  struct list *list;
  pthread_mutex_t *lock;
};

// Given. Adds a copy of msg to the list. NOT thread-safe on its own.
void add_to_list(struct list *list, const char *msg);
`;

  const waitTop = TOP + c`
struct list {
  int count;              // messages received so far
  pthread_mutex_t lock;   // hold this to read or change count
};
`;

  const stopTop = TOP + c`
struct client {
  int fd;
  atomic_bool run;
};
`;

  Labs.add({
    n: 10, title: 'Many clients at once', url: 'https://cmpt201.cs.sfu.ca/cmpt-201/labs/lab10-multiple-clients/',
    ideas: `<ul>
      <li>One thread accepts, one thread per client receives, and <code>main</code> waits for the messages.</li>
      <li>The message list is shared, so every change to it happens under a mutex.</li>
      <li>A thread stuck inside a <strong>blocking</strong> <code>accept</code> or <code>read</code> cannot notice it was asked to stop.</li>
      <li><strong>Non-blocking</strong> sockets return at once with <code>EAGAIN</code> when there is nothing, so the loop can check its <code>run</code> flag.</li>
      <li>Clean shutdown: set <code>run = false</code>, <code>pthread_join</code>, then <code>close</code>.</li>
    </ul>
    <div class="code-block">int flags = fcntl(fd, F_GETFL, 0);
fcntl(fd, F_SETFL, flags | O_NONBLOCK);</div>`,
    tasks: [
      {
        name: 'The accept loop',
        ask: `<p><code>server_fd</code> is already listening and non-blocking. While <code>a-&gt;run</code> is true, accept clients.</p>
          <ul><li>For each of the first <code>MAX_CLIENTS</code>: fill <code>clients[n]</code> (<code>fd</code>, <code>run = true</code>), start <code>run_client</code> in <code>threads[n]</code> and print <code>Client connected!</code></li>
          <li>When you reach <code>MAX_CLIENTS</code>, print <code>Not accepting any more clients!</code> once.</li>
          <li>Return how many you accepted, once <code>run</code> is false.</li></ul>`,
        hint: 'When nobody is waiting, <code>accept</code> returns -1 and sets <code>errno</code> to <code>EAGAIN</code>. That is normal: <code>usleep</code> a little and loop.',
        checks: 6, yes: 'It accepts, starts a thread each, and stops when asked.',
        files: [{ name: 'accept.c', starter: acceptTop + c`
// Returns how many clients were accepted.
int accept_clients(struct acceptor *a, struct client clients[], pthread_t threads[]) {
  int n = 0;
  // TODO
  return n;
}
` }],
        driver: HEAD + c`struct acceptor { int server_fd; atomic_bool run; };
struct client { int fd; atomic_bool run; };
int accept_clients(struct acceptor *, struct client *, pthread_t *);
static atomic_int started, was_running;
void *run_client(void *arg) {
  struct client *cl = arg;
  atomic_fetch_add(&started, 1);
  if (atomic_load(&cl->run)) atomic_fetch_add(&was_running, 1);
  while (atomic_load(&cl->run)) usleep(1000);
  return NULL;
}
static struct acceptor acc;
static struct client clients[8];
static pthread_t threads[8];
static int result;
static void *acceptor_thread(void *arg) { result = accept_clients(&acc, clients, threads); return NULL; }
// Runs the accept loop against that many connections and collects what it printed.
static int round_of(int dials, char *out, size_t cap) {
  int server = socket(AF_INET, SOCK_STREAM, 0);
  struct sockaddr_in a = {0};
  a.sin_family = AF_INET;
  inet_pton(AF_INET, "127.0.0.1", &a.sin_addr);
  socklen_t len = sizeof a;
  bind(server, (struct sockaddr *)&a, len);
  listen(server, 8);
  getsockname(server, (struct sockaddr *)&a, &len);
  fcntl(server, F_SETFL, fcntl(server, F_GETFL, 0) | O_NONBLOCK);
  atomic_store(&started, 0);
  atomic_store(&was_running, 0);
  memset(clients, 0, sizeof clients);
  result = -1;
  acc.server_fd = server;
  atomic_store(&acc.run, true);
  FILE *tmp = tmpfile();
  fflush(stdout);
  int saved = dup(1);
  dup2(fileno(tmp), 1);
  pthread_t t;
  pthread_create(&t, NULL, acceptor_thread, NULL);
  int fds[8];
  for (int i = 0; i < dials; i++) {
    fds[i] = socket(AF_INET, SOCK_STREAM, 0);
    connect(fds[i], (struct sockaddr *)&a, sizeof a);
    usleep(30000);
  }
  usleep(150000);
  atomic_store(&acc.run, false);
  int stopped = joined(t);
  usleep(50000);
  fflush(stdout);
  dup2(saved, 1);
  close(saved);
  rewind(tmp);
  size_t n = fread(out, 1, cap - 1, tmp);
  out[n] = 0;
  fclose(tmp);
  for (int i = 0; i < 8; i++) atomic_store(&clients[i].run, false);
  usleep(30000);
  for (int i = 0; i < dials; i++) close(fds[i]);
  close(server);
  return stopped;
}
static int count(const char *all, const char *s) {
  int n = 0;
  for (const char *p = all; (p = strstr(p, s)); p += strlen(s)) n++;
  return n;
}
int main(void) {
  static char out[4000];
  int stopped = round_of(2, out, sizeof out);
  ok(stopped && result == 2, "with 2 clients: returns 2 once run is false");
  if (!stopped) return 0;
  stopped = round_of(4, out, sizeof out);
  ok(stopped && result == 4, "with 4 clients: returns 4");
  ok(atomic_load(&started) == 4, "each client got its own thread running run_client");
  int distinct = 1;
  for (int i = 0; i < 4; i++) for (int j = 0; j < i; j++) if (clients[i].fd == clients[j].fd) distinct = 0;
  ok(distinct && atomic_load(&was_running) == 4, "each thread has its own socket and starts with run = true");
  ok(count(out, "Client connected!\n") == 4, "\"Client connected!\" printed once per client");
  ok(count(out, "Not accepting any more clients!\n") == 1, "\"Not accepting any more clients!\" printed once");
}
`,
        solution: [acceptTop + c`
int accept_clients(struct acceptor *a, struct client clients[], pthread_t threads[]) {
  int n = 0;
  while (atomic_load(&a->run)) {
    if (n < MAX_CLIENTS) {
      int fd = accept(a->server_fd, NULL, NULL);
      if (fd >= 0) {
        clients[n].fd = fd;
        atomic_store(&clients[n].run, true);
        pthread_create(&threads[n], NULL, run_client, &clients[n]);
        printf("Client connected!\n");
        n++;
        if (n == MAX_CLIENTS)
          printf("Not accepting any more clients!\n");
        continue;
      }
      if (errno != EAGAIN && errno != EWOULDBLOCK)
        perror("accept");
    }
    usleep(1000);
  }
  return n;
}
`],
      },
      {
        name: 'The client thread',
        ask: `<p>Receive one client's messages and add them to the shared list.</p>
          <ul><li>Make <code>fd</code> non-blocking.</li>
          <li>While <code>run</code> is true: read, terminate the string, and add it under <code>lock</code>.</li>
          <li>When there is nothing to read, sleep briefly and try again. Return once <code>run</code> is false.</li></ul>`,
        hint: 'Only call <code>add_to_list</code> when <code>read</code> returned more than 0. Lock just around that call.',
        checks: 5, yes: 'Messages are collected safely, and the thread stops when told to.',
        files: [{ name: 'client-thread.c', starter: clientTop + c`
void *run_client(void *arg) {
  struct client *c = arg;
  // TODO
  return NULL;
}
` }],
        driver: HEAD + c`struct list;
struct client { int fd; atomic_bool run; struct list *list; pthread_mutex_t *lock; };
void *run_client(void *);
static pthread_mutex_t lock = PTHREAD_MUTEX_INITIALIZER;
static char got[400];
static atomic_int added, unlocked;
void add_to_list(struct list *list, const char *msg) {
  if (pthread_mutex_trylock(&lock) == 0) { atomic_fetch_add(&unlocked, 1); pthread_mutex_unlock(&lock); }
  if (strlen(got) + strlen(msg) + 2 < sizeof got) { strcat(got, msg); strcat(got, "|"); }
  atomic_fetch_add(&added, 1);
}
int main(void) {
  int s[2];
  socketpair(AF_UNIX, SOCK_SEQPACKET, 0, s);
  static struct client cl;
  cl.fd = s[1]; cl.lock = &lock; cl.list = NULL;
  atomic_store(&cl.run, true);
  pthread_t t;
  pthread_create(&t, NULL, run_client, &cl);
  const char *m[] = {"a longer first message", "hi", "bye"};
  for (int i = 0; i < 3; i++) { send(s[0], m[i], strlen(m[i]), MSG_NOSIGNAL); usleep(50000); }
  usleep(100000);
  char msg[600];
  snprintf(msg, sizeof msg, "all 3 messages added in order, got: %s", *got ? got : "nothing");
  ok(!strcmp(got, "a longer first message|hi|bye|"), msg);
  ok(atomic_load(&added) > 0 && atomic_load(&unlocked) == 0, "every add happens with the lock held");
  ok(fcntl(s[1], F_GETFL, 0) & O_NONBLOCK, "the socket was made non-blocking");
  int free_now = 0;
  for (int i = 0; i < 100 && !free_now; i++) {
    if (pthread_mutex_trylock(&lock) == 0) { free_now = 1; pthread_mutex_unlock(&lock); } else usleep(1000);
  }
  ok(free_now, "the lock is not held while waiting for messages");
  atomic_store(&cl.run, false);
  ok(joined(t) && atomic_load(&added) == 3, "it returns when run becomes false, with the client still connected");
}
`,
        solution: [clientTop + c`
void *run_client(void *arg) {
  struct client *c = arg;
  int flags = fcntl(c->fd, F_GETFL, 0);
  fcntl(c->fd, F_SETFL, flags | O_NONBLOCK);

  char buf[256];
  while (atomic_load(&c->run)) {
    ssize_t n = read(c->fd, buf, sizeof buf - 1);
    if (n > 0) {
      buf[n] = '\0';
      pthread_mutex_lock(c->lock);
      add_to_list(c->list, buf);
      pthread_mutex_unlock(c->lock);
    } else {
      usleep(1000);   // nothing yet (EAGAIN), or the client has gone
    }
  }
  return NULL;
}
`],
      },
      {
        name: 'Wait for the messages',
        ask: '<p><code>main</code> must wait until at least <code>expected</code> messages have arrived. Read <code>count</code> only while holding the lock, and do not hog the lock.</p><p>A busy wait is fine here.</p>',
        hint: 'Loop: lock, copy <code>count</code> into a local, unlock, then test the copy.',
        checks: 4, yes: 'It waits exactly long enough, and reads safely.',
        files: [{ name: 'wait.c', starter: waitTop + c`
// Return only when list->count has reached expected.
void wait_for_messages(struct list *list, int expected) {
  // TODO
}
` }],
        driver: HEAD + c`struct list { int count; pthread_mutex_t lock; };
void wait_for_messages(struct list *, int);
static struct list list = {0, PTHREAD_MUTEX_INITIALIZER};
static atomic_int returned;
static void *waiter(void *arg) { wait_for_messages(&list, 10); atomic_store(&returned, 1); return NULL; }
int main(void) {
  pthread_t t;
  pthread_create(&t, NULL, waiter, NULL);
  int early = 0;
  for (int i = 0; i < 10; i++) {
    usleep(20000);
    if (atomic_load(&returned)) early = 1;
    struct timespec until;
    clock_gettime(CLOCK_REALTIME, &until);
    until.tv_sec += 1;
    if (pthread_mutex_timedlock(&list.lock, &until) != 0) {
      ok(0, "it lets go of the lock between checks, so messages can still be added");
      fflush(stdout); _exit(0);
    }
    list.count++;
    pthread_mutex_unlock(&list.lock);
  }
  ok(!early, "it keeps waiting while there are fewer than 10");
  int done = joined(t);
  ok(done, "it returns once the 10th arrives");
  if (!done) _exit(0);
  // the count is already enough, but someone else holds the lock: a safe reader has to wait for it
  pthread_mutex_lock(&list.lock);
  list.count = 12;
  atomic_store(&returned, 0);
  pthread_create(&t, NULL, waiter, NULL);
  usleep(150000);
  int sneaked = atomic_load(&returned);
  pthread_mutex_unlock(&list.lock);
  ok(!sneaked, "count is only read while holding the lock");
  ok(joined(t), "with more than 10 already there, it returns");
}
`,
        solution: [waitTop + c`
void wait_for_messages(struct list *list, int expected) {
  int count = 0;
  while (count < expected) {
    pthread_mutex_lock(&list->lock);
    count = list->count;
    pthread_mutex_unlock(&list->lock);
    usleep(1000);
  }
}
`],
      },
      {
        name: 'Shut down cleanly',
        ask: '<p>Stop all <code>n</code> client threads: tell each to stop, wait for it, then close its socket. Never close a socket its thread is still using.</p>',
        hint: 'Three steps per client, in order: <code>run = false</code>, <code>pthread_join</code>, <code>close</code>.',
        checks: 4, yes: 'Every thread finished first, then every socket was closed.',
        files: [{ name: 'stop.c', starter: stopTop + c`
void stop_clients(struct client clients[], pthread_t threads[], int n) {
  // TODO
}
` }],
        driver: HEAD + c`struct client { int fd; atomic_bool run; };
void stop_clients(struct client *, pthread_t *, int);
static atomic_int finished, broken;
static void *worker(void *arg) {
  struct client *cl = arg;
  while (atomic_load(&cl->run)) { if (fcntl(cl->fd, F_GETFD) == -1) atomic_store(&broken, 1); usleep(1000); }
  usleep(40000);   // still tidying up: the socket must stay open
  if (fcntl(cl->fd, F_GETFD) == -1) atomic_store(&broken, 1);
  atomic_fetch_add(&finished, 1);
  return NULL;
}
int main(void) {
  static struct client cl[3];
  static pthread_t t[3];
  int other[3];
  for (int i = 0; i < 3; i++) {
    int s[2];
    socketpair(AF_UNIX, SOCK_STREAM, 0, s);
    cl[i].fd = s[0]; other[i] = s[1];
    atomic_store(&cl[i].run, true);
    pthread_create(&t[i], NULL, worker, &cl[i]);
  }
  usleep(20000);
  stop_clients(cl, t, 3);
  int done = atomic_load(&finished);
  int asked = 1, closed = 1;
  for (int i = 0; i < 3; i++) {
    if (atomic_load(&cl[i].run)) asked = 0;
    if (fcntl(cl[i].fd, F_GETFD) != -1) closed = 0;
  }
  ok(asked, "every client was told to stop");
  ok(done == 3, "it waited for all 3 threads before returning");
  ok(closed, "all 3 sockets are closed");
  usleep(100000);
  ok(closed && done == 3 && !atomic_load(&broken), "no socket was closed while its thread was still running");
}
`,
        solution: [stopTop + c`
void stop_clients(struct client clients[], pthread_t threads[], int n) {
  for (int i = 0; i < n; i++) {
    atomic_store(&clients[i].run, false);
    pthread_join(threads[i], NULL);
    close(clients[i].fd);
  }
}
`],
      },
    ],
    quiz: [
      { q: 'What does <code>accept</code> on a non-blocking socket do when no client is waiting?', opts: ['Sleeps until one arrives', 'Returns 0', 'Closes the socket', 'Returns -1 with errno EAGAIN or EWOULDBLOCK'], ans: 3, exp: 'It returns straight away, so the loop can look at its stop flag.' },
      { q: 'Why make these sockets non-blocking here?', opts: ['So a thread is never stuck inside a call when it is asked to stop', 'So messages arrive faster', 'So no mutex is needed', 'So more than 4 clients fit'], ans: 0, exp: 'A blocked thread cannot check run, so pthread_join would wait forever.' },
      { q: 'Why join a thread before closing its socket?', opts: ['close would fail otherwise', 'join closes the socket', 'The thread may still be using that descriptor', 'It does not matter'], ans: 2, exp: 'The number could even be reused by another open while the thread still reads it.' },
    ],
  });

  // ── Lab 11 ──────────────────────────────────────────────────────
  // The online compiler has no OpenSSL, so these headers declare the same calls and the test program
  // provides them, with a toy signature (a hash mixed with the key number). Practice only, not secure.
  const EVP = { file: 'openssl/evp.h', code: c`#ifndef STANDIN_EVP_H
#define STANDIN_EVP_H
#include <stddef.h>
typedef struct evp_pkey_st EVP_PKEY;
typedef struct evp_md_ctx_st EVP_MD_CTX;
typedef struct evp_md_st EVP_MD;
typedef struct evp_pkey_ctx_st EVP_PKEY_CTX;
typedef struct engine_st ENGINE;
const EVP_MD *EVP_sha256(void);
EVP_MD_CTX *EVP_MD_CTX_new(void);
void EVP_MD_CTX_free(EVP_MD_CTX *ctx);
int EVP_DigestVerifyInit(EVP_MD_CTX *ctx, EVP_PKEY_CTX **pctx, const EVP_MD *type, ENGINE *e, EVP_PKEY *pkey);
int EVP_DigestVerifyUpdate(EVP_MD_CTX *ctx, const void *data, size_t len);
int EVP_DigestVerifyFinal(EVP_MD_CTX *ctx, const unsigned char *sig, size_t siglen);
void EVP_PKEY_free(EVP_PKEY *key);
#endif
` };
  const PEM = { file: 'openssl/pem.h', code: c`#ifndef STANDIN_PEM_H
#define STANDIN_PEM_H
#include <stdio.h>
#include <openssl/evp.h>
EVP_PKEY *PEM_read_PUBKEY(FILE *fp, EVP_PKEY **x, void *cb, void *u);
#endif
` };

  const STANDIN = c`#include <stdint.h>
#include <openssl/evp.h>
#include <openssl/pem.h>
struct evp_md_st { int unused; };
struct evp_pkey_st { uint64_t n; };
struct evp_md_ctx_st { int state; uint64_t hash; uint64_t key; };
static int made, freed;
static uint64_t mix(uint64_t h, const unsigned char *d, size_t len) {
  for (size_t i = 0; i < len; i++) h = (h ^ d[i]) * 1099511628211ULL;
  return h;
}
#define START 14695981039346656037ULL
static void toy_sign(const void *msg, size_t len, uint64_t key, unsigned char sig[8]) {
  uint64_t h = mix(START, msg, len) ^ (key * 0x9E3779B97F4A7C15ULL);
  for (int i = 0; i < 8; i++) sig[i] = (unsigned char)(h >> (8 * i));
}
const EVP_MD *EVP_sha256(void) { static EVP_MD md; return &md; }
EVP_MD_CTX *EVP_MD_CTX_new(void) { made++; return calloc(1, sizeof(EVP_MD_CTX)); }
void EVP_MD_CTX_free(EVP_MD_CTX *ctx) { if (ctx) { freed++; free(ctx); } }
void EVP_PKEY_free(EVP_PKEY *key) { free(key); }
int EVP_DigestVerifyInit(EVP_MD_CTX *ctx, EVP_PKEY_CTX **pctx, const EVP_MD *type, ENGINE *e, EVP_PKEY *pkey) {
  if (!ctx || !type || !pkey) return 0;
  ctx->state = 1; ctx->hash = START; ctx->key = pkey->n;
  return 1;
}
int EVP_DigestVerifyUpdate(EVP_MD_CTX *ctx, const void *data, size_t len) {
  if (!ctx || !ctx->state) { fprintf(stderr, "EVP_DigestVerifyUpdate called before EVP_DigestVerifyInit\n"); return 0; }
  ctx->hash = mix(ctx->hash, data, len);
  return 1;
}
int EVP_DigestVerifyFinal(EVP_MD_CTX *ctx, const unsigned char *sig, size_t siglen) {
  if (!ctx || !ctx->state) { fprintf(stderr, "EVP_DigestVerifyFinal called before EVP_DigestVerifyInit\n"); return -1; }
  uint64_t h = ctx->hash ^ (ctx->key * 0x9E3779B97F4A7C15ULL);
  ctx->state = 0;
  if (!sig || siglen != 8) return 0;
  for (int i = 0; i < 8; i++) if (sig[i] != (unsigned char)(h >> (8 * i))) return 0;
  return 1;
}
EVP_PKEY *PEM_read_PUBKEY(FILE *fp, EVP_PKEY **x, void *cb, void *u) {
  char line[128];
  unsigned long long n = 0;
  if (!fgets(line, sizeof line, fp) || strcmp(line, "-----BEGIN PUBLIC KEY-----\n")) return NULL;
  if (!fgets(line, sizeof line, fp) || sscanf(line, "TOY:%llu", &n) != 1) return NULL;
  EVP_PKEY *key = malloc(sizeof *key);
  key->n = n;
  if (x) *x = key;
  return key;
}
static void put(const char *path, const void *data, size_t len) {
  FILE *f = fopen(path, "wb");
  fwrite(data, 1, len, f);
  fclose(f);
}
`;

  const SIG_TOP = c`#include <stdio.h>
#include <openssl/evp.h>
#include <openssl/pem.h>
`;

  Labs.add({
    n: 11, title: 'Checking a digital signature', url: 'https://cmpt201.cs.sfu.ca/cmpt-201/labs/lab11-signature-verification/',
    ideas: `<ul>
      <li>The signer hashes the message and signs the hash with their <strong>private</strong> key.</li>
      <li>You check it with their <strong>public</strong> key. Change one byte of the message or signature and it fails.</li>
      <li>Load the key: <code>PEM_read_PUBKEY</code>.</li>
      <li>Verify: <code>EVP_MD_CTX_new</code> → <code>EVP_DigestVerifyInit</code> → <code>…Update</code> → <code>…Final</code> → <code>EVP_MD_CTX_free</code>.</li>
      <li><code>Final</code> returns <code>1</code> for a good signature, <code>0</code> for a bad one.</li>
    </ul>
    <p class="crs-note">The online compiler has no OpenSSL. These tasks use a stand-in with the same function names and a toy signature, to practise the steps. It is not secure: use real OpenSSL in your container.</p>`,
    tasks: [
      {
        name: 'Load the public key',
        ask: '<p>Open the file, read the public key with <code>PEM_read_PUBKEY</code>, close the file and return the key. Return <code>NULL</code> if anything fails.</p><p>No passphrase here, so everything after the file can be <code>NULL</code>.</p>',
        hint: 'Check <code>fopen</code> before using what it gave you. Close the file whether or not the read worked.',
        checks: 4, yes: 'The key loads, errors return NULL, and the file gets closed.',
        headers: [EVP, PEM],
        files: [{ name: 'load-key.c', starter: SIG_TOP + c`
EVP_PKEY *load_public_key(const char *path) {
  // TODO
  return NULL;
}
` }],
        driver: HEAD + STANDIN + c`EVP_PKEY *load_public_key(const char *);
int main(void) {
  const char *good = "-----BEGIN PUBLIC KEY-----\nTOY:12345\n-----END PUBLIC KEY-----\n";
  put("public.pem", good, strlen(good));
  put("junk.pem", "not a key\n", 10);
  int before = open("/dev/null", O_RDONLY);
  close(before);
  EVP_PKEY *key = load_public_key("public.pem");
  ok(key && key->n == 12345, "a good key file gives the key");
  int after = open("/dev/null", O_RDONLY);
  close(after);
  ok(key && after == before, "the file is closed afterwards");
  ok(load_public_key("junk.pem") == NULL, "a file that is not a key gives NULL");
  ok(load_public_key("missing.pem") == NULL, "a missing file gives NULL");
}
`,
        solution: [SIG_TOP + c`
EVP_PKEY *load_public_key(const char *path) {
  FILE *f = fopen(path, "r");
  if (f == NULL) {
    perror("fopen");
    return NULL;
  }
  EVP_PKEY *key = PEM_read_PUBKEY(f, NULL, NULL, NULL);
  fclose(f);
  return key;
}
`],
      },
      {
        name: 'Verify',
        ask: `<p>Read the message file and the signature file (binary), then check the signature.</p>
          <ul><li>Return <code>1</code> if it is valid and <code>0</code> if it is not.</li><li>Return <code>-1</code> if a file cannot be read or a setup call fails.</li><li>Free the context you create.</li></ul>
          <p>Messages are under 1024 bytes and signatures under 512. Use <code>EVP_sha256()</code>.</p>`,
        hint: '<code>fread</code> returns how many bytes it read: pass those lengths on, not the size of your array. Init, update, final, in that order.',
        checks: 6, yes: 'Good signatures pass, anything altered fails, and nothing leaks.',
        headers: [EVP, PEM],
        files: [{ name: 'verify.c', starter: SIG_TOP + c`
int verify(const char *message_path, const char *sign_path, EVP_PKEY *key) {
  // TODO
  return -1;
}
` }],
        driver: HEAD + STANDIN + c`int verify(const char *, const char *, EVP_PKEY *);
int main(void) {
  static struct evp_pkey_st mine = {12345}, other = {999};
  const char *msg = "I like basketball and C.\n", *changed = "I like Basketball and C.\n";
  unsigned char sig[8], bad[8];
  toy_sign(msg, strlen(msg), 12345, sig);
  memcpy(bad, sig, 8);
  bad[3] ^= 1;
  put("message.txt", msg, strlen(msg));
  put("changed.txt", changed, strlen(changed));
  put("signature.sig", sig, 8);
  put("bad.sig", bad, 8);
  ok(verify("message.txt", "signature.sig", &mine) == 1, "the real message and signature give 1");
  ok(verify("changed.txt", "signature.sig", &mine) == 0, "one capital letter changed in the message gives 0");
  ok(verify("message.txt", "bad.sig", &mine) == 0, "one bit changed in the signature gives 0");
  ok(verify("message.txt", "signature.sig", &other) == 0, "the wrong public key gives 0");
  ok(verify("missing.txt", "signature.sig", &mine) == -1, "a missing file gives -1");
  char line[100];
  snprintf(line, sizeof line, "every context was freed: %d made, %d freed", made, freed);
  ok(made > 0 && made == freed, line);
}
`,
        solution: [SIG_TOP + c`
int verify(const char *message_path, const char *sign_path, EVP_PKEY *key) {
  unsigned char message[1024], signature[512];

  FILE *f = fopen(message_path, "rb");
  if (f == NULL) return -1;
  size_t message_len = fread(message, 1, sizeof message, f);
  fclose(f);

  f = fopen(sign_path, "rb");
  if (f == NULL) return -1;
  size_t sign_len = fread(signature, 1, sizeof signature, f);
  fclose(f);

  EVP_MD_CTX *ctx = EVP_MD_CTX_new();
  if (ctx == NULL) return -1;

  int result = -1;
  if (EVP_DigestVerifyInit(ctx, NULL, EVP_sha256(), NULL, key) == 1 &&
      EVP_DigestVerifyUpdate(ctx, message, message_len) == 1)
    result = EVP_DigestVerifyFinal(ctx, signature, sign_len) == 1;

  EVP_MD_CTX_free(ctx);
  return result;
}
`],
      },
    ],
    quiz: [
      { q: 'Which key checks a signature?', opts: ['The signer’s private key', 'Your private key', 'The signer’s public key', 'No key is needed'], ans: 2, exp: 'Only the private key can make it; anyone with the public key can check it.' },
      { q: 'You change one letter of the message. Why does verification fail?', opts: ['The file gets longer', 'The public key changes', 'It does not fail', 'The hash of the message is now completely different'], ans: 3, exp: 'The signature was made over the old hash.' },
      { q: 'What does a valid signature tell you?', opts: ['The holder of the private key signed exactly this message', 'Nobody else read the message', 'The message is true', 'The message was encrypted'], ans: 0, exp: 'Integrity and authenticity, not secrecy.' },
    ],
  });
})();
