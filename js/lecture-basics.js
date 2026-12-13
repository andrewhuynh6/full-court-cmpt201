// "From lecture" exercises for lectures 1 to 3.
(() => {

const ask = (slide, title, q, opts, ans, exp, frames, code) => ({ slide, title, q, opts, ans, exp, frames, code });
const card = (slot, kind, title, state, look) => [slot, kind, title, state, look];
const one = (title, state, look, cap, term, kind = 'proc') => [[card('C', kind, title, state, look)], [], cap, term];

// ── Lecture 1: a tour of computer systems ─────────────────────────
LECTURE.tour = [
  ask(2, 'What is the kernel written in?', 'What language is most of the Linux kernel written in?',
    ['Assembly', 'C', 'C++', 'Rust'], 1,
    'Most of Linux is C. A little is Assembly for the parts tied to one kind of CPU.',
    [one('Linux kernel', 'mostly C', 'ok', 'C sits close to the hardware and still reads like a program.', 'C', 'kernel')]),
  ask(17, 'What is a pointer?', 'What is a pointer in your C program?',
    ['A memory address', 'A variable storing a memory address', 'The data stored in an array', 'The address of the current instruction'], 1,
    'The address is the value. The pointer is the variable that holds that value.',
    [[[card('L', 'proc', 'pLetter', '0xF100 1234', 'a'), card('R', 'mem', 'memory', "'A'", 'ok')], [['L', 'R', 'points to']], 'The pointer is a box. What is in the box is an address.', 'pointer = variable']]),
  ask(17, 'How big is a pointer?', 'Which is true about these two pointers on the same computer?',
    ['sizeof(pLetter) < sizeof(pCounter)', 'sizeof(pLetter) > sizeof(pCounter)', 'sizeof(pLetter) == sizeof(pCounter)', 'Neither can be measured'], 2,
    'Every pointer holds an address, and all addresses on one system have the same size: 4 bytes on 32-bit, 8 on 64-bit. What it points at does not matter.',
    [[[card('L', 'proc', 'char *', '8 bytes', 'ok'), card('R', 'proc', 'long long *', '8 bytes', 'ok')], [], 'Both hold an address, so on 64-bit both are 8 bytes.', 'same size']],
    'char *pLetter;\nlong long *pCounter;'),
  ask(19, 'The house analogy', 'A house is named by a 4-digit house number and a 2-digit street number, all base 10. How many houses can the town have?',
    ['100,000', '999,999', '1,000,000', '9,999,999'], 2,
    'Six digits give 10<sup>6</sup> different names, 000000 to 999999. Same with memory: n address bits name 2<sup>n</sup> bytes.',
    [one('6 digits', '1,000,000 names', 'ok', 'Count from zero: 000000 is a house too.', '10 to the 6', 'mem'),
     one('8 address bits', '256 bytes', 'a', 'An 8-bit system can name bytes 0 to 255.', '2 to the 8', 'mem')]),
  ask(21, 'What does pLetter hold?', "The byte holding <code>'A'</code> sits at address <code>0xF100 1234</code>. Which is true?",
    ["pLetter == 'A'", 'pLetter == 0x0000 000A', 'pLetter == 0xF100 1230', 'pLetter == 0xF100 1234'], 3,
    "&amp;ch is where ch lives. *pLetter would give you 'A'.",
    [[[card('L', 'proc', 'pLetter', '0xF100 1234', 'ok'), card('R', 'mem', 'ch', "'A'", 'a')], [['L', 'R', '&ch']], 'pLetter is the address. *pLetter is what is there.', '&ch and *pLetter']],
    "char ch = 'A';\nchar *pLetter = &ch;"),
  ask(22, 'KB, MB, GB', 'Which is correct?',
    ['1,000 = MB, 1,000,000 = KB, 1,000,000,000 = GB', '1,000 = GB, 1,000,000 = MB, 1,000,000,000 = KB', '1,000 = KB, 1,000,000 = MB, 1,000,000,000 = GB', '1,000 = GB, 1,000,000 = KB, 1,000,000,000 = MB'], 2,
    'Kilo, mega, giga: each step is about a thousand times bigger (exactly 1024 when counting in powers of two).',
    [[[card('L', 'mem', 'KB', 'thousand'), card('R', 'mem', 'MB', 'million')], [['L', 'R', 'x1000']], 'Then GB is a thousand times MB again.', 'K, M, G']]),
  ask(22, 'Bits for 16 bytes', 'If RAM had just 16 bytes, how many bits would an address need?',
    ['2 bits', '4 bits', '8 bits', '16 bits'], 1,
    '2<sup>4</sup> = 16, so 4 bits name every byte: 0000 to 1111.',
    [[[card('L', 'proc', 'address', '4 bits', 'ok'), card('R', 'mem', '16 bytes', '0000 to 1111')], [['L', 'R', 'names']], 'One more bit would double the number of bytes you can name.', 'n bits, 2 to the n']]),
  ask(23, 'The 32-bit limit', 'How much memory can a 32-bit CPU address?',
    ['65,526 bytes', '2,147,483,648 bytes', '4,294,967,296 bytes', '18,446,744,073,709,551,616 bytes'], 2,
    '2<sup>32</sup> = 4,294,967,296 bytes, which is 4 GB. The last option is 2<sup>64</sup>, the 64-bit limit.',
    [[[card('L', 'mem', '32-bit', '4 GB', 'bad'), card('R', 'mem', '64-bit', '16 exabytes', 'ok')], [], 'This is the main reason computers moved to 64-bit.', '2 to the 32']]),
  ask(28, 'Why a user mode?', 'Which best explains why we need a user mode?',
    ['Isolation', 'Efficiency', 'Null pointers', 'Abstraction'], 0,
    'User mode stops a program from touching the hardware, the kernel or other programs directly.',
    [[[card('L', 'proc', 'your program', 'user mode', 'a'), card('R', 'kernel', 'kernel', 'kernel mode', 'ok')], [['L', 'R', 'syscall']], 'A program has to ask. The kernel decides.', 'isolation']]),
  ask(33, 'Which is true about the kernel?', 'Pick the true statement.',
    ['The root user runs programs in kernel mode', 'Syscalls allow the kernel to execute user-level applications', 'A hardware interrupt is generated when dereferencing a null pointer', 'User mode prevents applications from executing privileged instructions'], 3,
    'Root is still a user: its programs run in user mode. A syscall is a program calling the kernel, not the other way. A null dereference is a fault the CPU raises while running your instruction, not a signal from a hardware device.',
    [[[card('L', 'proc', 'root program', 'still user mode', 'a'), card('R', 'kernel', 'CPU', 'refuses it', 'bad')], [['L', 'R', 'privileged', 'bad']], 'Even root has to go through a syscall.', 'Ring 0 is the kernel']]),
  ask(44, 'Why virtualize?', 'Which is a major benefit of virtualization?',
    ['User applications can call the kernel', 'Parts of the OS stack can be swapped out under software control', 'The kernel can control hardware connected at runtime', 'Applications run without any OS kernel'], 1,
    'Software can create, replace and remove whole machines: "start three virtual machines for new databases".',
    [[[card('L', 'proc', 'VM 1', 'its own kernel', 'ok'), card('R', 'proc', 'VM 2', 'its own kernel', 'ok'), card('BC', 'kernel', 'hypervisor', 'software in charge')], [['BC', 'L', 'runs'], ['BC', 'R', 'runs']], 'A container goes further down the light road: it shares one kernel.', 'VMM = hypervisor']]),
];

// ── Lecture 2a: processes and sleep() ─────────────────────────────
const DOCKER = ['docker start -ai cmpt201', 'docker exec -it cmpt201 zsh --login', 'docker git clone github.com/sfu-cmpt-201/base', 'docker create -it --name cmpt201 ghcr.io/sfu-cmpt-201/base'];
const docker = (n, what, ans, exp) => ask(17, `Docker commands ${n} of 3`, `Which command ${what}?`, DOCKER, ans, exp,
  [[[card('L', 'proc', 'create', 'download, once'), card('R', 'proc', 'start', 'then exec', 'a')], [['L', 'R', 'then']], 'create once, start each time, exec for every extra terminal.', 'create, start, exec']]);

LECTURE.sleep = [
  ask(9, 'Process or program?', 'What is the difference between a process and a program?',
    ['A process is a program loaded into memory and running', 'A program is a process loaded into memory and running', 'A process is loaded from RAM to the hard drive by the OS', 'A program is loaded from RAM to the hard drive by the OS'], 0,
    'A program is a file on disk. Once the OS loads it into memory and runs it, that is a process.',
    [[[card('L', 'mem', 'program', 'a file on disk'), card('R', 'proc', 'process', 'running in RAM', 'ok')], [['L', 'R', 'load', 'ok']], 'One program can be running as many processes.', 'process']]),
  { slide: 12, title: 'Hello, C world', q: 'Write a C program that prints a greeting, then compile and run it.',
    hint: '<code>#include &lt;stdio.h&gt;</code>, then <code>printf()</code> inside <code>main()</code>. <code>-o</code> names the executable.',
    code: `#include <stdio.h>

int main(void) {
  printf("Hello, world!\\n");
}`,
    run: 'clang hello.c -o hello && ./hello', see: '<code>Hello, world!</code>. Without <code>-o</code> the program is named <code>a.out</code>.',
    frames: [
      [[card('L', 'mem', 'hello.c', 'source'), card('R', 'mem', 'hello', 'executable', 'a')], [['L', 'R', 'clang']], 'The compiler turns your text into machine code.', 'compile'],
      [[card('L', 'mem', 'hello', 'on disk'), card('R', 'proc', 'process', 'prints', 'ok')], [['L', 'R', './hello', 'ok']], 'Running it loads it into memory.', 'run'],
    ] },
  { slide: 14, title: 'A program that keeps sleeping', q: 'Write a program that calls <code>sleep()</code> again and again. Watch it in <code>btop</code> from another terminal.',
    hint: 'Read <code>man 3 sleep</code>. The header is <code>unistd.h</code>. Loop forever with <code>while (true)</code>.',
    code: `#include <stdbool.h>
#include <stdio.h>
#include <unistd.h>

int main(void) {
  while (true) {
    printf("Still going\\n");
    sleep(1);
  }
}`,
    run: 'clang sleep.c -o sleep-loop && ./sleep-loop', see: 'One <code>Still going</code> each second until you press Ctrl-C. In <code>btop</code> (press <code>e</code> for the tree) your program sits under the shell that started it.',
    frames: [
      [[card('L', 'proc', 'zsh', 'the parent'), card('R', 'proc', 'sleep-loop', 'the child', 'a')], [['L', 'R', 'started']], 'Every process has a parent.', 'process tree'],
      [[card('C', 'proc', 'sleep-loop', 'asleep for 1 s', 'dim')], [], 'While it sleeps it uses no CPU.', 'sleep()'],
    ] },
  docker(1, 'connects to an <em>already running</em> container', 1, '<code>exec</code> runs one more shell inside a container that is already up.'),
  docker(2, 'downloads the container', 3, '<code>create</code> fetches the image and makes the container from it. You do this once.'),
  docker(3, 'launches the container', 0, '<code>start -ai</code> starts the existing container and attaches your terminal.'),
  ask(23, 'Review: C pointers', 'What does this program print?',
    ['-4 x 5 = -20', '4 x 5 = 20', '4 x 5 = -20', '-4 x 5 = 20'], 1,
    'The function gets the addresses of w and h, so writing <code>*pA = abs(*pA)</code> changes w itself from -4 to 4.',
    [[[card('L', 'proc', 'main', 'w = -4'), card('R', 'proc', 'function', 'gets &w', 'a')], [['L', 'R', 'address']], 'It receives the address, not a copy of the value.', 'pass by pointer'],
     [[card('L', 'proc', 'main', 'w = 4', 'ok'), card('R', 'proc', 'function', 'writes *pA')], [['R', 'L', 'abs', 'ok']], 'So main sees the change.', 'output parameter']],
    `int make_abs_get_product(int *pA, int *pB) {
  *pA = abs(*pA);
  *pB = abs(*pB);
  return *pA * *pB;
}

int main() {
  int w = -4;
  int h = 5;
  int area = make_abs_get_product(&w, &h);
  printf("%d x %d = %d\\n", w, h, area);
}`),
];

// ── Lecture 2b: fork() and exec() ─────────────────────────────────
const two = (parent, child, cap, term, look = 'ok') => [[card('L', 'proc', 'parent', parent, look), card('R', 'proc', 'child', child, look)], [['L', 'R', 'fork()']], cap, term];

LECTURE.forkexec = [
  { slide: 7, title: 'fork() once', q: 'Write a program that calls <code>fork()</code> once and then keeps sleeping. Look for the new child in <code>btop</code>.',
    hint: 'One new line: <code>fork();</code> <em>before</em> the loop, not inside it.',
    code: `#include <stdbool.h>
#include <unistd.h>

int main(void) {
  fork();
  while (true)
    sleep(1);
}`,
    run: 'clang fork.c -o forker && ./forker', see: 'Two processes with the same name in <code>btop</code>, one under the other, with different PIDs.',
    frames: [
      one('one process', 'about to fork', 'a', 'Before fork() there is only one.', 'fork()'),
      two('keeps sleeping', 'keeps sleeping', 'After it there are two, running the same code.', 'parent and child'),
    ] },
  ask(10, 'Which of these is the worst?', 'All four programs call <code>fork()</code> and then loop forever. Which one hurts the computer most?',
    ['fork(); then loop forever', 'loop forever: fork() each time', 'loop: fork(), then both sides spin in an inner loop', 'fork() once, both branches loop forever'], 1,
    'B is a fork bomb: every process keeps forking, and every child does too. In the others each side gets stuck in a loop right after the first fork, so there are only two processes.',
    [one('2 processes', 'A, C and D', 'a', 'Two busy loops waste two cores, and that is all.', 'spinning'),
     [[card('L', 'proc', 'fork()', '2, 4, 8, 16', 'bad'), card('R', 'kernel', 'process table', 'fills up', 'bad')], [['L', 'R', 'more', 'bad']], 'B doubles until nothing new can start.', 'fork bomb']],
    `// A                 // B
fork();              while (true) {
while (true)           fork();
  ;                  }

// C                 // D
while (true) {       if (fork() == 1) {
  if (fork() == 0) {   while (true) ;
    while (true) ;   } else {
  } else {             while (true) ;
    while (true) ;   }
  }
}`),
  { slide: 11, title: 'Who am I? PIDs', q: 'Print your PID and your parent’s PID, then call <code>fork()</code>. The parent prints "parent", its PID and the child’s. The child prints "child", its PID and the parent’s.',
    hint: 'Use <code>getpid()</code> and <code>getppid()</code>. <code>fork()</code> returns 0 in the child and the child’s PID in the parent.',
    code: `#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>

int main(void) {
  printf("start: pid %d, parent %d\\n", getpid(), getppid());
  pid_t pid = fork();
  if (pid == -1) { perror("fork"); exit(EXIT_FAILURE); }

  if (pid == 0) {
    printf("child: pid %d, parent %d\\n", getpid(), getppid());
  } else {
    printf("parent: pid %d, child %d\\n", getpid(), pid);
    sleep(1);   // stay alive so the child still has this parent
  }
}`,
    run: 'clang pids.c -o pids && ./pids', see: 'The child’s PID is the number the parent got back, and the child’s parent is the parent’s PID. The two lines can come in either order.',
    frames: [
      two('gets child PID', 'gets 0', 'fork() is called once and returns twice.', 'return value'),
      two('getpid()', 'getppid()', 'The child can always ask who its parent is.', 'PID, PPID'),
    ] },
  ask(13, 'How many processes? (1)', 'Counting the program you launched, how many processes exist after this runs?',
    ['2', '3', '4', '7'], 0, 'One fork() turns 1 process into 2.',
    [two('1', '2', 'One call, two processes.', '2 to the 1')],
    'int main() {\n  fork();\n}'),
  ask(13, 'How many processes? (2)', 'And after this one?',
    ['2', '3', '4', '7'], 2, 'Both processes run the second fork(), so 2 becomes 4.',
    [two('forks again', 'forks again', 'Every process that reaches fork() runs it.', '2 to the 2')],
    'int main() {\n  fork();\n  fork();\n}'),
  ask(13, 'What number is printed?', 'What number does each process print?',
    ['2', '3', '4', '7'], 1,
    'Each process has its own copy of <code>a</code>. Along any one path, <code>a++</code> runs exactly 3 times, so all 4 processes print 3.',
    [two('a = 1, its own', 'a = 1, a copy', 'fork() copies the memory, including a.', 'separate address spaces', 'a'),
     [[card('L', 'proc', '4 processes', 'each prints 3', 'ok')], [], 'Adding in one process never changes another.', 'not shared']],
    'int main() {\n  int a = 0;\n  a++;\n  fork();\n  a++;\n  fork();\n  a++;\n  printf("%d\\n", a);\n}'),
  { slide: 14, title: 'Bonus: ten children', q: 'Start 10 child processes. Each finds 10 big prime numbers. The parent prints "Still waiting..." each second and exits after 10 seconds (use 3 seconds on this page, which stops programs after 8).',
    hint: 'Fork in a <code>for</code> loop, and make the child <code>exit()</code> when it is done. Otherwise the child continues the loop and forks too.',
    code: `#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>

static int is_prime(long n) {
  if (n < 2) return 0;
  for (long d = 2; d * d <= n; d++)
    if (n % d == 0) return 0;
  return 1;
}

int main(void) {
  for (int i = 0; i < 10; i++) {
    pid_t pid = fork();
    if (pid == -1) { perror("fork"); exit(EXIT_FAILURE); }
    if (pid == 0) {
      long n = 1000000000L + i * 1000;
      for (int found = 0; found < 10; n++)
        if (is_prime(n)) { printf("child %d: %ld\\n", i, n); found++; }
      exit(0);   // or this child would go on forking
    }
  }
  for (int s = 0; s < 3; s++) {
    printf("Still waiting...\\n");
    sleep(1);
  }
}`,
    run: 'clang primes.c -o primes && ./primes', see: '100 primes mixed together from different children, and <code>Still waiting...</code> lines.',
    frames: [
      [[card('L', 'proc', 'parent', 'loops 10 times', 'a'), card('R', 'proc', '10 children', 'find primes')], [['L', 'R', 'fork()']], 'Only the parent goes round the loop.', 'exit() in the child'],
      two('waiting', 'working', 'They run at the same time, so the output is mixed.', 'concurrency'),
    ] },
  ask(17, 'What does exec() leave behind?', 'Assume <code>exec()</code> succeeds and runs some program that prints neither word. Which words appear?',
    ['Hi', 'Hi, Bye', 'Hi, Bye, Bye', 'Hi, Bye, Hi, Bye'], 0,
    '"Hi" is printed once, before the fork. Both processes then call exec(), which replaces their code, so neither ever reaches "Bye". Think of exec() as a brain transplant.',
    [two('calls exec()', 'calls exec()', 'Both processes replace themselves.', 'exec()', 'a'),
     [[card('L', 'proc', 'new program', 'same PID', 'ok'), card('R', 'mem', 'printf("Bye")', 'gone', 'bad')], [], 'The old code is no longer in memory.', 'replaced, not returned']],
    'int main() {\n  printf("Hi\\n");\n  fork();\n  exec(....);\n  printf("Bye\\n");\n}'),
  { slide: 21, title: 'Parent and child run ls', q: 'Create a child. The parent uses an <code>exec</code> function to run <code>ls -a</code>; the child runs <code>ls -a -l -h</code>. If you added <code>printf("%d\\n", getpid())</code> at the end, what would each print?',
    hint: '<code>execlp()</code> searches the PATH. The first argument after the program is its own name, and the last must be <code>(char *)NULL</code>.',
    code: `#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>

int main(void) {
  pid_t pid = fork();
  if (pid == -1) { perror("fork"); exit(EXIT_FAILURE); }

  if (pid == 0)
    execlp("ls", "ls", "-a", "-l", "-h", (char *)NULL);
  else
    execlp("ls", "ls", "-a", (char *)NULL);

  perror("execlp");   // only reached if exec failed
  exit(EXIT_FAILURE);
}`,
    run: 'clang two-ls.c -o two-ls && ./two-ls', see: 'A short listing and a long one. A <code>printf()</code> after the exec calls would print nothing in either process.',
    frames: [
      two('ls -a', 'ls -a -l -h', 'Each process becomes its own ls.', 'fork then exec'),
      [[card('C', 'mem', 'lines after exec', 'never run', 'bad')], [], 'exec() only returns if it failed.', 'return means error'],
    ] },
];

// ── Lecture 2c: waitpid() and errno ───────────────────────────────
LECTURE.waiterrno = [
  { slide: 9, title: 'Wait for the child', q: 'The child runs <code>ls -a -l</code>. The parent waits with <code>waitpid()</code>, and if the child exited normally, prints its exit status.',
    hint: '<code>waitpid(pid, &amp;wstatus, 0)</code>, then <code>WIFEXITED(wstatus)</code> and <code>WEXITSTATUS(wstatus)</code>.',
    code: `#include <stdio.h>
#include <stdlib.h>
#include <sys/wait.h>
#include <unistd.h>

int main(void) {
  pid_t pid = fork();
  if (pid == -1) { perror("fork"); exit(EXIT_FAILURE); }

  if (pid == 0) {
    execlp("ls", "ls", "-a", "-l", (char *)NULL);
    perror("execlp");
    exit(EXIT_FAILURE);
  }

  int wstatus = 0;
  if (waitpid(pid, &wstatus, 0) == -1) { perror("waitpid"); exit(EXIT_FAILURE); }
  if (WIFEXITED(wstatus))
    printf("Child exit status: %d\\n", WEXITSTATUS(wstatus));
  else
    printf("Child did not exit normally\\n");
}`,
    run: 'clang waiter.c -o waiter && ./waiter', see: 'The listing first, then <code>Child exit status: 0</code>.',
    frames: [
      two('waitpid()', 'running ls', 'The parent sleeps until the child is done.', 'waitpid()', 'a'),
      [[card('L', 'proc', 'parent', 'reads status 0', 'ok'), card('R', 'proc', 'child', 'exited', 'dim')], [['R', 'L', 'status', 'ok']], 'The kernel writes the answer into wstatus.', 'output parameter'],
    ] },
  ask(14, 'What is wait() for?', 'Which is true about <code>wait()</code>?',
    ['wait() takes care of orphans', 'wait() combats the spread of zombies', 'wait() is a replacement for sleep()', 'wait() lets a child get input from its parent'], 1,
    'A finished child stays as a zombie until its parent collects the status with wait(). Orphans are children whose parent exited: init adopts them.',
    [[[card('L', 'proc', 'child', 'zombie', 'bad'), card('R', 'proc', 'parent', 'not waiting yet')], [], 'It is dead, but the kernel still keeps its exit status.', 'zombie'],
     [[card('L', 'proc', 'child', 'gone', 'dim'), card('R', 'proc', 'parent', 'called wait()', 'ok')], [['R', 'L', 'collects', 'ok']], 'wait() frees what was left.', 'reaping']]),
];

// ── Lecture 3: signals ────────────────────────────────────────────
const handler = (what, cap, term) => [[card('L', 'kernel', 'kernel', 'SIGINT', 'a'), card('R', 'proc', 'your handler', what, 'ok')], [['L', 'R', 'calls it']], cap, term];

LECTURE.signals = [
  ask(9, 'The address of a function', 'Which gets the address of a function <code>foo</code>?',
    ['&foo()', '*foo()', 'foo or &foo (both work)', 'foo()'], 2,
    'A function name on its own already means its address, and <code>&amp;foo</code> says the same thing. Adding <code>()</code> calls the function instead.',
    [[[card('L', 'proc', 'foo or &foo', 'the address', 'ok'), card('R', 'proc', 'foo()', 'runs it now', 'bad')], [], 'No brackets means "where it is", not "run it".', 'function pointer']]),
  ask(9, 'Declare a function pointer', 'Which makes a pointer named <code>func</code> to <code>int foo(char a, int b)</code>?',
    ['int (*foo)(char a, int b) = func;', 'int (*func)(char a, int b) = foo;', 'int *(foo)(char a, int b) = func;', 'int *(func)(char a, int b) = foo;'], 1,
    'The brackets around <code>*func</code> make it a pointer to a function. Without them it reads as a function returning <code>int *</code>.',
    [[[card('L', 'proc', 'func', 'the pointer', 'a'), card('R', 'mem', 'foo', 'the function')], [['L', 'R', 'points to']], 'Call it like the function itself: func(\'x\', 1).', 'int (*func)(char, int)']]),
  { slide: 13, title: 'Catch CTRL-C', q: 'Use <code>sigaction()</code> to install a SIGINT handler that prints "CTRL-C pressed", then loop forever calling <code>sleep()</code>.',
    hint: 'Print with <code>write()</code>, not <code>printf()</code>: printf is not signal safe. Set <code>sa_handler</code>, <code>sa_flags = 0</code>, and clear <code>sa_mask</code> with <code>sigemptyset()</code>.',
    code: `#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>

static void on_int(int sig) {
  const char msg[] = "CTRL-C pressed\\n";
  write(STDOUT_FILENO, msg, sizeof msg - 1);
}

int main(void) {
  struct sigaction act = {0};
  act.sa_handler = on_int;
  act.sa_flags = 0;
  sigemptyset(&act.sa_mask);
  if (sigaction(SIGINT, &act, NULL) == -1) { perror("sigaction"); exit(EXIT_FAILURE); }

  for (;;)
    sleep(1);
}`,
    run: 'clang catch.c -o catch && ./catch', see: 'Each Ctrl-C prints <code>CTRL-C pressed</code> and the program keeps going. Stop it with <code>kill -9</code> or <code>btop</code>.',
    frames: [
      one('sigaction()', 'register once', 'a', 'You hand the kernel a pointer to your function.', 'register'),
      handler('prints a line', 'When the signal arrives, the kernel makes your program run it.', 'asynchronous'),
    ] },
  { slide: 16, title: 'A child that signals', q: 'Two processes: the parent catches SIGINT and prints "CTRL-C pressed"; the child sends it SIGINT again and again, sleeping in between.',
    hint: '<code>kill(getppid(), SIGINT)</code>. Install the handler before the fork, or make the child sleep first, so the parent is ready.',
    code: `#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>

static void on_int(int sig) {
  const char msg[] = "CTRL-C pressed\\n";
  write(STDOUT_FILENO, msg, sizeof msg - 1);
}

int main(void) {
  struct sigaction act = {0};
  act.sa_handler = on_int;
  sigemptyset(&act.sa_mask);
  if (sigaction(SIGINT, &act, NULL) == -1) { perror("sigaction"); exit(EXIT_FAILURE); }

  pid_t pid = fork();
  if (pid == -1) { perror("fork"); exit(EXIT_FAILURE); }
  if (pid == 0) {
    for (;;) {
      sleep(1);
      kill(getppid(), SIGINT);
    }
  }
  for (;;)
    sleep(1);
}`,
    run: 'clang nag.c -o nag && ./nag', see: '<code>CTRL-C pressed</code> about once a second, though you touch nothing.',
    frames: [
      [[card('L', 'proc', 'parent', 'sleeping'), card('R', 'proc', 'child', 'kill()', 'a')], [['R', 'L', 'SIGINT']], 'kill() sends a signal. It does not have to kill anything.', 'kill()'],
      [[card('L', 'proc', 'parent', 'runs handler', 'ok'), card('R', 'proc', 'child', 'sleeps', 'dim')], [], 'The parent stops what it was doing, handles it, and carries on.', 'child to parent'],
    ] },
  ask(18, 'What is wrong with this handler?', 'This is a SIGINT handler. What is wrong with it?',
    ['It has the wrong name', 'It has the wrong arguments', 'It has the wrong return type', 'It calls the wrong function'], 3,
    '<code>printf()</code> is not async-signal-safe: if the signal lands while the program is inside printf, they trample each other. Use <code>write()</code>. See <code>man signal-safety</code>.',
    [[[card('L', 'proc', 'printf()', 'not safe', 'bad'), card('R', 'kernel', 'write()', 'signal safe', 'ok')], [['L', 'R', 'use']], 'A handler may only call signal-safe functions.', 'async-signal-safe']],
    'void do_signal(int signum) {\n  printf("Signal %d\\n", signum);\n}'),
  ask(18, 'sigaction’s second argument', 'What is the type of the second argument to <code>sigaction()</code>?',
    ['A function pointer to the handler', 'A pointer to a struct that contains a function pointer', 'The signal number', 'A pointer to the mask of blocked signals'], 1,
    'You pass <code>struct sigaction *</code>. The handler and the mask are fields inside it. The signal number is the first argument.',
    [[[card('L', 'proc', 'sigaction()', '2nd argument', 'a'), card('R', 'mem', 'struct', 'sa_handler', 'ok')], [['L', 'R', 'pointer']], 'The third argument gives back the old setting.', 'struct sigaction *']]),
];

['tour', 'sleep', 'forkexec', 'waiterrno', 'signals'].forEach(Lecture.addPictures);
})();
