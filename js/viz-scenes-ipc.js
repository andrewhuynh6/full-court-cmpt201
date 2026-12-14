// CMPT201 LAB — 3D scenes for lectures 11 (IPC) and 12 (cryptography). Format: viz-scene-kit.js.

// ── 11.1 Pipes, FIFOs, message queues ─────────────────────────
scene('pipes', 'What is IPC?', 'Ways for processes to talk', {
  a: ['thread', 'Process A', 'proc', 'own memory'],
  b: ['pipe', 'the kernel', 'kernel', 'in between'],
  c: ['thread2', 'Process B', 'client', 'own memory'],
}, [
  ['Two processes cannot see each other’s memory.', 'Memory isolation', {}],
  ['A pipe or FIFO carries bytes from one to the other.', 'pipe(), mkfifo()', { b: ['pipe, FIFO', 'a'] }, [['a', 'b', ''], ['b', 'c', '']]],
  ['A message queue carries whole messages.', 'mq_send(), mq_receive()', { b: ['queue', 'a', 'mailbox'] }, [['a', 'b', ''], ['b', 'c', '']]],
  ['Shared memory lets both look at the same bytes.', 'shm_open(), mmap()', { b: ['shared memory', 'a', 'ram'], a: ['sees it', 'ok'], c: ['sees it', 'ok'] }, [['a', 'b', ''], ['c', 'b', '']]],
]);

scene('pipes', 'Parent and child: close the unused ends', 'Keep only the end you use', {
  a: ['thread2', 'Child', 'client', 'fd0 and fd1'],
  b: ['pipe', 'pipe', 'kernel', 'one way'],
  c: ['thread', 'Parent', 'proc', 'fd0 and fd1'],
}, [
  ['After fork(), both processes hold both ends.', 'pipe(filedes); fork();', { a: [null, 'a'], c: [null, 'a'] }, [['a', 'b', ''], ['c', 'b', '']]],
  ['The child only writes, so it closes the read end.', 'close(filedes[0]);', { a: ['only fd1', 'ok'] }],
  ['The parent only reads, so it closes the write end.', 'close(filedes[1]);', { c: ['only fd0', 'ok'] }],
  ['Now data flows one way, from child to parent.', 'write() → read()', { a: ['writes', 'a'], c: ['reads', 'ok'] }, [['a', 'b', 'hi'], ['b', 'c', 'hi', 'ok']]],
]);

scene('pipes', 'Pipe buffer size', 'Small writes stay whole', {
  a: ['thread', 'Writer 1', 'proc', 'AAAA'],
  b: ['pipe', 'pipe buffer', 'kernel', 'empty'],
  c: ['thread2', 'Writer 2', 'client', 'BBBB'],
}, [
  ['Two processes write into the same pipe.', 'PIPE_BUF = 4096', {}],
  ['Up to PIPE_BUF bytes, each write goes in as one piece.', 'atomic', { b: ['AAAA BBBB', 'ok'] }, [['a', 'b', 'AAAA'], ['c', 'b', 'BBBB']]],
  ['A bigger write may be cut up.', 'n > PIPE_BUF', { a: ['6000 bytes', 'a'], c: ['6000 bytes', 'a'] }],
  ['Then the two can end up mixed together.', 'not atomic', { b: ['AABBAB', 'bad'] }, [['a', 'b', '', 'b'], ['c', 'b', '', 'b']]],
]);

scene('pipes', 'Closing all write ends gives EOF', 'No writers means the end', {
  a: ['thread2', 'Child', 'client', 'writing'],
  b: ['pipe', 'pipe', 'kernel', 'empty'],
  c: ['thread', 'Parent', 'proc', 'reading'],
}, [
  ['The child writes while the parent reads.', 'write(), read()', { a: [null, 'a'], b: ['data', 'ok'] }, [['a', 'b', ''], ['b', 'c', '']]],
  ['The child is done and closes its write end.', 'close(filedes[1]);', { a: ['closed', 'dim'] }],
  ['The buffer drains, then read() returns 0. That means finished.', 'read() == 0', { b: ['empty'], c: ['got 0: done', 'ok'] }, [['b', 'c', '0', 'ok']]],
  ['Trap: if the parent kept its own write end open, it waits forever.', 'close unused ends', { c: ['stuck', 'bad'] }, [['c', 'b', 'still open', 'b']]],
]);

scene('pipes', 'FIFOs: named pipes', 'A pipe anyone can find', {
  a: ['thread', 'Program A', 'proc', 'unrelated'],
  b: ['pipe', '/tmp/fifo', 'file', 'not there'],
  c: ['thread2', 'Program B', 'client', 'unrelated'],
}, [
  ['These two never forked, so they share no descriptors.', 'unnamed pipe will not work', {}],
  ['One creates a FIFO: a pipe with a name.', 'mkfifo("/tmp/fifo", 0600)', { b: ['created', 'ok'], a: [null, 'a'] }, [['a', 'b', 'mkfifo']]],
  ['open() waits until the other side opens too.', 'open() blocks', { a: ['waiting', 'dim'] }],
  ['Both opened it by path. Bytes now flow.', 'write(), read()', { a: ['writes', 'a'], c: ['reads', 'ok'], b: ['open', 'ok'] }, [['a', 'b', 'bytes'], ['b', 'c', 'bytes', 'ok']]],
  ['unlink() removes it when you are done.', 'unlink()', { b: ['removed', 'dim', 'bin'] }],
]);

scene('pipes', 'POSIX message queues (briefly)', 'The urgent letter goes first', {
  a: ['thread', 'Sender', 'proc', 'sending'],
  b: ['mailbox', 'queue', 'kernel', 'empty'],
  c: ['thread2', 'Receiver', 'client', 'ready'],
}, [
  ['Send message x with priority 2.', 'mq_send(q, x, len, 2)', { a: ['x, prio 2', 'a'], b: ['x(2)', 'ok'] }, [['a', 'b', 'x']]],
  ['Then message y with priority 7.', 'mq_send(q, y, len, 7)', { a: ['y, prio 7', 'a'], b: ['y(7) x(2)', 'ok'] }, [['a', 'b', 'y']]],
  ['The receiver gets y first: highest priority wins.', 'mq_receive()', { c: ['got y', 'ok'], b: ['x(2)'] }, [['b', 'c', 'y', 'ok']]],
  ['Then x. Each arrives whole, never in pieces.', 'whole messages', { c: ['got x', 'ok'], b: ['empty'] }, [['b', 'c', 'x', 'ok']]],
]);

// ── 11.2 Shared memory ────────────────────────────────────────
scene('shm', 'What memory mapping is', 'Make something look like memory', {
  a: ['thread', 'Process', 'proc', 'has pointers'],
  b: ['ram', 'mapping', 'mem', 'none'],
  d: ['disk', 'a file', 'file', 'on disk'],
  e: ['ram', 'new memory', 'mem', 'for malloc'],
  f: ['cpu', 'device', 'kernel', '/dev/mem'],
}, [
  ['mmap() creates a region in your address space.', 'mmap()', { b: ['mapped', 'a'] }, [['a', 'b', 'mmap']]],
  ['It can hold a file, so you read it with pointers.', 'memory-mapped file', { d: [null, 'a'] }, [['d', 'b', '']]],
  ['It can simply be more memory.', 'used by malloc()', { e: [null, 'a'] }, [['e', 'b', '']]],
  ['Or a hardware device.', '/dev/mem', { f: [null, 'a'] }, [['f', 'b', '']]],
]);

scene('shm', 'Shared vs private mappings', 'Who sees your change?', {
  a: ['thread', 'Parent', 'proc', 'sees A'],
  b: ['ram', 'memory', 'mem', 'A'],
  c: ['thread2', 'Child', 'client', 'sees A'],
}, [
  ['Parent and child can both see the mapping after fork().', 'mmap(), then fork()', {}, [['a', 'b', ''], ['c', 'b', '']]],
  ['Shared: the child writes B and the parent sees B.', 'MAP_SHARED', { b: ['B', 'ok'], c: ['writes B', 'a'], a: ['sees B', 'ok'] }, [['c', 'b', 'B'], ['b', 'a', 'B', 'ok']]],
  ['Private: the child gets its own copy instead.', 'MAP_PRIVATE', { b: ['A', ''], c: ['own copy: B', 'a'], a: ['still A', 'ok'] }],
]);

scene('shm', 'The four possibilities', 'File or not, shared or not', {
  l: ['sheet', 'file + private', 'file', 'temp copy'],
  r: ['disk', 'file + shared', 'file', 'saved'],
  s: ['ram', 'anon + private', 'mem', 'more memory'],
  t: ['ram', 'anon + shared', 'mem', 'parent + child'],
}, [
  ['File and private: a fast copy. Changes are not saved.', 'MAP_PRIVATE', { l: [null, 'a'] }],
  ['File and shared: changes reach the real file.', 'MAP_SHARED', { r: [null, 'a'] }],
  ['Anonymous and private: just more memory for you.', 'MAP_PRIVATE | MAP_ANONYMOUS', { s: [null, 'a'] }],
  ['Anonymous and shared: a child sees your changes.', 'MAP_SHARED | MAP_ANONYMOUS', { t: [null, 'a'] }],
]);

scene('shm', 'shm_open() and ftruncate()', 'Name it, size it, map it', {
  a: ['thread', 'Process', 'proc', 'starting'],
  b: ['folder', '/dev/shm', 'kernel', 'empty'],
  c: ['ram', '/myshm', 'mem', 'not there'],
}, [
  ['shm_open() creates a named object, like opening a file.', 'shm_open("/myshm", O_CREAT | O_RDWR, 0600)', { a: ['gets fd', 'a'], b: ['myshm', 'ok'], c: ['size 0', 'a'] }, [['a', 'b', 'open']]],
  ['A new object is empty, so give it a size.', 'ftruncate(fd, 4096)', { c: ['4096 bytes', 'ok'] }, [['a', 'b', 'size']]],
  ['Then map it into your memory.', 'mmap(NULL, 4096, ..., MAP_SHARED, fd, 0)', { a: ['has pointer', 'ok'] }, [['c', 'a', '']]],
  ['Another process that knows the name can do the same.', 'the name is the meeting point', { b: ['myshm', 'a'] }],
]);

scene('shm', 'Writer and reader example', 'One writes, the other reads', {
  a: ['thread', 'Writer', 'proc', 'starting'],
  b: ['ram', '/myshm', 'mem', 'not there'],
  c: ['thread2', 'Reader', 'client', 'not started'],
}, [
  ['The writer creates, sizes and maps the object.', 'shm_open, ftruncate, mmap', { a: [null, 'a'], b: ['ready', 'ok'], c: [null, 'dim'] }, [['a', 'b', 'make']]],
  ['It stores a number through the pointer.', '*ptr = 42;', { b: ['42', 'ok'], c: [null, 'dim'] }, [['a', 'b', '42']]],
  ['The reader opens the same name and maps it.', 'shm_open, mmap', { c: ['mapped', 'a'] }, [['c', 'b', 'open']]],
  ['It reads 42. Nothing was copied through a pipe.', 'printf("%d\\n", *ptr);', { c: ['got 42', 'ok'] }, [['b', 'c', '42', 'ok']]],
]);

scene('shm', 'Cleanup: munmap and shm_unlink', 'Unmap, then remove the name', {
  a: ['thread', 'Writer', 'proc', 'mapped'],
  b: ['ram', '/myshm', 'mem', 'in /dev/shm'],
  c: ['thread2', 'Reader', 'client', 'mapped'],
}, [
  ['Both have the object mapped.', 'mmap()', {}, [['a', 'b', ''], ['c', 'b', '']]],
  ['munmap() removes only your own mapping. close(fd) does not.', 'munmap(ptr, size)', { a: ['unmapped', 'dim'] }, [['c', 'b', '']]],
  ['shm_unlink() removes the name. Current users keep the memory.', 'shm_unlink("/myshm")', { b: ['name gone', 'bad'], c: ['still works', 'ok'] }, [['c', 'b', '']]],
  ['When the last one unmaps, the memory is freed.', 'all gone', { c: ['unmapped', 'dim'], b: ['freed', 'ok', 'bin'] }],
]);

// ── 12.1 Cryptography algorithms ──────────────────────────────
scene('crypto-algo', 'The CIA model', 'Three things to protect', {
  a: ['lock-shut', 'Secret', 'client', 'confidential'],
  b: ['shield', 'Unchanged', 'mem', 'integrity'],
  c: ['server', 'Reachable', 'proc', 'availability'],
}, [
  ['Confidentiality: only allowed people can know it.', 'Threat: a leak', { a: [null, 'a'] }],
  ['Integrity: only allowed people can change it.', 'Threat: fake images or video', { b: [null, 'a'] }],
  ['Availability: allowed people are not blocked from it.', 'Threat: Denial of Service', { c: [null, 'a'] }],
]);

scene('crypto-algo', 'From secret codes to public algorithms', 'Caesar: shift the letters', {
  a: ['sheet', 'plain text', 'client', 'HELLO'],
  b: ['gear', 'cipher', 'kernel', 'shift by 1'],
  c: ['cert', 'cipher text', 'file', '?'],
}, [
  ['Start with a message you want to hide.', 'plain text', { a: [null, 'a'] }],
  ['The cipher moves every letter down the alphabet by one.', 'encrypt', { b: [null, 'a'], c: ['IFMMP', 'ok'] }, [['a', 'b', ''], ['b', 'c', '']]],
  ['The receiver shifts back to read it.', 'decrypt', { b: ['shift back', 'a'], a: ['HELLO', 'ok'] }, [['c', 'b', ''], ['b', 'a', '']]],
  ['If the method leaks, the code is useless. So today: public method, secret key.', 'Keys are secret', { b: ['public', 'ok', 'book'] }, [], { say: 'the key is the secret', sayLook: 'ok' }],
]);

scene('crypto-algo', 'Key strength and window of validity', 'Every algorithm ages', {
  a: ['lock-shut', 'short key', 'client', 'few guesses'],
  b: ['lock-shut', 'long key', 'mem', 'huge number'],
  e: ['clock', 'algorithm', 'kernel', 'safe today'],
}, [
  ['A longer key takes far longer to guess by brute force.', 'key length', { b: [null, 'ok'] }],
  ['A short key falls quickly.', 'DES: 56 bits', { a: ['broken', 'bad', 'lock'] }],
  ['An algorithm is only trusted until someone breaks it.', 'window of validity', { e: ['weakness', 'a'] }],
  ['So build your system to swap it out easily.', 'SHA-1 → SHA-256', { e: ['replaced', 'ok'] }],
]);

scene('crypto-algo', 'Zero keys: cryptographic hashes', 'Anything in, fixed size out', {
  a: ['book', 'message', 'client', 'any length'],
  b: ['grinder', 'hash', 'kernel', 'no key'],
  c: ['cert', 'digest', 'mem', 'fixed size'],
}, [
  ['A hash takes a message of any length.', 'h(m)', { a: ['AAAA', 'a'] }],
  ['It grinds it into a short number.', 'h(m) = (m * m) % 4321', { b: [null, 'a'], c: ['2242', 'ok'] }, [['a', 'b', ''], ['b', 'c', '']]],
  ['A different message gives a different number.', 'SHA-256 is a real one', { a: ['BBBB', 'a'], c: ['893', 'ok'] }, [['a', 'b', ''], ['b', 'c', '']]],
]);

scene('crypto-algo', 'The four hash properties', 'What makes a hash strong', {
  l: ['grinder', 'easy', 'proc', 'fast to do'],
  r: ['door', 'one-way', 'kernel', 'no way back'],
  s: ['lock-shut', 'weak', 'mem', 'no twin of x'],
  t: ['shield', 'strong', 'client', 'no twins at all'],
}, [
  ['Computing the hash is fast.', 'easy to compute', { l: [null, 'a'] }],
  ['From the hash you cannot get the message back.', 'preimage resistance', { r: [null, 'a'] }],
  ['Given one message, you cannot find another with its hash.', 'weak collision resistance', { s: [null, 'a'] }],
  ['You cannot find any two messages with the same hash.', 'strong collision resistance', { t: [null, 'a'] }],
]);

scene('crypto-algo', 'Two keys: asymmetric (public-key) crypto', 'Lock with one, open with the other', {
  a: ['thread', 'Alice', 'proc', 'has message'],
  b: ['lock', 'Bob’s box', 'kernel', 'open'],
  c: ['thread2', 'Bob', 'client', 'private key'],
  e: ['key', 'public key', 'mem', 'anyone'],
}, [
  ['Bob shares his public key with everyone.', 'public key', { e: [null, 'a'] }, [['c', 'e', '']]],
  ['Alice locks her message with it.', 'encrypt with public key', { b: ['locked', 'ok', 'lock-shut'], a: ['sent', 'ok'] }, [['a', 'b', 'msg']]],
  ['The public key cannot open it again.', 'not even Alice', { a: ['cannot open', 'bad'] }],
  ['Only Bob’s private key opens it.', 'decrypt with private key', { b: ['opened', 'ok', 'lock'], c: ['reads it', 'ok', 'key-private'] }, [['c', 'b', 'open', 'ok']]],
]);

scene('crypto-algo', 'Making key pairs', 'Easy forwards, very hard back', {
  a: ['coins', 'two primes', 'mem', 'p and q'],
  b: ['gear', 'multiply', 'kernel', 'idle'],
  c: ['key', 'n = pq', 'client', 'public'],
}, [
  ['RSA starts with two very large primes, kept secret.', 'p, q', { a: [null, 'a'] }],
  ['Multiplying them is easy.', 'n = p × q', { b: ['easy', 'ok'], c: [null, 'a'] }, [['a', 'b', ''], ['b', 'c', '']]],
  ['Splitting n back into p and q is very hard.', 'factoring', { b: ['very hard', 'bad'] }, [['c', 'b', '?', 'b']]],
  ['That one-way step is what keeps the private key safe.', 'ed25519 uses curves instead', { a: ['stays secret', 'ok', 'key-private'] }],
]);

scene('crypto-algo', 'Secret, verified, or both', 'Which key you use decides', {
  a: ['thread', 'Alice', 'proc', 'sender'],
  b: ['sheet', 'message', 'file', 'plain'],
  c: ['thread2', 'Bob', 'client', 'receiver'],
}, [
  ['To keep it secret, use Bob’s public key. Only Bob can open it.', 'encrypt(Bob public)', { b: ['secret', 'ok', 'lock-shut'] }, [['a', 'b', ''], ['b', 'c', '']]],
  ['To prove it is from Alice, she uses her private key.', 'encode(Alice private)', { b: ['signed', 'a', 'cert'], a: ['private key', 'a'] }, [['a', 'b', ''], ['b', 'c', '']]],
  ['For both: sign with hers, then lock with his.', 'sign, then encrypt', { b: ['both', 'ok', 'lock-shut'], c: ['opens, checks', 'ok'] }, [['a', 'b', ''], ['b', 'c', '']]],
]);

// ── 12.2 Cryptography applications ────────────────────────────
scene('crypto-apps', 'Storing passwords', 'Keep the hash, not the password', {
  a: ['thread', 'You', 'proc', 'type password'],
  b: ['grinder', 'hash', 'kernel', 'one way'],
  c: ['folder', '/etc/shadow', 'file', 'stored hash'],
}, [
  ['When you set a password, only its hash is saved.', 'never plain text', { a: ['"hello"', 'a'], b: [null, 'a'], c: ['2cf2…', 'ok'] }, [['a', 'b', ''], ['b', 'c', '']]],
  ['At login your typing is hashed again.', 'hash(typed)', { b: ['hashing', 'a'] }, [['a', 'b', 'hello']]],
  ['The two hashes are compared.', 'hash(typed) == stored hash', { c: ['match', 'ok'], a: ['logged in', 'ok'] }, [['b', 'c', 'same?', 'ok']]],
  ['A thief who reads the file gets hashes, not passwords.', 'cannot be typed in', { a: ['thief', 'bad', 'ghost'], c: ['only hashes'] }, [['c', 'a', 'stolen', 'b']]],
]);

scene('crypto-apps', 'Rainbow tables and salt', 'A pinch of salt per user', {
  a: ['thread', 'Ann', 'proc', '"hello"'],
  c: ['thread2', 'Ben', 'client', '"hello"'],
  d: ['salt', 'salt 7f', 'mem', 'random'],
  f: ['salt', 'salt c2', 'mem', 'random'],
  e: ['book', 'attacker list', 'kernel', 'ready-made'],
}, [
  ['Without salt, the same password gives the same hash.', 'rainbow table', { e: ['finds both', 'bad'], d: [null, 'dim'], f: [null, 'dim'] }],
  ['Give each user their own random salt.', 'hash(password || salt)', { d: [null, 'a'], f: [null, 'a'] }, [['d', 'a', ''], ['f', 'c', '']]],
  ['Now the two stored hashes are different.', 'salt stored beside hash', { a: ['hash 91ab', 'ok'], c: ['hash 4d07', 'ok'] }],
  ['The ready-made list no longer matches anything.', 'cannot pre-compute', { e: ['useless', 'ok', 'bin'] }],
]);

scene('crypto-apps', 'Secure digests', 'A fingerprint of a file', {
  a: ['parcel', 'download', 'file', 'big file'],
  b: ['grinder', 'sha256sum', 'kernel', 'idle'],
  c: ['cert', 'digest', 'mem', '?'],
}, [
  ['The site publishes the digest of its file.', 'sha256sum', { c: ['e293…', 'a'] }],
  ['You hash what you downloaded and compare.', 'same digest', { b: ['hashing', 'a'], c: ['e293… ✓', 'ok'] }, [['a', 'b', ''], ['b', 'c', '']]],
  ['Change one byte and the digest changes completely.', 'corrupted', { a: ['1 byte off', 'bad'], c: ['8b10… ✗', 'bad'] }, [['a', 'b', ''], ['b', 'c', '', 'b']]],
]);

scene('crypto-apps', 'Chain of trust and HTTPS', 'Who vouches for whom', {
  a: ['laptop', 'your OS', 'mem', 'root of trust'],
  b: ['cert', 'DigiCert', 'kernel', 'authority'],
  c: ['server', 'Instagram', 'client', 'website'],
}, [
  ['Your OS came with DigiCert’s public key.', 'root of trust', { a: [null, 'a'] }, [['a', 'b', 'trusts']]],
  ['DigiCert signed Instagram’s certificate.', 'digital certificate', { b: ['signs', 'a'] }, [['b', 'c', 'vouches']]],
  ['So the browser trusts Instagram’s key and shares a secret with it.', 'public-key first', { a: ['verified', 'ok'], c: ['trusted', 'ok'] }, [['a', 'c', 'secret', 'ok']]],
  ['After that, fast symmetric encryption carries everything.', 'HTTPS', { a: ['same key', 'ok', 'key'], c: ['same key', 'ok', 'key'] }, [['a', 'c', 'locked data', 'ok']]],
]);

scene('crypto-apps', 'SSH keys', 'Log in without a password', {
  a: ['laptop', 'your laptop', 'proc', 'no keys'],
  b: ['key', 'public key', 'mem', 'none yet'],
  c: ['server', 'CSIL', 'client', 'locked'],
}, [
  ['ssh-keygen makes a pair. The private one stays with you.', 'ssh-keygen -t ed25519', { a: ['private key', 'a'], b: ['made', 'ok'] }, [['a', 'b', 'make']]],
  ['You put the public key on the server.', '~/.ssh/authorized_keys', { c: ['has .pub', 'ok'] }, [['b', 'c', 'add']]],
  ['At login, your laptop proves it has the private key.', 'the private key is never sent', { a: ['signs', 'a'], c: ['checks', 'a'] }, [['a', 'c', 'proof']]],
  ['You are in.', 'ssh yourID@csil-cpu01.csil.sfu.ca -p24', { c: ['welcome', 'ok', 'server'], a: ['logged in', 'ok'] }],
]);

scene('crypto-apps', 'Hash collisions and the birthday attack', 'Two contracts, one hash', {
  a: ['sheet', 'good copy', 'proc', '$100,000'],
  b: ['grinder', 'hash', 'kernel', 'idle'],
  c: ['sheet', 'bad copy', 'client', '$100 million'],
  e: ['cert', 'signature', 'mem', 'none'],
}, [
  ['In a class of 30, two likely share a birthday: about 70%.', 'any matching pair', { b: ['30 people', 'a', 'cake'] }],
  ['Make many versions of both contracts until two hashes match.', 'extra spaces, commas', { b: ['same hash!', 'a', 'grinder'] }, [['a', 'b', ''], ['c', 'b', '']]],
  ['The customer signs the harmless one.', 'signs h(m)', { e: ['signed', 'ok'] }, [['a', 'e', 'sign', 'ok']]],
  ['Swap in the bad one. The signature still fits.', 'collision', { a: ['swapped out', 'dim'], e: ['still valid', 'bad'] }, [['c', 'e', 'swap', 'b']]],
]);
