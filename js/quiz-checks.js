// CMPT201 LAB — Harder quick checks, one per lesson step, in step order. Each applies the step instead of recalling it.

function hardChecks(lessonId, checks) {
  const lesson = CHAPTERS.flatMap(c => c.lessons).find(l => l.id === lessonId);
  if (!lesson) return;
  lesson.steps.filter(s => s.check).forEach((s, i) => { if (checks[i]) s.check = checks[i]; });
}

// ═══ Topic 1 ═══
hardChecks('tour', [
  mc('A program written in C prints to the screen. Which path does the request take?', ['Application → syscall interface → kernel → hardware', 'Application → hardware → kernel → screen', 'Application → compiler → hardware', 'Application → kernel → application → hardware'], 'Applications never reach hardware directly.'),
  mc('A program is on the SSD and its data is in RAM. Before the CPU can add two of those numbers, what must be true?', ['The instructions and data are fetched from memory', 'The CPU reads both straight from the SSD', 'The numbers are moved onto tape first', 'The compiler does the addition'], 'The CPU computes on what it fetches from memory.'),
  mc('Data is moved from L1 to RAM, then to an SSD. Which is a "commit"?', ['RAM to SSD', 'L1 to RAM', 'Both moves', 'Neither move'], 'Commit means temporary to permanent: memory to disk.'),
  mc('A 24-bit machine is byte-addressable. How much memory can it address?', ['16 MiB', '24 MiB', '4 GiB', '64 KiB'], '2<sup>24</sup> bytes = 16 MiB.'),
  mc('Which of these makes the kernel act, though no application asked for anything?', ['A network packet arrives', 'A variable is incremented', 'A loop finishes', 'A function returns'], 'Hardware events also trigger the kernel.'),
  mc('A script run with sudo tries to read kernel memory directly. What happens?', ['It is blocked: root still runs in user mode', 'It works: root runs in ring 0', 'It works only in C', 'The kernel switches that script to kernel mode for good'], 'Root has admin rights, not kernel mode.'),
  mc('Which survives a move from an x86 PC to an ARM board?', ['A Python script and POSIX C source code', 'A compiled C executable', 'Both executables and source', 'Neither'], 'Machine code targets one ISA; source can be recompiled or interpreted.'),
]);
hardChecks('sleep', [
  mc('You open the same text editor twice and never close it. How many programs and processes are involved?', ['1 program, 2 processes', '2 programs, 2 processes', '1 program, 1 process', '2 programs, 1 process'], 'One file on disk, two running copies.'),
  mc('A shell must run <code>ls</code> and then show its prompt again when ls finishes. Which three calls fit?', ['fork, exec, wait', 'exec, fork, wait', 'wait, fork, exec', 'fork, wait, sleep'], 'Clone, replace the child with ls, then wait.'),
  mc('<code>while (1) { sleep(5); }</code> is running. What is the process doing most of the time?', ['Suspended, using almost no CPU', 'Spinning on the CPU', 'Creating new processes', 'Terminated and waiting to be collected'], 'sleep suspends the process.'),
  mc('You need the system call, but <code>man write</code> shows a user command. What do you run?', ['man 2 write', 'man 1 write', 'man 3 write', 'man -write'], 'Section 2 holds system calls.'),
  mc('A man page says a function returns 0 and puts the result in <code>int *out</code>. Where do you look for the result?', ['In the variable whose address you passed', 'In the return value', 'In errno', 'In a global inside the library'], 'That is an output parameter.'),
  mc('What is passed to let <code>f(char ***x)</code> change a caller\'s <code>char **list</code>?', ['&list', 'list', '*list', '**list'], 'To change a variable, pass its address.'),
]);
hardChecks('forkexec', [
  mc('A parent sets <code>n = 1</code>, forks, and the child sets <code>n = 9</code>. How can the parent learn the 9?', ['Only through the OS, such as a pipe or signal both agree on', 'By reading n after the child exits', 'By calling fork again', 'It already sees 9'], 'Address spaces are separate.'),
  mc('<code>pid = fork();</code> succeeds. In which process is <code>pid &gt; 0</code> true, and what is the value?', ['The parent: the child\'s PID', 'The child: its own PID', 'The child: the parent\'s PID', 'Both: 1'], 'fork returns 0 in the child.'),
  mc('Three <code>fork()</code> calls run one after another. How many <b>new</b> processes were created?', ['7', '8', '3', '6'], '8 processes exist, one was the original.'),
  mc('After a successful <code>execv</code>, which of the old program\'s lines still run?', ['None of them', 'The ones after execv', 'The ones in the parent copy of the same process', 'Only printf lines'], 'The old program is discarded from that process.'),
  mc('Which call takes <code>"ls"</code> plus an array and finds it on PATH?', ['execvp', 'execv', 'execl', 'execle'], 'v for vector, p for PATH.'),
  mc('<code>execl("/bin/ls", "/bin/ls", NULL);</code> is followed by <code>perror("exec");</code>. When does perror run?', ['Only if exec failed', 'Always, after ls finishes', 'Never', 'Only in the parent'], 'exec returns only on failure.'),
]);
hardChecks('waiterrno', [
  mc('Which makes the parent continue even if the child is still running?', ['waitpid(pid, NULL, WNOHANG)', 'waitpid(pid, NULL, 0)', 'wait(NULL)', 'waitpid(-1, NULL, 0)'], 'WNOHANG does not block.'),
  mc('You pass <code>NULL</code> as <code>wstatus</code>. What do you give up?', ['Learning how the child ended', 'Waiting for the child', 'Freeing the zombie', 'Choosing which child'], 'The status is the output parameter.'),
  mc('A child is stopped by <code>kill(pid, SIGKILL)</code>. Which macro gives the useful number?', ['WTERMSIG', 'WEXITSTATUS', 'WIFEXITED', 'WNOHANG'], 'It was terminated by a signal.'),
  mc('Parent sleeps 60 s; child exits after 1 s; parent then waits. At second 30 the child is...', ['A zombie', 'An orphan', 'Still running', 'Fully removed'], 'Terminated but not yet waited on.'),
  mc('A parent crashes while its child runs, and the child later exits. Why does it not stay a zombie?', ['init adopts it and calls wait()', 'Orphans cannot terminate', 'The kernel never keeps child state', 'The shell kills it'], 'init reaps adopted children.'),
  mc('<code>open</code> returned -1 and you call <code>printf</code> before <code>perror</code>. What is the risk?', ['printf may change errno before perror reads it', 'perror reads the return value instead', 'errno is cleared by any printing, always', 'There is none: errno is read only'], 'errno holds the latest failure, so read it right away.'),
]);
hardChecks('signals', [
  mc('Why are signals called asynchronous?', ['They can arrive at any point, without the receiver asking', 'They are sent only after the receiver sleeps', 'The sender blocks until the handler ends', 'They are queued until read() is called'], 'The receiver does not ask for them.'),
  mc('Given <code>void (*fp)(int) = h;</code>, which calls h with 5?', ['fp(5);', '&fp(5);', 'h->fp(5);', 'fp = 5;'], 'Call a function pointer like a function.'),
  mc('You pass a non-NULL third argument to <code>sigaction</code>. What do you get?', ['The previous action for that signal', 'The signal number', 'A copy of your new handler', 'The PID of the sender'], '<code>oldact</code> gives back the old setting.'),
  mc('A program touches an invalid address. Which signal does it get?', ['SIGSEGV', 'SIGINT', 'SIGKILL', 'SIGCHLD'], 'Invalid memory reference.'),
  mc('A handler must print "bye". Which line is safe?', ['write(STDOUT_FILENO, "bye\\n", 4);', 'printf("bye\\n");', 'fprintf(stderr, "bye\\n");', 'puts("bye");'], 'write is async-signal-safe.'),
  mc('Why does the child sleep before signalling the parent?', ['So the parent can install its handler first', 'So the signal is not turned into SIGKILL', 'Because kill() needs one second', 'So the parent becomes a zombie'], 'A signal arriving before the handler gets the default action.'),
]);

// ═══ Topic 2 ═══
hardChecks('scheduling', [
  mc('The quantum is 1 ms and a context switch costs 1 ms. Roughly what share of CPU time is useful work?', ['50%', '100%', '90%', '10%'], 'Each 1 ms of work pays 1 ms of switching.'),
  mc('A job on the CPU calls read() on a slow disk. Where does it go next?', ['The I/O queue, then the ready queue', 'Straight back to the ready queue', 'Done', 'It stays on the CPU until data arrives'], 'It waits for I/O, then becomes ready.'),
  mc('A job arrives at 0, first runs at 4 and finishes at 12 without being interrupted. What are its waiting and turnaround times?', ['4 and 12', '8 and 12', '4 and 8', '12 and 4'], 'Waited 4 in ready; finished 12 after submission.'),
  mc('Jobs arrive at 0 in order with run times 10, 1, 1. What is the average waiting time under FCFS?', ['7', '4', '1', '12'], 'Waits 0, 10, 11 = 21 / 3.'),
  mc('P1 (10 ms) starts at 0. P2 (3 ms) arrives at 2. Under SRTF, when does P2 finish?', ['5', '13', '3', '10'], 'P1 has 8 left, P2 has 3, so P2 preempts at 2.'),
  mc('Two 6 ms jobs, quantum 2, both at time 0. When does the first one finish?', ['10', '6', '12', '8'], 'Slices alternate: P1 0-2, P2 2-4, P1 4-6, P2 6-8, P1 8-10.'),
  mc('A hard real-time task keeps being given high priority and a logging task never runs. What is the logger suffering?', ['Starvation', 'Deadlock', 'Thrashing', 'A race condition'], 'It never gets scheduled.'),
  mc('In MLFQ, a CPU-bound job uses its whole 8 ms quantum in Q0. What happens?', ['It is demoted to Q1', 'It is promoted', 'It stays in Q0 at the front', 'It is terminated'], 'Long runners lose priority.'),
  mc('Process A has nice -5 and B has nice 5. Which has the higher priority?', ['A', 'B', 'They are equal', 'Whichever started first'], 'Lower nice, higher priority.'),
  mc('Under CFS, an editor mostly waits for keys while a compiler computes. Which tends to run first when both are ready?', ['The editor, with less virtual run time', 'The compiler, since it has run longer', 'Whichever has the larger PID', 'Neither until a quantum of 100 ms ends'], 'CFS picks the smallest virtual run time.'),
]);
hardChecks('memmgmt', [
  mc('<code>static int n;</code> and <code>static int m = 4;</code> live in...', ['BSS and data', 'Data and BSS', 'Stack and stack', 'Heap and data'], 'Uninitialized goes to BSS, initialized to data.'),
  mc('A program does 10,000 small mallocs. Why is that cheaper than 10,000 sbrk calls?', ['malloc gets big chunks and serves most requests in user space', 'sbrk can be called only once', 'malloc never uses the kernel', 'sbrk copies the whole heap each time'], 'System calls have overhead.'),
  mc('Why does the allocator track free blocks and not used ones?', ['free() hands the used block back, so only free space must be searched', 'Used blocks have no addresses', 'The kernel tracks used blocks for it', 'Used blocks cannot hold headers'], 'Allocation searches free space.'),
  mc('With 16-byte headers, how many bytes does <code>malloc(48)</code> take from a free block?', ['64', '48', '56', '32'], '48 + 16.'),
  mc('<code>free(p)</code> inserts at the head. After <code>free(a)</code> then <code>free(b)</code>, which block does first fit examine first?', ['b', 'a', 'The largest of the two', 'The lowest address'], 'The latest insert is at the head.'),
  mc('Neighbouring free blocks of 60 and 70 bytes exist. A request needs 100. What makes it succeed?', ['Coalescing them into one block', 'Using both blocks for one request as they are', 'Calling free twice', 'Best fit'], 'One request needs one block.'),
  mc('Free blocks of 80, 200 and 60 bytes, in that order. For a 50-byte request, what do first fit and best fit pick?', ['First: 80. Best: 60', 'First: 60. Best: 80', 'First: 80. Best: 200', 'Both pick 60'], 'First fit takes the first big-enough block; best fit the smallest.'),
]);
hardChecks('virtmem', [
  mc('With fixed memory regions, a stray pointer in program A can...', ['Reach and damage program B\'s memory', 'Only crash A', 'Only change the swap space', 'Never leave A\'s region'], 'That is why isolation was needed.'),
  mc('A loop adds up <code>a[i]</code> into <code>sum</code>. Which shows temporal locality?', ['Using sum again on every pass', 'Reading a[i+1] after a[i]', 'Allocating a once', 'Never reusing anything'], 'The same data is used again soon.'),
  mc('Two processes both use virtual address 0x4000. What is true?', ['They can map to different physical frames', 'They must share the same bytes', 'One of them will crash', 'The address is physical'], 'Each has its own address space.'),
  mc('Physical memory is full but a new program starts. What lets it run?', ['Pages not used recently are swapped to disk', 'Its page table is made smaller than one entry', 'It runs without virtual memory', 'The CPU cache is used as RAM'], 'Swap space frees frames.'),
  mc('Pages are 256 bytes. Address 0x1A3C is on which page, at what offset?', ['Page 0x1A, offset 0x3C', 'Page 0x1, offset 0xA3C', 'Page 0x3C, offset 0x1A', 'Page 0x1A3, offset 0xC'], '256 = 2<sup>8</sup>, so the low 8 bits (two hex digits) are the offset.'),
  mc('Pages are 16 bytes and page 01 maps to frame 11. What is the physical address for virtual 010110?', ['110110', '010110', '011011', '110101'], 'Offset 0110 stays; page 01 becomes 11.'),
  mc('Doubling the page size on a 32-bit machine does what to the number of pages?', ['Halves it', 'Doubles it', 'Leaves it the same', 'Squares it'], 'One more offset bit means one fewer page bit.'),
  mc('A 5000-byte request is served with 4 KiB pages. Which fragmentation results?', ['Internal, in the second page', 'External, between the pages', 'None', 'Internal, in the first page only'], 'The second page is mostly unused.'),
  mc('A page is accessed, is not in memory, and no frame is free. In order, what happens?', ['Page fault, evict a page, load the new one', 'Evict a page, then the access, then a fault', 'The process is killed', 'The page table grows'], 'Demand paging with swapping.'),
  mc('Accesses 1, 2, 3 then 1, with 3 frames, then 4. Whom does FIFO evict?', ['1', '2', '3', '4'], 'FIFO ignores the recent use of 1.'),
  mc('A program touches one byte in each of far more pages than there are frames, over and over. What results?', ['Thrashing', 'Starvation', 'Coalescing', 'A deadlock'], 'It keeps swapping pages in and out.'),
]);

// ═══ Topic 3 ═══
hardChecks('threads', [
  mc('<code>main</code> starts 2 threads with pthread_create. How many threads does the process have?', ['3', '2', '1', '4'], 'The main thread counts.'),
  mc('Thread A stores the address of its local variable in a global. Can thread B read through it while A is still in that function?', ['Yes: they share one address space', 'No: each stack is private to its thread', 'Only after fork()', 'Only with errno'], 'Stacks are per thread but still addressable.'),
  mc('A thread function needs two ints. What do you pass?', ['The address of a struct holding both', 'Two extra arguments to pthread_create', 'Both ints in the attribute argument', 'A global errno'], 'The start function takes one void *.'),
  mc('<code>main</code> returns without joining a thread that is still working. How do you let it finish first?', ['pthread_join', 'pthread_detach', 'pthread_self', 'sleep(0)'], 'join waits for it.'),
  mc('counter is 10. Two threads each do one unlocked <code>counter--</code>. Which result shows a lost update?', ['9', '8', '10', '7'], 'Both read 10 and both wrote 9.'),
  mc('Two threads write different globals and only main reads them, after joining both. Is the output deterministic?', ['Yes: there is no race', 'No: scheduling order varies', 'No: globals are always racy', 'Only on one core'], 'Order varies, but no shared access collides.'),
]);
hardChecks('mutex', [
  mc('Why is testing a threaded program once not enough?', ['Another interleaving may fail', 'Compilers change the code each run', 'Mutexes expire', 'Threads only run on the second try'], 'We must reason about every interleaving.'),
  mc('T1 holds m. T2 calls <code>pthread_mutex_lock(&m)</code>. What happens to T2?', ['It blocks until m is available', 'It gets an error and goes on', 'It takes the lock from T1', 'It spins for one quantum, then returns'], 'lock blocks.'),
  mc('Locking inside the loop, not around it, gives what benefit?', ['Both threads can make progress in turns', 'No lock calls are needed', 'The result becomes larger', 'The threads cannot be preempted'], 'Smaller critical sections allow more parallel work.'),
  mc('A solution lets one thread wait forever while others keep entering. Which requirement fails?', ['Bounded waiting', 'Mutual exclusion', 'Atomicity', 'Reentrancy'], 'Waiting must be finite.'),
  mc('A thread would rather do other work than wait for a busy lock. What should it call?', ['pthread_mutex_trylock', 'pthread_mutex_lock', 'pthread_mutex_unlock', 'pthread_join'], 'trylock returns at once.'),
  mc('A function uses only locals and its arguments. A signal handler calls it while main is inside it. Is that fine?', ['Yes: it is reentrant', 'No: it needs a mutex first', 'No: handlers cannot call functions', 'Only with a global buffer'], 'No shared state.'),
  mc('Threads can have locks taken away by force. Which deadlock condition is gone?', ['No preemption', 'Hold and wait', 'Mutual exclusion', 'Circular wait'], 'Deadlock needs locks to be released only voluntarily.'),
  mc('Three threads each need locks A, B and C. What rule prevents deadlock?', ['All take A, then B, then C', 'Each starts from a different lock', 'Release locks in random order', 'Take C only with trylock and keep A and B'], 'One global order stops cycles.'),
  mc('CPU use is 100% but neither thread ever gets both locks. What is this?', ['Livelock', 'Deadlock', 'Starvation of the CPU', 'A zombie'], 'Active, with no progress.'),
]);
hardChecks('patterns', [
  mc('A consumer loops on lock, check, unlock while nothing arrives. What is the cost?', ['It burns CPU for nothing', 'It loses data', 'It deadlocks', 'It leaks memory'], 'Busy waiting.'),
  mc('What are the mutex and the condition variable each for?', ['The mutex guards data; the condition says when to check it', 'The condition guards data; the mutex wakes threads', 'Both only count items', 'The mutex sleeps; the condition locks'], 'They work together.'),
  mc('While a consumer sleeps inside <code>pthread_cond_wait</code>, can the producer lock the mutex?', ['Yes: wait released it', 'No: the consumer still holds it', 'Only after broadcast', 'Only if it uses trylock'], 'wait unlocks, then re-locks on wake.'),
  mc('Waiters each wait for a <b>different</b> condition on one variable. A change happens. What should you call?', ['pthread_cond_broadcast', 'pthread_cond_signal', 'pthread_cond_wait', 'sem_wait'], 'signal might wake the wrong one.'),
  mc('A woken consumer finds <code>avail == 0</code> again. With the correct code, what does it do?', ['Waits again', 'Consumes anyway', 'Exits with an error', 'Signals itself'], 'The while loop rechecks.'),
  mc('A semaphore initialised to 3: after 3 waits and 1 post, what is its count?', ['1', '0', '3', '4'], '3 - 3 + 1.'),
  mc('To print "pong ping pong ping", with pong first, what changes?', ['Initialise sem_pong to 1 and sem_ping to 0', 'Initialise both to 1', 'Swap the printf lines only inside ping', 'Initialise both to 0'], 'Whoever has the 1 goes first.'),
  mc('2 readers hold a read-write lock; a third reader asks. What happens?', ['It is let in', 'It blocks until both leave', 'It takes the write lock', 'The first two are stopped'], 'Readers share.'),
  mc('4 philosophers, 4 forks, everyone holds one fork and waits for the next. Which condition is the ring of waiting?', ['Circular wait', 'Hold and wait only', 'Mutual exclusion', 'No preemption'], 'Each waits for the next in a circle.'),
  mc('Which fix can still starve a philosopher or livelock?', ['trylock and release on failure', 'One big lock held correctly', 'One philosopher reversing the order', 'Numbering forks and taking the lower first'], 'They may keep retrying in step.'),
  mc('SIZE is 8 and <code>in</code> is 7. After one more item, what is <code>in</code>?', ['0', '8', '1', '7'], '(7 + 1) % 8.'),
]);

// ═══ Topic 4 ═══
hardChecks('fileio', [
  mc('You read 10 bytes, then write 5, on one descriptor of a long file. Where is the offset?', ['15', '5', '10', '0'], 'read and write move the same pointer.'),
  mc('Which flags add to a log, creating it if needed?', ['O_WRONLY | O_CREAT | O_APPEND', 'O_RDONLY | O_APPEND', 'O_WRONLY | O_TRUNC', 'O_CREAT only'], 'Write access, create, append.'),
  mc('A 10-byte file: after reading 10 bytes, what does one more read return?', ['0', '-1', '10', '1'], 'At end of file read returns 0.'),
  mc('<code>lseek(fd, -3, SEEK_END)</code> on <code>ABCDEFG</code>, then read 1 byte. Which?', ['E', 'D', 'F', 'G'], 'End is 7, minus 3 is offset 4.'),
  mc('A process opens the same file twice and reads 4 bytes from the first fd. Where is the second fd?', ['Still at 0', 'At 4', 'At the end', 'It is closed'], 'Separate opens, separate offsets.'),
  mc('A server must not stall when no data is there. What do you set?', ['O_NONBLOCK', 'O_SYNC', 'O_TRUNC', 'O_APPEND'], 'The call returns at once.'),
  mc('Which of these takes a <code>FILE *</code>?', ['fprintf', 'write', 'lseek', 'fsync'], 'stdio works with streams.'),
  mc('A program prints with fprintf then sleeps for a minute. <code>cat</code> shows an empty file. Why?', ['The text is still in the stdio buffer', 'fprintf failed', 'The disk is full', 'sleep deletes buffers'], 'It has not called write yet.'),
  mc('After write() returns, the power fails. What could have prevented loss?', ['fsync', 'fflush', 'setbuf with NULL', 'close on the stream only'], 'The data was in the kernel buffer.'),
]);
hardChecks('filesys', [
  mc('Which shows memory use through ordinary open and read?', ['/proc/meminfo', '/dev/null', '/etc/shadow', '/dev/zero'], '/proc exposes system information.'),
  mc('A program is run as <code>./a.out 2&gt; err.txt</code>. Which descriptor goes to the file?', ['2', '1', '0', '3'], '2 is standard error.'),
  mc('You want to throw away all output of a command. Where do you send it?', ['/dev/null', '/dev/zero', '/dev/random', '/sys'], 'It discards everything.'),
  mc('Can one disk have both EXT4 and FAT32?', ['Yes, on different partitions', 'No, one type per disk', 'Only if one is swap', 'Only on Windows'], 'Each partition has its own file system.'),
  mc('You rename a file within the same directory. What stays the same?', ['The i-node number', 'The directory entry\'s name', 'Nothing', 'The path'], 'Only the name mapping changes.'),
  mc('A file has link count 3. You rm two of its names. What is left?', ['The data, reachable by the third name', 'Nothing', 'Three empty files', 'A dangling link'], 'Data goes when the count reaches 0.'),
  mc('<code>ln -s /a/data link</code>, then <code>data</code> is moved to <code>/b/data</code>. What is <code>link</code> now?', ['Dangling', 'Pointing at /b/data', 'A copy of the data', 'A hard link'], 'It stores the old path.'),
  mc('Anyone can create files in <code>/tmp</code>, but you cannot delete another user\'s. Which bit does that?', ['Sticky bit', 'setuid', 'setgid', 'Execute bit'], 'The sticky bit protects files in shared directories.'),
  mc('Why can <code>read()</code> work the same on EXT4 files and on /proc?', ['Both implement the VFS interface', 'Both are stored on disk', '/proc is a copy of EXT4', 'The compiler converts the call'], 'The kernel calls each file system\'s functions.'),
]);

// ═══ Topic 5 ═══
hardChecks('sockets', [
  mc('A web page request is wrapped layer by layer. Which wrapping happens right after the transport layer?', ['IP', 'Application', 'Physical', 'Link'], 'Order going down: application, transport, IP, link, physical.'),
  mc('A packet reaches the right machine but the wrong program. Which layer\'s information was wrong?', ['Transport (port)', 'IP (address)', 'Link (MAC)', 'Physical (signal)'], 'Ports pick the application.'),
  mc('Which call creates a local, connection-oriented socket?', ['socket(AF_UNIX, SOCK_STREAM, 0)', 'socket(AF_INET, SOCK_DGRAM, 0)', 'socket(SOCK_STREAM, AF_UNIX, 0)', 'bind(AF_UNIX, 0, 0)'], 'Domain, then type.'),
  mc('A client calls connect before the server has called listen. What happens?', ['connect fails', 'It waits and the server accepts later automatically', 'The client becomes the server', 'accept returns on the client'], 'Nothing is listening yet.'),
  mc('Why does a UDP server not need accept()?', ['There are no connections to accept', 'accept happens inside bind', 'UDP clients call accept', 'UDP is slower'], 'Each datagram stands alone.'),
  mc('Your AF_UNIX server crashed and left its socket file. What must the next run do?', ['remove() the path before bind', 'Call listen twice', 'Use a new address family', 'Nothing: bind replaces it'], 'bind fails if the path exists.'),
]);
hardChecks('afinet', [
  mc('What is the difference in address size between AF_INET and AF_INET6?', ['4 bytes against 16', '4 bytes against 6', '2 bytes against 4', '8 bytes against 16'], 'IPv4 is 4 bytes, IPv6 16.'),
  mc('You have the string "10.0.0.5" and need it in <code>sin_addr</code>. Which call?', ['inet_pton', 'inet_ntop', 'htonl', 'getnameinfo'], 'Presentation to binary.'),
  mc('A server must be reachable only by programs on the same machine. What does it bind to?', ['INADDR_LOOPBACK', 'INADDR_ANY', 'Any public IP', 'Port 22'], 'Loopback never reaches the network.'),
  mc('A client never calls bind. Which port does it use?', ['An unused one picked for it', 'Port 0 always', 'The server\'s port', 'Port 80'], 'The system picks one.'),
  mc('The bytes of 0x0102 in memory on a little-endian host are...', ['02 01', '01 02', '10 20', '20 10'], 'The small end comes first.'),
  mc('You receive a 16-bit length from the network. Which call do you apply?', ['ntohs', 'htonl', 'ntohl', 'inet_ntop'], 'Network to host, short.'),
  mc('Which line is wrong for a server\'s address?', ['addr.sin_port = 8000;', 'addr.sin_family = AF_INET;', 'addr.sin_addr.s_addr = htonl(INADDR_ANY);', 'memset(&addr, 0, sizeof(addr));'], 'The port needs htons.'),
  mc('You want to look at incoming data and still read it again later. Which flag?', ['MSG_PEEK', 'MSG_DONTWAIT', 'O_APPEND', 'WNOHANG'], 'PEEK leaves it there.'),
]);
hardChecks('multiclient', [
  mc('Client A connects and stays silent; the server is blocked reading it. Client B connects. What does B experience?', ['It waits, unserved', 'It is served at once', 'It replaces A', 'The server forks for it'], 'One thread, blocked on A.'),
  mc('Why does a thread per connection fix the silent-client problem?', ['Only that client\'s thread blocks', 'Threads never block', 'The kernel stops silent clients', 'accept returns faster'], 'Other threads carry on.'),
  mc('With non-blocking sockets and no data anywhere, what does the loop do?', ['Spins, wasting CPU', 'Sleeps until data arrives', 'Exits', 'Blocks in accept'], 'Busy waiting.'),
  mc('Which is I/O multiplexing?', ['One call waits on many descriptors', 'One thread per descriptor', 'Retrying read in a loop', 'Sending one message to many clients'], 'select, poll and epoll.'),
  mc('A client disconnects. Which epoll call lets you stop watching it?', ['epoll_ctl', 'epoll_wait', 'epoll_create', 'listen'], 'ctl adds, modifies or removes.'),
  mc('Memory is tight and there are thousands of clients. Which is the best trade?', ['epoll, accepting more complex code', 'A thread per client, for simple code', 'A process per client', 'Blocking reads in turn'], 'epoll avoids per-client threads.'),
]);

// ═══ Topic 6 ═══
hardChecks('pipes', [
  mc('Two programs started by different users need to pass bytes. Which facility cannot do it?', ['An unnamed pipe', 'A FIFO', 'A message queue', 'A UNIX domain socket'], 'A pipe needs a common ancestor.'),
  mc('For the parent to send and the child to receive, which ends are used?', ['Parent writes fd[1], child reads fd[0]', 'Parent writes fd[0], child reads fd[1]', 'Both use fd[1]', 'Both use fd[0]'], '0 reads, 1 writes.'),
  mc('Parent reads from child. Which end must the parent close?', ['fd[1]', 'fd[0]', 'Both', 'Neither'], 'Close the end you do not use.'),
  mc('Two processes each write 6000 bytes at once. What may the reader see on Linux?', ['The two messages mixed', 'Always one whole, then the other', 'Only the first message', 'An error'], 'Above PIPE_BUF (4096) writes may interleave.'),
  mc('A reader waits although the writer has exited. What is the likely cause?', ['Some process still holds a write end open', 'The buffer is too small', 'The read end was closed', 'PIPE_BUF was exceeded'], 'EOF needs all write ends closed.'),
  mc('How do you make <code>printf</code> output go into a pipe?', ['dup2(fd[1], STDOUT_FILENO)', 'dup2(STDOUT_FILENO, fd[1])', 'dup2(fd[0], STDOUT_FILENO)', 'close(fd[1])'], 'newfd becomes a copy of oldfd.'),
  mc('Which call makes the channel that two unrelated programs can find by path?', ['mkfifo', 'pipe', 'dup2', 'fork'], 'A FIFO has a name.'),
  mc('Queue holds x (priority 2), then y (priority 7). What does the first mq_receive give?', ['All of y', 'All of x', 'The first byte of x', 'x then y together'], 'Highest priority, whole message.'),
]);
hardChecks('shm', [
  mc('A file is mapped. How do you now change its 5th byte?', ['p[4] = value;', 'write(fd, value, 5);', 'lseek(p, 4, SEEK_SET);', 'read(fd, p, 5);'], 'File I/O became memory access.'),
  mc('Which mmap needs <code>fd = -1</code>?', ['An anonymous one', 'A file mapping', 'Any shared mapping', 'A private file mapping'], 'No file behind it.'),
  mc('A child changes a MAP_PRIVATE region. What does the parent see?', ['The old value', 'The new value', 'Garbage', 'A crash'], 'Private changes are not shared.'),
  mc('Many processes must edit a file and keep the result. Which mapping?', ['Shared file mapping', 'Private file mapping', 'Shared anonymous', 'Private anonymous'], 'Shared and file-backed.'),
  mc('You mmap with MAP_SHARED | MAP_ANONYMOUS <b>after</b> fork, in both processes. Do they share it?', ['No: each made its own region', 'Yes: the flags are enough', 'Yes, until exit', 'Only the child can read it'], 'Map before forking so the child inherits it.'),
  mc('Right after <code>shm_open</code> creates an object, how big is it?', ['0 bytes', '4096 bytes', '1 byte', 'The size you pass to mmap'], 'ftruncate sets the size.'),
  mc('The reader of /myshm uses <code>O_CREAT</code> but runs first. What does it map?', ['A new empty object with no value yet', 'The writer\'s later value, after waiting', 'The writer\'s stack', 'A file in the current folder'], 'Nothing was written yet; synchronization is up to you.'),
  mc('Only <code>munmap</code> is called by everyone. What is left?', ['The object in /dev/shm', 'Nothing', 'A zombie process', 'The mappings'], 'shm_unlink removes the object.'),
]);

// ═══ Topic 7 ═══
hardChecks('crypto-algo', [
  mc('An attacker changes a grade in the database but reads nothing else. Which goal broke?', ['Integrity', 'Confidentiality', 'Availability', 'None'], 'Unauthorized change.'),
  mc('A team keeps its home-made cipher secret instead of using a public one. What is the main problem?', ['Once it leaks, the whole scheme is useless', 'It cannot use a key', 'It is too slow to run', 'It cannot encrypt letters'], 'Only keys should be secret.'),
  mc('A 1995 weakness in an algorithm led to a new version. What does its window of validity mean?', ['How long it can be trusted', 'How long a message takes to encrypt', 'How long the key is', 'The year it was published'], 'Until someone finds a way to break it.'),
  mc('With <code>h(m) = (m * m) % 4321</code>, why is it weak?', ['Collisions are easy to find', 'It is slow to compute', 'It needs a private key', 'Its output grows with the message'], 'For example m and -m mod 4321 collide.'),
  mc('Given a file, an attacker cannot find another file with its hash, but can build two matching files. What holds?', ['Weak resistance only', 'Strong resistance only', 'Both', 'Neither'], 'Strong resistance covers any pair.'),
  mc('Alice and Bob share one AES key. A message decrypts correctly for Bob. Who could have made it?', ['Anyone who has the key, including Bob', 'Only Alice', 'Only a CA', 'Anyone at all'], 'A shared key does not identify which holder.'),
  mc('A server publishes its public key on a poster. What can a stranger now do?', ['Send it secrets and check its signatures', 'Read secrets sent to it', 'Sign as the server', 'Recover the private key easily'], 'Public key: encrypt and verify.'),
  mc('With RSA, c = m<sup>e</sup> mod n. What recovers m?', ['c<sup>d</sup> mod n', 'c<sup>e</sup> mod n', 'c / e', 'm<sup>d</sup> mod n'], 'd is the private exponent.'),
  mc('Alice wants Bob to be sure it is her, and does not care who else reads it. What does she use?', ['Her private key', 'Bob\'s public key', 'Bob\'s private key', 'Her public key'], 'Only she has her private key.'),
]);
hardChecks('crypto-apps', [
  mc('At login, what does the system compare?', ['The hash of what you typed with the stored hash', 'The typed password with the stored password', 'The decrypted hash with the typed password', 'Two public keys'], 'Plain text is never stored.'),
  mc('Two users pick "hello". With salts, an attacker sees...', ['Two different hashes', 'The same hash twice', 'The password', 'No salts at all'], 'Each salt changes the hash.'),
  mc('One letter of a 1 GB download is wrong. What does its SHA-256 digest do?', ['Comes out completely different', 'Differs in one character', 'Stays the same', 'Gets shorter'], 'Any change gives a new digest.'),
  mc('Anyone can read a signed announcement. What does the signature give?', ['Proof of sender and that it is unaltered', 'Secrecy', 'Availability', 'Compression'], 'Signing is not hiding.'),
  mc('A rogue site hands you its own key and says it is Instagram. What stops it?', ['It has no CA-signed certificate for that name', 'Its key is too short', 'HTTP blocks it', 'The key cannot encrypt'], 'The certificate binds key to name.'),
  mc('Your OS has been tampered with. Can you still trust certificate checks?', ['No: the root of trust is gone', 'Yes: CAs are online', 'Yes: SHA-256 protects them', 'Only for HTTP'], 'Every link depends on the OS.'),
  mc('You add your key to a server. Which file did you put where?', ['The .pub file into authorized_keys', 'The private key into authorized_keys', 'Both into ~/.ssh on the server', 'The passphrase into /etc/shadow'], 'Only the public key leaves your machine.'),
  mc('Why must the attacker prepare the harmless and harmful contracts <b>before</b> the signing?', ['The signature will be over a hash both must share', 'The private key changes daily', 'Hashes expire', 'The customer chooses the algorithm after'], 'The collision is what lets the signature move.'),
]);
