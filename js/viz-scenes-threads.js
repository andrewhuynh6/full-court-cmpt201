// CMPT201 LAB — 3D scenes for lectures 07 (threads) and 08 (synchronization). Format: viz-scene-kit.js.

// ── 07 Threads ────────────────────────────────────────────────
scene('threads', 'What is a thread?', 'A process and its threads', {
  a: ['thread2', 'thread 2', 'client', 'not yet'],
  b: ['thread', 'main thread', 'proc', 'starts at main()'],
  c: ['thread3', 'thread 3', 'file', 'not yet'],
}, [
  ['Every process starts with one thread: the main thread.', 'It starts from main()', { a: [null, 'dim'], c: [null, 'dim'], b: [null, 'a'] }],
  ['It can start another. A thread is like a process, but lighter.', 'A light-weight process', { a: ['running', 'a'], c: [null, 'dim'] }, [['b', 'a', 'start']]],
  ['Now one process has three threads, all running its code.', 'A thread is a unit of execution', { c: ['running', 'a'] }, [['b', 'c', 'start']]],
]);

scene('threads', 'Threads vs processes', 'What is shared, what is private', {
  a: ['thread', 'Thread 1', 'proc', 'own stack'],
  c: ['thread2', 'Thread 2', 'client', 'own stack'],
  e: ['ram', 'Shared memory', 'mem', 'globals, heap'],
}, [
  ['Each thread has its own stack, registers and program counter.', 'Private to each thread', { a: [null, 'a'], c: [null, 'a'] }],
  ['But text, data, BSS and heap are shared by all of them.', 'One address space', { e: [null, 'a'] }, [['a', 'e', 'uses'], ['c', 'e', 'uses']]],
  ['Thread 1 writes a global. Thread 2 sees it at once.', 'Sharing data is easy', { e: ['x = 7', 'ok'], c: ['reads 7', 'ok'] }, [['a', 'e', 'x = 7'], ['e', 'c', 'x', 'ok']]],
  ['A separate process has its own memory and cannot touch this.', 'Use a process for isolation', { e: ['one process only'] }],
]);

scene('threads', 'Creating a thread with pthread_create()', 'pthread_create()', {
  a: ['thread', 'main', 'proc', 'running'],
  c: ['thread2', 'new thread', 'client', 'not yet'],
  e: ['sheet', 'func(arg)', 'file', 'code to run'],
}, [
  ['main wants a second worker to run func.', 'void *func(void *arg)', { c: [null, 'dim'], e: [null, 'a'] }],
  ['pthread_create() starts it and stores its ID in tid.', 'pthread_create(&tid, NULL, func, arg)', { a: ['tid saved'], c: ['starting', 'a'] }, [['a', 'c', 'create']]],
  ['The new thread begins at func and receives arg.', 'arg is a void * passed to func', { c: ['in func(arg)', 'a'] }, [['e', 'c', 'runs', 'ok']]],
  ['Both now run at the same time.', 'Compile with -pthread', { a: ['running', 'a'], c: ['running', 'a'] }],
]);

scene('threads', 'Exit, join, detach and self', 'Waiting with pthread_join()', {
  l: ['thread', 'main', 'proc', 'running'],
  r: ['thread2', 'worker', 'client', 'working'],
}, [
  ['main has started a worker.', 'Two threads', { r: [null, 'a'] }],
  ['pthread_join() makes main sleep until that thread ends.', 'pthread_join(tid, &ret)', { l: ['waiting', 'dim'] }, [['l', 'r', 'join']]],
  ['The worker returns a value and ends.', 'return (void *) 42;', { r: ['return 42', 'ok'] }],
  ['main wakes up holding the value.', 'ret is now 42', { l: ['got 42', 'ok'], r: ['gone', 'dim'] }, [['r', 'l', '42', 'ok']]],
  ['If you do not need the result, detach it and let it run.', 'pthread_detach(tid)', { l: ['not waiting', 'a'], r: ['on its own', 'a'] }],
]);

scene('threads', 'Deterministic code, data races and race conditions', 'Who gets there first?', {
  a: ['thread', 'Thread 1', 'proc', 'x = 1'],
  c: ['thread2', 'Thread 2', 'client', 'x = 2'],
  e: ['ram', 'int x', 'mem', '0'],
}, [
  ['Two threads are about to write the same variable.', 'At least one writes: a data race', { a: [null, 'a'], c: [null, 'a'] }],
  ['This run, Thread 1 goes first and Thread 2 second. x ends as 2.', 'One order', { e: ['2', 'ok'] }, [['a', 'e', '1st'], ['c', 'e', '2nd']]],
  ['Next run the order flips. x ends as 1.', 'Same code, different output', { e: ['1', 'bad'] }, [['c', 'e', '1st'], ['a', 'e', '2nd']]],
  ['The answer depends on timing. That is a race condition.', 'Not deterministic', { e: ['1 or 2?', 'bad'] }],
]);

// ── 08.1 Mutex ────────────────────────────────────────────────
scene('mutex', 'Why synchronization is hard', 'Bugs that hide', {
  a: ['thread', 'Thread A', 'proc', 'running'],
  b: ['clock', 'Scheduler', 'kernel', 'picks who runs'],
  c: ['thread2', 'Thread B', 'client', 'running'],
}, [
  ['The scheduler decides which thread runs, and when.', 'You cannot choose the order', { b: [null, 'a'] }, [['b', 'a', 'run'], ['b', 'c', 'run']]],
  ['Most runs look fine.', 'Run 1, 2, 3 … all correct', { a: ['ok', 'ok'], c: ['ok', 'ok'] }],
  ['Then one rare timing breaks the result.', 'Run 500: wrong', { a: ['clash', 'bad'], c: ['clash', 'bad'] }, [], { say: 'rare bug', sayLook: 'bad' }],
  ['So testing one path is not enough. We need rules that hold every time.', 'Locks, condition variables, semaphores', { a: ['take turns', 'ok'], b: ['any order'], c: ['take turns', 'ok'] }],
]);

scene('mutex', 'Protecting a shared counter', 'Lock, add one, unlock', {
  a: ['thread', 'Thread 1', 'proc', 'wants cnt++'],
  b: ['lock', 'mutex', 'kernel', 'free'],
  c: ['thread2', 'Thread 2', 'client', 'wants cnt++'],
  e: ['ram', 'cnt', 'mem', '0'],
}, [
  ['Both threads want to add one to cnt. The mutex is free.', 'pthread_mutex_lock(&mutex)', { a: [null, 'a'], c: [null, 'a'] }],
  ['Thread 1 gets the lock. Thread 2 has to wait.', 'Only one holder', { b: ['held by 1', 'a', 'lock-shut'], a: ['inside', 'ok'], c: ['blocked', 'dim'] }, [['a', 'b', 'lock']]],
  ['Thread 1 adds one while nobody can cut in.', 'cnt++', { e: ['1', 'ok'] }, [['a', 'e', '+1']]],
  ['It unlocks. Now Thread 2 takes its turn.', 'pthread_mutex_unlock(&mutex)', { b: ['held by 2', 'a'], a: ['done'], c: ['inside', 'ok'] }, [['c', 'b', 'lock']]],
  ['cnt is 2, every time.', 'No update lost', { e: ['2', 'ok'], c: ['done'], b: ['free', '', 'lock'] }, [['c', 'e', '+1']]],
]);

scene('mutex', 'Critical sections and atomicity', 'One at a time through the door', {
  a: ['thread', 'Waiting', 'proc', 'T1 T2 T3'],
  b: ['door', 'Critical section', 'mem', 'empty'],
  c: ['thread3', 'Finished', 'file', 'none'],
}, [
  ['Code that uses a shared thing is a critical section.', 'Only one thread may run it', { b: [null, 'a'] }],
  ['T1 goes in. The door shuts behind it.', 'Mutual exclusion', { a: ['T2 T3'], b: ['T1 inside', 'a', 'door'] }, [['a', 'b', 'T1']]],
  ['T1 leaves, so one waiting thread gets in.', 'Progress', { b: ['T2 inside', 'a'], a: ['T3'], c: ['T1'] }, [['b', 'c', 'T1', 'ok'], ['a', 'b', 'T2']]],
  ['Every waiting thread gets a turn in the end.', 'Bounded waiting', { b: ['empty', 'ok', 'door-open'], a: ['nobody'], c: ['T1 T2 T3', 'ok'] }, [['b', 'c', 'T3', 'ok']]],
]);

scene('mutex', 'Multiple locks and non-blocking locks', 'One lock per thing', {
  a: ['thread', 'Thread 1', 'proc', 'logging data'],
  b: ['lock', 'data lock', 'kernel', 'free'],
  d: ['thread2', 'Thread 2', 'client', 'printing'],
  e: ['lock', 'printer lock', 'kernel', 'free'],
}, [
  ['Two unrelated things get two locks.', 'data_samples_mutex, printer_mutex', {}],
  ['The threads do not get in each other’s way.', 'Less contention, better speed', { b: ['held by 1', 'ok', 'lock-shut'], e: ['held by 2', 'ok', 'lock-shut'] }, [['a', 'b', 'lock'], ['d', 'e', 'lock']]],
  ['Thread 2 tries the busy data lock without waiting.', 'pthread_mutex_trylock()', { d: ['tries', 'a'] }, [['d', 'b', 'try', 'b']]],
  ['It is told "busy" at once and goes to do other work.', 'Returns right away', { d: ['moves on', 'ok'] }],
]);

scene('mutex', 'Thread safe and reentrant', 'Where does tmp live?', {
  a: ['thread', 'swap() running', 'proc', 'in the middle'],
  b: ['sheet', 'global tmp', 'file', 'empty'],
  c: ['bell', 'signal handler', 'kernel', 'idle'],
}, [
  ['swap() keeps a value in a global called tmp.', 'Shared by every caller', { a: [null, 'a'], b: ['holds 1', 'a'] }, [['a', 'b', 'save']]],
  ['A signal arrives. The handler also calls swap().', 'The same function, entered again', { a: ['paused', 'dim'], c: ['calls swap()', 'a'] }, [['c', 'b', 'save', 'b']]],
  ['tmp is overwritten. The first swap() gets the wrong value.', 'Not reentrant', { b: ['holds 9', 'bad'], a: ['wrong value', 'bad'], c: ['done'] }],
  ['With a local tmp, each call has its own. Now it is safe.', 'Thread safe and reentrant', { a: ['own tmp', 'ok'], b: ['not needed', 'dim'], c: ['own tmp', 'ok'] }],
]);

scene('mutex', 'Preventing deadlock', 'Everyone locks in the same order', {
  a: ['thread', 'Thread 1', 'proc', 'wants both'],
  c: ['thread2', 'Thread 2', 'client', 'wants both'],
  d: ['lock', 'mutex0', 'kernel', 'lock first'],
  f: ['lock', 'mutex1', 'kernel', 'lock second'],
}, [
  ['Rule: always lock mutex0 first, then mutex1.', 'One global order', { d: [null, 'a'] }],
  ['Thread 1 takes mutex0. Thread 2 wants it too, so it waits.', 'Thread 2 holds nothing yet', { d: ['held by 1', 'ok', 'lock-shut'], c: ['waiting', 'dim'] }, [['a', 'd', '1st']]],
  ['Thread 1 takes mutex1. Nothing stands in its way.', 'No circular wait', { f: ['held by 1', 'ok', 'lock-shut'], a: ['has both', 'ok'] }, [['a', 'f', '2nd']]],
  ['It finishes and unlocks. Thread 2 now gets both.', 'Deadlock cannot happen', { a: ['done'], c: ['has both', 'ok'], d: ['held by 2', 'ok'], f: ['held by 2', 'ok'] }, [['c', 'f', '2nd'], ['c', 'd', '1st']]],
]);

scene('mutex', 'Livelock', 'Busy, but going nowhere', {
  a: ['thread', 'Thread 1', 'proc', 'wants R0, R1'],
  c: ['thread2', 'Thread 2', 'client', 'wants R1, R0'],
  d: ['lock', 'R0', 'kernel', 'free'],
  f: ['lock', 'R1', 'kernel', 'free'],
}, [
  ['Each thread takes its first resource.', 'Both succeed', { d: ['held by 1', 'a', 'lock-shut'], f: ['held by 2', 'a', 'lock-shut'] }, [['a', 'd', 'take'], ['c', 'f', 'take']]],
  ['Each finds the other one taken.', 'trylock fails', { a: ['R1 busy', 'bad'], c: ['R0 busy', 'bad'] }],
  ['So both politely let go.', 'Unlock and retry', { d: ['free', '', 'lock'], f: ['free', '', 'lock'], a: ['gave up', 'a'], c: ['gave up', 'a'] }],
  ['Both grab again, in step, forever. Running, but no progress.', 'Livelock', { d: ['held by 1', 'bad', 'lock-shut'], f: ['held by 2', 'bad', 'lock-shut'], a: ['retrying', 'a'], c: ['retrying', 'a'] }, [['a', 'd', 'again'], ['c', 'f', 'again']], { say: 'around and around', sayLook: 'bad' }],
]);

// ── 08.2 Patterns ─────────────────────────────────────────────
scene('patterns', 'The producer-consumer pattern', 'Producer, store, consumer', {
  a: ['thread', 'Producer', 'proc', 'makes data'],
  b: ['parcel', 'Store', 'mem', 'avail = 0'],
  c: ['thread2', 'Consumer', 'client', 'uses data'],
}, [
  ['A producer makes data. A consumer uses it.', 'The store holds what is not used yet', { b: [null, 'a'] }],
  ['With a mutex, the producer adds one item safely.', 'avail++', { a: ['adding', 'a'], b: ['avail = 1', 'ok'] }, [['a', 'b', '+1']]],
  ['The consumer takes it, using the same mutex.', 'avail--', { c: ['taking', 'a'], b: ['avail = 0'] }, [['b', 'c', '-1']]],
  ['With nothing there, it keeps locking and checking. Wasted CPU.', 'Busy waiting', { c: ['any? any?', 'bad'], b: ['avail = 0', 'bad'] }, [['c', 'b', 'check', 'b']]],
]);

scene('patterns', 'pthread_cond_wait() releases the mutex', 'Sleep without holding the lock', {
  a: ['thread2', 'Consumer', 'client', 'awake'],
  b: ['lock-shut', 'mutex', 'kernel', 'consumer has it'],
  c: ['thread', 'Producer', 'proc', 'waiting'],
  e: ['bell', 'cond', 'file', 'quiet'],
}, [
  ['The consumer holds the mutex and finds nothing to use.', 'avail == 0', { a: ['nothing there', 'a'], c: [null, 'dim'] }, [['a', 'b', 'holds']]],
  ['pthread_cond_wait() unlocks and sleeps, in one step.', 'pthread_cond_wait(&cond, &mtx)', { a: ['asleep', 'dim'], b: ['free', 'ok', 'lock'], e: ['1 waiting', 'a'] }, [['a', 'e', 'sleep']]],
  ['Now the producer can lock and add an item.', 'The mutex was free', { c: ['producing', 'a'], b: ['producer has it', 'a', 'lock-shut'] }, [['c', 'b', 'lock']]],
  ['It signals. The consumer wakes up.', 'pthread_cond_signal(&cond)', { e: ['ring!', 'ok'], b: ['free', '', 'lock'], c: ['done'] }, [['c', 'e', 'signal']]],
  ['Before wait() returns, the consumer locks the mutex again.', 'Wake, relock, return', { a: ['has lock', 'ok'], b: ['consumer has it', 'ok', 'lock-shut'], e: ['quiet'] }, [['a', 'b', 'relock']]],
]);

scene('patterns', 'signal vs broadcast', 'Wake one, or wake all', {
  b: ['bell', 'cond', 'kernel', '3 waiting'],
  d: ['thread', 'Waiter 1', 'proc', 'asleep'],
  e: ['thread2', 'Waiter 2', 'client', 'asleep'],
  f: ['thread3', 'Waiter 3', 'file', 'asleep'],
}, [
  ['Three threads sleep on the same condition variable.', 'pthread_cond_wait()', { d: [null, 'dim'], e: [null, 'dim'], f: [null, 'dim'] }],
  ['signal wakes just one. You cannot choose which.', 'pthread_cond_signal()', { b: ['signal', 'a'], e: ['awake', 'ok'], d: [null, 'dim'], f: [null, 'dim'] }, [['b', 'e', 'wake']]],
  ['broadcast wakes all of them. They then compete for the mutex.', 'pthread_cond_broadcast()', { b: ['broadcast', 'a'], d: ['awake', 'ok'], e: ['awake', 'ok'], f: ['awake', 'ok'] }, [['b', 'd', ''], ['b', 'e', ''], ['b', 'f', '']]],
  ['With nobody waiting, a signal is simply lost.', 'Signals are not saved', { b: ['0 waiting', 'bad'], d: ['gone home'], e: ['gone home'], f: ['gone home'] }],
]);

scene('patterns', 'The usage pattern and the while loop', 'Check again after waking', {
  a: ['thread', 'Consumer 1', 'proc', 'asleep'],
  b: ['parcel', 'Store', 'mem', 'avail = 0'],
  c: ['thread2', 'Consumer 2', 'client', 'busy'],
}, [
  ['Consumer 1 sleeps because there is nothing to take.', 'while (avail == 0) wait', { a: [null, 'dim'] }],
  ['An item arrives and Consumer 1 is signalled.', 'avail = 1', { b: ['avail = 1', 'ok'], a: ['waking', 'a'] }],
  ['But Consumer 2 gets the lock first and takes the item.', 'Someone else was faster', { c: ['took it', 'ok'], b: ['avail = 0', 'a'] }, [['b', 'c', 'take']]],
  ['With "if", Consumer 1 would grab from an empty store.', 'Wrong', { a: ['nothing!', 'bad'], b: ['avail = -1', 'bad'] }, [['a', 'b', 'if', 'b']]],
  ['With "while", it checks again and goes back to sleep.', 'Always recheck', { a: ['asleep again', 'ok'], b: ['avail = 0', 'ok'] }],
]);

scene('patterns', 'Read-write lock', 'Many readers, or one writer', {
  a: ['thread', 'Reader 1', 'proc', 'waiting'],
  b: ['book', 'Shared data', 'mem', 'free'],
  c: ['thread2', 'Reader 2', 'client', 'waiting'],
  e: ['thread3', 'Writer', 'file', 'waiting'],
}, [
  ['Two readers and one writer want the same data.', 'pthread_rwlock_t', {}],
  ['Readers can go in together. Reading changes nothing.', 'pthread_rwlock_rdlock()', { a: ['reading', 'ok'], c: ['reading', 'ok'], b: ['2 readers', 'ok'] }, [['a', 'b', 'read'], ['c', 'b', 'read']]],
  ['The writer must wait until they have all left.', 'pthread_rwlock_wrlock()', { e: ['blocked', 'dim'] }, [['e', 'b', 'wait', 'b']]],
  ['Then the writer goes in alone. Nobody else may enter.', 'One writer', { a: ['blocked', 'dim'], c: ['blocked', 'dim'], e: ['writing', 'a'], b: ['1 writer', 'a'] }, [['e', 'b', 'write']]],
]);

scene('patterns', 'Dining philosophers: solutions', 'Change who picks up what first', {
  a: ['thread', 'Philosopher 1', 'proc', 'right, then left'],
  b: ['fork', 'Fork', 'mem', 'free'],
  c: ['thread2', 'Philosopher 2', 'client', 'left, then right'],
  d: ['fork', 'Fork', 'mem', 'free'],
  f: ['fork', 'Fork', 'mem', 'free'],
}, [
  ['If everyone takes the right fork first, all get stuck.', 'Circular wait', {}],
  ['So one philosopher takes forks in the other order.', 'Break the circle', { c: [null, 'a'] }],
  ['Now both reach for the same fork first. Only one gets it.', 'The other holds nothing', { b: ['held by 1', 'ok'], c: ['waits', 'dim'] }, [['a', 'b', '1st']]],
  ['So Philosopher 1 can get a second fork and eat.', 'No deadlock', { a: ['eating', 'ok'], d: ['held by 1', 'ok'] }, [['a', 'd', '2nd']]],
]);

scene('patterns', 'The bounded buffer with semaphores', 'Two counts guard the buffer', {
  a: ['thread', 'Producer', 'proc', 'ready'],
  b: ['parcel', 'Buffer', 'mem', 'SIZE 3'],
  c: ['thread2', 'Consumer', 'client', 'ready'],
  d: ['coins', 'avail_cnt', 'file', '3 free'],
  f: ['coins', 'filled_cnt', 'kernel', '0 items'],
}, [
  ['At the start every slot is free and there are no items.', 'avail = SIZE, filled = 0', {}],
  ['The consumer asks for an item. The count is 0, so it sleeps.', 'sem_wait(&filled_cnt)', { c: ['asleep', 'dim'] }, [['c', 'f', 'wait', 'b']]],
  ['The producer takes a free slot and puts an item in.', 'sem_wait(&avail_cnt)', { a: ['putting', 'a'], d: ['2 free'], b: ['1 item', 'ok'] }, [['d', 'a', 'take'], ['a', 'b', 'put']]],
  ['It posts filled_cnt, which wakes the consumer.', 'sem_post(&filled_cnt)', { f: ['1 item', 'ok'], c: ['awake', 'ok'], a: ['ready'] }],
  ['The consumer takes the item and frees the slot.', 'sem_post(&avail_cnt)', { f: ['0 items'], d: ['3 free', 'ok'], b: ['empty'], c: ['got it', 'ok'] }, [['b', 'c', 'get']]],
]);
