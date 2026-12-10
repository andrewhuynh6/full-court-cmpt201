// CMPT201 LAB — Lesson quizzes (hard set). Tracing, calculating and spotting bugs, using only what each lesson teaches.
// This replaces the quiz of every lesson; practice and step checks stay as written in c1.js to c7.js.
// Needs 80% to count (QUIZ_PASS in learn.js).

function hardQuiz(lessonId, questions) {
  const lesson = CHAPTERS.flatMap(c => c.lessons).find(l => l.id === lessonId);
  if (lesson) lesson.quiz = questions;
}

// ═══ Topic 1: Systems & Processes ═══
hardQuiz('tour', [
  mc('A byte-addressable machine has 64 KiB of memory. What is the smallest number of address bits that can name every byte?', ['16', '15', '17', '64'], '64 KiB is 2<sup>16</sup> bytes.'),
  mc('On a 64-bit system, what does this print?', ['8 1', '1 8', '8 8', '4 1'], 'p is an address (8 bytes); *p is one char (1 byte).', `
char *p;
printf("%zu %zu\\n", sizeof(p), sizeof(*p));`),
  mc('A program started by the root user runs a privileged CPU instruction directly. What is true?', ['It is blocked, since the program is in user mode', 'It runs, since root programs run in kernel mode', 'It runs, since the compiler already checked it', 'It is blocked only if the machine is a VM'], 'Root is a user level. Kernel mode belongs to the kernel.'),
  mc('You built a program on an x86-64 laptop and need it on an ARM server with the same OS. What works?', ['Copy the POSIX C source and compile it there', 'Copy the executable, since the OS is the same', 'Copy the executable and run it as the root user', 'Copy the executable into a container on the server'], 'An executable targets one ISA. A container shares the host kernel and CPU, so it does not help.'),
  mc('Which of these does NOT by itself make the event-driven kernel do work?', ['A program adding two local variables', 'A network packet arriving at the card', 'A program calling read() on a file', 'The user clicking the mouse button'], 'Adding variables is plain CPU work in user mode: no system call or hardware event.'),
]);

hardQuiz('sleep', [
  mc('What does this print?', ['old new', 'newer new', 'old old', 'newer newer'], 'g() changes only its own copy of the pointer. f() receives the address of s, so it changes s.', `
void f(char **out) { *out = "new"; }
void g(char *out)  { out = "newer"; }

char *s = "old";
g(s);  printf("%s ", s);
f(&s); printf("%s\\n", s);`),
  mc('You want the page for the C library function sleep(), but you get the shell command. What do you type?', ['man 3 sleep', 'man 1 sleep', 'man 2 sleep', 'man sleep()'], 'Section 3 holds C library functions; section 1 holds commands.'),
  mc('Two terminals each run the same executable <code>a.out</code>. What exists?', ['One program on disk and two processes', 'Two programs on disk and two processes', 'One program on disk and one shared process', 'Two programs in memory and one process'], 'A program is the file. Each running instance is its own process with its own memory.'),
  mc('A system call returned -1. Which part of its man page lists the possible errno values?', ['Errors', 'Synopsis', 'Description', 'Name'], 'Return Value tells you it returns -1; Errors lists what errno can be.'),
  order('Put the steps the OS takes to start a program in order.', ['Make space for it in RAM', 'Load the machine code from the file', 'Make space for its data (variables)', 'Start executing it'], 'The CPU cannot run bytes straight from disk.'),
]);

hardQuiz('forkexec', [
  mc('Every fork succeeds. How many lines print?', ['8', '3', '6', '7'], 'Each fork doubles the number of processes: 1, 2, 4, 8.', `
fork();
fork();
fork();
printf("hi\\n");`),
  mc('What does this print?', ['15 5', '15 15', '5 15', '5 5'], 'The child changes its own copy of x. The parent\'s x is untouched, and wait() makes the child print first.', `
int x = 5;
pid_t pid = fork();
if (pid == 0) { x += 10; printf("%d ", x); exit(0); }
wait(NULL);
printf("%d\\n", x);`),
  mc('Every fork succeeds. How many times is "x" printed?', ['3', '2', '4', '1'], 'The first fork gives 2 processes. Only the child forks again, giving 3.', `
pid_t pid = fork();
if (pid == 0)
    fork();
printf("x\\n");`),
  mc('Run in a terminal, and exec succeeds. What is printed?', ['A then B', 'A, B, then C', 'B then C', 'B only'], 'A prints first, then echo replaces the program, so the C line no longer exists.', `
printf("A\\n");
execl("/bin/echo", "echo", "B", (char *)NULL);
printf("C\\n");`),
  mc('What actually happens with <code>execl("/bin/ls", "-l", (char *)NULL)</code>?', ['ls runs without -l, because "-l" became arg0', 'ls runs with -l and gives the long listing', 'exec fails, because arg0 must be a full path', 'The shell runs ls first and then applies -l'], 'The first argument after the path is arg0, the program name. Options start after it.'),
]);

hardQuiz('waiterrno', [
  mc('A child is killed by SIGKILL. After <code>waitpid</code> returns in the parent, which is true?', ['WIFSIGNALED is true and WIFEXITED is false', 'WIFEXITED is true and WIFSIGNALED is false', 'Both WIFEXITED and WIFSIGNALED are true', 'waitpid fails, since there is no exit status'], 'It did not exit or return from main; a signal terminated it.'),
  mc('A long-running server forks a child per request and never calls wait(). What builds up?', ['Zombies, which hold PIDs and kernel memory', 'Orphans, which init has to adopt right away', 'Open signals, which block the next fork call', 'Nothing, since exit frees everything at once'], 'The children are dead but their state is kept until the parent waits.'),
  mc('A parent exits while its child is still running. What happens to the child?', ['init adopts it and will wait on it when it ends', 'It is killed at the same moment as the parent', 'It turns into a zombie while it is still running', 'It keeps the dead parent and is never cleaned up'], 'That is an orphan; on Linux init becomes its parent.'),
  mc('The child is still sleeping. What does <code>waitpid(pid, &amp;st, WNOHANG)</code> do?', ['Returns at once without waiting for the child', 'Blocks until the child finishes sleeping', 'Kills the child and then collects its status', 'Turns the sleeping child into an orphan'], 'WNOHANG makes the call non-blocking.'),
  bug('The error message shows up in a perfectly good child. Tap the faulty line.', ['pid_t pid = fork();', 'if (pid == 0) {', '    perror("fork failed");', '    exit(1);', '}'], 1, 'fork returns 0 in the child. Failure is <code>pid == -1</code>.'),
]);

hardQuiz('signals', [
  bug('This program sometimes misbehaves when Ctrl-C arrives. Tap the unsafe line.', ['void handler(int signum) {', '    printf("caught %d\\n", signum);', '}', 'sigaction(SIGINT, &act, NULL);'], 1, 'printf is not async-signal-safe. Use write().'),
  mc('A handler for SIGINT only writes a message, and main loops on sleep(1). You press Ctrl-C three times. What happens?', ['The message prints each time and the loop goes on', 'The message prints once and then the program ends', 'The program ends at once without any message', 'The loop restarts from the top of main each time'], 'After the handler returns, the program resumes where it was.'),
  mc('A child wants to notify its parent but calls <code>kill(getpid(), SIGINT)</code>. What goes wrong?', ['It signals itself instead of the parent', 'It signals every process in the system', 'It stops the parent before any handler runs', 'It fails, since children cannot send signals'], 'getpid() is your own PID. The parent is getppid().'),
  mc('What does <code>int (*func)(char a, int b);</code> declare?', ['A pointer to a function that returns an int', 'A function that returns a pointer to an int', 'A function that takes a pointer and an int', 'An array of functions that each return int'], 'The (*name) form means func is a variable holding a function\'s address.'),
  order('Put the program in order so Ctrl-C is handled.', ['void handler(int signum) { /* ... */ }', 'act.sa_handler = handler;', 'sigaction(SIGINT, &act, NULL);', 'while (1) sleep(1);   /* wait for Ctrl-C */'], 'Define it, put it in the struct, register it, then wait.'),
]);

// ═══ Topic 2: Scheduling & Memory ═══
hardQuiz('scheduling', [
  mc('P1, P2, P3 all arrive at time 0 in that order and run 6, 2 and 4 ms. What is the average waiting time under FCFS?', ['About 4.67 ms', 'About 2.67 ms', '4 ms', '6 ms'], 'Waits are 0, 6 and 8: total 14, divided by 3.'),
  mc('The same jobs (6, 2 and 4 ms, all arriving at 0) run under SJF. What is the average waiting time?', ['About 2.67 ms', 'About 4.67 ms', '2 ms', '4 ms'], 'Order P2, P3, P1 gives waits 0, 2 and 6: total 8.'),
  mc('SRTF: P1 arrives at 0 (8 ms), P2 at 1 (4 ms), P3 at 2 (2 ms). What is the total waiting time?', ['8 ms', '14 ms', '11 ms', '6 ms'], 'P1 0-1, P2 1-2, P3 2-4, P2 4-7, P1 7-14. Waits: 6 + 2 + 0.'),
  mc('Round Robin, quantum 2. P1 (4 ms), P2 (3 ms), P3 (2 ms) are queued in that order at time 0. In what order do they finish?', ['P3, P1, P2', 'P1, P2, P3', 'P3, P2, P1', 'P1, P3, P2'], 'P3 ends at 6, P1 at 8 and P2 at 9.'),
  mc('With strict priorities, a background job never gets the CPU. What is this, and what fixes it?', ['Starvation: give every queue a share of the turns', 'Starvation: make the time quantum much longer', 'Thrashing: swap fewer pages out to the disk', 'Deadlock: take all the locks in one global order'], 'Weighted turns across queues make sure every queue runs eventually.'),
]);

hardQuiz('memmgmt', [
  mc('Where do <code>a</code>, <code>b</code>, <code>c</code> and <code>*d</code> live, in that order?', ['Data, BSS, Stack, Heap', 'BSS, Data, Stack, Heap', 'Data, BSS, Heap, Stack', 'Stack, BSS, Data, Heap'], 'Initialized global: Data. Uninitialized static: BSS. Local: Stack. malloc: Heap.', `
int a = 5;
static int b;
int main(void) {
    int c;
    int *d = malloc(sizeof *d);
}`),
  mc('A 256-byte heap is one free block, and headers are 16 bytes. After <code>malloc(40)</code> then <code>malloc(60)</code>, how big is the remaining free block, header included?', ['124 bytes', '156 bytes', '140 bytes', '108 bytes'], '256 - (40 + 16) - (60 + 16) = 124.'),
  mc('The free list holds blocks of 40, 120 and 70 bytes, in that order. A request needs 60. Which is right?', ['First fit takes 120, best fit takes 70', 'First fit takes 70, best fit takes 120', 'First fit takes 40, best fit takes 70', 'First fit takes 70, best fit takes 70'], '40 is too small, so the first big-enough block is 120. The smallest big-enough one is 70.'),
  mc('Free blocks of 40, 120 and 70 bytes total 230, yet <code>malloc(150)</code> finds no block. What could help?', ['Coalescing, if some free blocks are neighbours', 'Switching from first fit to worst fit searching', 'Adding a bigger header to every free block', 'Moving the free list into a second malloc call'], 'This is external fragmentation. Only adjacent free blocks can be merged into a bigger one.'),
  mc('Why does <code>malloc</code> get big chunks from <code>sbrk</code> instead of calling it for every request?', ['sbrk is a system call, so each call has overhead', 'sbrk can only be called once in a whole program', 'sbrk can only return blocks of exactly 4 KiB', 'sbrk gives memory that only the kernel can use'], 'malloc runs at user level and hands out pieces of the chunk itself.'),
]);

hardQuiz('virtmem', [
  mc('A 32-bit machine uses 8 KiB pages. How many virtual pages are there?', ['2<sup>19</sup>', '2<sup>20</sup>', '2<sup>13</sup>', '2<sup>12</sup>'], '8 KiB = 2<sup>13</sup>, so 13 offset bits and 32 - 13 = 19 page bits.'),
  mc('Pages are 16 bytes. The page table maps 00→10, 01→11, 10→00, 11→01. What is the physical address of virtual <code>011010</code>?', ['111010', '011010', '101011', '001010'], 'Page 01 maps to frame 11; the offset 1010 stays.'),
  mc('3 empty frames, accesses 1, 2, 3, 1, 4, 1. How many page faults do FIFO and LRU have?', ['FIFO 5, LRU 4', 'FIFO 4, LRU 5', 'FIFO 5, LRU 5', 'FIFO 6, LRU 4'], 'At page 4, FIFO evicts 1 (oldest in) and faults again on 1. LRU evicts 2.'),
  mc('Frames hold 1, 2, 3. Page 4 is needed, and the future accesses are 1, 2, 1, 2. Which page does Optimal evict?', ['3', '1', '2', '4'], 'It evicts the page used farthest in the future; 3 is never used again.'),
  mc('Second-Chance: the pointer is at page A (reference bit 1); the next page B has bit 0. What happens?', ['A\'s bit is cleared and B is replaced', 'A is replaced and B\'s bit is set to 1', 'B\'s bit is cleared and A is replaced', 'Both pages are replaced in this pass'], 'A bit of 1 earns one more chance; the first page found with 0 is the victim.'),
]);

// ═══ Topic 3: Threads & Synchronization ═══
hardQuiz('threads', [
  mc('What does this print?', ['1 1 then 2 1', '1 1 then 1 1', '1 1 then 2 2', '2 2 then 2 2'], 'g is shared by the threads. Each call of f has its own l on its own stack.', `
int g = 0;
void *f(void *p) {
    int l = 0;
    l++; g++;
    printf("%d %d\\n", g, l);
    return 0;
}
// main:
pthread_create(&a, NULL, f, NULL); pthread_join(a, NULL);
pthread_create(&b, NULL, f, NULL); pthread_join(b, NULL);`),
  mc('<code>add10</code> runs <code>x += 10</code> on the global x. What does this print?', ['10', '11', '1', '0'], 'The forked child changed its own copy. The thread shares the parent\'s x.', `
int x = 0;
if (fork() == 0) { x = 1; exit(0); }
wait(NULL);
pthread_create(&t, NULL, add10, NULL);
pthread_join(t, NULL);
printf("%d\\n", x);`),
  mc('Two threads each run <code>counter++</code> once with no lock, and counter starts at 5. What can the result be?', ['6 or 7', 'Only 7', 'Only 6', '5, 6 or 7'], 'If both load 5, both store 6. If they do not overlap, you get 7.'),
  mc('Which of these does each thread in a process get for itself?', ['errno and the registers', 'The heap and the globals', 'The data and BSS segments', 'The text and the heap'], 'Each thread has its own stack, registers, program counter and errno.'),
  bug('The return value never arrives. Tap the faulty line.', ['void *ret = 0;', 'pthread_create(&t, NULL, work, NULL);', 'pthread_join(t, ret);', 'printf("%p\\n", ret);'], 2, 'pthread_join writes through a <code>void **</code>, so pass <code>&amp;ret</code>.'),
]);

hardQuiz('mutex', [
  bug('The program freezes the second time the queue is empty. Tap the faulty line.', ['pthread_mutex_lock(&m);', 'if (items == 0) return NULL;', 'items--;', 'pthread_mutex_unlock(&m);'], 1, 'The early return leaves the mutex locked.'),
  mc('T1 locks A then B. T2 locks B then C. T3 locks C then A. What is true?', ['Deadlock is possible: the three can wait in a circle', 'Deadlock is impossible: no two use one order reversed', 'Deadlock is certain on every run of the program', 'Only a livelock is possible with three threads'], 'A→B→C→A is a circular wait. Whether it happens depends on timing.'),
  mc('For those threads, which single change makes deadlock impossible?', ['T3 locks A first and then C', 'Every thread unlocks in reverse order', 'Every thread trylocks its first lock', 'Every thread sleeps between its locks'], 'Then everyone follows the global order A, B, C, so no cycle can form.'),
  mc('A function updates a global under a mutex. A signal handler on the same thread calls it while the lock is held. The function is:', ['Thread safe but not reentrant', 'Reentrant but not thread safe', 'Both thread safe and reentrant', 'Neither thread safe nor reentrant'], 'The handler waits for a lock that its own interrupted thread holds.'),
  mc('Two threads each take one lock, trylock the other, fail, release and retry, forever. CPU use is high. This is:', ['Livelock', 'Deadlock', 'A data race', 'Starvation of the kernel'], 'They keep running but make no progress.'),
]);

hardQuiz('patterns', [
  bug('With several consumers, one sometimes consumes when nothing is there. Tap the faulty line.', ['pthread_mutex_lock(&mtx);', 'if (avail == 0)', '    pthread_cond_wait(&cond, &mtx);', 'avail--;'], 1, 'Use <code>while</code>: another consumer may have taken the item before this one woke.'),
  mc('The producer sets avail to 1 and signals before the consumer has locked the mutex. What does the consumer do?', ['Sees avail is not 0 and skips the wait', 'Waits forever, since the signal was lost', 'Wakes at once on the stored signal', 'Fails, since nobody was waiting then'], 'The signal is lost, but the while condition checks the data itself.'),
  mc('A semaphore starts at 3. Five threads call <code>sem_wait</code> and nobody posts. How many block?', ['2', '3', '5', '0'], 'Three get through and bring the count to 0; two block.'),
  mc('A bounded buffer has SIZE 4. Four items were produced and none consumed. What are avail_cnt and filled_cnt?', ['0 and 4', '4 and 0', '3 and 4', '0 and 0'], 'avail_cnt counts free slots; filled_cnt counts items.'),
  mc('A producer locks the mutex BEFORE <code>sem_wait(&amp;avail_cnt)</code>. What can happen when the buffer is full?', ['Deadlock: the consumer cannot get the mutex', 'A data race: two producers fill the same slot', 'Nothing: the semaphore releases the mutex', 'Starvation: only the consumer keeps running'], 'sem_wait does not release a mutex, so the producer sleeps while holding it.'),
]);

// ═══ Topic 4: File I/O ═══
hardQuiz('fileio', [
  mc('The file holds <code>Hello!</code>. What does the second read get?', ['o', 'l', 'e', '!'], 'Reading 2 moves the offset to 2, seeking +2 moves it to 4, which is "o".', `
int fd = open("f", O_RDONLY);
read(fd, buf, 2);
lseek(fd, 2, SEEK_CUR);
read(fd, buf, 1);`),
  mc('The file holds <code>Hello!</code>. What do the reads on b and c get, in that order?', ['H, then l', 'l, then l', 'H, then H', 'l, then H'], 'b has its own offset. c shares a\'s offset, which is already 2.', `
int a = open("f", O_RDONLY);
int b = open("f", O_RDONLY);
int c = dup(a);
read(a, buf, 2);
read(b, buf, 1);
read(c, buf, 1);`),
  mc('A file holds <code>abcdef</code>. It is opened with only <code>O_WRONLY</code> and "XY" is written. What does it hold now?', ['XYcdef', 'XY', 'abcdefXY', 'XYabcdef'], 'Writing starts at offset 0 and overwrites. Without O_TRUNC the rest stays.'),
  mc('A program does <code>fprintf(f, "data")</code> on a new file, then is killed with SIGKILL before fflush or fclose. The file is most likely:', ['Empty: the text was still in the stdio buffer', 'Complete: the kernel already had the text', 'Complete: fprintf writes straight to the disk', 'Missing: fopen creates it only at fclose'], 'fprintf only filled a buffer in the process, which died with it.'),
  order('Make sure the text survives a power cut. Put the calls in order.', ['fprintf(f, "x");', 'fflush(f);', 'fsync(fileno(f));'], 'User buffer to kernel with fflush, then kernel to disk with fsync.'),
]);

hardQuiz('filesys', [
  mc('You run <code>ln a b</code>, <code>ln -s a c</code>, then <code>rm a</code>. What happens when you read b and c?', ['b still works and c is a dangling link', 'b is dangling and c still works', 'Both still work with the old data', 'Both fail, since the file was deleted'], 'b is another name for the i-node. c only stores the path "a".'),
  mc('<code>ln a b</code>, <code>ln a c</code>, <code>ln -s a d</code>, then <code>rm b</code>. What is the link count of a?', ['2', '3', '4', '1'], 'a and c are the two names left. A symlink does not count.'),
  mc('You need a link in your home directory to a directory on a different partition. What works?', ['A symbolic link', 'A hard link', 'Either kind of link', 'Neither kind of link'], 'Hard links cannot point to directories or cross file systems.'),
  mc('A normal user runs <code>passwd</code>, which must write a root-owned file. Why does it work?', ['The program has the setuid bit and root owns it', 'The password file has the sticky bit turned on', 'Every program in /usr/bin runs in kernel mode', 'The user owns their own line of the password file'], 'setuid lets the user act as the program\'s owner while it runs.'),
  mc('In a shared directory with the sticky bit, you try to delete a file owned by someone else that you cannot write to. What happens?', ['It is refused', 'It is deleted', 'Only the name changes', 'It becomes a symlink'], 'The sticky bit stops people removing each other\'s files.'),
]);

// ═══ Topic 5: Networking ═══
hardQuiz('sockets', [
  order('Put the TCP server calls in order.', ['socket()', 'bind()', 'listen()', 'accept()', 'read()'], 'Create, name, make passive, take a connection, then talk.'),
  bug('The server accepts the client but never gets its data. Tap the faulty line.', ['listen(sfd, 5);', 'int cfd = accept(sfd, NULL, NULL);', 'read(sfd, buf, sizeof buf);', 'close(cfd);'], 2, 'Read from cfd, the socket accept returned. sfd only takes new connections.'),
  mc('A UDP server calls socket(), bind(), then listen(). What is wrong?', ['UDP has no passive sockets, so there is no listen', 'listen must come before bind for UDP sockets', 'listen needs a second socket from accept first', 'bind is not allowed at all on a UDP socket'], 'UDP is connectionless: after bind it uses recvfrom and sendto.'),
  mc('An AF_UNIX server works once, but on the second run bind() fails. Most likely cause?', ['The socket path from the first run still exists', 'The port from the first run is still reserved', 'The kernel allows one local server per boot', 'The client still has the old address struct'], 'Call remove() on the path before bind().'),
  mc('A packet is lost on the way. In TCP, which layer notices and deals with it?', ['Transport', 'IP', 'Link (MAC)', 'Physical'], 'The transport layer handles lost, out-of-order and duplicated packets.'),
]);

hardQuiz('afinet', [
  mc('A little-endian server sets <code>sin_port = 0x1F90</code> (8080) without htons. Which port does it really use?', ['36895', '8080', '8008', '1990'], 'The bytes go out as 90 1F, which the network reads as 0x901F = 36895.'),
  mc('A little-endian host stores <code>htonl(0x01020304)</code> in memory. What are the bytes, lowest address first?', ['01 02 03 04', '04 03 02 01', '02 01 04 03', '03 04 01 02'], 'Network order puts the most significant byte first.'),
  mc('A server binds to <code>htonl(INADDR_LOOPBACK)</code>. A client on another machine tries to connect. What happens?', ['It cannot: loopback never leaves the server', 'It works, since loopback means any address', 'It works only if the port is a well-known one', 'It works only if the client also uses loopback'], 'Use INADDR_ANY to accept connections from the network.'),
  blank('Fill in the field that receives the converted address.', 'inet_pton(AF_INET, "10.0.0.5", &addr.____);', ['sin_addr', 'sin_port', 'sin_family', 's_addr'], 'inet_pton writes the binary address into sin_addr. s_addr is inside it, not directly in addr.'),
  mc('"hello" is waiting. You call <code>recv</code> with MSG_PEEK, then <code>recv</code> with no flags. What do they return?', ['Both return "hello"', 'The second one blocks', 'The second returns 0', 'The first returns nothing'], 'Peeking leaves the data in the buffer.'),
]);

hardQuiz('multiclient', [
  mc('A server does accept then a blocking read in a simple loop. Client A connects and sends nothing; B then connects. What happens?', ['B waits, because the server is stuck reading A', 'B is served at once on a second socket', 'A is dropped so that B can be accepted', 'The server reads from A and B together'], 'The loop handles one socket at a time.'),
  mc('A server loops on non-blocking accept and read, and no client is connected. What is it doing?', ['Using CPU time by checking over and over', 'Sleeping until the kernel reports an event', 'Blocking inside accept until one arrives', 'Exiting, since accept returned an error'], 'That is busy-waiting.'),
  mc('<code>epoll_wait</code> reports that the listening socket is ready. What should happen next?', ['accept, then add the new fd with epoll_ctl', 'read the data straight from the listening fd', 'listen again, then wait for the next event', 'close the listening fd and create a new one'], 'A ready listening socket means a connection is waiting to be accepted.'),
  bug('New clients are accepted but their messages are never read. Tap the line to blame.', ['int n = epoll_wait(ep, evs, 64, -1);', 'if (evs[i].data.fd == lfd) {', '    int cfd = accept(lfd, NULL, NULL);  /* then nothing */', '} else { read(evs[i].data.fd, buf, sizeof buf); }'], 2, 'cfd is never added with epoll_ctl, so epoll never watches it.'),
  mc('A server has 10,000 mostly idle clients. Which design fits best?', ['epoll watching all of the sockets', 'One thread for each connection', 'A loop of non-blocking reads', 'Accept then blocking read, in a loop'], 'Threads cost too much memory, and polling wastes CPU.'),
]);

// ═══ Topic 6: IPC ═══
hardQuiz('pipes', [
  mc('What does the SECOND read do?', ['Blocks, because a write end is still open', 'Returns 0, because the pipe is now empty', 'Returns -1, because the data was consumed', 'Returns "abc" again from the kernel buffer'], 'End of file comes only when every write end is closed, and this process holds one.', `
pipe(fd);
write(fd[1], "abc", 3);
read(fd[0], buf, 8);    // returns 3
read(fd[0], buf, 8);    // ?`),
  bug('The child should send its output to the parent. Tap the faulty line.', ['dup2(filedes[0], STDOUT_FILENO);', 'close(filedes[0]);', 'close(filedes[1]);', 'execlp("ls", "ls", (char *)NULL);'], 0, 'Output must go to the write end, <code>filedes[1]</code>.'),
  order('Build the left side of <code>ls | wc</code>. Put the calls in order.', ['pipe(fd);', 'pid_t pid = fork();', 'dup2(fd[1], STDOUT_FILENO);   /* in the child */', 'execlp("ls", "ls", (char *)NULL);'], 'The pipe must exist before fork, and the redirect before exec.'),
  mc('Two processes each write 8000 bytes to one pipe at the same time on Linux. What can happen?', ['Their data may be interleaved', 'Each write is always kept whole', 'The second write is thrown away', 'Both writes fail immediately'], 'Only writes up to PIPE_BUF (4096) are guaranteed to be atomic.'),
  mc('Messages are sent in order: a (priority 1), b (5), c (5), d (3). In what order are they received?', ['b, c, d, a', 'a, d, b, c', 'c, b, d, a', 'a, b, c, d'], 'Highest priority first, and oldest first among equals.'),
]);

hardQuiz('shm', [
  mc('What does the parent print?', ['1 2', '2 2', '1 1', '2 1'], 'The private mapping is the child\'s own copy; the shared one is visible to both.', `
// p: MAP_PRIVATE | MAP_ANONYMOUS
// s: MAP_SHARED  | MAP_ANONYMOUS
*p = 1; *s = 1;
if (fork() == 0) { *p = 2; *s = 2; exit(0); }
wait(NULL);
printf("%d %d\\n", *p, *s);`),
  mc('Two programs started separately from two terminals need to share an array. What do they use?', ['shm_open, ftruncate and mmap', 'MAP_SHARED | MAP_ANONYMOUS only', 'MAP_PRIVATE on separate memory', 'A pipe made by one of them'], 'They have no common fork, so they need a named object.'),
  bug('The writer crashes when it stores the value. Tap the line after which a call is missing.', ['int fd = shm_open("/s", O_CREAT | O_RDWR, 0600);', 'int *p = mmap(NULL, 4, PROT_READ | PROT_WRITE, MAP_SHARED, fd, 0);', '*p = 42;', 'munmap(p, 4);'], 0, 'A new object has size 0. Call ftruncate right after shm_open.'),
  mc('A file is mapped with MAP_PRIVATE, changed in memory, then unmapped. The file on disk is:', ['Unchanged', 'Updated with the changes', 'Emptied to zero bytes', 'Deleted by munmap'], 'Private changes are not carried to the file.'),
  mc('The writer calls <code>shm_unlink</code> while the reader still has the object mapped. What happens to the reader?', ['It can keep using its mapping', 'It crashes on the next access', 'Its memory is zeroed at once', 'It blocks until a new object exists'], 'The name is removed; processes still using the object keep using it.'),
]);

// ═══ Topic 7: Security & Crypto ═══
hardQuiz('crypto-algo', [
  mc('"FRGH" was made with a Caesar shift of 3. What is the plain text?', ['CODE', 'IUJK', 'DOGE', 'BASE'], 'Shift each letter back by 3.'),
  mc('A toy hash is <code>h(m) = (m * m) % 10</code>. Which message collides with m = 3?', ['7', '4', '6', '9'], '3 x 3 = 9 and 7 x 7 = 49 both give 9.'),
  mc('Alice encrypts a message with only her private key. What is true?', ['Anyone can read it, and it came from Alice', 'Only Alice can read it, and it is secret', 'Only Bob can read it, and it came from Alice', 'Anyone can read it, from an unknown sender'], 'Her public key opens it, so it is not secret, but only she could have made it.'),
  mc('Bob gets a message that says "from Alice", encrypted with Bob\'s public key. What can he conclude about the sender?', ['Nothing, since anyone has his public key', 'It is Alice, since only she can encrypt it', 'It is Alice, since only he can decrypt it', 'It is Bob, since it used Bob\'s own key'], 'Encrypting to Bob gives secrecy, not proof of the sender.'),
  mc('In 2018 a system still signs documents using SHA-1. What is the problem?', ['SHA-1 is past its window of validity', 'SHA-1 needs a private key it lacks', 'SHA-1 can only hash short documents', 'SHA-1 is symmetric, so it leaks keys'], 'A way to compromise SHA-1 was published in 2017.'),
]);

hardQuiz('crypto-apps', [
  mc('In a leaked password file, two users have exactly the same hash. What does this suggest?', ['No salt was used and the passwords match', 'A salt was used and the passwords match', 'The hash function lacks the one-way property', 'The attacker has already changed one entry'], 'With per-user salts, equal passwords give different hashes.'),
  mc('An attacker steals salted hashes and the salts. What can they still do?', ['Guess passwords one user at a time', 'Look them all up in one ready table', 'Decrypt each hash using its salt', 'Nothing at all, since salt is secret'], 'Salt is not secret. It only makes precomputed tables useless.'),
  mc('Mallory replaces a signed document AND the digest posted beside it, but cannot make a new signature. What does the verifier see?', ['Verification fails against the old signed hash', 'Verification passes, since the digest matches', 'Verification passes, since the file is intact', 'Nothing, since signatures ignore the contents'], 'The signature still holds the hash of the original document.'),
  mc('Mallory signs a fake document with her own key and sends you her public key, saying it is Alice\'s. What would catch this?', ['A certificate for Alice\'s key, signed by a CA', 'A longer hash such as SHA-256 for the file', 'A salt added to the document before hashing', 'Checking the signature a second time'], 'The signature verifies. The missing piece is proof of who owns the public key.'),
  mc('Malware adds the attacker\'s own CA public key to your operating system. What follows?', ['Your browser accepts certificates they forge', 'Your private SSH key becomes a public key', 'Only HTTP sites can be intercepted by them', 'Nothing, since HTTPS does not use the OS'], 'The OS is the root of trust, so the whole chain is broken.'),
  mc('An attacker has only the contract you already signed and wants a different one with the same hash. Why is this harder than a birthday attack?', ['One document is fixed, so it is the weak case', 'The signature changes each time it is checked', 'A birthday attack needs your private key first', 'Signed documents cannot be hashed a second time'], 'A birthday attack is free to vary both documents; here only one can change.'),
]);
