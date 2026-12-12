// "From lecture" exercises for lectures 07 to 09.
(() => {

LECTURE.threads = [
  { slide: 12, title: 'What does each thread own?', q: 'Which of these does every thread get its own copy of?',
    opts: ['The stack', 'The heap', 'The code (text)', 'stdout'], ans: 0,
    exp: 'Each thread has its own stack, registers, program counter and errno. Heap, code and open files are shared.',
    frames: [
      [[['L', 'proc', 'Thread 1', 'own stack', 'a'], ['R', 'proc', 'Thread 2', 'own stack', 'a'], ['BC', 'mem', 'heap, code, stdout', 'one copy', 'ok']], [['L', 'BC', 'uses'], ['R', 'BC', 'uses']], 'Two threads, two private stacks, one shared everything else.', 'One address space'],
      [[['L', 'proc', 'Thread 1', 'int i = 3', 'a'], ['R', 'proc', 'Thread 2', 'int i = 7', 'a'], ['BC', 'mem', 'heap, code, stdout', 'shared']], [], 'A local variable lives on the stack, so each thread has its own i.', 'Locals are private'],
    ] },
  { slide: 13, title: 'pthread_create()', q: 'Which statement about <code>pthread_create()</code> is true?',
    opts: ['It starts a new process that runs your function', 'It passes nothing to your function', 'It waits until the new thread finishes', 'It stores the new thread’s ID so you can use it later'], ans: 3,
    exp: 'The first argument is a pthread_t that gets filled with the ID. You use it later in pthread_join().',
    frames: [
      [[['L', 'proc', 'main()', 'has pthread_t t', 'a']], [], 'main makes an empty box for the ID.', 'pthread_t t;'],
      [[['L', 'proc', 'main()', 't = new ID', 'ok'], ['R', 'proc', 'new thread', 'runs func(arg)', 'a']], [['L', 'R', 'create']], 'A thread starts in the same process, and t now holds its ID.', 'pthread_create(&t, NULL, func, arg);'],
      [[['L', 'proc', 'main()', 'keeps going'], ['R', 'proc', 'new thread', 'running']], [], 'main does not wait. Both run at once.', 'Waiting is pthread_join()'],
    ] },
  { slide: 14, title: 'Make a thread, get an answer back', q: 'main creates a thread and gives it a string. The thread prints the string and its own thread ID, then returns the string’s length. main waits and prints that number.',
    hint: 'The thread function takes a <code>void *</code> and returns a <code>void *</code>. Cast your number to <code>void *</code>, and collect it with the second argument of <code>pthread_join()</code>.',
    code: String.raw`#define _GNU_SOURCE
#include <pthread.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

static void *worker(void *arg) {
  char *msg = arg;
  printf("thread %d got: %s\n", gettid(), msg);
  return (void *)(uintptr_t)strlen(msg);
}

int main(void) {
  pthread_t t;
  if (pthread_create(&t, NULL, worker, "Hello world") != 0) {
    fprintf(stderr, "pthread_create failed\n");
    exit(1);
  }
  void *result = NULL;
  pthread_join(t, &result);
  printf("length is %lu\n", (unsigned long)(uintptr_t)result);
}`,
    run: 'clang -pthread thread.c -o thread && ./thread', see: 'The thread’s line with its ID, then <code>length is 11</code>.',
    frames: [
      [[['L', 'proc', 'main()', 'has a string', 'a'], ['R', 'proc', 'worker', 'starts']], [['L', 'R', '"Hello"']], 'main hands the string to the new thread.', 'The arg of pthread_create()'],
      [[['L', 'proc', 'main()', 'waiting'], ['R', 'proc', 'worker', 'prints and counts', 'a']], [], 'main stops at pthread_join() while the thread works.', 'pthread_join(t, &result);'],
      [[['L', 'proc', 'main()', 'result = 11', 'ok'], ['R', 'proc', 'worker', 'finished', 'dim']], [['R', 'L', '11', 'ok']], 'The return value travels back through join.', 'return (void *) length;'],
    ] },
  { slide: 17, title: 'Two threads, one counter', q: 'Two threads each add 1 to a global <code>cnt</code> ten million times. main waits for both and prints <code>cnt</code>. Run it several times.',
    hint: 'Join both threads before printing. Compile without optimisation (<code>-O0</code>) so the loop really runs.',
    code: String.raw`#include <pthread.h>
#include <stdio.h>

static int cnt = 0;

static void *add(void *arg) {
  for (int i = 0; i < 10000000; i++)
    cnt++;
  return NULL;
}

int main(void) {
  pthread_t t1, t2;
  pthread_create(&t1, NULL, add, NULL);
  pthread_create(&t2, NULL, add, NULL);
  pthread_join(t1, NULL);
  pthread_join(t2, NULL);
  printf("%d\n", cnt);
}`,
    run: 'clang -O0 -pthread race.c -o race && ./race', see: 'Usually less than <code>20000000</code>, and a different number each run. Updates get lost.',
    frames: [
      [[['L', 'proc', 'Thread 1', 'reads 5', 'a'], ['R', 'proc', 'Thread 2', 'waiting'], ['BC', 'mem', 'cnt', '5']], [['BC', 'L', 'load']], 'cnt++ is really three moves. Thread 1 loads 5.', 'load, add, store'],
      [[['L', 'proc', 'Thread 1', 'holds 6'], ['R', 'proc', 'Thread 2', 'reads 5', 'a'], ['BC', 'mem', 'cnt', '5']], [['BC', 'R', 'load']], 'Before Thread 1 saves, Thread 2 loads the old 5.', 'The threads interleave'],
      [[['L', 'proc', 'Thread 1', 'stores 6', 'a'], ['R', 'proc', 'Thread 2', 'stores 6', 'a'], ['BC', 'mem', 'cnt', '6, should be 7', 'bad']], [['L', 'BC', '6'], ['R', 'BC', '6']], 'Both save 6. One addition vanished.', 'Data race: a lost update'],
    ] },
];

LECTURE.mutex = [
  { slide: 10, title: 'What causes the race?', q: 'Why does this code have a data race?',
    code: 'int cnt = 0;\nvoid *f(void *arg) {\n  for (int i = 0; i < 10000000; i++)\n    cnt++;\n  return NULL;\n}\n// main creates t1 and t2 running f, joins both, prints cnt',
    opts: ['t2 may start before t1', 't2 may finish before t1', 't1 and t2 share cnt', 't1 and t2 share i'], ans: 2,
    exp: 'cnt is global, so both threads change the same memory. i is local, so each thread has its own. Start and finish order do not matter.',
    frames: [
      [[['L', 'proc', 't1', 'its own i', 'a'], ['R', 'proc', 't2', 'its own i', 'a'], ['BC', 'mem', 'cnt', 'shared', 'bad']], [['L', 'BC', 'write', 'b'], ['R', 'BC', 'write', 'b']], 'Only cnt is touched by both, and both write it.', 'Shared + written + no lock = data race'],
      [[['L', 'proc', 't1', 'holds the lock', 'ok'], ['R', 'proc', 't2', 'waits', 'dim'], ['BC', 'mem', 'cnt', 'safe', 'ok']], [['L', 'BC', 'write', 'ok']], 'A mutex lets one thread at a time through.', 'lock, cnt++, unlock'],
    ] },
  { slide: 22, title: 'swap() with a global', q: 'Is this function thread safe? Is it reentrant?',
    code: 'int tmp = 0;              // global\nvoid swap(int *a, int *b) {\n  tmp = *a;\n  *a = *b;\n  *b = tmp;\n}',
    opts: ['Thread safe and reentrant', 'Thread safe, not reentrant', 'Not thread safe, but reentrant', 'Neither'], ans: 3,
    exp: 'Every call uses the same global tmp with no lock, so another thread (or a signal handler) can overwrite it halfway through.',
    frames: [
      [[['L', 'proc', 'Thread 1', 'swapping 1, 2', 'a'], ['BC', 'mem', 'tmp', '1']], [['L', 'BC', 'tmp = 1']], 'Thread 1 parks its value in tmp.', 'Global scratch space'],
      [[['L', 'proc', 'Thread 1', 'paused'], ['R', 'proc', 'Thread 2', 'swapping 8, 9', 'a'], ['BC', 'mem', 'tmp', '8', 'bad']], [['R', 'BC', 'tmp = 8', 'b']], 'Thread 2 reuses the same box.', 'Unprotected shared variable'],
      [[['L', 'proc', 'Thread 1', 'gets 8, not 1', 'bad'], ['BC', 'mem', 'tmp', '8']], [['BC', 'L', 'read', 'b']], 'Thread 1 reads back the wrong value.', 'Not thread safe'],
    ] },
  { slide: 23, title: 'swap() with a global and a lock', q: 'The same function, now with a mutex around the three lines. Thread safe? Reentrant?',
    code: 'int tmp = 0;\npthread_mutex_t m = PTHREAD_MUTEX_INITIALIZER;\nvoid swap(int *a, int *b) {\n  pthread_mutex_lock(&m);\n  tmp = *a;  *a = *b;  *b = tmp;\n  pthread_mutex_unlock(&m);\n}',
    opts: ['Thread safe and reentrant', 'Thread safe, not reentrant', 'Not thread safe, but reentrant', 'Neither'], ans: 1,
    exp: 'Threads now take turns. But if a signal handler calls swap() while this thread holds the lock, the handler waits for a lock that can never be released.',
    frames: [
      [[['L', 'proc', 'Thread 1', 'in swap()', 'ok'], ['R', 'proc', 'Thread 2', 'waits its turn', 'dim'], ['BC', 'kernel', 'lock m', 'held by T1']], [['L', 'BC', 'holds', 'ok']], 'Across threads it is fine: one at a time.', 'Thread safe'],
      [[['L', 'proc', 'swap()', 'holds m', 'a'], ['R', 'proc', 'signal handler', 'calls swap()', 'a'], ['BC', 'kernel', 'lock m', 'already held', 'bad']], [['L', 'R', 'signal'], ['R', 'BC', 'wants', 'b']], 'A signal interrupts, and the handler asks for the same lock.', 'Same thread, second call'],
      [[['L', 'proc', 'swap()', 'paused', 'bad'], ['R', 'proc', 'signal handler', 'stuck', 'bad']], [], 'The handler waits for swap(), and swap() waits for the handler.', 'Not reentrant: self-deadlock'],
    ] },
  { slide: 24, title: 'swap() with a local', q: 'Now <code>tmp</code> is inside the function and there is no lock. Thread safe? Reentrant?',
    code: 'void swap(int *a, int *b) {\n  int tmp = *a;\n  *a = *b;\n  *b = tmp;\n}',
    opts: ['Thread safe and reentrant', 'Thread safe, not reentrant', 'Not thread safe, but reentrant', 'Neither'], ans: 0,
    exp: 'The function uses no shared state of its own. (If two callers pass the same pointers, the callers must still lock that data.)',
    frames: [
      [[['L', 'proc', 'Thread 1', 'own tmp', 'ok'], ['R', 'proc', 'Thread 2', 'own tmp', 'ok']], [], 'Each call gets a fresh tmp on its own stack.', 'No global or static state'],
      [[['L', 'proc', 'swap()', 'own tmp', 'ok'], ['R', 'proc', 'signal handler', 'own tmp', 'ok']], [['L', 'R', 'signal']], 'Even a second call on the same thread cannot disturb the first.', 'Reentrant'],
    ] },
  { slide: 28, title: 'Make a deadlock', q: 'Two threads, two locks. Thread 0 takes A then B. Thread 1 takes B then A. Does it finish? Then make both take A then B.',
    hint: 'A tiny sleep between the two locks makes the bad timing happen almost every run. Press Ctrl+C if it hangs.',
    code: String.raw`#include <pthread.h>
#include <stdio.h>
#include <unistd.h>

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
  pthread_mutex_lock(&b);  puts("t1 has B");   // to fix: lock a first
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
}`,
    run: 'clang -pthread deadlock.c -o deadlock && ./deadlock', see: 'It prints <code>t0 has A</code> and <code>t1 has B</code>, then hangs. With the same lock order in both, it always reaches <code>done</code>.',
    frames: [
      [[['L', 'proc', 'Thread 0', 'has A', 'a'], ['R', 'proc', 'Thread 1', 'has B', 'a']], [], 'Each thread grabs its first lock.', 'Hold one...'],
      [[['L', 'proc', 'Thread 0', 'wants B', 'bad'], ['R', 'proc', 'Thread 1', 'wants A', 'bad']], [['L', 'R', 'waits', 'b']], 'Each now wants the lock the other one holds. Neither moves.', '...and wait: a circle'],
      [[['L', 'proc', 'Thread 0', 'A then B', 'ok'], ['R', 'proc', 'Thread 1', 'A then B', 'ok']], [], 'Same order for everyone: no circle can form.', 'Break circular wait'],
    ] },
  { slide: 35, title: 'Name the problem', q: 'Two threads run these. M0 and M1 are mutexes. Which problem does the code have?',
    code: 'int cnt = 0;\nfoo():                      bar():\n  while (true):               while (true):\n    lock M0                     lock M0\n    if cnt % 2 == 1:            if cnt % 2 == 0:\n      lock M1                     lock M1\n      cnt++                       cnt++\n      unlock M1                   unlock M1\n    unlock M0                   unlock M0',
    opts: ['A data race', 'It is not reentrant', 'Livelock', 'Deadlock'], ans: 1,
    exp: 'Debatable, so ask your instructor. M0 guards cnt (no race), M1 is only taken while holding M0 (no deadlock), and the two keep taking turns (no true livelock). That leaves not reentrant: a second call while holding M0 would hang.',
    frames: [
      [[['L', 'proc', 'foo()', 'sees cnt even'], ['R', 'proc', 'bar()', 'adds 1', 'ok'], ['BC', 'mem', 'cnt', '0 becomes 1', 'ok']], [['R', 'BC', 'cnt++', 'ok']], 'On an even number only bar does work.', 'M0 protects cnt'],
      [[['L', 'proc', 'foo()', 'adds 1', 'ok'], ['R', 'proc', 'bar()', 'sees cnt odd'], ['BC', 'mem', 'cnt', '1 becomes 2', 'ok']], [['L', 'BC', 'cnt++', 'ok']], 'Then it is foo’s turn. They keep making progress.', 'No deadlock, no race'],
      [[['L', 'proc', 'foo()', 'holds M0', 'a'], ['R', 'proc', 'foo() again', 'wants M0', 'bad']], [['L', 'R', 'signal']], 'But a second call on the same thread would wait forever.', 'Not reentrant'],
    ] },
];

LECTURE.patterns = [
  { slide: 5, title: 'Producer and consumer, no lock', q: 'Is there a data race here?',
    code: 'static int avail = 0;\n\n// thread                  // main\nfor (;;) {                 for (;;) {\n  avail++;                   while (avail > 0) {\n  sleep(1);                    printf("consumed %d\\n", avail);\n}                              avail--;\n                             }\n                           }',
    opts: ['Yes: two threads change the same variable', 'No: one adds and the other subtracts', 'No: avail is static', 'No: the while loop keeps them apart'], ans: 0,
    exp: 'avail++ and avail-- are each load, change, store. With no lock they can overlap and lose an update. static and the while loop do not protect anything.',
    frames: [
      [[['L', 'proc', 'producer', 'loads 1', 'a'], ['R', 'proc', 'main', 'loads 1', 'a'], ['BC', 'mem', 'avail', '1']], [['BC', 'L', 'load'], ['BC', 'R', 'load']], 'Both read 1 at about the same time.', 'No mutex'],
      [[['L', 'proc', 'producer', 'stores 2', 'a'], ['R', 'proc', 'main', 'stores 0', 'a'], ['BC', 'mem', 'avail', '0, item lost', 'bad']], [['L', 'BC', '2'], ['R', 'BC', '0', 'b']], 'Whoever saves last wins. The other change is gone.', 'Data race'],
    ] },
  { slide: 7, title: 'Where is the waste?', q: 'Now both sides use a mutex. main still loops forever: lock, consume while avail > 0, unlock. What wastes the most?',
    opts: ['An int where a bool would do', 'main keeps looping when there is nothing to consume', 'Locking and unlocking once per group of items', 'The program never ends'], ans: 1,
    exp: 'Items arrive once a second, but main spins the whole time asking “anything yet?”. A condition variable lets it sleep until told.',
    frames: [
      [[['L', 'proc', 'main', 'lock, avail 0', 'bad'], ['R', 'proc', 'producer', 'sleeping 1s', 'dim']], [], 'main looks. Nothing there. It looks again, millions of times.', 'Busy waiting burns CPU'],
      [[['L', 'proc', 'main', 'asleep', 'ok'], ['R', 'proc', 'producer', 'made one', 'a']], [['R', 'L', 'signal', 'ok']], 'Better: sleep, and let the producer wake you.', 'pthread_cond_wait / pthread_cond_signal'],
    ] },
  { slide: 24, title: 'A semaphore that acts like a mutex', q: 'Which call makes a semaphore behave like a mutex?',
    opts: ['sem_init(&sem, 0, 0);', 'sem_init(&sem, 0, 1);', 'sem_init(&sem, 0, 2);', 'sem_init(&sem, 0, 10);'], ans: 1,
    exp: 'The last number is how many may be inside at once. A mutex allows exactly one.',
    frames: [
      [[['C', 'kernel', 'semaphore', 'count 1', 'ok']], [], 'One ticket is available.', 'sem_init(&sem, 0, 1);'],
      [[['L', 'proc', 'Thread 1', 'inside', 'ok'], ['R', 'proc', 'Thread 2', 'blocked', 'bad'], ['BC', 'kernel', 'semaphore', 'count 0']], [['L', 'BC', 'sem_wait'], ['R', 'BC', 'sem_wait', 'b']], 'The first takes the ticket. The second has to wait.', 'sem_wait() takes one'],
      [[['L', 'proc', 'Thread 1', 'done'], ['R', 'proc', 'Thread 2', 'inside', 'ok'], ['BC', 'kernel', 'semaphore', 'count 0']], [['L', 'BC', 'sem_post', 'ok']], 'Giving the ticket back wakes the next one.', 'sem_post() returns it'],
    ] },
];

const seekFrames = (from, to, letter, how) => [
  [[['L', 'file', 'file', 'H e l l o !'], ['R', 'kernel', 'offset', `at ${from}`, 'a']], [], 'The file has 6 bytes, numbered 0 to 5. The offset is where the next read starts.', 'H=0 e=1 l=2 l=3 o=4 !=5'],
  [[['L', 'file', 'file', 'H e l l o !'], ['R', 'kernel', 'offset', `moves to ${to}`, 'a']], [['R', 'L', 'lseek']], how, `New offset: ${to}`],
  [[['L', 'proc', 'your buffer', `'${letter}'`, 'ok'], ['R', 'kernel', 'offset', `now ${to + 1}`]], [], `The read returns the byte at ${to}, then the offset steps forward.`, 'read(fd, &c, 1);'],
];
const seekQ = (n, call, ans, exp, to, letter, how) => ({ slide: 12, title: `lseek() ${n} of 3`,
  q: `A file holds <code>Hello!</code> and the offset is at 2. After <code>${call}</code>, which character does a 1-byte read give?`,
  opts: ['l', 'o', '!', 'none of these'], ans, exp, frames: seekFrames(2, to, letter, how) });

LECTURE.fileio = [
  seekQ(1, 'lseek(fd, 4, SEEK_SET)', 1, 'SEEK_SET counts from the start: position 4 is o.', 4, 'o', 'SEEK_SET: start of the file, plus 4.'),
  seekQ(2, 'lseek(fd, -1, SEEK_CUR)', 3, 'SEEK_CUR counts from where you are: 2 − 1 = 1, which is e.', 1, 'e', 'SEEK_CUR: current position 2, minus 1.'),
  seekQ(3, 'lseek(fd, -1, SEEK_END)', 2, 'SEEK_END counts from the end (6): 6 − 1 = 5, which is !.', 5, '!', 'SEEK_END: end of file 6, minus 1.'),
  { slide: 14, title: 'Write, jump back, read', q: 'Create a file called <code>tmp</code>, write a string, move the offset back by half its length, then read and print to the end.',
    hint: 'Open with <code>O_RDWR | O_CREAT</code> and mode <code>S_IRUSR | S_IWUSR</code>. Use <code>SEEK_CUR</code> with a negative number.',
    code: String.raw`#include <fcntl.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>

static void die(const char *what) { perror(what); exit(1); }

int main(void) {
  const char *text = "Hello World!";
  ssize_t len = strlen(text);

  int fd = open("tmp", O_RDWR | O_CREAT | O_TRUNC, S_IRUSR | S_IWUSR);
  if (fd == -1) die("open");
  if (write(fd, text, len) != len) die("write");
  if (lseek(fd, -(len / 2), SEEK_CUR) == -1) die("lseek");

  char buf[64];
  ssize_t n = read(fd, buf, sizeof buf);
  if (n == -1) die("read");
  write(STDOUT_FILENO, buf, n);
  write(STDOUT_FILENO, "\n", 1);
  close(fd);
}`,
    run: 'clang seek.c -o seek && ./seek', see: '<code>World!</code>, the second half of the string.',
    frames: [
      [[['L', 'proc', 'program', 'write 12 bytes', 'a'], ['R', 'file', 'tmp', 'offset 12']], [['L', 'R', 'write']], 'Writing moves the offset to the end.', 'write(fd, text, 12);'],
      [[['L', 'proc', 'program', 'go back 6', 'a'], ['R', 'file', 'tmp', 'offset 6', 'a']], [['L', 'R', 'lseek']], 'Jump back half way.', 'lseek(fd, -6, SEEK_CUR);'],
      [[['L', 'proc', 'program', 'gets World!', 'ok'], ['R', 'file', 'tmp', 'offset 12']], [['R', 'L', 'read', 'ok']], 'Read from there to the end.', 'read(fd, buf, sizeof buf);'],
    ] },
  { slide: 21, title: 'write() then never close', q: 'Open <code>tmp</code>, <code>write()</code> a string, then sleep forever. Run it in the background. Is the text in the file?',
    hint: 'No <code>close()</code>: just an endless loop of <code>sleep(30)</code>.',
    code: String.raw`#include <fcntl.h>
#include <unistd.h>

int main(void) {
  int fd = open("tmp", O_WRONLY | O_CREAT | O_TRUNC, 0600);
  write(fd, "hello\n", 6);
  for (;;) sleep(30);
}`,
    run: 'rm -f tmp\nclang kwrite.c -o kwrite && ./kwrite &\nsleep 1; cat tmp\nkill %1; rm tmp', see: '<code>hello</code>. <code>write()</code> is a system call, so the kernel already has your bytes.',
    frames: [
      [[['L', 'proc', 'program', 'write()', 'a'], ['R', 'kernel', 'kernel', 'has hello', 'ok']], [['L', 'R', 'syscall']], 'write() hands the bytes straight to the kernel.', 'No user-space buffer'],
      [[['L', 'proc', 'cat tmp', 'shows hello', 'ok'], ['R', 'kernel', 'kernel', 'has hello']], [['R', 'L', 'read', 'ok']], 'Anyone else can read them already, even without close().', 'The file is shared through the kernel'],
    ] },
  { slide: 23, title: 'fprintf() then never close', q: 'The same experiment with <code>fopen()</code> and <code>fprintf()</code>. Is the text in the file? What changes if you <code>fclose()</code> before sleeping?',
    hint: 'Use mode <code>"w+"</code>. Try it once without <code>fclose()</code> and once with it.',
    code: String.raw`#include <stdio.h>
#include <unistd.h>

int main(void) {
  FILE *f = fopen("tmp", "w+");
  fprintf(f, "hello\n");
  // fclose(f);   // second experiment: uncomment this
  for (;;) sleep(30);
}`,
    run: 'rm -f tmp\nclang lprint.c -o lprint && ./lprint &\nsleep 1; cat tmp\nkill %1; rm tmp', see: 'Empty at first: the text is still sitting in a buffer inside your program. With <code>fclose()</code>, <code>hello</code> appears.',
    frames: [
      [[['L', 'proc', 'stdio buffer', 'hello', 'a'], ['R', 'kernel', 'kernel', 'nothing yet', 'bad']], [], 'fprintf() only copies into your program’s own buffer.', 'User-space buffering'],
      [[['L', 'proc', 'stdio buffer', 'empty'], ['R', 'kernel', 'kernel', 'has hello', 'ok']], [['L', 'R', 'fclose', 'ok']], 'Closing empties the buffer into the kernel.', 'fclose() flushes, then closes'],
    ] },
  { slide: 26, title: 'Fix it with fflush()', q: 'Keep the file open, but make the text show up right away.',
    hint: 'One extra line after <code>fprintf()</code>.',
    code: String.raw`#include <stdio.h>
#include <unistd.h>

int main(void) {
  FILE *f = fopen("tmp", "w+");
  fprintf(f, "hello\n");
  fflush(f);          // send the buffer to the kernel now
  for (;;) sleep(30);
}`,
    run: 'rm -f tmp\nclang flush.c -o flush && ./flush &\nsleep 1; cat tmp\nkill %1; rm tmp', see: '<code>hello</code>, while the program is still running.',
    frames: [
      [[['L', 'proc', 'stdio buffer', 'hello', 'a'], ['R', 'kernel', 'kernel', 'nothing yet']], [], 'The text waits in the buffer.', 'fprintf()'],
      [[['L', 'proc', 'stdio buffer', 'empty'], ['R', 'kernel', 'kernel', 'has hello', 'ok']], [['L', 'R', 'fflush', 'ok']], 'fflush() pushes it out without closing.', 'fflush() calls write() for you'],
    ] },
];

LECTURE.filesys = [
  { slide: 13, title: 'File, folder or something else?', q: 'Take a path on the command line and use <code>stat()</code> to print <code>Regular file</code>, <code>Directory</code> or <code>Other</code>.',
    hint: 'Look at <code>st_mode</code> with the macros <code>S_ISREG()</code> and <code>S_ISDIR()</code>. See <code>man inode</code>.',
    code: String.raw`#include <stdio.h>
#include <sys/stat.h>

int main(int argc, char *argv[]) {
  if (argc != 2) {
    fprintf(stderr, "usage: %s path\n", argv[0]);
    return 1;
  }
  struct stat info;
  if (stat(argv[1], &info) == -1) {
    perror("stat");
    return 1;
  }
  if (S_ISREG(info.st_mode))      puts("Regular file");
  else if (S_ISDIR(info.st_mode)) puts("Directory");
  else                            puts("Other");
}`,
    run: 'clang kind.c -o kind\n./kind kind.c\n./kind .\n./kind /dev/null', see: '<code>Regular file</code>, <code>Directory</code>, <code>Other</code>.',
    frames: [
      [[['L', 'proc', 'your program', 'stat(path)', 'a'], ['R', 'file', 'inode', 'type, size, links']], [['L', 'R', 'ask']], 'stat() reads the file’s inode, not its contents.', 'struct stat'],
      [[['L', 'proc', 'your program', 'checks st_mode', 'ok'], ['R', 'file', 'inode', 'st_mode']], [['R', 'L', 'info', 'ok']], 'st_mode says what kind of thing it is.', 'S_ISREG / S_ISDIR'],
    ] },
  { slide: 17, title: 'Hard links', q: 'Make a hard link to a file, compare the two with <code>ls -li</code>, then change one and read the other.',
    hint: '<code>man ln</code>. A hard link needs no option at all.',
    code: 'echo one > a.txt\nln a.txt b.txt        # hard link\nls -li a.txt b.txt    # same inode number, link count 2\necho two >> a.txt\ncat b.txt             # shows both lines',
    see: 'Both names show the same inode number and a link count of 2. Editing one edits “both”, because there is only one file.',
    frames: [
      [[['C', 'file', 'a.txt'], ['BC', 'mem', 'inode 42', '1 link']], [['C', 'BC', 'name of']], 'A file name is a label pointing at an inode.', 'Directory entry to inode'],
      [[['L', 'file', 'a.txt'], ['R', 'file', 'b.txt'], ['BC', 'mem', 'inode 42', '2 links', 'ok']], [['L', 'BC', ''], ['R', 'BC', '']], 'ln adds a second label on the same file.', 'Hard link'],
    ] },
  { slide: 20, title: 'Symbolic links', q: 'Make a symbolic link with <code>ln -s</code>, compare inode numbers, then delete the original.',
    hint: 'Watch the link count of the original: does it change?',
    code: 'echo hi > a.txt\nln -s a.txt s.txt     # symbolic link\nls -li a.txt s.txt    # different inode numbers, count stays 1\nrm a.txt\ncat s.txt             # No such file or directory',
    see: 'Different inode numbers, and the original’s link count stays 1. After <code>rm</code>, the link points at nothing: a dangling link.',
    frames: [
      [[['L', 'file', 's.txt', 'holds "a.txt"', 'a'], ['R', 'file', 'a.txt', 'the real file']], [['L', 'R', 'path']], 'A symbolic link is its own small file containing a path.', 'Different inode'],
      [[['L', 'file', 's.txt', 'still "a.txt"'], ['R', 'file', 'a.txt', 'deleted', 'bad']], [['L', 'R', 'broken', 'b']], 'Delete the target and the path leads nowhere.', 'Dangling link'],
    ] },
];

['threads', 'mutex', 'patterns', 'fileio', 'filesys'].forEach(Lecture.addPictures);
})();
