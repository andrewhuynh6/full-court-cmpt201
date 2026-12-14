// CMPT201 LAB — 3D scenes for lecture 10 (networking). Format: viz-scene-kit.js.

// ── 10.1 Sockets ──────────────────────────────────────────────
scene('sockets', 'The networking stack', 'Down one side, up the other', {
  a: ['laptop', 'your app', 'proc', 'Application'],
  b: ['router', 'the network', 'kernel', 'wire or wifi'],
  c: ['server', 'web server', 'client', 'Application'],
}, [
  ['Your program only talks to the top layer.', 'Application layer', { a: [null, 'a'] }],
  ['Each layer hands the message to the one below.', 'Application → Transport → IP → Link', { a: ['going down', 'a'] }, [['a', 'b', 'send']]],
  ['The signals cross the network.', 'Physical layer', { b: [null, 'a'], a: ['sent', 'ok'] }],
  ['On the other side the message climbs back up.', 'Link → IP → Transport → Application', { c: ['received', 'ok'] }, [['b', 'c', 'up']]],
]);

scene('sockets', 'What each layer does', 'Four jobs, four layers', {
  a: ['globe', 'Application', 'proc', 'HTTP, FTP'],
  c: ['shield', 'Transport', 'client', 'TCP, UDP'],
  d: ['router', 'IP', 'mem', 'IP address'],
  f: ['mailbox', 'Link', 'file', 'MAC address'],
}, [
  ['Application: what your program is doing.', 'HTTP, FTP', { a: [null, 'a'] }],
  ['Transport: picks the program by port. TCP also makes it reliable and in order.', 'port 80, 443', { c: [null, 'a'] }, [['a', 'c', '']]],
  ['IP: finds the way between networks.', '192.168.7.53', { d: [null, 'a'] }, [['c', 'd', '']]],
  ['Link: delivers inside one local network.', '05:35:5a:30:f9:05', { f: [null, 'a'] }, [['d', 'f', '']]],
]);

scene('sockets', 'socket() and the five syscalls', 'A socket is your end of the line', {
  a: ['laptop', 'Program', 'proc', 'no socket'],
  b: ['door', 'socket', 'kernel', 'none'],
  c: ['server', 'Other side', 'client', 'waiting'],
}, [
  ['socket() asks the kernel for an endpoint.', 'socket(AF_INET, SOCK_STREAM, 0)', { a: [null, 'a'] }, [['a', 'b', 'socket']]],
  ['You get back a file descriptor.', 'fd = 3', { b: ['fd 3', 'ok', 'door-open'], a: ['has fd 3', 'ok'] }, [['b', 'a', '3', 'ok']]],
  ['connect() reaches the other side.', 'connect()', { a: ['connecting', 'a'], c: ['connected', 'ok'] }, [['b', 'c', 'connect']]],
  ['Then you send and receive, even with plain read() and write().', 'send(), recv()', { c: ['reads', 'ok'] }, [['a', 'b', 'data'], ['b', 'c', 'data']]],
]);

scene('sockets', 'The UDP call sequence', 'Like sending a text message', {
  a: ['laptop', 'Client', 'client', 'ready'],
  c: ['server', 'Server', 'proc', 'bound'],
}, [
  ['The server binds, then waits for a message. No listen or accept.', 'bind(), recvfrom()', { c: ['waiting', 'a'] }],
  ['The client just sends, giving the address each time.', 'sendto()', { a: ['sends', 'a'] }, [['a', 'c', 'hi']]],
  ['The server learns who sent it and replies to them.', 'recvfrom() gives the sender', { c: ['replies', 'a'], a: ['waiting'] }, [['c', 'a', 'ok', 'ok']]],
  ['A message can get lost, and nobody is told.', 'Not reliable', { a: ['sends', 'a'], c: ['nothing came', 'bad'] }, [['a', 'c', 'lost', 'b']]],
]);

scene('sockets', 'Local sockets with AF_UNIX', 'The address is a file path', {
  a: ['thread2', 'Client', 'client', 'same computer'],
  b: ['sheet', '/tmp/sock', 'file', 'not there'],
  c: ['thread', 'Server', 'proc', 'same computer'],
}, [
  ['An old socket file may be left over, so remove it first.', 'remove(path)', { c: [null, 'a'] }],
  ['bind() creates the file.', 'bind(fd, &addr, sizeof(addr))', { b: ['created', 'ok'], c: ['bound', 'a'] }, [['c', 'b', 'bind']]],
  ['The client connects using the same path.', 'connect()', { a: ['connecting', 'a'] }, [['a', 'b', 'path']]],
  ['Now the two processes talk, without any network.', 'AF_UNIX', { a: ['talking', 'ok'], c: ['talking', 'ok'] }, [['a', 'c', 'data', 'ok']]],
]);

// ── 10.2 Internet sockets ─────────────────────────────────────
scene('afinet', 'IPv4 addresses and sockaddr_in', 'A struct that holds an address', {
  b: ['mailbox', 'sockaddr_in', 'kernel', 'empty'],
  d: ['globe', 'sin_family', 'proc', '?'],
  e: ['door', 'sin_port', 'client', '?'],
  f: ['server', 'sin_addr', 'mem', '?'],
}, [
  ['An internet address lives in one struct.', 'struct sockaddr_in', { b: [null, 'a'] }],
  ['The family says it is IPv4.', 'sin_family = AF_INET', { d: ['AF_INET', 'ok'] }, [['b', 'd', '']]],
  ['The port picks the program.', 'sin_port', { e: ['8000', 'ok'] }, [['b', 'e', '']]],
  ['The address picks the machine: 4 bytes.', 'sin_addr.s_addr', { f: ['192.168.7.2', 'ok'], b: ['filled', 'ok'] }, [['b', 'f', '']]],
]);

scene('afinet', 'Addresses: inet_pton and inet_ntop', 'Text to bytes and back', {
  a: ['sheet', 'text', 'client', '"127.0.0.1"'],
  b: ['gear', 'converter', 'kernel', 'idle'],
  c: ['ram', '4 bytes', 'mem', 'empty'],
}, [
  ['People write an address as text.', 'presentation form', { a: [null, 'a'] }],
  ['inet_pton() turns the text into binary.', 'inet_pton(AF_INET, text, &addr)', { b: ['pton', 'a'], c: ['7f 00 00 01', 'ok'] }, [['a', 'b', ''], ['b', 'c', '']]],
  ['inet_ntop() turns binary back into text.', 'inet_ntop(AF_INET, &addr, buf, len)', { b: ['ntop', 'a'], a: ['"127.0.0.1"', 'ok'] }, [['c', 'b', ''], ['b', 'a', '']]],
]);

scene('afinet', 'Special addresses: loopback and wildcard', 'Stay home, or listen everywhere', {
  b: ['server', 'Server', 'proc', 'one machine'],
  d: ['router', 'wifi card', 'mem', '192.168.7.2'],
  e: ['router', 'ethernet', 'mem', '10.0.0.5'],
  f: ['laptop', 'loopback', 'kernel', '127.0.0.1'],
}, [
  ['127.0.0.1 means this machine. Nothing leaves it.', 'INADDR_LOOPBACK', { f: [null, 'a'] }, [['b', 'f', '']]],
  ['A machine can have several cards, each with its own address.', 'wifi, Ethernet', { d: [null, 'a'], e: [null, 'a'] }],
  ['bind() to the wildcard to listen on all of them.', 'INADDR_ANY', { b: ['INADDR_ANY', 'ok'], d: [null, 'ok'], e: [null, 'ok'], f: [null, 'ok'] }, [['d', 'b', ''], ['e', 'b', ''], ['f', 'b', '']]],
]);

scene('afinet', 'Ports', 'Which door on the machine?', {
  b: ['laptop', 'Client', 'client', 'port ?'],
  d: ['door', 'port 22', 'mem', 'SSH'],
  e: ['door', 'port 80', 'proc', 'HTTP'],
  f: ['door', 'port 8000', 'file', 'your app'],
}, [
  ['One machine has many ports. Each picks one socket.', 'IP address + port', { d: [null, 'a'], e: [null, 'a'], f: [null, 'a'] }],
  ['Well-known ports let clients know where to look.', '22 = SSH, 80 = HTTP', { e: [null, 'ok', 'door-open'] }, [['b', 'e', '80']]],
  ['A client that never calls bind() is given a spare port.', 'ephemeral port', { b: ['port 51544', 'ok'], e: [null, '', 'door'] }],
]);

scene('afinet', 'htons, htonl, ntohs and ntohl', 'Flip before you send', {
  a: ['ram', 'your machine', 'proc', '39 30'],
  b: ['gear', 'htons()', 'kernel', 'idle'],
  c: ['router', 'network', 'client', 'empty'],
}, [
  ['Many machines store 12345 with the small byte first.', '0x3039 stored as 39 30', { a: [null, 'a'] }],
  ['htons() puts the big byte first before sending.', 'htons(8000), htonl(addr)', { b: ['swaps', 'a'] }, [['a', 'b', '39 30']]],
  ['The network always carries big endian.', 'network byte order', { c: ['30 39', 'ok'] }, [['b', 'c', '30 39', 'ok']]],
  ['Reading it back, ntohs() flips it again.', 'ntohs(), ntohl()', { b: ['ntohs', 'a'], a: ['39 30', 'ok'] }, [['c', 'b', ''], ['b', 'a', '']]],
]);

scene('afinet', 'Setting up an AF_INET TCP address', 'Server waits, client knocks', {
  a: ['laptop', 'Client', 'client', 'not set'],
  c: ['server', 'Server', 'proc', 'not set'],
}, [
  ['The server fills in port 8000 and accepts any of its addresses.', 'htons(8000), INADDR_ANY', { c: ['any : 8000', 'a'] }],
  ['It binds and listens. No socket file is made.', 'bind(), listen()', { c: ['listening', 'ok'] }],
  ['The client converts the server’s IP text and uses the same port.', 'inet_pton(), htons(8000)', { a: ['ip : 8000', 'a'] }],
  ['Then it connects.', 'connect()', { a: ['connected', 'ok'], c: ['accepted', 'ok'] }, [['a', 'c', 'connect', 'ok']]],
]);

scene('afinet', 'Host names, recv() and send()', 'Look the name up first', {
  a: ['laptop', 'Client', 'client', 'knows a name'],
  b: ['book', 'name lookup', 'kernel', 'getaddrinfo'],
  c: ['server', 'Server', 'proc', 'sfu.ca'],
}, [
  ['You have a host name, not an IP address.', 'getaddrinfo()', { a: [null, 'a'] }, [['a', 'b', 'name?']]],
  ['It returns the matching addresses, ready to use.', 'list of IP + port structs', { b: ['found', 'ok'] }, [['b', 'a', 'IP', 'ok']]],
  ['Connect, then send() and recv() on the socket.', 'send(), recv()', { a: ['talking', 'ok'], c: ['talking', 'ok'] }, [['a', 'c', 'data']]],
  ['MSG_PEEK looks at the data but leaves it there.', 'recv(fd, buf, n, MSG_PEEK)', { a: ['peeking', 'a'] }, [['c', 'a', 'peek']]],
]);

// ── 10.3 Many clients ─────────────────────────────────────────
scene('multiclient', 'The problem: many clients', 'One waiter, one table', {
  a: ['laptop', 'Client A', 'client', 'connected'],
  b: ['server', 'Server', 'proc', 'idle'],
  c: ['laptop', 'Client B', 'file', 'waiting'],
}, [
  ['The server accepts client A and calls read() on it.', 'accept(), read()', { b: ['reading A', 'a'] }, [['a', 'b', '']]],
  ['A is silent, so read() blocks.', 'blocking call', { b: ['stuck on A', 'bad'], a: ['says nothing', 'dim'] }],
  ['B has data ready, but the server never looks.', 'B waits too', { c: ['ignored', 'bad'] }, [['c', 'b', 'hello?', 'b']]],
]);

scene('multiclient', 'Idea 2: non-blocking sockets', 'Keep checking everyone', {
  a: ['laptop', 'Client A', 'client', 'quiet'],
  b: ['server', 'Server', 'proc', 'looping'],
  c: ['laptop', 'Client B', 'file', 'quiet'],
}, [
  ['Non-blocking read() returns at once, so the server asks each in turn.', 'O_NONBLOCK', { b: ['check A', 'a'] }, [['b', 'a', 'any?']]],
  ['Nothing from A, so it moves to B.', 'returns -1, EAGAIN', { b: ['check B', 'a'] }, [['b', 'c', 'any?']]],
  ['It goes round and round even when nothing happens.', 'busy-wait', { b: ['CPU 100%', 'bad'] }, [['b', 'a', 'any?', 'b'], ['b', 'c', 'any?', 'b']]],
  ['But when B does send, it is picked up.', 'no extra threads', { c: ['sends', 'ok'], b: ['got B', 'ok'] }, [['c', 'b', 'data', 'ok']]],
]);

scene('multiclient', 'epoll in three calls', 'Let the kernel ring the bell', {
  a: ['thread', 'Server', 'proc', 'starting'],
  b: ['bell', 'epoll', 'kernel', 'not made'],
  c: ['laptop', 'clients', 'client', '3 sockets'],
}, [
  ['First make the monitor.', 'epoll_create1(0)', { b: ['ready', 'a'] }, [['a', 'b', 'create']]],
  ['Tell it which descriptors to watch.', 'epoll_ctl(ep, EPOLL_CTL_ADD, fd, &ev)', { b: ['watching 3', 'ok'] }, [['a', 'b', 'add']]],
  ['Then sleep until something is ready.', 'epoll_wait()', { a: ['asleep', 'dim'] }],
  ['A client sends data. The kernel wakes you and says which one.', 'only the ready ones', { c: ['one sends', 'a'], b: ['ring!', 'a'], a: ['handles it', 'ok'] }, [['c', 'b', 'data'], ['b', 'a', 'ready', 'ok']]],
]);

scene('multiclient', 'Matching each idea to its problem', 'What each design costs', {
  a: ['thread', 'loop', 'client', 'simple'],
  b: ['clock', 'non-blocking', 'proc', 'no threads'],
  c: ['server', 'threads', 'mem', 'clean'],
  e: ['bell', 'epoll', 'kernel', 'sleeps'],
}, [
  ['A simple accept-then-read loop serves one client at a time.', 'one socket', { a: ['one at a time', 'bad'] }],
  ['A non-blocking loop wastes CPU by always checking.', 'busy-wait', { b: ['wastes CPU', 'bad'] }],
  ['A thread per client uses a lot of RAM.', 'C10K problem', { c: ['uses RAM', 'bad'] }],
  ['epoll is cheap to run, but the code is harder.', 'I/O multiplexing', { e: ['harder code', 'ok'] }],
]);
