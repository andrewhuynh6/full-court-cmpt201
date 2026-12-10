// CMPT201 LAB — Harder practice sets. They replace the practice written in c1.js to c7.js.

function hardPractice(lessonId, questions) {
  const lesson = CHAPTERS.flatMap(c => c.lessons).find(l => l.id === lessonId);
  if (lesson) lesson.practice = questions;
}

// ═══ Topic 1 ═══
hardPractice('tour', [
  mc('Order these by access speed, fastest first: SSD, L2 cache, registers, RAM.', ['Registers, L2, RAM, SSD', 'L2, registers, RAM, SSD', 'Registers, RAM, L2, SSD', 'RAM, registers, L2, SSD'], 'Closer to the CPU is faster.'),
  bug('Tap the FALSE statement.', ['A 64-bit int pointer and char pointer are both 8 bytes.', 'A 10-bit address can name 1024 bytes.', 'A user program may run privileged instructions if root starts it.', 'The kernel responds to software interrupts.'], 2, 'Root programs still run in user mode.'),
  mc('Which one needs <b>no</b> system call?', ['Multiplying two numbers already in variables', 'Writing a line to a file', 'Creating a new process', 'Sending data over a network'], 'Pure computation stays in user mode.'),
  blank('A 32-bit pointer can name 2 to the power ____ bytes.', '4 GiB = 2^____ bytes', ['32', '4', '16', '64'], '2<sup>32</sup> bytes is 4 GiB.'),
  mc('You hand a colleague only your compiled x86 program. They have an ARM laptop. What do you also need to give them?', ['The source code, to compile there', 'A newer compiler for your binary', 'Your pointer addresses', 'Nothing'], 'The ISA differs.'),
  order('Order a read of a file from the program down and back.', ['Application makes a system call', 'CPU enters kernel mode', 'Kernel asks the hardware for the data', 'Kernel returns to user mode with the data'], 'The kernel mediates both ways.'),
]);
hardPractice('sleep', [
  mc('Which is true while <code>a.out</code> sits on disk, not yet run?', ['It is a program with no process or memory space', 'It is a sleeping process', 'It already has a stack', 'It is a zombie'], 'Nothing is loaded.'),
  bug('The function should hand a string back to main. Tap the faulty line.', ['void get(char **out) { *out = "ok"; }', 'char *s;', 'get(s);', 'puts(s);'], 2, 'Pass <code>&s</code> so the function can set s.'),
  mc('Which of the four man page questions does "it returns -1 and sets errno to EINVAL" answer?', ['How can it go wrong?', 'Is this what I want?', 'How do I call it?', 'Where is the program?'], 'Errors.'),
  blank('Open the manual page for the C library function.', 'man ____ printf', ['3', '1', '2', '5'], 'Section 3 is the C library.'),
  mc('A loop calls <code>sleep(2)</code> five times. About how long does it take, and how much CPU does it need?', ['10 seconds and very little CPU', '10 seconds of full CPU', '2 seconds and little CPU', 'No time: sleep is skipped in loops'], 'A sleeping process is not running.'),
  order('Order a shell running a command.', ['The shell forks', 'The child execs the command', 'The command runs and exits', 'The shell\'s wait returns'], 'The shell then prompts again.'),
]);
hardPractice('forkexec', [
  mc('How many times is "z" printed? (Every fork succeeds, output to a terminal.)', ['2', '1', '4', '3'], 'fork happens once; both continue to the printf.', `
if (fork() == 0)
    printf("z\\n");
else
    printf("z\\n");`),
  bug('The child should run ls -l. Tap the faulty line.', ['if (fork() == 0) {', '    execl("/bin/ls", "/bin/ls", "-l");', '    perror("exec");', '}'], 1, 'The argument list must end with <code>(char *)NULL</code>.'),
  mc('What does this print?', ['child 6, then parent 5', 'child 6, then parent 6', 'child 5, then parent 5', 'parent 5, then child 6'], 'The child prints its own line and exits; the parent\'s x stays 5.', `
int x = 5;
if (fork() == 0) { x++; printf("child %d\\n", x); exit(0); }
wait(NULL);
printf("parent %d\\n", x);`),
  blank('Fill in the blank so the array form of exec gets a proper list.', 'char *args[] = {"/bin/echo", "hi", ____};', ['NULL', '0.0', '"\\0"', '""'], 'The list ends with a null pointer.'),
  mc('Parent and child both reach <code>execl</code> on the same program. How many copies of it run?', ['2', '1', '4', '0'], 'Each process is replaced separately.'),
  order('Order the lines to print "start" once, then list files in a child.', ['printf("start\\n");', 'pid_t p = fork();', 'if (p == 0) execlp("ls", "ls", NULL);', 'else wait(NULL);'], 'Printing before fork prints once.'),
]);
hardPractice('waiterrno', [
  mc('A child does <code>exit(7)</code>. Which expression is 7 after waitpid fills st?', ['WEXITSTATUS(st)', 'st', 'WIFEXITED(st)', 'WTERMSIG(st)'], 'st itself is encoded.'),
  bug('The parent must collect all 3 children. Tap the faulty line.', ['for (int i = 0; i < 3; i++)', '    if (fork() == 0) exit(0);', 'wait(NULL);', 'sleep(100);'], 2, 'One wait frees one child; two zombies remain.'),
  mc('A server must clean up finished children without ever pausing. Which fits?', ['waitpid with WNOHANG in its loop', 'wait(NULL) before each request', 'sleep(1) after each fork', 'Never calling wait'], 'WNOHANG returns at once.'),
  blank('Fill in the blank to print why a call failed.', 'if (fork() == -1) ____("fork");', ['perror', 'printf', 'errno', 'exit'], 'perror adds the errno explanation.'),
  mc('Which child state uses kernel memory although the process no longer runs?', ['Zombie', 'Orphan', 'Sleeping', 'Ready'], 'Its exit state is kept.'),
  order('Order the life of a child that becomes a zombie and is removed.', ['fork() creates the child', 'The child calls exit()', 'The child stays as a zombie', 'The parent calls wait()'], 'wait frees the kept state.'),
]);
hardPractice('signals', [
  mc('A program ignores nothing and installs no handler. You press Ctrl-C. What happens?', ['It terminates', 'It keeps running', 'It restarts', 'It sleeps'], 'The default action for SIGINT ends it.'),
  bug('Ctrl-C should run h. Tap the faulty line.', ['struct sigaction act;', 'act.sa_handler = h();', 'act.sa_flags = 0;', 'sigaction(SIGINT, &act, NULL);'], 1, 'Store the function, <code>h</code>, not the result of calling it.'),
  mc('Which declares a pointer to <code>double area(double r)</code>?', ['double (*f)(double) = area;', 'double *f(double) = area;', 'double (f*)(double) = area;', '(double *)f(double) = area;'], 'Wrap the name as (*f).'),
  blank('Fill in the blank to send yourself SIGINT.', '____(SIGINT);', ['raise', 'kill', 'signal', 'wait'], 'raise targets the calling process.'),
  mc('The handler calls only <code>write</code> and returns. main is in <code>while (1) sleep(1);</code>. After 3 presses of Ctrl-C the program is...', ['Still running, having written 3 times', 'Terminated after the first', 'Terminated after the third', 'Stopped in the handler'], 'A handled signal does not end the program.'),
  order('Order a delivery.', ['A process calls kill(pid, SIGINT)', 'The kernel delivers the signal', 'The target is interrupted', 'Its handler runs, then it resumes'], 'Delivery is asynchronous.'),
]);

// ═══ Topic 2 ═══
hardPractice('scheduling', [
  mc('Jobs at time 0: A 8 ms, B 4 ms, C 2 ms. What is the average waiting time under SJF?', ['2.67 ms', '6.67 ms', '4 ms', '8 ms'], 'C, B, A wait 0, 2, 6.'),
  bug('Tap the FALSE statement.', ['FCFS is non-preemptive.', 'SRTF can preempt the running job.', 'Round Robin needs to know run times.', 'A tiny quantum raises switching overhead.'], 2, 'RR only needs the quantum.'),
  mc('A has run 3 ms of 5 when B (2 ms) arrives. Under SRTF, what happens?', ['A keeps running: it has 2 left, not more than B', 'B preempts A', 'Both run at once', 'A is moved to the I/O queue'], 'Preempt only when the new job has less time left.'),
  blank('Linux normal processes use priorities 100 to ____.', 'real-time: 0-99, normal: 100-____', ['139', '119', '199', '255'], 'Nice -20..19 maps onto 100..139.'),
  mc('Which pair of goals can pull against each other in Round Robin?', ['Short response time and low switching overhead', 'High utilization and finishing jobs', 'Preemption and a ready queue', 'Priority and arrival order'], 'A small quantum helps one and hurts the other.'),
  order('Order the Gantt chart for FCFS: P1 arrives 0 (3 ms), P3 arrives 1 (5 ms), P2 arrives 2 (1 ms).', ['P1', 'P3', 'P2'], 'FCFS follows arrival order, not names or lengths.'),
]);
hardPractice('memmgmt', [
  mc('Which segments change size while a program runs and use memory in opposite directions?', ['Heap (up) and stack (down)', 'Text (up) and data (down)', 'BSS (down) and heap (down)', 'Stack (up) and heap (down)'], 'They grow toward each other.'),
  bug('Tap the FALSE statement.', ['sbrk() is a system call.', 'The program break marks the end of the heap.', 'Best fit stops at the first block that fits.', 'Coalescing joins neighbouring free blocks.'], 2, 'Best fit searches the whole list.'),
  mc('Free list: 100, 40, 60 bytes. Under worst fit, which block serves a 35-byte request?', ['100', '40', '60', 'None'], 'The largest block.'),
  blank('Total bytes used by malloc(24) with a 16-byte header.', '24 + 16 = ____', ['40', '24', '32', '48'], 'Header plus request.'),
  mc('Many tiny leftover blocks pile up. Which strategy tends to cause this most?', ['Best fit', 'Worst fit', 'No strategy can', 'Coalescing'], 'It leaves the smallest remainders.'),
  order('Order what a first-time malloc may do.', ['The program calls malloc', 'No free block is big enough', 'malloc asks the kernel with sbrk', 'malloc splits the new space and returns part'], 'The rest stays on the free list.'),
]);
hardPractice('virtmem', [
  mc('Virtual addresses are 16 bits and pages are 1 KiB. How many entries can the page table have?', ['64', '16', '1024', '65536'], '10 offset bits leave 6, so 2<sup>6</sup>.'),
  bug('Tap the FALSE statement.', ['The offset is copied unchanged in translation.', 'Page frames are the same size as pages.', 'Every virtual page must be in physical memory.', 'Each process has its own page table.'], 2, 'Demand paging brings pages in as needed.'),
  mc('2 frames, FIFO, accesses 1, 2, 1, 3, 1. How many page faults?', ['4', '3', '5', '2'], 'Faults: 1, 2, 3 (evicts 1), then 1 again (evicts 2).'),
  blank('A 4 KiB page needs this many offset bits.', 'offset bits = ____', ['12', '10', '4', '16'], '2<sup>12</sup> = 4096.'),
  mc('Which replacement needs a reference bit and a moving pointer?', ['Second-Chance', 'FIFO', 'Optimal', 'Worst fit'], 'It approximates LRU.'),
  order('Order a normal address translation.', ['Split the address into page and offset', 'Look up the page in the page table', 'Take the frame number', 'Join frame and offset'], 'The result is the physical address.'),
]);

// ═══ Topic 3 ═══
hardPractice('threads', [
  mc('A global is changed by a thread; another global is changed by a forked child. What does the parent see afterwards?', ['Only the thread\'s change', 'Only the child\'s change', 'Both changes', 'Neither change'], 'Threads share memory; processes do not.'),
  bug('Tap the FALSE statement.', ['Each thread has its own program counter.', 'Threads share the BSS segment.', 'Each thread has its own heap.', 'errno is per thread.'], 2, 'The heap is shared.'),
  mc('What does this print?', ['7', '2', '0', '5'], 'The thread returns 7 through its return value.', `
void *f(void *a) { return (void *)7; }
pthread_t t;
void *r;
pthread_create(&t, NULL, f, NULL);
pthread_join(t, &r);
printf("%lu\\n", (uint64_t)r);`),
  blank('Pass x so the thread can change it.', 'pthread_create(&t, NULL, f, ____);', ['&x', 'x', '*x', 'sizeof(x)'], 'The thread needs the address.'),
  mc('Why is <code>x = x + 1</code> from two threads a data race?', ['Both can access x at once and at least one writes', 'The compiler forbids it', 'x is on the stack', 'Threads run one at a time'], 'That is the definition.'),
  order('Order the three machine steps of counter++.', ['load counter into a temporary', 'add one to the temporary', 'store it back to counter'], 'Another thread can slip in between.'),
]);
hardPractice('mutex', [
  mc('Two threads lock <b>different</b> mutexes before changing the same counter. Is it safe?', ['No: they do not exclude each other', 'Yes: each holds a lock', 'Yes, if both unlock', 'Only for reads and writes'], 'Mutual exclusion needs the same lock.'),
  bug('Tap the line that breaks mutual exclusion.', ['pthread_mutex_lock(&m);', 'pthread_mutex_unlock(&m);', 'balance = balance - 10;', '// done'], 1, 'The update happens after the lock is gone.'),
  mc('T1: lock A, lock B. T2: lock B, lock A. T1 holds A and T2 holds B. What is true?', ['Neither can ever proceed', 'T1 proceeds first', 'The kernel breaks the tie', 'Both proceed after a quantum'], 'Circular wait.'),
  blank('Return at once if the lock is busy.', 'pthread_mutex_____(&m);', ['trylock', 'lock', 'unlock', 'wait'], 'trylock never blocks.'),
  mc('Which function is reentrant?', ['One that writes into a buffer the caller passes in', 'One that uses a static buffer', 'One that locks a mutex around a global', 'One that uses a global counter'], 'No shared state of its own.'),
  order('Order a safe two-lock section used by both threads.', ['lock(&mutex0);', 'lock(&mutex1);', 'update both values', 'unlock(&mutex1);', 'unlock(&mutex0);'], 'Same order everywhere.'),
]);
hardPractice('patterns', [
  mc('A signal is sent when no thread is waiting. A consumer waits afterwards, with no predicate check. What happens?', ['It may sleep forever', 'It gets the old signal', 'It returns an error', 'It wakes immediately'], 'Signals are not stored.'),
  bug('Tap the faulty line of this consumer.', ['pthread_mutex_lock(&m);', 'if (avail == 0)', '    pthread_cond_wait(&c, &m);', 'avail--;'], 1, 'Use <code>while</code> so the condition is rechecked.'),
  mc('A parking lot has 20 spaces and many car threads. Which tool counts them most simply?', ['A semaphore starting at 20', 'A mutex', 'A semaphore starting at 1', 'A read-write lock'], 'A semaphore holds a count.'),
  blank('Make a semaphore that starts locked, for signalling later.', 'sem_init(&s, 0, ____);', ['0', '1', '-1', 'SIZE'], 'The first sem_wait will block.'),
  mc('Read-mostly data: 50 readers, 1 rare writer. Why prefer a read-write lock?', ['Readers can run at the same time', 'Writers can run with readers', 'It never blocks', 'It needs no unlock'], 'Only writes need exclusivity.'),
  order('Order the producer steps in a condition variable design.', ['lock the mutex', 'add the item', 'unlock the mutex', 'signal the condition'], 'The woken consumer can then take the mutex.'),
]);

// ═══ Topic 4 ═══
hardPractice('fileio', [
  mc('The file holds <code>ABCDE</code>. What does the read get?', ['AB', 'DE', 'BC', 'CD'], 'lseek with SEEK_SET moves back to the start.', `
read(fd, buf, 3);
lseek(fd, 0, SEEK_SET);
read(fd, buf, 2);`),
  bug('The program should overwrite the file from empty. Tap the faulty line.', ['int fd;', 'fd = open("out", O_WRONLY | O_APPEND);', 'write(fd, "new", 3);', 'close(fd);'], 1, 'Use O_TRUNC to empty it; O_APPEND keeps the old data.'),
  mc('<code>write(fd, buf, 100)</code> returns 60. What should the program do?', ['Write the remaining 40 bytes', 'Treat it as end of file', 'Write all 100 again', 'Nothing: it was all written'], 'A write can be short.'),
  blank('Flush the stdio buffer to the kernel.', '____(stdout);', ['fflush', 'fsync', 'close', 'lseek'], 'fsync takes a descriptor and goes to disk.'),
  mc('1000 calls of <code>fprintf(f, "x")</code> compared with 1000 of <code>write(fd, "x", 1)</code>?', ['Far fewer system calls with fprintf', 'The same number', 'Fewer with write', 'Neither makes any'], 'fprintf batches in a buffer.'),
  order('Order the levels data passes through.', ['Your program\'s stdio buffer', 'The kernel buffer', 'The disk'], 'fflush moves one step, fsync the next.'),
]);
hardPractice('filesys', [
  mc('<code>ls -li</code> shows two names with the same i-node number. What are they?', ['Hard links to one file', 'A file and its symlink', 'Two copies', 'A directory and a file'], 'Same i-node, same file.'),
  bug('Tap the FALSE statement.', ['A symlink can cross file systems.', 'An i-node stores the owner.', 'A symlink raises the target\'s link count.', 'Directory entries map names to i-nodes.'], 2, 'Only hard links count.'),
  mc('A program with no redirection writes to descriptor 2. Where does it appear?', ['On the terminal', 'In /dev/null', 'In a file named 2', 'Nowhere'], 'Standard error goes to the terminal by default.'),
  blank('Test whether a path is a regular file.', 'if (S_IS____(sb.st_mode)) ...', ['REG', 'DIR', 'FILE', 'LNK'], 'S_ISREG.'),
  mc('You write through a hard link. What does reading the original name show?', ['The new content', 'The old content', 'An error', 'The link path'], 'Both names reach the same data.'),
  order('Order using a second disk partition.', ['Partition the disk', 'Make a file system on the partition', 'Mount it on a directory', 'Use files under that directory'], 'Mounting joins it to the tree.'),
]);

// ═══ Topic 5 ═══
hardPractice('sockets', [
  mc('Which two calls does a TCP server use that a TCP client does not, besides bind?', ['listen and accept', 'socket and read', 'connect and write', 'send and recv'], 'They make the passive side.'),
  bug('Tap the faulty line of this UDP client.', ['fd = socket(AF_INET, SOCK_DGRAM, 0);', 'listen(fd, 5);', 'sendto(fd, msg, n, 0, addr, len);', 'recvfrom(fd, buf, m, 0, NULL, NULL);'], 1, 'UDP has no listen.'),
  mc('After accept returns 5 for a listening socket 3, which descriptor takes the next new client?', ['3', '5', '4', 'Either one'], 'The listening socket keeps accepting.'),
  blank('Make a TCP socket over IPv4.', 'socket(AF_INET, ____, 0);', ['SOCK_STREAM', 'SOCK_DGRAM', 'AF_UNIX', 'TCP_ONLY'], 'Stream sockets are TCP.'),
  mc('A game can drop an old position update but must not stall. Which fits?', ['UDP', 'TCP', 'A FIFO', 'A hard link'], 'UDP does not retransmit.'),
  order('Order a full TCP exchange.', ['Server listens', 'Client connects', 'Server accepts', 'Client writes and server reads', 'Both close'], 'Connection first, data after.'),
]);
hardPractice('afinet', [
  mc('<code>htonl(0x11223344)</code> on a little-endian host puts which byte first in memory?', ['0x11', '0x44', '0x22', '0x33'], 'Network order is most significant byte first.'),
  bug('Tap the faulty line of this server.', ['addr.sin_family = AF_INET;', 'addr.sin_port = htonl(8000);', 'addr.sin_addr.s_addr = htonl(INADDR_ANY);', 'bind(fd, (struct sockaddr *)&addr, sizeof(addr));'], 1, 'A port is 16 bits: use htons.'),
  mc('Which converts the binary address of a client back to text for a log?', ['inet_ntop', 'inet_pton', 'ntohs', 'getaddrinfo'], 'Network to presentation.'),
  blank('Convert a received 32-bit value to host order.', 'uint32_t v = ____(raw);', ['ntohl', 'htons', 'ntohs', 'inet_pton'], 'Network to host, long.'),
  mc('A client knows only "web.example.com". What comes first?', ['getaddrinfo, then connect with a returned option', 'connect with the name string', 'inet_pton on the name', 'bind to the name'], 'The name must become an address and port.'),
  order('Order a client setup.', ['socket()', 'zero the address struct', 'fill family, port and address', 'connect()'], 'The struct must be ready before connect.'),
]);
hardPractice('multiclient', [
  mc('100 clients, thread per client. About how many threads does the server have?', ['101', '100', '1', '200'], 'One each, plus the main thread accepting.'),
  bug('Tap the line that makes this loop miss new clients.', ['for (;;) {', '    n = epoll_wait(ep, evs, 64, -1);', '    for (i = 0; i < n; i++)', '        read(evs[i].data.fd, buf, 100);'], 3, 'The listening socket must be accepted, not read.'),
  mc('Which call actually sleeps until something happens?', ['epoll_wait', 'epoll_ctl', 'epoll_create', 'A non-blocking accept'], 'It blocks on the watched set.'),
  blank('Stop watching a closed client.', 'epoll_ctl(ep, EPOLL_CTL_____, fd, NULL);', ['DEL', 'ADD', 'MOD', 'WAIT'], 'DEL removes it.'),
  mc('Why must sockets in an event loop be non-blocking?', ['One blocked call would stall everyone', 'epoll rejects blocking sockets', 'Blocking sockets lose data', 'It makes data arrive faster'], 'There is only one loop.'),
  order('Order epoll setup.', ['create the listening socket', 'epoll_create1', 'epoll_ctl ADD the listening socket', 'epoll_wait in a loop'], 'Watch the listener before waiting.'),
]);

// ═══ Topic 6 ═══
hardPractice('pipes', [
  mc('In <code>ps | grep x</code>, which descriptor of ps is connected to the pipe?', ['Its standard output', 'Its standard input', 'Its standard error', 'None'], 'Output of the first feeds the second.'),
  bug('The parent must see EOF. Tap the faulty line of the parent.', ['pipe(fd); fork();', '// parent', 'close(fd[0]);', 'while (read(fd[0], buf, 64) > 0);'], 2, 'The reader must close the write end, fd[1], and keep fd[0].'),
  mc('What does a read from an empty pipe with a writer still open do (blocking mode)?', ['Waits', 'Returns 0', 'Returns -1 at once', 'Closes the pipe'], 'No data yet is not end of file.'),
  blank('Create a named pipe.', '____("/tmp/ch", 0600);', ['mkfifo', 'pipe', 'popen', 'mq_open'], 'mkfifo makes a path others can open.'),
  mc('Which writes are guaranteed not to be split on Linux?', ['Those of at most 4096 bytes', 'All writes', 'Only 1-byte writes', 'Those above 4096 bytes'], 'PIPE_BUF.'),
  order('Order running <code>ls | wc</code> by hand for the writing side.', ['pipe(fd)', 'fork()', 'dup2(fd[1], STDOUT_FILENO) in the child', 'close both pipe fds', 'exec ls'], 'Redirect before exec.'),
]);
hardPractice('shm', [
  mc('Which choice gives extra memory that no other process can see changes to?', ['Private anonymous', 'Shared anonymous', 'Shared file', 'A POSIX shm object'], 'Like malloc.'),
  bug('Parent and child should share the counter. Tap the faulty line.', ['int *c = mmap(NULL, 4, PROT_READ | PROT_WRITE,', '    MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);', 'if (fork() == 0) { *c = 1; exit(0); }', 'wait(NULL); printf("%d", *c);'], 1, 'Use MAP_SHARED.'),
  mc('What do two unrelated programs need to agree on for POSIX shared memory?', ['The object name, such as /myshm', 'The same virtual address', 'The same file descriptor number', 'A common parent'], 'The name finds the object.'),
  blank('Set the size of a new shared memory object.', '____(fd, 4096);', ['ftruncate', 'lseek', 'mmap', 'shm_unlink'], 'It starts at size 0.'),
  mc('Which protection must a writer ask for?', ['PROT_READ | PROT_WRITE', 'PROT_READ only', 'MAP_SHARED only', 'O_RDONLY'], 'Writing needs PROT_WRITE.'),
  order('Order the writer.', ['shm_open with O_CREAT', 'ftruncate', 'mmap with MAP_SHARED', 'store the value'], 'Size before use.'),
]);

// ═══ Topic 7 ═══
hardPractice('crypto-algo', [
  mc('Which gives confidentiality <b>and</b> proof of sender from Alice to Bob?', ['Encrypt with Alice\'s private key, then Bob\'s public key', 'Encrypt with Alice\'s public key only', 'Encrypt with Bob\'s private key', 'Hash the message only'], 'Two layers, two goals.'),
  bug('Tap the FALSE statement.', ['A hash has a fixed output size.', 'Symmetric encryption uses one shared key.', 'A one-way hash can be decrypted with the right key.', 'Keys are generated as a linked pair in public-key crypto.'], 2, 'A hash has no key and no reverse.'),
  mc('A toy shift pair uses 7 and 19 over 26 letters. If one key were 11, what is the other?', ['15', '19', '11', '37'], '11 + 15 = 26.'),
  order('Order a secret message from Alice to Bob.', ['Bob publishes his public key', 'Alice encrypts with it', 'Alice sends the cipher text', 'Bob decrypts with his private key'], 'Only Bob can open it.'),
  mc('Which problem does public-key crypto solve that symmetric crypto has?', ['Getting a shared secret to the other side safely', 'Making encryption faster', 'Making keys shorter', 'Removing the need for any algorithm'], 'No secret must be sent first.'),
  mc('A site must show that a download was not altered, and who published it. What is needed?', ['A signature over its hash', 'Its hash on the same page', 'Symmetric encryption with a public key', 'A longer file name'], 'A hash alone can be replaced.'),
]);
hardPractice('crypto-apps', [
  mc('Which stored record lets a login be checked and defeats ready-made tables?', ['salt and hash(password || salt)', 'hash(password) only', 'salt and password', 'password encrypted with the salt'], 'The salt is stored beside the hash.'),
  bug('Tap the FALSE statement.', ['A certificate binds a public key to a name.', 'The CA signs it with its private key.', 'The browser verifies it with the CA\'s private key.', 'CA public keys ship with the OS.'], 2, 'Verification uses the CA\'s public key.'),
  mc('Which command pair loads your key once so you need not retype the passphrase?', ['ssh-agent and ssh-add', 'ssh-keygen and sha256sum', 'ssh-add and passwd', 'ssh-keygen and cat'], 'The agent keeps it in memory.'),
  order('Order signing and checking.', ['Hash the message', 'Encrypt the hash with the private key', 'Send message and signature', 'Decrypt with the public key and compare hashes'], 'A match means authentic and unaltered.'),
  mc('Roughly why do collisions appear sooner than one might expect?', ['Any two of many items may match', 'Hashes repeat every 30 inputs', 'Salt makes them likelier', 'The key is reused'], 'The birthday effect.'),
  mc('HTTPS is used on a site. What does an eavesdropper see of your password?', ['Only encrypted bytes', 'The plain text', 'The server\'s private key', 'Your salt'], 'The channel is encrypted.'),
]);
