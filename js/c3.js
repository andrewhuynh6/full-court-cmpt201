// CMPT201 LAB — Topic 3: Threads & Synchronization (slides 07 Threads, 08.1 Mutex, 08.2 Patterns)

// ═══ Slides 07: Threads ═══
defLesson('t3', {
  id: 'threads', deck: '07 Threads', title: 'Threads (pthreads) & Data Races',
  analogy: `A process is a house.<br>Threads are the people living in it.<br><strong>Shared:</strong> the kitchen, fridge and living room (memory).<br><strong>Private:</strong> each has their own bedroom (stack).<br>Sharing makes teamwork easy.<br>Fights over the last slice of pizza too.`,
  goals: ['Compare threads and processes: what is shared and what is private', 'Create, join and detach pthreads and pass arguments and return values', 'Explain why counter++ causes a data race'],
  recap: ['A thread is a lighter-weight process; every process has at least a main thread (main()).', 'Threads share text, data, BSS and heap; each has its own stack, registers, program counter and errno.', '<code>pthread_create()</code> starts a thread; <code>pthread_join()</code> waits and collects the return value; <code>pthread_detach()</code> lets it run free.', 'Compile with <code>-pthread</code>. Use a struct to pass several arguments through the single <code>void *</code>.', '<code>counter++</code> is three steps (load, increment, store), so two threads can lose an update.', 'A data race is two threads accessing the same data at the same time, with at least one writing.'],
  steps: [
    step('What is a thread?',
      `<p>A <strong>thread</strong> is a <strong>unit of execution</strong>.</p><ul><li>Like a process, but <strong>lighter weight</strong>.</li><li>Sometimes called a "light-weight process".</li></ul><p><strong>Main thread</strong></p><ul><li>A process always has at least one thread.</li><li>It starts from <code>main()</code>.</li></ul><p><strong>This lecture asks:</strong></p><ul><li>What is a thread?</li><li>How can two threads share the same memory?</li><li>How do we start and use threads?</li></ul>`,
      'Threads let one program do several things at once without copying the whole process.',
      'Thinking main() is not a thread. It is the main thread.',
      mc('What is the thread that starts at <code>main()</code> called?', ['The main thread', 'The parent thread', 'The kernel thread', 'The detached thread'], 'Every process has at least a main thread, which runs main().')),
    step('Threads vs processes',
      `<p><strong>Processes</strong></p><ul><li>Each has a <strong>separate</strong> (virtual) address space.</li><li><code>fork()</code> makes a child with its <strong>own</strong> address space.</li></ul><p><strong>Threads share</strong> one address space:</p><ul><li>text, data, BSS and heap</li></ul><p><strong>Each thread gets its own:</strong></p><ul><li>stack</li><li>registers</li><li>program counter (so it can run a different function)</li><li><code>errno</code></li></ul><p><strong>Why use a thread?</strong></p><ul><li>Sharing data is easy.</li><li>Any thread can read or write a global variable.</li><li>Threads can pass pointers to each other.</li><li>Threads are <strong>faster to create</strong>.</li></ul><p><strong>Why use a process?</strong></p><ul><li><strong>Memory isolation</strong>: one cannot change another's memory.</li></ul>`,
      'Knowing what is shared tells you where races can happen.',
      'Believing threads have separate heaps. The heap is shared.',
      mc('Which of these does each thread get its own copy of?', ['Stack', 'Heap', 'Text (code)', 'Global variables'], 'Each thread has its own stack, registers, program counter and errno. The heap, text and globals are shared.')),
    step('Creating a thread with pthread_create()',
      `<p><strong>POSIX threads</strong> (pthreads) = the library / API for threads.</p>` + codeBlock(`pthread_t tid;       // type for thread IDs
// the thread function
void *func(void *arg) { return 0; }
pthread_create(&tid, NULL, func, arg);`) + `<ul><li><code>&amp;tid</code>: the new thread's ID is stored here.</li><li><code>NULL</code>: attributes (<code>pthread_attr_t</code>).</li><li><code>func</code>: a function pointer. It runs as the new thread.</li><li><code>arg</code>: a <code>void *</code> passed to <code>func</code>.</li></ul><p><strong>Good to know</strong></p><ul><li><code>void *</code> can be cast to any pointer.</li><li>Many arguments? Put them in a <strong>struct</strong>.</li><li>Compile with <code>-pthread</code>: <code>clang -pthread example.c</code></li></ul><p><strong><code>man pthreads</code></strong>, read these parts:</p><ul><li>What is shared and what is not</li><li>Return values and <code>errno</code></li><li>Thread IDs</li><li>Thread-safe functions</li></ul>`,
      'The same shape (start function + one pointer) is used in every threaded program.',
      'Forgetting <code>-pthread</code> when compiling.',
      mc('How do you pass several values to a new thread?', ['Put them in a struct and pass its address', 'Add more arguments to the start function', 'Call pthread_create several times', 'Pass them through errno'], 'The start function has one <code>void *</code> parameter, so a struct pointer carries many values.')),
    step('Exit, join, detach and self',
      `<p><strong><code>pthread_exit()</code></strong></p><ul><li>Ends the calling thread.</li><li>Happens by itself when the thread function returns.</li></ul><p><strong><code>pthread_join()</code></strong></p><ul><li>Waits until that thread ends.</li><li>Gets its return value through <code>void **retval</code>.</li></ul>` + codeBlock(`return (void *) 42;          // in the thread

void *ret = 0;               // in main
pthread_join(tid, &ret);     // wait, then read it
printf("%lu\\n", (uint64_t) ret);`) + `<p><strong><code>pthread_detach()</code></strong></p><ul><li>Lets the thread just run.</li><li>Use it when you need no return value.</li></ul><p><strong><code>pthread_self()</code></strong></p><ul><li>Returns the caller's thread ID (<code>pthread_t</code>).</li><li>Not unique across processes.</li><li>Use <code>gettid()</code> for a unique ID in the OS (define <code>_GNU_SOURCE</code> first).</li></ul>`,
      'Join is to threads what wait() is to processes.',
      'Expecting <code>pthread_create</code> to wait. It returns at once.',
      mc('Which call waits for a thread to finish and gets its return value?', ['pthread_join()', 'pthread_detach()', 'pthread_self()', 'pthread_exit()'], 'pthread_join blocks until the thread ends and hands back its return value.')),
    step('The data race: counter++ is three steps',
      `<p><code>counter++</code> looks like one step. It is really three:</p>` + codeBlock(`int tmp = counter;   // 1. load from memory
tmp++;               // 2. change the value
counter = tmp;       // 3. store back to memory`) + `<p>Start with <code>counter = 5</code>, two threads:</p><ul><li>Thread 1 loads 5.</li><li>Thread 2 loads 5.</li><li>Thread 1 stores 6.</li><li>Thread 2 stores 6.</li></ul><p>We wanted <strong>7</strong>, we got <strong>6</strong>. One update is lost.</p><p>If one thread finishes all three steps first, the answer is 7.</p>`,
      'This is the root of almost every concurrency bug in the course.',
      'Assuming <code>counter++</code> is atomic because it is one line of C.',
      mc('Two threads each run <code>counter++</code> once, starting from 5, with no lock. Which results are possible?', ['6 or 7', 'Only 7', 'Only 6', '5 or 8'], 'If both load 5 before either stores, both store 6. If they run one after the other, the result is 7.'), 'race'),
    step('Deterministic code, data races and race conditions',
      `<p><strong>Deterministic</strong></p><ul><li>Same output every run. Usually what we want.</li><li>Threads may run in a different order each time.</li><li>That alone does not change the output. A race does.</li></ul><p><strong>Data race</strong></p><ul><li>Threads may access the same data at the same time (at least one writes).</li><li>They "race" and overwrite each other.</li></ul><p><strong>Race condition</strong></p><ul><li>More general.</li><li>Being correct depends on timing or order.</li></ul><p>More detail: OSTEP book, chapters 26 and 27.</p>`,
      'The goal is code whose output does not depend on scheduling luck.',
      'Thinking different thread orderings are always a bug. They only matter when the output changes.',
      mc('Which statement describes a data race?', ['Two threads may access the same data at the same time', 'Two threads run on different cores at once', 'A thread finishes before the main thread does', 'Two threads each use a different stack region'], 'A data race happens when threads access shared data without protection and at least one writes.')),
  ],
  practice: [
    mc('Which of these is shared by all threads in a process?', ['The heap', 'The stack', 'The program counter', 'The registers'], 'Threads share text, data, BSS and the heap. Each has its own stack, registers and program counter.'),
    mc('Which function returns the ID of the calling thread?', ['pthread_self()', 'pthread_create()', 'pthread_join()', 'pthread_detach()'], 'pthread_self gives the caller\'s thread ID.'),
    mc('Why can <code>counter++</code> lose an update on two threads?', ['It is load, increment and store, which can interleave', 'The compiler removes the statement entirely', 'It always executes inside the kernel only', 'It must always use the heap for storage'], 'The three steps can interleave so both threads store the same value.'),
  ],
  hands: [
    bug('Tap the FALSE statement about threads.', ['A process always has at least one thread.', 'Threads in a process share the heap.', 'Each thread has its own stack.', 'pthread_create() waits until the new thread finishes.'], 3, '<code>pthread_create()</code> returns immediately. Use <code>pthread_join()</code> to wait.'),
    blank('Fill in the blank to collect the thread\'s return value.', 'pthread_join(tid, ____);', ['&ret', 'ret', '*ret', 'NULL'], 'The second argument is a <code>void **</code>, so pass the address of a <code>void *</code> variable.'),
    order('Put these lines in the order a thread-using program runs them.', ['pthread_t tid;', 'pthread_create(&tid, NULL, func, NULL);', 'pthread_join(tid, NULL);', 'printf("done\\n");'], 'Declare the ID, create the thread, wait for it, then continue.'),
  ],
  quiz: [
    mc('Which pair is correct?', ['fork() gives its own address space; threads share one', 'Threads get their own heap; processes share one', 'A process has no stack of its own; threads do', 'fork() shares the stack of parent and child'], 'A child process has a separate address space. Threads in one process share it, except for their stacks.'),
    mc('What does the start function of a pthread look like?', ['It takes a <code>void *</code> and returns a <code>void *</code>', 'It takes no arguments and returns an int', 'It takes a struct and returns void', 'It takes two ints and returns a pthread_t'], 'The thread function has the shape <code>void *func(void *arg)</code>.'),
    mc('When is <code>pthread_detach()</code> a good fit?', ['When you need no return value or waiting', "When you need the thread's return value", 'When you want main to wait for the thread', 'When the thread has to share its stack'], 'A detached thread just runs and cleans up by itself.'),
    mc('Two threads add 1 to a shared global 10 million times each, with no lock. What does main print?', ['A varying number below 20 million', 'Exactly 20 million on every single run', 'Exactly 10 million from the first thread', 'Always 0 because main prints first'], 'Lost updates mean the total is usually less than 20 million and varies between runs.'),
    mc('Which compiler option is needed for pthreads?', ['-pthread', '-thread', '-lpthreads', '-parallel'], 'Compile with <code>clang -pthread example.c</code>.'),
  ],
});

// ═══ Slides 08.1: Synchronization, mutexes, deadlock ═══
defLesson('t3', {
  id: 'mutex', deck: '08.1 Synchronization: Mutex', title: 'Mutexes, Critical Sections & Deadlock',
  analogy: `A mutex is the key to a single bathroom.<br>Only the thread with the key can go in.<br>Everyone else queues outside.<br>Two people each hold one key and wait for the other's: they wait forever.<br>That is <strong>deadlock</strong>.`,
  goals: ['Protect shared data with pthread mutexes', 'Explain critical sections, thread safety and reentrancy', 'State the four deadlock conditions and ways to prevent deadlock'],
  recap: ['A mutex gives mutual exclusion: <code>pthread_mutex_lock</code> then <code>pthread_mutex_unlock</code> around the critical section.', 'Lock order between waiting threads is not controllable, so behaviour is non-deterministic.', 'A good critical section solution has mutual exclusion, progress and bounded waiting.', 'Thread safe: no shared resources, or protected critical sections. Reentrant: can be re-entered while running (even by a signal handler on the same thread).', 'Deadlock needs hold and wait, circular wait, mutual exclusion and no preemption. Break one to prevent it.', 'Prevent with all-locks-together or one global lock order. Livelock: threads run but make no progress.'],
  steps: [
    step('Why synchronization is hard',
      `<p><strong>Synchronization</strong></p><ul><li>Coordinating how different threads run.</li><li>Done carefully, it avoids race cases that are hard to debug.</li></ul><p><strong>Why race cases are hard</strong></p><ul><li>They don't always happen. Some are very rare.</li><li>You must think about many threads at once.</li><li>Checking one path is not enough.</li></ul><p><strong>Tools we learn:</strong></p><ul><li><strong>locks (mutex)</strong>: this lesson</li><li><strong>condition variables</strong> and <strong>semaphores</strong>: next lesson</li></ul>`,
      'A rare interleaving can hide a bug for months.',
      'Testing once and assuming a threaded program works.',
      mc('Why are race cases hard to debug?', ['Timing decides the result, so they show up only sometimes', 'They always crash the program right away', 'They only happen on one particular CPU model', 'They can never be reproduced on purpose'], 'Different schedules give different results, so a bug can vanish when you look for it.')),
    step('The mutex API',
      `<p><code>counter++</code> looks like one step but is several. Another thread can cut in.</p><p>Fix: a <strong>lock</strong>, also called a <strong>mutex</strong> (<strong>MUT</strong>ual <strong>EX</strong>clusion).</p>` + codeBlock(`// 1. define
pthread_mutex_t m = PTHREAD_MUTEX_INITIALIZER;
pthread_mutex_lock(&m);      // 2. lock
/* critical section */
pthread_mutex_unlock(&m);    // 3. unlock`) + `<p><strong><code>pthread_mutex_lock(&amp;m)</code></strong> either:</p><ul><li>the lock is free: takes it and returns at once, or</li><li>it is taken: <strong>blocks</strong> until free, then takes it.</li></ul><p><strong>Mutual exclusion</strong></p><ul><li>Only <strong>one</strong> thread can hold a lock. All others wait.</li><li>We cannot control which thread gets it next.</li><li>So it is <strong>non-deterministic</strong>: it can behave differently each run.</li></ul><p>Java, Python and others have similar locks.</p>`,
      'These three calls are the whole mutex API for this course.',
      'Forgetting to unlock. Every other thread then blocks forever.',
      mc('What does <code>pthread_mutex_lock</code> do when the mutex is already held?', ['It blocks until the mutex is available', 'It fails with an error and continues', 'It forces the other thread to release', 'It copies the data'], 'The call waits until it can acquire the lock.'), 'mutex'),
    step('Protecting a shared counter',
      `<p>Put the critical section between lock and unlock:</p>` + codeBlock(`for (int i = 0; i < 10000000; i++) {
    pthread_mutex_lock(&mutex);
    cnt++;
    pthread_mutex_unlock(&mutex);
}`) + `<p><strong>Why not lock outside the loop?</strong></p><ul><li>Still correct.</li><li>But one thread runs the whole loop while the other waits.</li><li>No parallelism.</li></ul><p><strong>Check for errors</strong> (you should do this):</p>` + codeBlock(`int s = pthread_create(&t1, NULL, thread_func, NULL);
if (s != 0)
    perror("pthread_create");
if (pthread_join(t1, NULL) != 0)
    perror("pthread_join");`) + `<p><strong>Where can a data race be?</strong></p><ul><li>A shared global: <code>cnt++</code></li><li>Shared memory through a pointer: <code>pSharedBuffer[i] = 52;</code></li><li>In one function run by many threads.</li><li>In different places, e.g. one fills a buffer, one empties it. Use the <strong>same lock</strong> in both.</li></ul>`,
      'Hold a lock for as short a time as is still correct.',
      'Locking around the entire loop and losing all the parallel speedup.',
      mc('Why not simply lock the mutex outside the whole loop?', ['It would stop the threads running in parallel', 'It would no longer protect the counter at all', 'It would bring back the data race on cnt', 'It would make the code skip the unlock call'], 'It is correct but serializes the whole loop, so the other thread cannot make progress meanwhile.')),
    step('Critical sections and atomicity',
      `<p><strong>Critical section</strong></p><ul><li>Code that uses a shared variable (or any shared resource).</li><li>Only <strong>one thread at a time</strong> may run it.</li></ul><p><strong>Atomic</strong> = all or nothing.</p><ul><li>Many operations run as if they were one.</li><li>A mutex makes a section atomic.</li><li>Threads using the same lock cannot interfere.</li></ul><p><strong>Serialization</strong></p><ul><li>The lock lets one thread at a time through.</li><li>Threads take turns in an order we cannot control.</li></ul><p><strong>A good solution needs 3 things:</strong></p><ul><li><strong>Mutual exclusion</strong>: only one thread in the section.</li><li><strong>Progress</strong>: if it is empty and threads want in, one gets in.</li><li><strong>Bounded waiting</strong>: no thread waits forever.</li></ul>`,
      'Three requirements give a checklist for judging any lock design.',
      'Forgetting bounded waiting. A thread that waits forever is as bad as a race.',
      mc('Which is one of the three requirements of a critical section solution?', ['Bounded waiting', 'Maximum quantum', 'Zero context switches', 'Equal priorities'], 'A thread must only be blocked for a finite amount of time. The other two are mutual exclusion and progress.')),
    step('Multiple locks and non-blocking locks',
      `<p><strong>Many locks are fine</strong></p><ul><li>One lock per independent shared variable.</li><li>e.g. <code>data_samples_mutex</code>, <code>printer_mutex</code></li></ul><p><strong>Lock contention</strong> = threads fighting for the same lock.</p><ul><li>Less contention means better performance.</li></ul><p><strong>Don't want to block?</strong></p><ul><li><code>pthread_mutex_trylock()</code>: returns at once if it cannot lock.</li><li><code>pthread_mutex_timedlock()</code>: waits at most a set time.</li></ul>`,
      'Trylock is what lets us build deadlock-free algorithms later.',
      'Using one global lock for everything and serializing unrelated work.',
      mc('What does <code>pthread_mutex_trylock()</code> do if the lock is taken?', ['Returns at once instead of blocking', 'Waits forever until the lock is free', 'Steals the lock from the other thread', 'Kills the thread that holds the lock'], 'trylock is the non-blocking version of lock.')),
    step('Thread safe and reentrant',
      `<p><strong>Thread safe</strong>: many threads can run it safely. Either:</p><ul><li>it uses no shared resources, or</li><li>it protects its critical sections.</li></ul><p><strong>Reentrant</strong>: still correct if called again while already running on the <strong>same thread</strong>.</p><ul><li>e.g. <code>main()</code> is in it, a signal handler calls it too.</li></ul><p><strong>The swap() examples</strong></p><ul><li>Global <code>tmp</code>, no lock: not thread safe, not reentrant.</li><li>Global <code>tmp</code> with a mutex: thread safe, <strong>not</strong> reentrant (the handler blocks on the lock).</li><li>Local <code>tmp</code>: both.</li></ul><p><strong>Making a function reentrant</strong></p><ul><li>Shared buffer? Use a local one, a new heap one, or one the <strong>caller passes in</strong> (like <code>write()</code>).</li><li>Shared <code>int</code>? Use atomic access or an atomic update such as <code>cmpAndInc()</code>.</li><li>Or turn interrupts off for the critical section, then back on.</li></ul>`,
      'Signal handlers make reentrancy matter even in single-threaded programs.',
      'Thinking a mutex always makes a function reentrant. A handler that re-enters would deadlock on its own lock.',
      mc('A swap function uses a local variable <code>tmp</code> on the stack and nothing global. How safe is it?', ['Thread safe and reentrant', 'Thread safe but not reentrant', 'Reentrant but not thread safe', 'Neither'], 'Each call has its own stack variable, so it is safe for threads and for re-entry.')),
    step('Deadlock and its four conditions',
      `<p><strong>Deadlock</strong>: each thread holds one thing and waits for another's. All are stuck.</p><ul><li>Thread 1 locks A.</li><li>Thread 2 locks B.</li><li>Thread 2 tries A: blocks.</li><li>Thread 1 tries B: blocks.</li></ul><p><strong>4 conditions are necessary:</strong></p><ul><li><strong>Hold and wait</strong>: holding one, waiting for more.</li><li><strong>Circular wait</strong>: T0 waits for T1, T1 for T2, … back to T0.</li><li><strong>Mutual exclusion</strong>: a resource has one holder.</li><li><strong>No preemption</strong>: only the holder can release it.</li></ul><p>All four true? Deadlock is <strong>possible</strong>, not certain. It depends on timing.</p>`,
      'To prevent deadlock, break any one of the four conditions.',
      'Thinking all four conditions mean the program always deadlocks. Timing decides.',
      mc('Which is NOT one of the four necessary conditions for deadlock?', ['Starvation', 'Hold and wait', 'No preemption', 'Circular wait'], 'The four are hold and wait, circular wait, mutual exclusion and no preemption.'), 'deadlock'),
    step('Preventing deadlock',
      `<p>Break any one of the 4 conditions.</p><p><strong>Technique 1: grab all locks at once</strong></p><ul><li>One extra lock around the locking.</li><li>A thread gets all of them or none.</li><li>Breaks <strong>hold and wait</strong>.</li></ul>` + codeBlock(`pthread_mutex_lock(&another_lock);
pthread_mutex_lock(&mutex0);
pthread_mutex_lock(&mutex1);
pthread_mutex_unlock(&another_lock);`) + `<p><strong>Technique 2: same order everywhere</strong></p><ul><li>Every thread locks in the same global order.</li><li>Breaks <strong>circular wait</strong>.</li></ul>` + codeBlock(`// both threads
pthread_mutex_lock(&mutex0);
pthread_mutex_lock(&mutex1);
...
pthread_mutex_unlock(&mutex1);
pthread_mutex_unlock(&mutex0);`),
      'The same-order rule is the easiest one to apply and to explain.',
      'Locking in the order you happen to need things. Different orders in different threads set up a cycle.',
      mc('Thread 0 locks A then B. How should thread 1 lock to avoid deadlock?', ['A first, then B', 'B first, then A', 'Only B, never A', 'B twice in a row'], 'A consistent global order breaks circular wait.')),
    step('Livelock',
      `<p><strong>Livelock</strong>: threads keep running but make <strong>no progress</strong>.</p><p>Two threads, resources R0 and R1:</p><ul><li>Each takes its first one.</li><li>Each finds the second one taken.</li><li>Each frees the first and tries again. Forever.</li></ul><p><strong>Deadlock vs livelock</strong></p><ul><li>Neither makes progress.</li><li>Livelock: threads are <strong>still running</strong>.</li><li>Deadlock: threads are <strong>stuck</strong>, running nothing.</li></ul><p>More detail: OSTEP book, chapters 28 and 30 to 32.</p>`,
      'The trylock-and-back-off trick avoids deadlock but can create livelock.',
      'Calling a program deadlocked when its threads are busy looping.',
      mc('What separates livelock from deadlock?', ['Livelocked threads keep running, but stall', 'Livelock always needs three or more threads', 'Deadlock can only happen when using semaphores', 'Livelock fixes itself after a short while'], 'Both make no progress, but livelocked threads are still active; deadlocked threads are blocked.')),
  ],
  practice: [
    mc('Which pair of calls surrounds a critical section?', ['pthread_mutex_lock and unlock', 'pthread_create and pthread_join', 'sem_init and sem_post together', 'fork() and wait() together'], 'Lock before the critical section and unlock after it.'),
    mc('Which three requirements should a critical section solution meet?', ['Mutual exclusion, progress, bounded waiting', 'Speed, memory usage, and portability', 'Fairness, priority, and a time quantum', 'Lock, unlock, and wait operations'], 'These are the requirements the slides list.'),
    mc('Thread 1 locks A then B. Thread 2 locks B then A. What can happen?', ['A deadlock', 'A livelock only', 'A data race', 'Nothing, it is always safe'], 'Each can hold one lock while waiting for the other: hold and wait with a circular wait.'),
  ],
  hands: [
    bug('Tap the line that may leave the mutex locked forever.', ['pthread_mutex_lock(&m);', 'if (error) return;', 'cnt++;', 'pthread_mutex_unlock(&m);'], 1, 'Returning early skips the unlock, so every other thread blocks on the mutex.'),
    blank('Fill in the blank so both threads use the same lock order.', 'pthread_mutex_lock(&mutex0);\npthread_mutex_lock(&____);', ['mutex1', 'mutex0', 'cnt', 'tid'], 'Taking mutex0 then mutex1 in every thread breaks the circular wait.'),
    order('Put the lines in order to protect <code>cnt++</code>.', ['pthread_mutex_lock(&mutex);', 'cnt++;', 'pthread_mutex_unlock(&mutex);'], 'Lock, change the shared variable, then unlock.'),
  ],
  quiz: [
    mc('A function keeps a global <code>tmp</code> and locks a mutex around its use. How safe is it?', ['Thread safe, but not reentrant', 'Reentrant, but not thread safe', 'Both', 'Neither'], 'The mutex makes threads safe. A re-entry on the same thread would try to lock the same mutex again.'),
    mc('Which technique prevents deadlock by acquiring locks in the same order?', ['Global lock ordering', 'Using trylock only', 'Adding a sleep call', 'Using more threads'], 'Every thread follows one global order, so no cycle of waiting can form.'),
    mc('How do you decide that deadlock is possible in a program?', ['Check that all four conditions can hold', 'Check that there are two threads', 'Check that a mutex is used', 'Check that a thread sleeps'], 'If hold and wait, circular wait, mutual exclusion and no preemption can all hold, deadlock is possible. Break one to prevent it.'),
    mc('Why are threads that grab a lock "non-deterministic"?', ['The order of waiting threads is not controllable', 'Locks always pick the biggest thread first', 'The kernel deletes the lock at random', 'Locks always favour the main thread'], 'The order depends on the underlying lock mechanism and scheduling.'),
    mc('What does <code>pthread_mutex_timedlock()</code> do?', ['Waits a limited time to get the lock', 'Locks the mutex for a fixed duration', 'Waits forever until the lock frees up', 'Unlocks the mutex after a timeout'], 'timedlock is a blocking lock with a maximum wait.'),
  ],
});

// ═══ Slides 08.2: Condition variables, semaphores and classic problems ═══
defLesson('t3', {
  id: 'patterns', deck: '08.2 Synchronization: Patterns', title: 'Condition Variables, Semaphores & Classic Problems',
  analogy: `A <strong>condition variable</strong> is a doorbell: the consumer naps until the producer rings.<br>A <strong>semaphore</strong> is a basket of tokens: take one to enter, put one back when you leave.<br><strong>Dining philosophers</strong>: everyone grabs the first fork at the same time.`,
  goals: ['Use condition variables with a mutex in the producer-consumer pattern', 'Use semaphores to count resources and to signal between threads', 'Explain read-write locks, dining philosophers and the bounded buffer'],
  recap: ['<code>pthread_cond_wait(&cond, &mtx)</code> unlocks the mutex, sleeps, and re-locks it when signaled. Always call it in a <code>while</code> loop that rechecks the condition.', '<code>signal</code> wakes one waiter; <code>broadcast</code> wakes all. Signal after releasing the mutex.', 'A semaphore holds a count: <code>sem_wait</code> blocks at 0 and decrements; <code>sem_post</code> increments. <code>sem_init(&amp;s, 0, 1)</code> behaves like a mutex.', 'A read-write lock allows many readers or one writer.', 'Dining philosophers: grabbing right then left for everyone gives a deadlock. Fix by changing one order or by trylock.', 'Bounded buffer: two semaphores (free slots, filled slots) plus a mutex.'],
  steps: [
    step('The producer-consumer pattern',
      `<p><strong>Producer-consumer</strong> is a very common pattern.</p><ul><li><strong>Producers</strong>: threads that create data.</li><li><strong>Consumers</strong>: threads that use the data.</li><li><strong>Store</strong>: a variable or buffer for data made but not yet used.</li><li>The store is shared, so it needs protecting.</li></ul><p><strong>No lock?</strong> Producer does <code>avail++</code>, consumer does <code>avail--</code>: a data race.</p><p><strong>Add a mutex</strong></p><ul><li>Use the <strong>same</strong> mutex on both sides.</li><li>The race is gone.</li></ul><p><strong>But it is wasteful</strong></p><ul><li>The consumer keeps looping, locking and unlocking with nothing to consume.</li><li>That wastes CPU.</li></ul><p>Check what every pthread call returns (<code>perror</code> on failure).</p>`,
      'Producer-consumer shows up in pipes, queues and server request handling.',
      'Letting the consumer busy-wait. It burns CPU doing nothing.',
      mc('What is the main inefficiency of a consumer that loops with only a mutex?', ['It wastes CPU looping with nothing to consume', 'It uses far too much memory for avail', 'It can never end, even after consuming', 'It locks the mutex only a single time'], 'The consumer keeps checking and re-locking even when nothing is available.')),
    step('What a condition variable does',
      `<p>A <strong>condition variable</strong> signals that something changed.</p><ul><li>One thread <strong>sends a notification</strong>.</li><li>Another thread <strong>waits</strong> for it.</li><li>While waiting it <strong>sleeps</strong>: no CPU used.</li></ul><p><strong>It works with a mutex</strong></p><ul><li>Hold the mutex while using the shared data.</li><li>Do <strong>not</strong> hold it while waiting.</li><li>So the producer can work while the consumer sleeps.</li></ul>` + codeBlock(`static pthread_mutex_t mtx =
    PTHREAD_MUTEX_INITIALIZER;
static pthread_cond_t cond =
    PTHREAD_COND_INITIALIZER;`),
      'It lets the consumer sleep while the producer works.',
      'Using a condition variable without a mutex. The pair always go together.',
      mc('What is the purpose of a condition variable?', ['Let a thread sleep until it is notified', 'Protect a critical section all by itself', 'Count how many resources are available', 'Create a brand new thread to run code'], 'It signals an event between threads so waiters need not busy-wait.'), 'condvar'),
    step('pthread_cond_wait() releases the mutex',
      `<p><code>pthread_cond_wait(&cond, &mtx)</code></p><ul><li><strong>Unlocks</strong> the mutex and sleeps, in one atomic step.</li><li>Gets signalled: wakes up.</li><li><strong>Locks</strong> the mutex again, then returns.</li></ul><p><strong>Why release it?</strong> Never sleep while holding a lock.</p><p><strong>Why one atomic step?</strong></p><ul><li>No item can be added between the unlock and the wait.</li><li>That matters: a signal with nobody waiting is <strong>lost</strong>.</li></ul>`,
      'Holding the mutex while sleeping would block the producer forever.',
      'Expecting a signal to be remembered. If nobody waits, it is lost.',
      mc('What does <code>pthread_cond_wait</code> do with the mutex?', ['Unlocks it to sleep, re-locks on wake-up', 'Keeps it locked for the whole time asleep', 'Destroys it once the thread starts waiting', 'Hands it to the producer for good'], 'The wait unlocks the mutex so others can work, then holds it again when it returns.')),
    step('signal vs broadcast',
      `<p><strong><code>pthread_cond_signal(&cond)</code></strong>: wakes <strong>one</strong> waiting thread.</p><ul><li>1 waiting: it wakes.</li><li>2 or more: one wakes, we cannot choose which.</li><li>0 waiting: the signal is <strong>lost</strong>. Signals are not saved up.</li></ul><p><strong><code>pthread_cond_broadcast(&cond)</code></strong>: wakes <strong>all</strong>.</p><ul><li>They then compete for the mutex.</li></ul><p><strong>Which one?</strong></p><ul><li>Any one waiter can handle it (all do the same job): <strong>signal</strong>.</li><li>All waiters must react (different jobs): <strong>broadcast</strong>.</li></ul>`,
      'Choosing the wrong one either wastes wake-ups or leaves a thread asleep.',
      'Using signal when every thread needs to react.',
      mc('When should you use <code>pthread_cond_broadcast</code>?', ['When every waiting thread must respond', 'When any one waiting thread is enough', 'When there is no thread waiting at all', 'When you do not hold the mutex'], 'Broadcast wakes everyone; signal wakes just one.')),
    step('The usage pattern and the while loop',
      `<p><strong>Producer</strong></p><ul><li>Lock, produce, unlock.</li><li>Then <strong>signal</strong>.</li><li>Signal after unlocking, so the woken thread does not wake just to wait for the mutex.</li></ul><p><strong>Consumer</strong></p>` + codeBlock(`pthread_mutex_lock(&mtx);
while (avail == 0) {                 // the predicate
    pthread_cond_wait(&cond, &mtx);
}
/* consume */
pthread_mutex_unlock(&mtx);`) + `<p><strong>Why <code>while</code>, not <code>if</code>?</strong></p><ul><li>Another thread may have taken the data first.</li><li>There are also <strong>spurious wakeups</strong> (waking with no signal).</li><li>So always recheck after waking.</li></ul><p><strong>Also</strong></p><ul><li>A condition variable must always use the <strong>same mutex</strong>.</li><li><strong>Wait morphing</strong>: some systems move the signalled thread straight to the mutex's queue.</li></ul>`,
      'The while-loop recheck is the single most tested detail here.',
      'Using <code>if (avail == 0)</code> and trusting that data is there after waking.',
      mc('Why is <code>pthread_cond_wait</code> called inside a <code>while</code> loop?', ['The condition may be false again after waking', 'To make the thread wake up much faster', 'Because every signal is repeated twice', 'To avoid having to use a mutex at all'], 'Another thread may have taken the data, so the predicate must be rechecked after every wake-up.')),
    step('Semaphores',
      `<p>A mutex is yes or no. A <strong>semaphore</strong> is a <strong>count</strong>: how many are available.</p><ul><li>Good for counting, e.g. items waiting to be consumed.</li><li>Count 0: unavailable.</li><li>Count above 0: available.</li><li>Like a lock with a count.</li></ul>` + codeBlock(`#include <semaphore.h>
sem_t sem;
// 0 = for threads (1 = processes)
// 1 = starting count
sem_init(&sem, 0, 1);
sem_wait(&sem);    // count 0: block. Else - 1
sem_post(&sem);    // count + 1`) + `<ul><li>A semaphore that starts at 1 acts like a mutex.</li><li>A bigger count does <strong>not</strong> give mutual exclusion. It only counts.</li><li>Example: at most 50 students in a course.</li></ul>`,
      'Use a semaphore when you count things, not just lock them.',
      'Initialising a lock-like semaphore to 0. It would block everyone from the start.',
      mc('Which creates a semaphore that behaves like a mutex?', ['sem_init(&sem, 0, 1);', 'sem_init(&sem, 0, 0);', 'sem_init(&sem, 0, 2);', 'sem_init(&sem, 1, 10);'], 'A count of 1 allows exactly one holder at a time.'), 'semaphore'),
    step('Semaphores as signals: ping and pong',
      `<p><strong>Where to put wait and post</strong></p><ul><li>Same code section: wait, then post (take and give back).</li><li>Different sections: producer <strong>posts</strong> when an item is ready, consumer <strong>waits</strong> for it.</li><li>You may still need a mutex for the shared data.</li></ul><p><strong>Ping then pong, in turns</strong></p><ul><li>Each thread waits on its <strong>own</strong> semaphore.</li><li>Then it posts the <strong>other</strong> one.</li></ul>` + codeBlock(`sem_init(&sem_ping, 0, 1);   // ping goes first
sem_init(&sem_pong, 0, 0);   // pong must wait

// ping:                       // pong:
sem_wait(&sem_ping);           sem_wait(&sem_pong);
printf("ping\\n");              printf("pong\\n");
sem_post(&sem_pong);           sem_post(&sem_ping);`),
      'This pattern is the standard way to force a strict order between threads.',
      'Starting both semaphores at 1. Then both threads run at once.',
      mc('For strict ping then pong, what are the initial values of <code>sem_ping</code> and <code>sem_pong</code>?', ['sem_ping = 1, sem_pong = 0', 'sem_ping = 0, sem_pong = 1', 'both 1', 'both 0'], 'sem_ping starts open so ping goes first, and sem_pong starts closed until ping posts it.'), 'pingpong'),
    step('Read-write lock',
      `<p>A <strong>read-write lock</strong> allows:</p><ul><li>many <strong>readers</strong> at once, <strong>or</strong></li><li>one <strong>writer</strong> alone.</li></ul>` + codeBlock(`pthread_rwlock_t rw = PTHREAD_RWLOCK_INITIALIZER;
// read: fine while nobody is writing
pthread_rwlock_rdlock(&rw);
// write: only one thread
pthread_rwlock_wrlock(&rw);`) + `<ul><li>While someone writes, nobody else gets in.</li></ul>`,
      'Reads are often far more common than writes, so this keeps them parallel.',
      'Taking a write lock for pure reads and blocking everyone for no reason.',
      mc('How many threads can hold a read-write lock for writing at once?', ['One', 'Any number', 'Two', 'None'], 'Writers need exclusive access. Many readers can share the lock instead.')),
    step('Dining philosophers: the problem',
      `<p><strong>The setup</strong></p><ul><li>Philosophers sit at a round table.</li><li>They take turns thinking and eating.</li><li>Eating needs <strong>2 forks</strong>: left and right.</li><li>There is one fork between each pair, so it is shared.</li></ul><p><strong>As a program</strong>: philosopher = thread, fork = shared resource.</p><p><strong>Goal</strong>: protect the forks with no deadlock.</p><p><strong>Bad idea: one lock per fork, right one first</strong></p><ul><li>Everyone grabs their right fork together.</li><li>Nobody can get a left fork.</li><li><strong>Deadlock</strong>: hold and wait + circular wait.</li></ul>`,
      'It is the classic way to practice spotting deadlock conditions.',
      'Assuming one lock per fork is enough. The order of grabbing matters.',
      mc('Every philosopher grabs the right fork first, all at the same moment. What happens?', ['Deadlock: each holds one fork and waits', 'Livelock: they all release and retry', 'Everyone gets to eat at the same time', 'Only one philosopher starves, the rest eat'], 'Each holds one fork and waits for the left one, which another philosopher holds: a circular wait.'), 'deadlock'),
    step('Dining philosophers: solutions',
      `<p><strong>One big lock</strong></p><ul><li>No deadlock, but only one can eat at a time.</li><li>Linux once did this: the "big kernel lock".</li></ul><p><strong>Change the order</strong></p><ul><li>Most grab right then left. One grabs left then right.</li><li>Breaks <strong>circular wait</strong>.</li></ul><p><strong>trylock</strong></p><ul><li>Grab left. Try right. No luck? Drop left and retry.</li><li>Breaks <strong>hold and wait</strong>.</li><li>Can still starve or livelock.</li></ul>` + codeBlock(`int left = id, right = (id + 1) % NUMBER;
pthread_mutex_lock(&mtx[left]);
if (pthread_mutex_trylock(&mtx[right]) != 0) {
    pthread_mutex_unlock(&mtx[left]);
    continue;                      // try again
}
// eat, then unlock both`),
      'Each fix breaks a different deadlock condition.',
      'Thinking the trylock fix is perfect. It can livelock.',
      mc('Which fix breaks the circular wait by making one philosopher grab left then right?', ['Changing the order for one philosopher', 'The big lock', 'The trylock retry', 'Adding more forks'], 'A different order for one philosopher means a cycle of waiting cannot close.')),
    step('The bounded buffer with semaphores',
      `<p><strong>Bounded (circular) buffer</strong></p><ul><li>Threads share a buffer with <code>SIZE</code> slots.</li><li>Full: producers wait. Empty: consumers wait.</li><li>Both move from index 0 upward, then <strong>wrap around</strong>: <code>% SIZE</code>.</li></ul><p><strong>Mutex + condition variable</strong> works, but all threads keep competing and checking.</p><p><strong>Semaphores are the elegant way:</strong></p>` + codeBlock(`sem_init(&filled_cnt, 0, 0);     // slots with items
sem_init(&avail_cnt, 0, SIZE);   // free slots

// producer
sem_wait(&avail_cnt);
lock(&mtx); buf[in] = i;
in = (in + 1) % SIZE; unlock(&mtx);
sem_post(&filled_cnt);

// consumer
sem_wait(&filled_cnt);
lock(&mtx); use(buf[out]);
out = (out + 1) % SIZE; unlock(&mtx);
sem_post(&avail_cnt);`),
      'This is the elegant, efficient solution, and the one the slides highlight.',
      'Dropping the mutex. The semaphores count, but the buffer indices still need protection.',
      mc('In the bounded buffer, what are the semaphore initial values?', ['filled = 0, avail = SIZE', 'filled = SIZE, avail = 0', 'both 0', 'both 1'], 'At the start every slot is free and none is filled.')),
  ],
  practice: [
    mc('Which call wakes ALL threads waiting on a condition variable?', ['pthread_cond_broadcast()', 'pthread_cond_signal()', 'pthread_cond_wait()', 'sem_post()'], 'Broadcast wakes everyone; signal wakes one.'),
    mc('What does <code>sem_wait</code> do when the count is 0?', ['Blocks until the count is above 0', 'Returns an error', 'Sets the count to 1', 'Kills the thread'], 'It waits; when the count is above 0 it decrements and returns.'),
    mc('Which allows many readers but only one writer?', ['A read-write lock', 'A plain mutex', 'A binary semaphore', 'A condition variable'], 'A read-write lock lets many threads read together but only one write.'),
  ],
  hands: [
    bug('The consumer sometimes reads a bad value. Tap the faulty line.', ['pthread_mutex_lock(&mtx);', 'if (avail == 0) {', '    pthread_cond_wait(&cond, &mtx);', '}'], 1, 'It must be a <code>while</code> loop so the condition is rechecked after waking.'),
    blank('Fill in the blank so the producer can wake a waiting consumer.', 'pthread_mutex_unlock(&mtx);\n____(&cond);', ['pthread_cond_signal', 'pthread_cond_wait', 'pthread_cond_init', 'pthread_cond_destroy'], 'After producing, the producer signals the condition variable. <code>pthread_cond_signal</code> wakes one waiter.'),
    order('Put the producer steps in the bounded buffer in order.', ['sem_wait(&avail_cnt);', 'pthread_mutex_lock(&mtx);', 'buf[in] = i;  in = (in + 1) % SIZE;', 'pthread_mutex_unlock(&mtx);', 'sem_post(&filled_cnt);'], 'Wait for a free slot, lock, produce, unlock, then announce a filled slot.'),
  ],
  quiz: [
    mc('Why should the producer signal AFTER releasing the mutex?', ['The woken consumer need not block on the mutex', 'Signals cannot be sent while a lock is held', 'It makes the signal arrive much sooner', 'Because unlock itself sends the signal'], 'If it signals while holding the mutex, the woken consumer must immediately block on the mutex, costing an extra context switch.'),
    mc('What happens if you signal a condition variable that no thread is waiting on?', ['The signal is lost', 'The next wait returns at once', 'The signal is queued forever', 'The mutex is destroyed'], 'A signal with no waiting thread has no effect, which is why the predicate is checked under the mutex.'),
    mc('What is the fix for dining philosophers that changes ONE philosopher\'s order?', ['That philosopher grabs left then right', 'That philosopher skips eating', 'That philosopher gets a second mutex', 'That philosopher uses trylock twice'], 'Breaking the symmetry breaks the circular wait, so deadlock cannot form.'),
    mc('Why does the bounded buffer still need a mutex?', ['The indices in and out are shared data', 'Semaphores cannot be used by any thread', 'The buffer has no fixed size at all', 'Consumers do not need to keep a count'], 'The semaphores count slots, but threads still update shared indices, so that code needs mutual exclusion.'),
    mc('Which statement about <code>sem_init(&s, 0, 0)</code> is correct?', ['The first sem_wait blocks until a post', 'It behaves exactly the same as a mutex', 'It lets ten threads enter at the same time', 'It is meant for processes, not for threads'], 'A count of 0 means nothing is available yet, so waiters block. The 0 in the middle means it is for threads.'),
  ],
});
