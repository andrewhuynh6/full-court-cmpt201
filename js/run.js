// FULL COURT — Write and run the coding activities on the page.
// Code is compiled and run by wandbox.org. Only `CodeRun.send` knows that, so another runner can replace it.

const CodeRun = (() => {
  const STORE = 'fc_code';   // what the player has typed, per exercise and file
  const COMPILER = 'clang-17.0.1-c';
  const LIMIT = 8;           // seconds before a program is stopped

  // Compiled beside every program: print line by line like a terminal, and stop a program that never ends.
  const GUARD = `#include <signal.h>
#include <stdio.h>
#include <unistd.h>
static void app_time_up(int s) { (void)s; write(2, "[time limit]\\n", 13); _exit(124); }
__attribute__((constructor)) static void app_setup(void) {
  setvbuf(stdout, NULL, _IOLBF, 0); signal(SIGALRM, app_time_up); alarm(${LIMIT});
}
`;

  const HEAD = `#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <sys/wait.h>
#include <unistd.h>
`;

  // ── Drivers: run the player's main() (renamed) the way the "Run it" commands do ──
  // Start it, wait a second, look at tmp while it is still running, then kill it.
  const PEEK = HEAD + `int student_main(int, char **);
int main(void) {
  remove("tmp");
  pid_t p = fork();
  if (p == 0) { char *v[] = { "prog", NULL }; exit(student_main(1, v)); }
  sleep(1);
  printf("$ cat tmp   (while your program is still running)\\n");
  FILE *f = fopen("tmp", "r");
  if (!f) printf("cat: tmp: No such file or directory\\n");
  else { int c; while ((c = fgetc(f)) != EOF) putchar(c); fclose(f); }
  fflush(stdout);
  kill(p, SIGKILL); waitpid(p, NULL, 0);
}
`;
  // Run it once for each argument, after making the files the arguments name.
  const withArgs = (name, setup, args) => HEAD + `int student_main(int, char **);
static void run(char *arg) {
  printf("$ ./${name} %s\\n", arg); fflush(stdout);
  pid_t p = fork();
  if (p == 0) { char *v[] = { "${name}", arg, NULL }; exit(student_main(2, v)); }
  waitpid(p, NULL, 0);
}
int main(void) {
${setup}
${args.map(a => `  run("${a}");`).join('\n')}
}
`;
  // A server and a client: start the server, run the client on what was typed, stop the server.
  const CHAT = HEAD + `int server_main(int, char **);
int client_main(int, char **);
int main(void) {
  char *v[] = { "prog", NULL };
  pid_t s = fork();
  if (s == 0) exit(server_main(1, v));
  usleep(500000);
  pid_t c = fork();
  if (c == 0) exit(client_main(1, v));
  waitpid(c, NULL, 0);
  usleep(500000);
  kill(s, SIGKILL); waitpid(s, NULL, 0);
}
`;
  const FIFO = HEAD + `int reader_main(int, char **);
int writer_main(int, char **);
int main(void) {
  char *v[] = { "prog", NULL };
  remove("myfifo");
  pid_t r = fork();
  if (r == 0) exit(reader_main(1, v));
  usleep(500000);
  pid_t w = fork();
  if (w == 0) exit(writer_main(1, v));
  waitpid(w, NULL, 0);
  waitpid(r, NULL, 0);
}
`;
  const SHM = HEAD + `int writer_main(int, char **);
int reader_main(int, char **);
static void run(int (*f)(int, char **), const char *prog, char *name) {
  printf("$ ./%s %s\\n", prog, name); fflush(stdout);
  pid_t p = fork();
  if (p == 0) { char *v[] = { (char *)prog, name, NULL }; exit(f(2, v)); }
  waitpid(p, NULL, 0);
}
int main(void) {
  char name[32];
  snprintf(name, sizeof name, "/demo%d", (int)getpid());
  run(writer_main, "writer", name);
  run(reader_main, "reader", name);
}
`;

  // A program that is meant to run forever: give it a few seconds, then stop it and its children.
  const loopFor = secs => HEAD + `int student_main(int, char **);
int main(void) {
  pid_t p = fork();
  if (p == 0) { setpgid(0, 0); char *v[] = { "prog", NULL }; exit(student_main(1, v)); }
  setpgid(p, p);
  sleep(${secs});
  if (waitpid(p, NULL, WNOHANG) == 0) printf("[still running after ${secs} seconds, so it was stopped]\\n");
  else printf("[the program ended by itself]\\n");
  kill(-p, SIGKILL);
}
`;
  // The same, counting how many processes the program has become.
  const COUNT = HEAD + `#include <dirent.h>
#include <string.h>
int student_main(int, char **);
int main(void) {
  pid_t p = fork();
  if (p == 0) { setpgid(0, 0); char *v[] = { "prog", NULL }; exit(student_main(1, v)); }
  setpgid(p, p);
  sleep(2);
  int n = 0;
  DIR *d = opendir("/proc");
  for (struct dirent *e; d && (e = readdir(d));) {
    char path[300], line[512], state; int parent, group;
    snprintf(path, sizeof path, "/proc/%s/stat", e->d_name);
    FILE *f = fopen(path, "r");
    if (!f) continue;
    char *after = fgets(line, sizeof line, f) ? strrchr(line, ')') : NULL;
    if (after && sscanf(after + 2, "%c %d %d", &state, &parent, &group) == 3 && group == p && state != 'Z') n++;
    fclose(f);
  }
  printf("processes running your program: %d\\n", n);
  kill(-p, SIGKILL);
}
`;
  // Run it, and leave a moment for a child that finishes after its parent.
  const AFTER = HEAD + `int student_main(int, char **);
int main(void) {
  pid_t p = fork();
  if (p == 0) { char *v[] = { "prog", NULL }; exit(student_main(1, v)); }
  waitpid(p, NULL, 0);
  usleep(700000);
}
`;
  // Press CTRL-C twice, then see that the program is still there.
  const CTRLC = HEAD + `int student_main(int, char **);
int main(void) {
  pid_t p = fork();
  if (p == 0) { char *v[] = { "prog", NULL }; exit(student_main(1, v)); }
  for (int i = 0; i < 2; i++) { sleep(1); printf("^C\\n"); kill(p, SIGINT); }
  sleep(1);
  if (waitpid(p, NULL, WNOHANG) == 0) printf("[still running, so it was stopped]\\n");
  else printf("[CTRL-C ended the program]\\n");
  kill(p, SIGKILL);
}
`;

  // ── Starters ────────────────────────────────────────────────────
  const inc = (...h) => h.map(x => `#include <${x}>`).join('\n') + '\n';
  const DIE = 'static void die(const char *what) { perror(what); exit(1); }\n';
  const SOCK = extra => inc('stdio.h', 'stdlib.h', 'string.h', 'sys/socket.h', extra, 'unistd.h') + '\n' + DIE;
  const todo = (head, ...lines) => `${head}\n${lines.map(l => '  // TODO: ' + l).join('\n')}\n}\n`;
  const chat = (name, header, server, client, send = 'hello\nthis is my message\n') => ({
    files: [{ name: 'server.c', starter: SOCK(header) + '\n' + todo('int main(void) {', ...server) },
            { name: 'client.c', starter: SOCK(header) + '\n' + todo('int main(void) {', ...client) }],
    driver: CHAT, stdin: send,
    check: (out, r) => {
      const lines = r.stdin.split('\n').filter(Boolean);
      return lines.length && lines.every(l => out.includes(l))
        ? [true, `The server printed what the client sent. ${name} works.`] : [false, 'The server did not print everything the client was given.'];
    },
  });
  const has = (re, yes, no) => out => re.test(out) ? [true, yes] : [false, no];

  const EXERCISES = {
    'Hello, C world': {
      files: [{ name: 'hello.c', starter: inc('stdio.h') + '\n' + todo('int main(void) {', 'print a greeting that says Hello') }],
      check: has(/hello/i, 'It compiled, ran and said hello.', 'Expected a greeting with the word Hello.'),
    },
    'A program that keeps sleeping': {
      files: [{ name: 'sleep.c', starter: inc('stdbool.h', 'stdio.h', 'unistd.h') + '\n' + todo('int main(void) {', 'loop forever', 'print "Still going" and sleep for 1 second each time') }],
      driver: loopFor(3),
      check: has(/still running/, 'It was still looping after 3 seconds.', 'The program ended: it should loop forever.'),
    },
    'fork() once': {
      files: [{ name: 'fork.c', starter: inc('stdbool.h', 'unistd.h') + `
int main(void) {
  // TODO: create one child (one line)
  while (true)
    sleep(1);
}
` }],
      driver: COUNT,
      check: has(/your program: 2\b/, 'Two processes: the parent and its child.', 'Expected exactly 2 processes running your program.'),
    },
    'Who am I? PIDs': {
      files: [{ name: 'pids.c', starter: inc('stdio.h', 'stdlib.h', 'unistd.h') + '\n' + todo('int main(void) {', 'print your PID and your parent\'s PID', 'fork()', 'parent: print "parent", its PID and the child PID', 'child: print "child", its PID and the parent PID') }],
      driver: AFTER,
      check: out => /parent/i.test(out) && /child/i.test(out) ? [true, 'Both processes reported in. Check that the numbers match each other.'] : [false, 'Expected a line from the parent and a line from the child.'],
    },
    'Bonus: ten children': {
      files: [{ name: 'primes.c', starter: inc('stdio.h', 'stdlib.h', 'unistd.h') + '\n' + todo('int main(void) {', 'start 10 children; each prints 10 big primes, then exits', 'parent: print "Still waiting..." once a second, 3 times') }],
      driver: AFTER,
      check: has(/still waiting/i, 'The parent waited while its children worked.', 'Expected the parent to print "Still waiting...".'),
    },
    'Parent and child run ls': {
      files: [{ name: 'two-ls.c', starter: inc('stdio.h', 'stdlib.h', 'unistd.h') + '\n' + todo('int main(void) {', 'fork()', 'parent: exec "ls -a"', 'child: exec "ls -a -l -h"') }],
      driver: AFTER,
      check: out => /(^|\n)total /.test(out) && /(^|\n)\.\.\n/.test(out) ? [true, 'A long listing and a short one: both processes became ls.'] : [false, 'Expected one ls -a listing and one ls -alh listing.'],
    },
    'Wait for the child': {
      files: [{ name: 'waiter.c', starter: inc('stdio.h', 'stdlib.h', 'sys/wait.h', 'unistd.h') + '\n' + todo('int main(void) {', 'child: run "ls -a -l"', 'parent: waitpid(), then print the exit status') }],
      check: out => /(^|\n)total [\s\S]*status\D*0/i.test(out) ? [true, 'The listing came first, then the status: the parent waited.'] : [false, 'Expected the ls listing followed by the exit status 0.'],
    },
    'Catch CTRL-C': {
      files: [{ name: 'catch.c', starter: inc('signal.h', 'stdio.h', 'stdlib.h', 'unistd.h') + '\n// TODO: write the handler\n\n' + todo('int main(void) {', 'fill in a struct sigaction and register it for SIGINT', 'loop forever calling sleep()') }],
      driver: CTRLC,
      check: out => (out.match(/CTRL-C pressed/g) || []).length >= 2 && /still running/.test(out) ? [true, 'Both CTRL-C presses were handled and the program carried on.'] : [false, 'Expected “CTRL-C pressed” twice, with the program still running.'],
    },
    'A child that signals': {
      files: [{ name: 'nag.c', starter: inc('signal.h', 'stdio.h', 'stdlib.h', 'unistd.h') + '\n// TODO: write the handler\n\n' + todo('int main(void) {', 'register the handler for SIGINT, then fork()', 'child: send SIGINT to the parent once a second, forever', 'parent: loop forever calling sleep()') }],
      driver: loopFor(4),
      check: out => (out.match(/CTRL-C pressed/g) || []).length >= 2 ? [true, 'The child’s signals reached the parent.'] : [false, 'Expected “CTRL-C pressed” more than once.'],
    },
    'Build a linked list': {
      files: [{ name: 'list.c', starter: inc('stdio.h', 'stdlib.h') + `
struct Node {
  int data;
  struct Node *next;
};

struct Node *createNode(int data) {
  struct Node *newNode = malloc(sizeof(*newNode));
  newNode->data = data;
  newNode->next = NULL;
  return newNode;
}

void append(struct Node **head, int data) {
  // TODO: add a new node at the end
}

void traverse(struct Node *head) {
  // TODO: print every node's data
}

int main(void) {
  struct Node *head = NULL;
  append(&head, 1);
  append(&head, 2);
  append(&head, 3);
  printf("Linked List: ");
  traverse(head);
  // TODO: free every node
}
` }],
      check: has(/1\D+2\D+3/, 'The list holds 1, 2, 3 in order.', 'Expected the numbers 1, 2 and 3 in order.'),
    },
    'Make a thread, get an answer back': {
      files: [{ name: 'thread.c', starter: '#define _GNU_SOURCE\n' + inc('pthread.h', 'stdint.h', 'stdio.h', 'stdlib.h', 'string.h', 'unistd.h') + `
static void *worker(void *arg) {
  // TODO: print the string and gettid(), then return the string's length
  return NULL;
}

int main(void) {
  pthread_t t;
  // TODO: run worker("Hello world") in a new thread, wait for it,
  //       and print the number it returned
}
` }],
      check: out => /Hello world/.test(out) && /\b11\b/.test(out) ? [true, 'The thread got the string and main got 11 back.'] : [false, 'Expected the string “Hello world” and the number 11.'],
    },
    'Two threads, one counter': {
      files: [{ name: 'race.c', starter: inc('pthread.h', 'stdio.h') + `
static int cnt = 0;

static void *add(void *arg) {
  // TODO: add 1 to cnt ten million times
  return NULL;
}

int main(void) {
  pthread_t t1, t2;
  // TODO: start two threads that run add, wait for both, print cnt
}
` }],
      check: out => {
        const n = Number(out.match(/\d+/)?.[0]);
        if (n === 20000000) return [true, 'Exactly 20000000: either cnt is protected, or you got lucky. Run it again.'];
        return n > 0 && n < 20000000 ? [true, `${n} instead of 20000000: updates got lost. That is the data race.`] : [false, 'Expected the program to print the count.'];
      },
    },
    'Make a deadlock': {
      files: [{ name: 'deadlock.c', starter: inc('pthread.h', 'stdio.h', 'unistd.h') + `
static pthread_mutex_t a = PTHREAD_MUTEX_INITIALIZER;
static pthread_mutex_t b = PTHREAD_MUTEX_INITIALIZER;

static void *t0(void *arg) {
  pthread_mutex_lock(&a);  puts("t0 has A");
  usleep(1000);
  pthread_mutex_lock(&b);  puts("t0 has B");
  pthread_mutex_unlock(&b);
  pthread_mutex_unlock(&a);
  return NULL;
}

static void *t1(void *arg) {
  pthread_mutex_lock(&b);  puts("t1 has B");
  usleep(1000);
  pthread_mutex_lock(&a);  puts("t1 has A");
  pthread_mutex_unlock(&a);
  pthread_mutex_unlock(&b);
  return NULL;
}

int main(void) {
  pthread_t x, y;
  pthread_create(&x, NULL, t0, NULL);
  pthread_create(&y, NULL, t1, NULL);
  pthread_join(x, NULL);
  pthread_join(y, NULL);
  puts("done");
}
` }],
      check: (out, r) => {
        if (r.timedOut) return [true, 'Stuck: that is the deadlock. Now make both threads take a first, and run again.'];
        return /done/.test(out) ? [true, 'It finished. With the same lock order in both threads it cannot deadlock.'] : [false, 'It neither finished nor got stuck. Check the output.'];
      },
    },
    'Write, jump back, read': {
      files: [{ name: 'seek.c', starter: inc('fcntl.h', 'stdio.h', 'stdlib.h', 'string.h', 'sys/stat.h', 'unistd.h') + '\n' + DIE + '\n' +
        todo('int main(void) {\n  const char *text = "Hello World!";', 'open "tmp" for reading and writing (create it)', 'write text, then lseek() back by half its length', 'read to the end and print what you got') }],
      check: out => /World!/.test(out) && !/Hello World!/.test(out) ? [true, 'World! is the second half of the string.'] : [false, 'Expected only the second half: World!'],
    },
    'write() then never close': {
      files: [{ name: 'kwrite.c', starter: inc('fcntl.h', 'unistd.h') + `
int main(void) {
  // TODO: open "tmp" and write() "hello\\n" into it
  for (;;) sleep(30);   // never close, never exit
}
` }],
      driver: PEEK,
      check: has(/\nhello/, 'hello is in the file: write() handed it straight to the kernel.', 'tmp does not hold hello yet.'),
    },
    'fprintf() then never close': {
      files: [{ name: 'lprint.c', starter: inc('stdio.h', 'unistd.h') + `
int main(void) {
  // TODO: fopen "tmp" and fprintf "hello\\n" into it
  // second experiment: fclose() it here
  for (;;) sleep(30);
}
` }],
      driver: PEEK,
      check: out => /No such file/.test(out) ? [false, 'The program has not created tmp yet.']
        : /\nhello/.test(out) ? [true, 'hello is there: closing (or flushing) pushed the buffer to the file.']
        : [true, 'tmp is empty: the text is still in your program’s buffer. Now add fclose() and run again.'],
    },
    'Fix it with fflush()': {
      files: [{ name: 'flush.c', starter: inc('stdio.h', 'unistd.h') + `
int main(void) {
  FILE *f = fopen("tmp", "w+");
  fprintf(f, "hello\\n");
  // TODO: make the text show up now, without closing the file
  for (;;) sleep(30);
}
` }],
      driver: PEEK,
      check: has(/\nhello/, 'hello shows up while the program is still running.', 'tmp is still empty.'),
    },
    'File, folder or something else?': {
      files: [{ name: 'kind.c', starter: inc('stdio.h', 'sys/stat.h') + '\n' +
        todo('int main(int argc, char *argv[]) {\n  if (argc != 2) {\n    fprintf(stderr, "usage: %s path\\n", argv[0]);\n    return 1;\n  }', 'stat() argv[1], then print Regular file, Directory or Other') }],
      driver: withArgs('kind', '  fclose(fopen("kind.c", "w"));', ['kind.c', '.', '/dev/null']),
      check: has(/Regular file[\s\S]*Directory[\s\S]*Other/, 'All three kinds are right.', 'Expected Regular file, then Directory, then Other.'),
    },
    'Down a pipe and back': {
      files: [{ name: 'upper.c', starter: inc('ctype.h', 'stdio.h', 'stdlib.h', 'string.h', 'sys/wait.h', 'unistd.h') + '\n' +
        todo('int main(void) {\n  const char *msg = "hello from parent\\n";', 'make two pipes, then fork()', 'child: read, change to upper case, send it back', 'parent: send msg, print what comes back') }],
      check: has(/HELLO FROM PARENT/, 'It went down, came back in capitals.', 'Expected HELLO FROM PARENT.'),
    },
    'Print a file through mmap': {
      files: [{ name: 'mcat.c', starter: inc('fcntl.h', 'stdio.h', 'stdlib.h', 'sys/mman.h', 'sys/stat.h', 'unistd.h') + '\n' + DIE + '\n' +
        todo('int main(int argc, char *argv[]) {\n  if (argc != 2) { fprintf(stderr, "usage: %s file\\n", argv[0]); exit(1); }', 'open argv[1], get its size with fstat()', 'mmap() the whole file and write it to stdout') }],
      driver: withArgs('mcat', '  FILE *f = fopen("sample.txt", "w"); fputs("first line\\nsecond line\\n", f); fclose(f);', ['sample.txt']),
      check: has(/first line\nsecond line/, 'The whole file came out through the mapping.', 'Expected both lines of sample.txt.'),
    },
    'TCP chat over AF_UNIX': chat('The chat', 'sys/un.h',
      ['socket(), bind() to "chat.sock" (remove() it first), listen()', 'accept(), then copy what the client sends to stdout'],
      ['socket(), connect() to "chat.sock"', 'copy stdin to the socket until end of file']),
    'UDP chat over AF_UNIX': chat('The datagram chat', 'sys/un.h',
      ['socket(SOCK_DGRAM), bind() to "chat.sock" (remove() it first)', 'recvfrom() in a loop and write to stdout'],
      ['socket(SOCK_DGRAM)', 'sendto() "chat.sock" whatever you read from stdin']),
    'TCP chat over the network': chat('The network chat', 'arpa/inet.h',
      ['socket(AF_INET), bind() to port 8000, listen()', 'accept(), then copy what the client sends to stdout'],
      ['socket(AF_INET), connect() to 127.0.0.1 port 8000', 'copy stdin to the socket until end of file']),
    'Talk through a FIFO': {
      files: [{ name: 'reader.c', starter: inc('errno.h', 'fcntl.h', 'stdio.h', 'stdlib.h', 'sys/stat.h', 'unistd.h') + '\n' + todo('int main(void) {', 'mkfifo() "myfifo", open it for reading', 'print everything that arrives') },
              { name: 'writer.c', starter: inc('fcntl.h', 'stdio.h', 'stdlib.h', 'unistd.h') + '\n' + todo('int main(void) {', 'open "myfifo" for writing', 'write "hello fifo\\n" into it') }],
      driver: FIFO,
      check: has(/(^|\n)hello fifo/, 'The words crossed from one program to the other.', 'Expected the reader to print hello fifo.'),
    },
    'Pass a number through shared memory': {
      files: [{ name: 'writer.c', starter: inc('fcntl.h', 'stdio.h', 'stdlib.h', 'sys/mman.h', 'sys/stat.h', 'unistd.h') + '\n' + DIE + '\n' + todo('int main(int argc, char *argv[]) {', 'shm_open() argv[1], give it the size of an int', 'mmap() it and store 42') },
              { name: 'reader.c', starter: inc('fcntl.h', 'stdio.h', 'stdlib.h', 'sys/mman.h', 'unistd.h') + '\n' + DIE + '\n' + todo('int main(int argc, char *argv[]) {', 'shm_open() argv[1] and mmap() it', 'print the number, then shm_unlink()') }],
      driver: SHM,
      check: has(/(^|\n)42\b/, 'The reader got 42 after the writer had already exited.', 'Expected the reader to print 42.'),
    },
    'Hard links': {
      shell: true,
      files: [{ name: 'shell commands', starter: 'echo one > a.txt\n# TODO: make a hard link b.txt and compare them with ls -li\n# TODO: add a line "two" to a.txt, then read b.txt\n' }],
      check: has(/(^|\n)one\ntwo/, 'b.txt shows the new line: both names are the same file.', 'Expected b.txt to show one, then two.'),
    },
    'Symbolic links': {
      shell: true,
      files: [{ name: 'shell commands', starter: 'echo hi > a.txt\n# TODO: make a symbolic link s.txt and compare them with ls -li\n# TODO: delete a.txt, then read s.txt\n' }],
      check: has(/No such file/, 'The link is left pointing at nothing: a dangling link.', 'Expected reading s.txt to fail after deleting a.txt.'),
    },
  };

  // ── Running ─────────────────────────────────────────────────────
  const read = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } };
  const write = (key, code) => {
    const all = read();
    if (code === null) delete all[key]; else all[key] = code;
    try { localStorage.setItem(STORE, JSON.stringify(all)); } catch { /* storage full: the code just is not kept */ }
  };
  // a tablet keyboard may turn quotes curly, which C does not read
  const plain = s => s.replace(/[“”]/g, '"').replace(/[‘’]/g, "'");

  // What goes to the compiler for one exercise.
  function request(ex, codes, stdin) {
    if (ex.shell) return { compiler: 'bash', code: plain(codes[0]) };
    const files = ex.files.map((f, i) => ({ file: f.name, code: plain(codes[i]) }));
    const sources = ex.driver
      // keep the player's line numbers in compiler messages
      ? files.map(f => ({ file: f.file, code: `#define main ${files.length > 1 ? f.file.replace('.c', '') : 'student'}_main\n#line 1 "${f.file}"\n${f.code}` }))
      : [];
    const extra = [...sources, { file: 'guard.c', code: GUARD }];
    const headers = ex.headers || [];   // stand-in libraries: sent along, not compiled on their own
    return {
      compiler: COMPILER, stdin,
      code: ex.driver || files[0].code,
      codes: [...extra, ...headers],
      'compiler-option-raw': [...extra.map(f => f.file), headers.length ? '-I.' : '', '-pthread', '-lrt', ex.driver ? '-Wno-return-type' : ''].filter(Boolean).join('\n'),
    };
  }

  async function send(body) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 45000);
    try {
      const res = await fetch('https://wandbox.org/api/compile.json', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: stop.signal });
      const text = await res.text();
      // too many runs in a short time comes back as plain text: "Error: Too many requests"
      if (res.status === 429 || /too many/i.test(text.slice(0, 80))) throw new Error('busy');
      if (!res.ok) throw new Error(`runner answered ${res.status}`);
      // the service is up but has no room to start the program
      if (/OCI runtime error: crun/.test(text)) throw new Error('busy');
      return JSON.parse(text);
    } finally { clearTimeout(timer); }
  }

  // The runner's answer, tidied: compiler messages, what the program printed, and how it ended.
  function tidy(r, stdin) {
    const clean = s => (s || '').replace(/\x1b\[[0-9;]*[mK]/g, '');
    const printed = clean(r.program_message || (r.program_output || '') + (r.program_error || ''));
    const timedOut = printed.includes('[time limit]');
    let out = printed.replace(/\[time limit\]\n?/g, '');
    if (out.length > 6000) out = out.slice(0, 6000) + '\n… (output cut)';
    const compiler = clean(r.compiler_error).replace(/prog\.c/g, 'your code').trim().slice(0, 4000);
    return { out, compiler, timedOut, stdin, broken: !r.program_message && !r.program_output && /\berror:/.test(compiler), signal: r.signal };
  }

  // ── On the page ─────────────────────────────────────────────────
  const results = {}, running = {};
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const can = ex => !!EXERCISES[ex.title];

  function judge(title, r) {
    if (r.broken) return [false, 'It did not compile. The first message below says where to look.'];
    if (r.timedOut && title !== 'Make a deadlock') return [false, `Stopped after ${LIMIT} seconds: the program never finished.`];
    return EXERCISES[title].check(r.out, r);
  }

  function resultHtml(title) {
    if (running[title]) return '<p class="run-wait">Compiling and running…</p>';
    const r = results[title];
    if (!r) return '';
    if (r.error) return `<div class="mcq-fb w">${esc(r.error)}</div>`;
    const verdict = judge(title, r);
    return `<div class="mcq-fb ${verdict[0] ? 'c' : 'w'}">${verdict[0] ? '✓ ' : ''}${esc(verdict[1])}</div>
      ${r.compiler ? `<div class="step-label">Compiler says</div><pre class="run-pre">${esc(r.compiler)}</pre>` : ''}
      ${r.broken ? '' : `<div class="step-label">Output</div><pre class="run-pre">${esc(r.out) || '<i>(nothing printed)</i>'}</pre>`}`;
  }

  function html(ex) {
    const cfg = EXERCISES[ex.title];
    return `<div class="run-box" data-run="${esc(ex.title)}">
      ${cfg.files.map((f, i) => `<label class="step-label" for="code${i}">${f.name}</label>
        <textarea class="code-edit" id="code${i}" data-file="${i}" wrap="off" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off"></textarea>`).join('')}
      ${cfg.stdin !== undefined ? '<label class="step-label" for="runIn">Typed into the client</label><textarea class="code-edit run-in" id="runIn" rows="3" spellcheck="false" autocapitalize="off" autocorrect="off"></textarea>' : ''}
      <div class="run-bar"><button class="btn btn-primary" data-a="run">${cfg.button || '▶ Run'}</button><button class="btn btn-secondary btn-sm" data-a="reset">Start over</button></div>
      <div class="run-result" aria-live="polite">${resultHtml(ex.title)}</div>
      <p class="run-note">Run sends your code to wandbox.org, a free outside service, to compile it. Don't put anything private in it.</p>
    </div>`;
  }

  function paint(title) {
    const box = document.querySelector('.run-box');
    if (!box || box.dataset.run !== title) return;
    box.querySelector('.run-result').innerHTML = resultHtml(title);
    box.querySelector('[data-a=run]').disabled = !!running[title];
  }

  function typing(e, box, run) {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); run(); return; }
    if (e.key === 'Escape') { box.dataset.leave = '1'; return; }   // Esc, then Tab, moves on as usual
    const insert = text => { e.preventDefault(); document.execCommand('insertText', false, text); };
    if (e.key === 'Tab' && !e.shiftKey && !box.dataset.leave) insert('  ');
    else if (e.key === 'Enter' && !e.isComposing) {
      const line = box.value.slice(0, box.selectionStart).split('\n').pop();
      insert('\n' + line.match(/^\s*/)[0] + (line.trimEnd().endsWith('{') ? '  ' : ''));
    }
    delete box.dataset.leave;
  }

  function mount(el, ex) {
    const box = el.querySelector('.run-box');
    if (!box) return;
    const cfg = EXERCISES[ex.title], title = ex.title;
    const edits = [...box.querySelectorAll('[data-file]')], input = box.querySelector('.run-in');
    const size = t => { t.rows = Math.min(24, Math.max(8, t.value.split('\n').length + 1)); };
    edits.forEach((t, i) => {
      const key = `${title}|${cfg.files[i].name}`;
      t.value = read()[key] ?? cfg.files[i].starter;
      size(t);
      t.oninput = () => { write(key, t.value); size(t); };
      t.onkeydown = e => typing(e, t, run);
    });
    if (input) input.value = read()[`${title}|input`] ?? cfg.stdin;
    if (input) input.oninput = () => write(`${title}|input`, input.value);

    async function run() {
      if (running[title]) return;
      const codes = edits.map(t => t.value), stdin = input?.value ?? '';
      running[title] = true;
      paint(title);
      try {
        const r = results[title] = tidy(await send(request(cfg, codes, stdin)), stdin);
        // the deadlock starter gets stuck by itself, so only the fixed program pays
        if (judge(title, r)[0] && !r.timedOut) { earnCoins(`code:${title}`, STUDY_COINS.code, 'code solved'); cfg.done?.(); }
      }
      catch (err) {
        results[title] = { error: err.message === 'busy' ? 'The code runner is busy. Wait half a minute, then press Run again.'
          : 'Could not reach the code runner. Check your connection and try again in a moment.' };
      }
      running[title] = false;
      paint(title);
    }
    box.querySelector('[data-a=run]').onclick = run;
    box.querySelector('[data-a=run]').disabled = !!running[title];
    box.querySelector('[data-a=reset]').onclick = e => {
      const b = e.currentTarget;
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Erase my code?'; return; }
      cfg.files.forEach(f => write(`${title}|${f.name}`, null));
      write(`${title}|input`, null);
      delete results[title];
      edits.forEach((t, i) => { t.value = cfg.files[i].starter; size(t); });
      if (input) input.value = cfg.stdin;
      paint(title);
      b.dataset.sure = ''; b.textContent = 'Start over';
    };
  }

  return { can, html, mount, request, tidy, EXERCISES };
})();
