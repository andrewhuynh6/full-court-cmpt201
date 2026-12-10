// CMPT201 LAB — Exam-only questions. Used by playoffs, season games and drills; never shown inside a lesson.
// Each one uses only what its lesson teaches, but takes an extra step or two.

function examBank(lessonId, questions) {
  const lesson = CHAPTERS.flatMap(c => c.lessons).find(l => l.id === lessonId);
  if (lesson) lesson.exam = questions;
}

// ═══ Topic 1: Systems & Processes ═══
examBank('tour', [
  mc('A system has a 64 KiB byte-addressable memory split into 16 equal regions. How many address bits pick a byte <b>inside</b> one region?', ['12', '16', '4', '10'], '64 KiB / 16 = 4 KiB = 2<sup>12</sup> bytes.'),
  mc('On a 64-bit system, what does this print?', ['32 4', '16 4', '32 8', '4 1'], '<code>a</code> is an array of 4 pointers (4 x 8 bytes). <code>*a[0]</code> is an int.', `
int *a[4];
printf("%zu %zu\\n", sizeof(a), sizeof(*a[0]));`),
  mc('A user program must read from the keyboard. Which sequence is right?', ['It makes a system call; the kernel runs in kernel mode and accesses the device', 'It switches itself to kernel mode, reads the device, then switches back', 'It runs as root, which lets it read device registers directly', 'The hardware writes straight into the program without the kernel'], 'Only the kernel has full hardware access. Programs ask through the syscall interface.'),
  mc('Which pair is correct?', ['API: source-code level. ABI: executable level', 'API: executable level. ABI: source-code level', 'API: hardware level. ABI: user level', 'API: compiled code only. ABI: interpreted code only'], 'POSIX gives source portability (API). An executable depends on the ABI and the ISA.'),
]);

examBank('sleep', [
  mc('What does this print?', ['5 9', '9 9', '5 5', '9 5'], '<code>one</code> changes a copy. <code>two</code> receives the address, so it changes the caller\'s variable.', `
void one(int v)  { v = 9; }
void two(int *v) { *v = 9; }

int a = 5, b = 5;
one(a); two(&b);
printf("%d %d\\n", a, b);`),
  bug('The program should end up with name pointing at "bo". Tap the faulty line.', ['void set(char **out) {', '    out = "bo";', '}', 'char *name;', 'set(&name);'], 1, 'Write <code>*out = "bo";</code> to change the caller\'s pointer.'),
  mc('<code>btop</code> shows your shell with two children, and one of them has a child of its own. How many processes are in this tree, counting the shell?', ['4', '3', '5', '2'], 'Shell + 2 children + 1 grandchild.'),
  mc('<code>nanosleep</code> compiles with an "implicit declaration" warning even though you included <code>time.h</code>. What is most likely missing?', ['A feature test macro such as _POSIX_C_SOURCE', 'The man page section number', 'A call to fork() before it', 'The -pthread flag'], 'The man page lists the macro needed before the declaration becomes visible.'),
]);

examBank('forkexec', [
  mc('Every fork succeeds. How many times is "hi" printed?', ['4', '2', '3', '8'], 'The loop forks twice, so 4 processes reach the printf.', `
for (int i = 0; i < 2; i++)
    fork();
printf("hi\\n");`),
  mc('Every fork succeeds. How many processes exist at the end, counting the first?', ['3', '4', '2', '5'], 'First fork gives parent and child. Only the parent (pid &gt; 0) forks again.', `
pid_t p = fork();
if (p > 0)
    fork();`),
  mc('exec succeeds. How many lines of output are there? (Output is to a terminal.)', ['3', '4', '2', '6'], '"A" prints once. The child becomes echo (1 line) and never prints "B". The parent prints "B".', `
printf("A\\n");
if (fork() == 0)
    execl("/bin/echo", "echo", "X", (char *)NULL);
else
    wait(NULL);
printf("B\\n");`),
  mc('You have a <code>char *args[]</code> array and want the program found through PATH. Which call fits?', ['execvp', 'execl', 'execv', 'execlp'], '<code>v</code> takes an array, <code>p</code> searches PATH.'),
]);

examBank('waiterrno', [
  mc('The child runs <code>exit(3)</code>. What does the parent print?', ['3 0', '0 3', '3 3', '1 0'], 'A normal exit makes WIFEXITED true and WIFSIGNALED false.', `
waitpid(pid, &st, 0);
if (WIFEXITED(st))   printf("%d ", WEXITSTATUS(st));
printf("%d\\n", WIFSIGNALED(st) ? 1 : 0);`),
  order('The parent must run two children one after the other, never at the same time.', ['fork child 1', 'waitpid for child 1', 'fork child 2', 'waitpid for child 2'], 'Waiting before the second fork keeps them from overlapping.'),
  mc('A parent forks 5 children. All exit, and the parent calls <code>waitpid</code> only twice. How many zombies remain while the parent keeps running?', ['3', '5', '2', '0'], 'Each successful wait frees one terminated child.'),
  mc('When does it make sense to read <code>errno</code>?', ['Right after a call reports failure, such as returning -1', 'After any call, since success sets it to 0', 'Only inside a signal handler', 'Only after wait() returns a child'], 'errno is set on failure. A successful call does not promise to reset it.'),
]);

examBank('signals', [
  mc('What does this print?', ['7', '12', '4', '3'], '<code>f</code> points to <code>add</code>, then to <code>mul</code>. add(1, 2) = 3 and mul(2, 2) = 4.', `
int add(int a, int b) { return a + b; }
int mul(int a, int b) { return a * b; }

int (*f)(int, int) = add;
int x = f(1, 2);
f = &mul;
printf("%d\\n", x + f(2, 2));`),
  mc('Which is a correct way to declare a pointer to <code>void handler(int signum)</code>?', ['void (*fp)(int) = handler;', 'void *fp(int) = handler;', 'void (fp*)(int) = &handler;', 'int (*fp)(void) = handler;'], 'The name is wrapped as <code>(*fp)</code>; without the parentheses it declares a function returning <code>void *</code>.'),
  bug('This handler must be safe. Tap the faulty line.', ['void handler(int signum) {', '    printf("got %d\\n", signum);', '}', 'sigaction(SIGINT, &act, NULL);'], 1, '<code>printf</code> is not async-signal-safe. Use <code>write()</code>.'),
  order('Order what happens from the golden-ticket example.', ['Parent registers a SIGINT handler', 'Child finds the ticket', 'Child calls kill(getppid(), SIGINT)', 'Parent handler runs'], 'The handler must be in place before the signal arrives, or the default action ends the parent.'),
]);

// ═══ Topic 2: Scheduling & Memory ═══
examBank('scheduling', [
  mc('Three jobs arrive at time 0 and run 9, 2 and 4 ms. How much lower is the average waiting time with SJF than with FCFS in that order?', ['4 ms', '2 ms', '6 ms', '9 ms'], 'FCFS waits 0, 9, 11 (avg 6.67). SJF waits 0, 2, 6 (avg 2.67).'),
  mc('Which change makes Round Robin spend a <b>larger</b> share of time on context switches?', ['A much shorter quantum', 'A much longer quantum', 'Fewer processes with longer bursts', 'Running it non-preemptively'], 'Each switch costs a fixed amount; shorter slices mean more switches.'),
  mc('Which algorithm can a long job suffer starvation under, if short jobs keep arriving?', ['SRTF', 'FCFS', 'Round Robin', 'FCFS with a long quantum'], 'SRTF always favours the job with the least time left.'),
  mc('Under CFS, processes A, B, C have virtual run times 40, 12 and 25. Which runs next?', ['B', 'A', 'C', 'Whichever arrived first'], 'CFS picks the smallest virtual run time (leftmost in the red-black tree).'),
  mc('In an MLFQ (RR quantum 8, RR quantum 16, FCFS), a CPU-bound job needs 40 ms alone. How much of it runs in the last queue?', ['16 ms', '24 ms', '32 ms', '8 ms'], '8 ms in Q0 and 16 ms in Q1, leaving 40 - 24 = 16 ms.'),
  mc('Which nice value gives a normal process the <b>highest</b> priority?', ['-20', '19', '0', '100'], 'Lower nice means higher priority. -20 maps to priority 100.'),
  order('Order one trip through the process lifecycle for a job that does I/O once and then finishes.', ['Wait in the ready queue', 'Run on the CPU', 'Wait in the I/O queue', 'Return to the ready queue', 'Run again and finish'], 'After I/O a process goes back to ready, not straight to the CPU.'),
]);

examBank('memmgmt', [
  mc('Where do <code>a</code>, <code>b</code> and <code>c</code> live, in that order?', ['Data, BSS, stack', 'BSS, data, heap', 'Data, data, stack', 'Text, BSS, stack'], 'Initialized global: data. Uninitialized global: BSS. Local: stack.', `
int a = 7;
int b;
int main() { int c = 3; }`),
  mc('A 256-byte heap, 16-byte headers. After <code>p = malloc(100)</code>, <code>q = malloc(50)</code>, then <code>free(p)</code> with no coalescing, what free blocks exist?', ['116 and 74', '190', '100 and 90', '116 and 140'], 'p used 116 and q used 66, leaving 74. Freeing p returns its 116.'),
  mc('Free blocks are 80, 30, 200 and 50 bytes, in list order. Where does <b>best fit</b> put a 45-byte request?', ['The 50', 'The 80', 'The 200', 'The 30'], 'Best fit takes the smallest block that is big enough.'),
  mc('Why does the free list live <b>inside</b> the free blocks?', ['Building it with malloc would need the allocator itself', 'The stack is too small to hold any pointers', 'The kernel forbids pointers in the data segment', 'It makes sbrk() unnecessary for the heap'], 'The allocator cannot call itself to store its own bookkeeping.'),
  bug('Tap the FALSE statement.', ['brk() and sbrk() move the program break.', 'malloc() runs in user space.', 'free() hands the memory straight back to the kernel at once.', 'The heap grows toward higher addresses.'], 2, 'free() puts the block back on the allocator\'s free list.'),
  mc('Total free memory is 300 bytes in blocks of 100, 100 and 100 that are <b>not</b> next to each other. Does malloc(150) succeed from the list?', ['No, one block must be big enough', 'Yes, it joins two of them', 'Yes, coalescing merges any free blocks', 'No, because 300 is less than 150 plus headers'], 'Coalescing only merges neighbouring blocks. This is external fragmentation.'),
]);

examBank('virtmem', [
  mc('A 32-bit address space uses 16 KiB pages. How many bits are the offset and the page number?', ['14 and 18', '18 and 14', '12 and 20', '16 and 16'], '16 KiB = 2<sup>14</sup>, leaving 32 - 14 = 18 bits.'),
  mc('Pages are 32 bytes with 8 pages. The page table maps page 101 to frame 010. What is the physical address for virtual 10110011?', ['01010011', '10110010', '10110011', '01001011'], 'Page 101, offset 10011. Replace the page with frame 010.'),
  mc('A program reads <code>a[0]</code>, <code>a[1]</code>, <code>a[2]</code>... through a big array. Which locality does this mostly show?', ['Spatial locality', 'Temporal locality', 'Neither one', 'Thrashing'], 'The next data used sits next to what was just used.'),
  mc('Which statement about paging and segmentation is right?', ['Paging has internal fragmentation; segmentation has external', 'Paging has external fragmentation; segmentation has internal', 'Both only have external fragmentation', 'Neither one fragments memory'], 'Fixed-size pages waste space inside the last page; variable segments leave odd gaps.'),
  mc('A process uses 4 KiB pages and needs 10,000 bytes. How many bytes are wasted by internal fragmentation?', ['2288', '0', '4096', '1808'], '10,000 bytes need 3 pages (12,288 bytes), wasting 2288.'),
  order('Order what happens on a page fault when no frame is free.', ['The program accesses a page that is not in memory', 'The replacement algorithm picks a victim', 'The victim is swapped out to disk', 'The needed page is loaded and mapped'], 'The program never notices beyond the delay.'),
  mc('Why can LRU not be the same as the Optimal algorithm?', ['LRU guesses from the past; Optimal needs the future', 'LRU needs the future; Optimal uses the past', 'LRU ignores order of use; Optimal tracks it', 'LRU only works with one frame'], 'Optimal evicts the page used farthest in the future, which nobody knows in practice.'),
]);

// ═══ Topic 3: Threads & Synchronization ═══
examBank('threads', [
  mc('What does this print?', ['1 2', '2 2', '1 1', '2 1'], 'The thread shares global <code>g</code>. The forked child gets its own copy, so its change is not seen by the parent.', `
int g = 1;
void *t(void *a) { g++; return 0; }
int main() {
    int before = g;
    pthread_t id;
    pthread_create(&id, NULL, t, NULL);
    pthread_join(id, NULL);
    if (fork() == 0) { g = 100; exit(0); }
    wait(NULL);
    printf("%d %d\\n", before, g);
}`),
  mc('Two threads each run <code>x = x + 10;</code> once on a global <code>x = 0</code>, with no lock. Which values can x end with?', ['10 or 20', 'Only 20', '0, 10 or 20', 'Only 10'], 'Both can read 0 and write 10, or run one after the other for 20.'),
  bug('Each thread should get its own number. Tap the faulty line.', ['for (int i = 0; i < 4; i++) {', '    pthread_create(&t[i], NULL, work, &i);', '}', 'for (int i = 0; i < 4; i++) pthread_join(t[i], NULL);'], 1, 'All threads receive the address of the same <code>i</code>, which keeps changing: a data race.'),
  mc('Which one is a race condition but <b>not</b> a data race?', ['Two threads lock correctly, but the output order depends on who runs first', 'Two threads write one global with no lock', 'One thread reads a global while another writes it unlocked', 'Two threads run counter++ with no lock'], 'A data race is unsynchronized access. A race condition is any timing-dependent result.'),
  mc('A detached thread later has <code>pthread_join</code> called on it. What is the point of detaching?', ['You promise not to wait, so the join is a mistake', 'Join then returns twice as fast', 'It makes the thread a separate process', 'It lets join read the return value later'], 'Detach is for threads whose result you do not need.'),
  mc('What does each of 3 threads in one process have 3 separate copies of?', ['The stack', 'The heap', 'The global variables', 'The program code'], 'Stack, registers, program counter and errno are per thread.'),
  order('Order the steps that can lose one of two increments, starting with counter = 5.', ['Thread A loads 5', 'Thread B loads 5', 'Thread A stores 6', 'Thread B stores 6'], 'B worked from the old value, so one update is lost.'),
]);

examBank('mutex', [
  mc('With the lock held around only the read, can this still lose updates?', ['Yes: another thread can run between the read and the write', 'No: any lock use makes counter++ safe', 'No: the write is always atomic here', 'Yes, but only with more than two cores'], 'The whole read-change-write must be inside one critical section.', `
pthread_mutex_lock(&m);
int tmp = counter;
pthread_mutex_unlock(&m);
counter = tmp + 1;`),
  mc('T1 locks A then B. T2 locks A then B. T3 locks B then C. T4 locks C then A. Which threads can be part of a deadlock cycle?', ['T1 or T2 with T3 and T4', 'Only T1 and T2', 'None, since A is always first', 'Only T3 and T4'], 'A to B (T1/T2), B to C (T3), C to A (T4) closes the cycle.'),
  mc('Which deadlock condition does <code>pthread_mutex_trylock</code> plus giving up your held lock break?', ['Hold and wait', 'Mutual exclusion', 'Circular existence', 'Progress'], 'You no longer keep one lock while blocked on another (though livelock is possible).'),
  mc('A function uses a global <code>tmp</code> guarded by a mutex. What is it?', ['Thread safe but not reentrant', 'Reentrant but not thread safe', 'Both thread safe and reentrant', 'Neither one'], 'Re-entering on the same thread would block on its own lock.'),
  bug('Both threads must never deadlock. Tap the faulty line.', ['// thread 1', 'lock(&a); lock(&b);', '// thread 2', 'lock(&b); lock(&a);'], 3, 'Use the same order everywhere: a then b.'),
  mc('Moving the lock outside a 10-million-step loop in both threads makes the program...', ['Correct, but one thread waits while the other does everything', 'Incorrect, since counts are lost', 'Deadlock on the first pass', 'Faster, since both loops run in parallel'], 'It is still safe, but there is no parallelism.'),
  mc('Which is NOT one of the three requirements of a critical section solution?', ['Equal CPU time for every thread', 'Mutual exclusion', 'Progress', 'Bounded waiting'], 'Fair sharing of CPU time is the scheduler\'s business.'),
]);

examBank('patterns', [
  mc('Three consumers sleep on one condition variable. The producer adds 1 item and calls <code>pthread_cond_broadcast</code>. With the <code>while</code> loop in place, what happens?', ['All wake in turn; one consumes, the others sleep again', 'All three consume the same item', 'Only one wakes and consumes', 'None wake without a signal'], 'Each re-locks, rechecks the predicate and waits again if it is false.'),
  mc('A semaphore starts at 2. Five threads call <code>sem_wait</code>, then <code>sem_post</code> is called twice. How many are still blocked?', ['1', '3', '0', '2'], '2 pass at once, 3 block, 2 posts release 2.'),
  mc('<code>sem_ping</code> starts at 0 and <code>sem_pong</code> starts at 0 in the ping-pong program. What happens?', ['Both threads block forever', 'Pong prints first', 'Ping prints first', 'They print in a random order'], 'Each waits on its own semaphore and nobody posts first.'),
  mc('A read-write lock is held by 3 readers. A writer calls <code>wrlock</code>. What happens?', ['It waits until all readers unlock', 'It joins them and writes', 'The readers are forced to unlock', 'It returns an error at once'], 'A writer needs exclusive access.'),
  mc('Five philosophers: four take right then left, one takes left then right. Why can they not deadlock?', ['The circle of waiting can no longer close', 'Only one philosopher can eat at a time', 'No fork is ever held while waiting', 'Forks can be taken away by force'], 'It breaks circular wait, one of the four conditions.'),
  order('Order the consumer steps for the bounded buffer.', ['sem_wait(&filled_cnt)', 'lock the mutex', 'take buf[out] and advance out', 'unlock the mutex', 'sem_post(&avail_cnt)'], 'Wait for an item before locking, or you may hold the lock while blocked.'),
]);

// ═══ Topic 4: File I/O ═══
examBank('fileio', [
  mc('The file holds <code>0123456789</code>. What is printed?', ['78', '56', '89', '67'], 'Read 3 (offset 3), SEEK_CUR +4 (offset 7), then read 2 bytes: 78.', `
read(fd, buf, 3);
lseek(fd, 4, SEEK_CUR);
read(fd, buf, 2);
write(1, buf, 2);`),
  mc('A new file: write "ab", <code>lseek(fd, 5, SEEK_SET)</code>, write "c". What is the file size?', ['6', '3', '5', '8'], 'Bytes 2 to 4 become zeros, and "c" lands at offset 5.'),
  mc('<code>fd2 = dup(fd1)</code> on <code>abcdef</code>. Read 2 from fd1, then 2 from fd2. What does fd2 get?', ['cd', 'ab', 'ef', 'bc'], 'dup shares one open file description, so one offset.'),
  mc('<code>log.txt</code> holds <code>old</code>. It is opened with <code>O_WRONLY | O_APPEND</code>, then <code>lseek(fd, 0, SEEK_SET)</code> and "new" is written. What does it hold?', ['oldnew', 'new', 'newold', 'oldoldnew'], 'O_APPEND makes every write go to the end.'),
  bug('The file should be created if missing, with user read and write. Tap the faulty line.', ['int fd;', 'fd = open("f", O_WRONLY | O_CREAT);', 'write(fd, "x", 1);', 'close(fd);'], 1, 'With O_CREAT you must also pass a mode such as <code>S_IRUSR | S_IWUSR</code>.'),
  mc('Output goes to a file, so stdio is fully buffered. What can the file contain?', ['BA', 'AB', 'A only', 'B only'], 'write() reaches the kernel at once; the printf text is flushed at exit.', `
printf("A");
write(1, "B", 1);`),
  blank('Fill the blank to get the size of the file.', 'off_t size = lseek(fd, 0, ____);', ['SEEK_END', 'SEEK_SET', 'SEEK_CUR', 'O_APPEND'], 'Offset 0 from the end is the number of bytes.'),
  mc('<code>read(fd, buf, 100)</code> on a file with 40 bytes left returns what, and what does the next read return?', ['40, then 0', '100, then 0', '-1, then 0', '40, then -1'], 'A short read is not an error; at end of file read returns 0.'),
  order('Make sure data written with fprintf is truly on disk before closing.', ['fprintf(f, "x");', 'fflush(f);', 'fsync(fileno(f));', 'fclose(f);'], 'fflush moves it to the kernel; fsync moves it to the disk.'),
  mc('Which call can change an already-open descriptor to non-blocking?', ['fcntl with F_SETFL', 'lseek with SEEK_CUR', 'fsync', 'setbuf'], 'fcntl modifies the flags used at open.'),
]);

examBank('filesys', [
  mc('<code>a</code> has link count 1. You run <code>ln a b</code>, <code>ln -s b c</code>, <code>rm b</code>. What happens on <code>cat c</code>?', ['It fails: c points to the path b, which is gone', 'It shows the data, since a still exists', 'It shows an empty file', 'c became a hard link, so it works'], 'A symlink stores a path, not an i-node.'),
  mc('<code>x</code> is a file. You run <code>ln x y</code>, <code>ln x z</code>, <code>rm x</code>, <code>ln -s y w</code>. What is the link count of y?', ['2', '3', '1', '4'], 'y and z remain. A symlink does not add to the count.'),
  mc('Which is stored in the i-node?', ['Permissions and owner', 'The file name', 'The current file offset', 'The path of the parent shell'], 'Names live in directory entries; offsets live in the open file description.'),
  mc('A program writes everything to <code>/dev/null</code> and reads from <code>/dev/zero</code>. What does it read?', ['Zero bytes, as many as asked', 'Whatever it wrote before', 'End of file at once', 'Random bytes'], '/dev/null discards; /dev/zero gives endless null characters.'),
  bug('Tap the FALSE statement.', ['ln fails across two file systems.', 'ln -s can point to a directory.', 'rm on the original deletes the data even if hard links remain.', 'A symlink has its own i-node.'], 2, 'rm removes one name. The data stays while any link is left.'),
  mc('After <code>fork()</code>, the child writes to file descriptor 1. Where does it go by default?', ['The same terminal as the parent', 'A new terminal for the child', 'Nowhere: fds are not copied', 'The parent\'s stdin'], 'fork clones the open descriptors.'),
  blank('Fill the blank to test for a directory.', 'if (____(sb.st_mode)) puts("dir");', ['S_ISDIR', 'S_ISREG', 'S_IFILE', 'ISDIR'], 'S_ISDIR checks the mode from stat.'),
  mc('Which is a file system you can read with open() and read() but that is not on a disk?', ['/proc', 'EXT4', 'FAT32', 'The swap partition'], '/proc is generated by the kernel through the VFS interface.'),
  mc('A USB stick is attached with <code>mount</code>. What happens?', ['Its file system appears at a directory in the one tree', 'It gets its own drive letter', 'Its files are copied into /', 'It replaces the root file system'], 'Mounting attaches a file system at a mount point.'),
  order('Order how a name reaches its data.', ['Look up the name in the directory entry', 'Get the i-node number', 'Read the i-node', 'Find the data blocks'], 'Directory entries map names to i-node numbers; the i-node says where the data is.'),
]);

// ═══ Topic 5: Networking ═══
examBank('sockets', [
  mc('A TCP server has accepted 3 clients and is still listening. How many sockets does it have open?', ['4', '3', '1', '6'], 'One listening socket plus one per accepted connection.'),
  mc('Where should the server read the client\'s data from?', ['The descriptor returned by accept()', 'The descriptor returned by socket()', 'The address passed to bind()', 'The port passed to listen()'], 'The listening socket only accepts new connections.'),
  mc('A UDP server must reply. Where does it learn the client\'s address?', ['From recvfrom()', 'From accept()', 'From listen()', 'From the connect() it made'], 'UDP has no connection; each received message reports its sender.'),
  bug('Tap the faulty call in this TCP server.', ['fd = socket(AF_INET, SOCK_DGRAM, 0);', 'bind(fd, addr, len);', 'listen(fd, 5);', 'c = accept(fd, NULL, NULL);'], 0, 'TCP needs SOCK_STREAM; a datagram socket cannot listen.'),
  mc('Packets of a download arrive out of order. With TCP, what does the application see?', ['The bytes in the correct order', 'The packets in arrival order', 'An error from read()', 'Only the packets that were in order'], 'The transport layer reorders and retransmits.'),
  order('Order the layers from top to bottom.', ['Application', 'Transport', 'IP', 'Link (MAC)', 'Physical'], 'Each layer serves the one above.'),
  mc('Which address does the Link layer use to deliver inside a LAN?', ['MAC address', 'IP address', 'Port number', 'Host name'], 'MAC addresses work inside the local network; IP routes between networks.'),
]);

examBank('afinet', [
  mc('A little-endian machine stores the 16-bit value 0x1234 with no conversion into <code>sin_port</code>. Which port does the network read?', ['0x3412', '0x1234', '0x4321', '0x2143'], 'Memory holds 34 12, and the network reads the first byte as the high one.'),
  mc('On a big-endian machine, what does <code>htons(0x00FF)</code> return?', ['0x00FF', '0xFF00', '0x0FF0', '0xF00F'], 'Host order already is network order, so nothing changes.'),
  mc('A server binds to <code>htonl(INADDR_ANY)</code> on a laptop with Wi-Fi and Ethernet. Which connections can it accept?', ['Both interfaces and loopback', 'Only loopback', 'Only the first interface', 'Only Ethernet'], 'The wildcard accepts on any of the machine\'s addresses.'),
  bug('Tap the faulty line of this client.', ['addr.sin_family = AF_INET;', 'addr.sin_port = htons(8000);', 'inet_ntop(AF_INET, "127.0.0.1", &addr.sin_addr);', 'connect(fd, (struct sockaddr *)&addr, sizeof(addr));'], 2, 'Text to binary is <code>inet_pton</code>; <code>inet_ntop</code> goes the other way.'),
  mc('Which function turns the name "example.com" into addresses you can connect to?', ['getaddrinfo', 'getnameinfo', 'inet_pton', 'ntohl'], 'inet_pton only parses numeric addresses.'),
  mc('You call <code>recv</code> with <code>MSG_DONTWAIT</code> and nothing has arrived. What happens?', ['It returns at once instead of blocking', 'It blocks until data arrives', 'It closes the socket', 'It returns the last message again'], 'MSG_DONTWAIT makes that one call non-blocking.'),
  mc('Which value does <b>not</b> need byte-order conversion?', ['A single char', 'A 16-bit port', 'A 32-bit IPv4 address', 'A 32-bit length field'], 'One byte has only one order.'),
]);

examBank('multiclient', [
  mc('<code>epoll_wait</code> returns 3. What does that tell you?', ['3 watched descriptors are ready', '3 clients are connected', '3 bytes are waiting', 'Descriptor 3 is ready'], 'The return value is the number of ready events in the array.'),
  bug('New clients must be watched too. Tap the faulty line.', ['if (evs[i].data.fd == lfd) {', '    c = accept(lfd, NULL, NULL);', '    epoll_ctl(ep, EPOLL_CTL_ADD, lfd, &ev);', '}'], 2, 'Add the new descriptor <code>c</code>, not the listening socket again.'),
  mc('A thread-per-client server gets 50,000 idle clients. What is the main problem?', ['RAM and scheduling overhead for the threads', 'Busy-waiting on non-blocking calls', 'accept() can only run once', 'Only one client is served at a time'], 'Every thread needs a stack and kernel bookkeeping.'),
  mc('What is wrong with calling a <b>blocking</b> read in an epoll loop on a descriptor that was not reported ready?', ['It can stall every other client', 'It wastes CPU by spinning', 'It removes the fd from the set', 'It starts a new thread'], 'One blocked call freezes the single loop.'),
  order('Order one pass of an epoll server that gets a brand-new client.', ['epoll_wait returns the listening socket', 'accept the client', 'epoll_ctl ADD the new descriptor', 'epoll_wait again'], 'The new descriptor must be added before its data can be reported.'),
  mc('Which two ideas both avoid a thread per client?', ['Non-blocking polling and epoll', 'Threads and processes', 'Blocking accept and blocking read', 'listen() and bind()'], 'Polling wastes CPU; epoll lets the kernel notify you.'),
]);

// ═══ Topic 6: Inter-Process Communication ═══
examBank('pipes', [
  mc('The child writes "hello" then exits. The parent did <b>not</b> close its write end and loops on read until 0. What happens?', ['It reads "hello", then blocks forever', 'It reads "hello", then gets 0', 'It gets 0 at once', 'It reads "hello" repeatedly'], 'The parent itself still holds a write end, so EOF never comes.'),
  mc('What does <code>read</code> return, in order?', ['4, then 2, then 0', '6, then 0', '4, then 4, then 0', '4, then 2, then -1'], '6 bytes were written. Read 4 of them, then the last 2, then EOF since the writer closed.', `
write(fd[1], "abcdef", 6);
close(fd[1]);
read(fd[0], buf, 4);
read(fd[0], buf, 4);
read(fd[0], buf, 4);`),
  mc('After <code>dup2(fd[0], STDIN_FILENO)</code>, what does <code>scanf</code> read from?', ['The pipe', 'The keyboard', 'The write end', 'Standard error'], 'Descriptor 0 now refers to the pipe\'s read end.'),
  mc('A process opens a FIFO for reading and nobody has it open for writing. What happens (blocking mode)?', ['open() waits for a writer', 'open() fails at once', 'read() returns random data', 'The FIFO becomes a normal file'], 'A FIFO open blocks until the other side opens.'),
  mc('Which gives you whole messages with priorities rather than a byte stream?', ['A POSIX message queue', 'A pipe', 'A FIFO', 'A symlink'], 'mq_receive returns one whole message, highest priority first.'),
  blank('Fill the blank so the child writes its output into the pipe.', 'dup2(fd[____], STDOUT_FILENO);', ['1', '0', '2', '-1'], 'fd[1] is the write end.'),
  order('Order the parent-reads-child setup.', ['pipe(fd)', 'fork()', 'close the unused ends', 'child writes, parent reads'], 'The pipe must exist before fork so both get the descriptors.'),
  mc('Two writers each send 100 bytes in one write to the same pipe. What is guaranteed on Linux?', ['Each 100-byte block stays together', 'Writer 1 always goes first', 'The bytes may mix one by one', 'The second write fails'], 'Writes of at most PIPE_BUF bytes are atomic.'),
  mc('What does <code>popen("grep x", "w")</code> give you?', ['A stream you write to that feeds grep\'s input', 'A stream you read grep\'s output from', 'Two file descriptors', 'A named FIFO called grep'], 'Mode "w" connects to the command\'s standard input.'),
  bug('Tap the FALSE statement.', ['A pipe has a limited kernel buffer.', 'A pipe sends data in both directions at once.', 'fork() copies both pipe descriptors.', 'A FIFO has a path name.'], 1, 'A pipe is unidirectional.'),
]);

examBank('shm', [
  mc('<code>a</code> is MAP_PRIVATE and <code>b</code> is MAP_SHARED (both anonymous, both set to 1 before fork). The child sets both to 5. What does the parent print after wait?', ['1 5', '5 5', '1 1', '5 1'], 'Only the shared mapping carries the change back.', `
wait(NULL);
printf("%d %d\\n", *a, *b);`),
  mc('You <code>mmap</code> a new shm object without calling <code>ftruncate</code> and write to it. What happens?', ['The access fails, since the object has size 0', 'It works and grows the object', 'The write goes to a file in the current folder', 'The mapping becomes private'], 'A new object starts at size 0.'),
  mc('A file is mapped with MAP_SHARED and a byte is changed in memory. What follows?', ['The change is carried to the file', 'Only this process ever sees it', 'The file is truncated', 'Nothing until the program is restarted'], 'Shared file mappings write back.'),
  bug('Tap the faulty line of this setup for two unrelated programs.', ['fd = shm_open("/s", O_CREAT | O_RDWR, 0600);', 'ftruncate(fd, 4096);', 'p = mmap(NULL, 4096, PROT_READ | PROT_WRITE, MAP_PRIVATE, fd, 0);', '*p = 42;'], 2, 'It needs MAP_SHARED, or the reader never sees 42.'),
  blank('Fill the blank for memory with no file behind it.', 'mmap(NULL, n, PROT_READ, MAP_PRIVATE | ____, -1, 0);', ['MAP_ANONYMOUS', 'MAP_SHARED', 'O_CREAT', 'MAP_NOFILE'], 'MAP_ANONYMOUS uses fd -1 and offset 0.'),
  mc('Which two processes can share <code>MAP_SHARED | MAP_ANONYMOUS</code> memory?', ['A parent and the child it forks afterwards', 'Any two running programs', 'Two programs that use the same name', 'A child and a process started from another terminal'], 'With no name or file, only inheritance through fork shares it.'),
  order('Order the full life of a shared memory object.', ['shm_open', 'ftruncate', 'mmap', 'munmap', 'shm_unlink'], 'Create, size, map, then clean up.'),
  mc('Which two calls can a process use to get more memory from the kernel?', ['sbrk and mmap', 'malloc and free', 'shm_unlink and munmap', 'fork and exec'], 'malloc itself uses both underneath.'),
  mc('Two processes write the same shared integer many times with no synchronization. What is the risk?', ['A data race, just as with threads', 'None, since processes are isolated', 'A segmentation fault every time', 'The mapping turns private'], 'Shared memory removes the isolation for those bytes.'),
  mc('What is the point of mapping a large file instead of calling read() repeatedly?', ['File I/O becomes plain memory access', 'The file no longer needs disk space', 'The file is encrypted in memory', 'No kernel is involved at all'], 'A memory-mapped file is accessed with pointers.'),
]);

// ═══ Topic 7: Security & Crypto ═══
examBank('crypto-algo', [
  mc('A ransomware attack locks a hospital out of its records. No data is read or changed otherwise. Which goal is hit most directly?', ['Availability', 'Confidentiality', 'Integrity', 'Authentication of keys'], 'The system is not usable when needed.'),
  mc('Alice signs by encrypting with her private key, then encrypts the result with Bob\'s public key. What does Bob do first?', ['Decrypt with his private key', 'Decrypt with Alice\'s public key', 'Decrypt with his public key', 'Decrypt with Alice\'s private key'], 'Undo the layers in reverse: the outer one was Bob\'s public key.'),
  mc('Which property fails if an attacker can find <b>any two</b> messages with the same hash?', ['Strong collision resistance', 'One-way', 'Easy to compute', 'Weak collision resistance only'], 'Weak resistance is about matching one given message.'),
  mc('For 10 people to talk privately in pairs with only symmetric keys, one per pair, how many keys are needed?', ['45', '10', '20', '100'], '10 x 9 / 2 pairs, which is why key distribution is hard.'),
  mc('"HELLO" is shifted by 7, giving cipher text. Which further shift recovers it?', ['19', '7', '26', '12'], '7 + 19 = 26, a full circle.'),
  mc('Why is a public algorithm considered safer than a secret one?', ['Experts can test it, and only the key must stay secret', 'Attackers cannot read published work', 'It needs no key at all', 'It never leaves its window of validity'], 'A leaked key is replaced; a leaked secret algorithm ruins everything.'),
  mc('What does a longer key mainly protect against?', ['Brute-force guessing', 'A stolen key file', 'A rogue certificate', 'Denial of service'], 'Each extra bit doubles the search.'),
  mc('In RSA, what makes finding the private key hard?', ['Factoring the product of two huge primes', 'Reversing a SHA-256 hash', 'Guessing the shift of a Caesar cipher', 'The message length'], 'RSA rests on factoring n = pq.'),
  order('Order Bob sending a verified (not secret) message.', ['Bob encrypts with his private key', 'The message is sent', 'Alice decrypts with Bob\'s public key', 'Alice knows only Bob could have made it'], 'Anyone can decrypt it, so it is not secret.'),
  bug('Tap the FALSE statement.', ['AES is symmetric.', 'A hash uses no key.', 'The public key can decrypt what the public key encrypted.', 'ed25519 is based on elliptic curves.'], 2, 'What one key of a pair encrypts, only the other decrypts.'),
]);

examBank('crypto-apps', [
  mc('A system stores <code>salt, hash(password || salt)</code>. The salt is stolen too. What does salt still achieve?', ['One precomputed table no longer works for everyone', 'Passwords cannot be guessed at all', 'The hash becomes reversible only by root', 'Login needs no hash'], 'Each salt would need its own table.'),
  mc('A signed message arrives. The text was edited in transit. What does the verifier find?', ['The two hashes differ', 'The signature cannot be decrypted', 'The hashes match', 'The public key changes'], 'The signature still holds the hash of the original text.'),
  mc('What is encrypted when you sign a document?', ['The hash of the document, with your private key', 'The whole document, with your public key', 'The password, with the CA key', 'The hash, with the reader\'s private key'], 'Signing the short hash is fast and proves origin and integrity.'),
  mc('Your browser trusts a site\'s certificate. What did it use to check the CA\'s signature?', ['The CA\'s public key that came with the OS', 'The CA\'s private key', 'The site\'s private key', 'Your own SSH key'], 'The trusted CA keys ship with the system.'),
  mc('Why does HTTPS switch to a symmetric key after the start?', ['Public-key crypto is slow and bulky', 'Symmetric keys never need to be shared', 'Certificates expire after one message', 'HTTP requires it'], 'Public-key is only used to set up the shared key.'),
  mc('For SSH key login, which file content goes onto the server?', ['The public key, in authorized_keys', 'The private key, in authorized_keys', 'Both keys, in /etc/shadow', 'The passphrase, in ~/.ssh'], 'The private key never leaves your machine.'),
  order('Order getting and using a certificate.', ['The site gives the CA its public key', 'The CA signs a certificate', 'The site sends the certificate to your browser', 'Your browser checks the signature'], 'Then it can safely encrypt with the site\'s key.'),
  mc('Why is a birthday attack easier than matching one given document?', ['Any matching pair among many variants will do', 'The hash is shorter on birthdays', 'It needs the private key', 'Only MD5 can be attacked'], 'Many pairs give many chances.'),
  bug('Tap the FALSE statement.', ['Linux keeps password hashes in /etc/shadow.', 'The same salt should be reused for every user.', 'A digest changes if the file changes.', 'MD5 is considered insecure.'], 1, 'Each password needs its own random salt.'),
  mc('You download a file and its sha256 digest from the same untrusted page. What can a match prove?', ['Only that the file arrived undamaged, not who made it', 'That the author is genuine', 'That the file is encrypted', 'That no one could have replaced it'], 'An attacker can replace both. A signature is needed to prove origin.'),
]);
