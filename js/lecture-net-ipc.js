// "From lecture" exercises for lectures 10 to 12.
(() => {

const spot = (n, what, ans, exp, shown, term) => ({ slide: 12, title: `Spot the address ${n} of 3`, q: `Which of these is ${what}?`,
  opts: ['8001', '19:02:16:08:07:01', '153.10.23.103', '0xF532 5E85 0005 235F'], ans, exp,
  frames: [[[['C', 'proc', what.replace(/^an? /, ''), shown, 'ok']], [], exp, term]] });

const server = (mine, theirs) => [
  [[['C', 'kernel', 'socket()', 'a new endpoint', 'a']], [], 'First make the socket. It is not connected to anything yet.', 'socket()'],
  [[['L', 'proc', 'server', 'bind, then listen', 'a'], ['R', 'kernel', 'socket', 'has an address']], [['L', 'R', 'bind']], 'Give it an address, then open it for callers.', 'bind() then listen()'],
  [[['L', 'proc', 'server', 'accept()', 'ok'], ['R', 'client', 'client', 'connect()', 'a']], [['R', 'L', 'knock', 'ok']], 'accept() waits for a client and gives back a new socket for it.', 'accept()'],
  [[['L', 'proc', 'server', mine], ['R', 'client', 'client', theirs]], [['R', 'L', 'data']], 'Now they talk, and close when done.', 'read(), write(), close()'],
];
const calls = (n, slide, list, ans, exp, frames) => ({ slide, title: `Whose calls? ${n} of 3`,
  q: `Which program most likely uses all of these (in some order): <code>${list}</code>?`,
  opts: ['UDP client', 'UDP server', 'TCP client', 'TCP server'], ans, exp, frames });

const sock = (type, body) => `#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/un.h>
#include <unistd.h>

static void die(const char *what) { perror(what); exit(1); }

int main(void) {
  int fd = socket(AF_UNIX, ${type}, 0);
  if (fd == -1) die("socket");

  struct sockaddr_un addr;
  memset(&addr, 0, sizeof addr);
  addr.sun_family = AF_UNIX;
  strncpy(addr.sun_path, "chat.sock", sizeof addr.sun_path - 1);

${body}
}`;

const inet = body => `#include <arpa/inet.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <unistd.h>

static void die(const char *what) { perror(what); exit(1); }

int main(void) {
  int fd = socket(AF_INET, SOCK_STREAM, 0);
  if (fd == -1) die("socket");

  struct sockaddr_in addr;
  memset(&addr, 0, sizeof addr);
  addr.sin_family = AF_INET;
  addr.sin_port = htons(8000);
${body}
}`;

const chat = (who, other, first, second) => [
  [[['L', 'client', 'client', 'you type a line', 'a'], ['R', 'proc', 'server', who]], [], first[0], first[1]],
  [[['L', 'client', 'client', 'sends it'], ['R', 'proc', 'server', 'prints it', 'ok']], [['L', 'R', other, 'ok']], second[0], second[1]],
];

LECTURE.sockets = [
  spot(1, 'an IP address', 2, 'Four numbers from 0 to 255, separated by dots.', '153.10.23.103', 'IPv4 address'),
  spot(2, 'a MAC address', 1, 'Six pairs of hex digits. It names a network card.', '19:02:16:08:07:01', 'Link layer'),
  spot(3, 'a port number', 0, 'One small number that picks which program on the machine.', '8001', 'Transport layer'),
  { slide: 20, title: 'The TCP server’s order', q: 'Which order would a TCP server most likely use?',
    opts: ['socket, bind, listen, read, accept, write, close', 'socket, bind, listen, accept, read, write, close', 'socket, bind, listen, accept, write, read, close', 'socket, bind, write, listen, accept, read, close'], ans: 1,
    exp: 'You cannot read before accept() gives you a connection, and a server usually hears the request before it replies.',
    frames: server('read, then write', 'write, then read') },
  { slide: 23, title: 'The UDP server’s order', q: 'Which order would a UDP server most likely use?',
    opts: ['socket, bind, sendto, recvfrom, close', 'socket, bind, listen, sendto, close', 'socket, bind, read, write, close', 'socket, bind, recvfrom, sendto, close'], ans: 3,
    exp: 'UDP has no listen or accept. The server must receive first, because that is how it learns who to answer.',
    frames: [
      [[['L', 'proc', 'server', 'bound, waiting'], ['R', 'client', 'client', 'sendto()', 'a']], [['R', 'L', 'message']], 'No connection: a message just arrives, carrying the sender’s address.', 'recvfrom()'],
      [[['L', 'proc', 'server', 'sendto()', 'ok'], ['R', 'client', 'client', 'gets the reply']], [['L', 'R', 'reply', 'ok']], 'The server replies to that address.', 'sendto()'],
    ] },
  calls(1, 24, 'connect, close, read, socket, write', 2, 'Only the side that starts a TCP conversation calls connect().', [
    [[['L', 'client', 'TCP client', 'connect()', 'a'], ['R', 'proc', 'server', 'listening']], [['L', 'R', 'connect']], 'The client reaches out.', 'connect()']]),
  calls(2, 25, 'bind, close, recvfrom, sendto, socket', 1, 'recvfrom/sendto means datagrams (UDP), and binding a known address is what a server does.', [
    [[['L', 'proc', 'UDP server', 'bind()', 'a'], ['R', 'client', 'anyone', 'sends a datagram']], [['R', 'L', 'datagram']], 'It waits at a known address for datagrams from anyone.', 'recvfrom() / sendto()']]),
  calls(3, 26, 'accept, bind, close, listen, read, socket, write', 3, 'listen() and accept() only exist on a TCP server.', server('read, write', 'connect')),
  { slide: 27, title: 'TCP chat over AF_UNIX', q: 'Write a server and a client. Whatever you type in the client shows up in the server. Use <code>AF_UNIX</code>.',
    hint: 'Server: <code>socket, bind, listen, accept, read</code>. Client: <code>socket, connect, write</code>. <code>bind()</code> fails if the socket file is left over, so <code>remove()</code> it first.',
    files: [
      { name: 'server.c', code: sock('SOCK_STREAM', `  remove("chat.sock");   // bind() fails if the file is left over
  if (bind(fd, (struct sockaddr *)&addr, sizeof addr) == -1) die("bind");
  if (listen(fd, 5) == -1) die("listen");

  for (;;) {
    int client = accept(fd, NULL, NULL);
    if (client == -1) die("accept");
    char buf[128];
    ssize_t n;
    while ((n = read(client, buf, sizeof buf)) > 0)
      write(STDOUT_FILENO, buf, n);
    close(client);
  }`) },
      { name: 'client.c', code: sock('SOCK_STREAM', `  if (connect(fd, (struct sockaddr *)&addr, sizeof addr) == -1) die("connect");

  char buf[128];
  ssize_t n;
  while ((n = read(STDIN_FILENO, buf, sizeof buf)) > 0)
    if (write(fd, buf, n) != n) die("write");
  close(fd);`) },
    ],
    run: 'clang server.c -o server && clang client.c -o client\n./server      # terminal 1\n./client      # terminal 2, then type', see: 'Each line you type in terminal 2 appears in terminal 1. Ctrl+D ends the client.',
    frames: chat('accept() done', 'write', ['The client’s read() picks up your line from the keyboard.', 'STDIN_FILENO'], ['It travels through a connected stream, in order.', 'SOCK_STREAM']) },
  { slide: 30, title: 'UDP chat over AF_UNIX', q: 'The same chat, with datagrams.',
    hint: 'No <code>listen</code>, <code>accept</code> or <code>connect</code>. Server uses <code>recvfrom()</code>, client uses <code>sendto()</code>. The type is <code>SOCK_DGRAM</code>.',
    files: [
      { name: 'server.c', code: sock('SOCK_DGRAM', `  remove("chat.sock");
  if (bind(fd, (struct sockaddr *)&addr, sizeof addr) == -1) die("bind");

  for (;;) {
    char buf[128];
    ssize_t n = recvfrom(fd, buf, sizeof buf, 0, NULL, NULL);
    if (n == -1) die("recvfrom");
    write(STDOUT_FILENO, buf, n);
  }`) },
      { name: 'client.c', code: sock('SOCK_DGRAM', `  char buf[128];
  ssize_t n;
  while ((n = read(STDIN_FILENO, buf, sizeof buf)) > 0)
    if (sendto(fd, buf, n, 0, (struct sockaddr *)&addr, sizeof addr) != n)
      die("sendto");
  close(fd);`) },
    ],
    run: 'clang server.c -o server && clang client.c -o client\n./server      # terminal 1\n./client      # terminal 2, then type', see: 'Lines appear in the server, one datagram each.',
    frames: chat('recvfrom()', 'sendto', ['No connection is set up. The client just addresses each message.', 'SOCK_DGRAM'], ['Each line is one separate datagram.', 'sendto() / recvfrom()']) },
];

LECTURE.afinet = [
  { slide: 12, title: 'TCP chat over the network', q: 'Turn the chat into an <code>AF_INET</code> one: the server listens on port 8000, and the client connects to <code>127.0.0.1</code>.',
    hint: 'Swap <code>sockaddr_un</code> for <code>sockaddr_in</code>. Use <code>htons()</code> for the port, <code>INADDR_ANY</code> on the server and <code>inet_pton()</code> on the client. No file to remove.',
    files: [
      { name: 'server.c', code: inet(`  addr.sin_addr.s_addr = htonl(INADDR_ANY);

  int yes = 1;   // lets you restart the server right away
  setsockopt(fd, SOL_SOCKET, SO_REUSEADDR, &yes, sizeof yes);
  if (bind(fd, (struct sockaddr *)&addr, sizeof addr) == -1) die("bind");
  if (listen(fd, 5) == -1) die("listen");

  for (;;) {
    int client = accept(fd, NULL, NULL);
    if (client == -1) die("accept");
    char buf[128];
    ssize_t n;
    while ((n = read(client, buf, sizeof buf)) > 0)
      write(STDOUT_FILENO, buf, n);
    close(client);
  }`) },
      { name: 'client.c', code: inet(`  if (inet_pton(AF_INET, "127.0.0.1", &addr.sin_addr) != 1) die("inet_pton");
  if (connect(fd, (struct sockaddr *)&addr, sizeof addr) == -1) die("connect");

  char buf[128];
  ssize_t n;
  while ((n = read(STDIN_FILENO, buf, sizeof buf)) > 0)
    if (write(fd, buf, n) != n) die("write");
  close(fd);`) },
    ],
    run: 'clang server.c -o server && clang client.c -o client\n./server      # terminal 1\n./client      # terminal 2, then type', see: 'The same chat, now addressed by IP and port.',
    frames: chat('port 8000', 'write', ['The address is now an IP plus a port, both in network byte order.', 'htons(8000)'], ['127.0.0.1 means “this same machine”.', 'inet_pton()']) },
];

const match = (n, idea, ans, exp, state, term) => ({ slide: 9, title: `Server designs ${n} of 3`, q: `What is the main problem with this design: <strong>${idea}</strong>?`,
  opts: ['More complex code', 'Handles only one socket at a time', 'Uses too much memory and kernel overhead', 'Wastes CPU time'], ans, exp,
  frames: [
    [[['L', 'proc', 'server', state, 'a'], ['R', 'client', 'many clients', 'mostly quiet']], [['R', 'L', 'sockets']], exp, term],
  ] });

LECTURE.multiclient = [
  match(1, 'non-blocking I/O in a loop', 3, 'It keeps asking every socket “anything?” even when all are quiet.', 'spinning', 'Busy polling'),
  match(2, 'epoll() watching the sockets', 0, 'It sleeps until something is ready, so it is efficient, but there is more to set up and manage.', 'asleep until ready', 'epoll_create, epoll_ctl, epoll_wait'),
  match(3, 'one thread per client', 2, 'Every thread needs its own stack and scheduling, which adds up with thousands of clients.', '1000s of threads', 'Thread per connection'),
];

LECTURE.pipes = [
  { slide: 14, title: 'Down a pipe and back', q: 'The parent sends a string to the child. The child sends it back in upper case. The parent prints it.',
    hint: 'One pipe only goes one way, so make two. Close the ends you do not use, or <code>read()</code> never sees end of file.',
    code: String.raw`#include <ctype.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/wait.h>
#include <unistd.h>

int main(void) {
  int down[2], up[2];
  if (pipe(down) == -1 || pipe(up) == -1) { perror("pipe"); exit(1); }

  pid_t pid = fork();
  if (pid == -1) { perror("fork"); exit(1); }
  if (pid == 0) {                       // child
    close(down[1]);
    close(up[0]);
    char c;
    while (read(down[0], &c, 1) > 0) {
      c = toupper((unsigned char)c);
      write(up[1], &c, 1);
    }
    _exit(0);                           // exit closes its ends
  }

  close(down[0]);                       // parent
  close(up[1]);
  const char *msg = "hello from parent\n";
  write(down[1], msg, strlen(msg));
  close(down[1]);                       // child now sees end of file

  char buf[64];
  ssize_t n;
  while ((n = read(up[0], buf, sizeof buf)) > 0)
    write(STDOUT_FILENO, buf, n);
  wait(NULL);
}`,
    run: 'clang upper.c -o upper && ./upper', see: '<code>HELLO FROM PARENT</code>',
    frames: [
      [[['L', 'proc', 'parent', 'writes hello', 'a'], ['R', 'proc', 'child', 'reading'], ['BC', 'kernel', 'pipe down']], [['L', 'BC', 'hello'], ['BC', 'R', 'hello']], 'The string goes down the first pipe.', 'write(down[1]) then read(down[0])'],
      [[['L', 'proc', 'parent', 'reads HELLO', 'ok'], ['R', 'proc', 'child', 'upper-cases', 'a'], ['BC', 'kernel', 'pipe up']], [['R', 'BC', 'HELLO', 'ok'], ['BC', 'L', 'HELLO', 'ok']], 'It comes back up the second one.', 'write(up[1]) then read(up[0])'],
      [[['L', 'proc', 'parent', 'closed down[1]', 'ok'], ['R', 'proc', 'child', 'sees EOF', 'ok']], [], 'Closing the write end is how the child knows there is no more.', 'read() returns 0'],
    ] },
  { slide: 19, title: 'Talk through a FIFO', q: 'Two separate programs: one creates a FIFO and reads from it, the other writes a string into it.',
    hint: 'Only the reader calls <code>mkfifo()</code>. The writer just <code>open()</code>s the same name with <code>O_WRONLY</code>.',
    files: [
      { name: 'reader.c', code: String.raw`#include <errno.h>
#include <fcntl.h>
#include <stdio.h>
#include <stdlib.h>
#include <sys/stat.h>
#include <unistd.h>

int main(void) {
  if (mkfifo("myfifo", S_IRUSR | S_IWUSR) == -1 && errno != EEXIST) {
    perror("mkfifo");
    exit(1);
  }
  int fd = open("myfifo", O_RDONLY);   // waits for a writer
  if (fd == -1) { perror("open"); exit(1); }

  char buf[64];
  ssize_t n;
  while ((n = read(fd, buf, sizeof buf)) > 0)
    write(STDOUT_FILENO, buf, n);
  close(fd);
}` },
      { name: 'writer.c', code: String.raw`#include <fcntl.h>
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>

int main(void) {
  int fd = open("myfifo", O_WRONLY);
  if (fd == -1) { perror("open"); exit(1); }
  write(fd, "hello fifo\n", 11);
  write(STDOUT_FILENO, "sent: hello fifo\n", 17);
  close(fd);
}` },
    ],
    run: 'clang reader.c -o reader && clang writer.c -o writer\n./reader &\nsleep 1; ./writer', see: '<code>sent: hello fifo</code> from the writer and <code>hello fifo</code> from the reader.',
    frames: [
      [[['L', 'proc', 'reader', 'mkfifo, open', 'a'], ['R', 'file', 'myfifo', 'a name on disk']], [['L', 'R', 'create']], 'A FIFO is a pipe with a name, so unrelated programs can find it.', 'mkfifo()'],
      [[['L', 'proc', 'reader', 'gets hello', 'ok'], ['R', 'proc', 'writer', 'writes hello', 'a']], [['R', 'L', 'myfifo', 'ok']], 'The writer opens the same name and the bytes flow across.', 'open(O_WRONLY), write()'],
    ] },
];

const mapping = (n, need, ans, exp, state, term) => ({ slide: 10, title: `Which mapping? ${n} of 3`, q: need,
  opts: ['Shared anonymous', 'Private anonymous', 'Shared file', 'Private file'], ans, exp,
  frames: [[[['L', 'proc', 'process', 'mmap()', 'a'], ['R', state[0], state[1], state[2], 'ok']], [['L', 'R', 'maps']], exp, term]] });

const forkMap = (flag) => `char *d1 = malloc(1024);
char *d2 = mmap(NULL, 1024, PROT_READ | PROT_WRITE,
                ${flag} | MAP_ANONYMOUS, -1, 0);
snprintf(d1, 1024, "h_");
snprintf(d2, 1024, "H_");
if (fork() != 0) {          // parent
  sleep(1);
  printf("%s %s\\n", d1, d2);
} else {                    // child
  d1[1] = 'i';
  d2[1] = 'I';
}`;
const forkFrames = (shared) => [
  [[['L', 'proc', 'parent', 'd1 h_  d2 H_', 'a'], ['R', 'proc', 'child', 'd1 h_  d2 H_']], [['L', 'R', 'fork']], 'After fork the child sees the same contents.', 'fork()'],
  [[['L', 'proc', 'parent', 'waiting 1s'], ['R', 'proc', 'child', 'd1 hi  d2 HI', 'a']], [], 'The child changes both strings.', 'd1[1] and d2[1]'],
  [[['L', 'proc', 'parent', shared ? 'prints h_ HI' : 'prints h_ H_', 'ok'], ['R', 'proc', 'child', 'exited', 'dim']], [], shared ? 'The heap copy was private. The shared mapping really is the same memory.' : 'Both were private copies, so the parent saw no change.', shared ? 'MAP_SHARED' : 'MAP_PRIVATE: copy on write'],
];

LECTURE.shm = [
  mapping(1, 'Fast access to a temporary copy of a file.', 3, 'Private file: you see the file’s contents, and your changes stay yours.', ['file', 'file', 'private copy'], 'MAP_PRIVATE on a file'),
  mapping(2, 'Two related processes share a data structure in memory.', 0, 'Shared anonymous: memory with no file behind it, visible to parent and child.', ['mem', 'memory', 'no file, shared'], 'MAP_SHARED | MAP_ANONYMOUS'),
  mapping(3, 'Many processes edit a file, see each other’s edits, and the file changes on disk.', 2, 'Shared file: writes go to the file and everyone mapping it sees them.', ['file', 'file', 'changes saved'], 'MAP_SHARED on a file'),
  { slide: 11, title: 'Print a file through mmap', q: 'Take one file name on the command line, map the whole file and print it.',
    hint: 'Start from the example in <code>man mmap</code>. Get the length with <code>fstat()</code>, and drop the offset and length arguments.',
    code: String.raw`#include <fcntl.h>
#include <stdio.h>
#include <stdlib.h>
#include <sys/mman.h>
#include <sys/stat.h>
#include <unistd.h>

static void die(const char *what) { perror(what); exit(1); }

int main(int argc, char *argv[]) {
  if (argc != 2) { fprintf(stderr, "usage: %s file\n", argv[0]); exit(1); }

  int fd = open(argv[1], O_RDONLY);
  if (fd == -1) die("open");
  struct stat info;
  if (fstat(fd, &info) == -1) die("fstat");
  if (info.st_size == 0) return 0;      // mmap refuses length 0

  char *data = mmap(NULL, info.st_size, PROT_READ, MAP_PRIVATE, fd, 0);
  if (data == MAP_FAILED) die("mmap");
  write(STDOUT_FILENO, data, info.st_size);
  munmap(data, info.st_size);
  close(fd);
}`,
    run: 'clang mcat.c -o mcat && ./mcat mcat.c', see: 'The file’s contents, like <code>cat</code>.',
    frames: [
      [[['L', 'file', 'file on disk'], ['R', 'proc', 'your memory', 'data points here', 'a']], [['L', 'R', 'mmap']], 'mmap() makes the file show up as an array in memory.', 'mmap()'],
      [[['L', 'proc', 'your memory', 'data[0...]'], ['R', 'proc', 'screen', 'file contents', 'ok']], [['L', 'R', 'write', 'ok']], 'No read() needed: just use the pointer.', 'write(1, data, size)'],
    ] },
  { slide: 18, title: 'Private mapping and fork', q: 'What does the parent print?', code: forkMap('MAP_PRIVATE'),
    opts: ['h_ H_', 'h_ HI', 'hi H_', 'hi HI'], ans: 0,
    exp: 'Heap memory and a private mapping are both copied for the child, so its changes stay in the child. (This assumes the child runs within the 1 second.)',
    frames: forkFrames(false) },
  { slide: 19, title: 'When do you need shm_open()?', q: 'When do you actually need <code>shm_open()</code>?',
    opts: ['Whenever two processes share memory', 'When parent and child share memory without calling fork()', 'When two unrelated processes share memory', 'When two processes share a file they both know the name of'], ans: 2,
    exp: 'Parent and child can inherit a shared mapping through fork(). Unrelated processes need a name to meet at.',
    frames: [
      [[['L', 'proc', 'program A', 'no shared parent', 'a'], ['R', 'proc', 'program B', 'no shared parent', 'a'], ['BC', 'mem', '"/demo"', 'a named object', 'ok']], [['L', 'BC', 'open'], ['R', 'BC', 'open']], 'Both open the same name, then mmap it.', 'shm_open() + mmap()'],
    ] },
  { slide: 20, title: 'Shared mapping and fork', q: 'Now the mapping is shared. What does the parent print?', code: forkMap('MAP_SHARED'),
    opts: ['h_ H_', 'h_ HI', 'hi H_', 'hi HI'], ans: 1,
    exp: 'd1 is on the heap, which is copied on fork. d2 is a shared mapping, so the parent sees the child’s change. (This assumes the child runs within the 1 second.)',
    frames: forkFrames(true) },
  { slide: 21, title: 'Pass a number through shared memory', q: 'Two programs take the name of a shared memory object. One writes an integer into it; the other reads it.',
    hint: 'Writer: <code>shm_open(O_CREAT | O_RDWR)</code>, <code>ftruncate()</code>, <code>mmap(MAP_SHARED)</code>. Reader: open the same name and map it.',
    files: [
      { name: 'writer.c', code: String.raw`#include <fcntl.h>
#include <stdio.h>
#include <stdlib.h>
#include <sys/mman.h>
#include <sys/stat.h>
#include <unistd.h>

static void die(const char *what) { perror(what); exit(1); }

int main(int argc, char *argv[]) {
  if (argc != 2) { fprintf(stderr, "usage: %s /name\n", argv[0]); exit(1); }

  int fd = shm_open(argv[1], O_CREAT | O_RDWR, S_IRUSR | S_IWUSR);
  if (fd == -1) die("shm_open");
  if (ftruncate(fd, sizeof(int)) == -1) die("ftruncate");

  int *p = mmap(NULL, sizeof(int), PROT_READ | PROT_WRITE, MAP_SHARED, fd, 0);
  if (p == MAP_FAILED) die("mmap");
  *p = 42;
}` },
      { name: 'reader.c', code: String.raw`#include <fcntl.h>
#include <stdio.h>
#include <stdlib.h>
#include <sys/mman.h>
#include <unistd.h>

static void die(const char *what) { perror(what); exit(1); }

int main(int argc, char *argv[]) {
  if (argc != 2) { fprintf(stderr, "usage: %s /name\n", argv[0]); exit(1); }

  int fd = shm_open(argv[1], O_RDONLY, 0);
  if (fd == -1) die("shm_open");

  int *p = mmap(NULL, sizeof(int), PROT_READ, MAP_SHARED, fd, 0);
  if (p == MAP_FAILED) die("mmap");
  printf("%d\n", *p);
  shm_unlink(argv[1]);   // remove the object when done
}` },
    ],
    run: 'clang writer.c -o writer && clang reader.c -o reader\n./writer /demo\n./reader /demo', see: '<code>42</code>. The writer had already exited: the object stays until <code>shm_unlink()</code>.',
    frames: [
      [[['L', 'proc', 'writer', 'stores 42', 'a'], ['R', 'mem', '/demo', '42']], [['L', 'R', 'write']], 'The writer puts the number in the named memory.', '*p = 42;'],
      [[['L', 'proc', 'writer', 'exited', 'dim'], ['R', 'mem', '/demo', '42'], ['BC', 'proc', 'reader', 'prints 42', 'ok']], [['R', 'BC', 'read', 'ok']], 'The memory outlives the writer, so the reader still finds it.', 'shm_unlink() removes it'],
    ] },
];

LECTURE['crypto-algo'] = [
  { slide: 7, title: 'Caesar cipher', q: 'Shift every letter forward by 3. What does <code>HELLO WORLD</code> become?',
    opts: ['EBIIL TLOIA', 'KHOOR ZRUOG', 'IFMMP XPSME', 'LOWOR LDHEL'], ans: 1,
    exp: 'H→K, E→H, L→O, O→R. A secret method like this is weak: once someone learns it, every message is readable.',
    frames: [
      [[['L', 'mem', 'H E L L O'], ['R', 'mem', 'K H O O R', '', 'ok']], [['L', 'R', '+3']], 'Move each letter three places along the alphabet.', 'Shift of 3'],
      [[['L', 'mem', 'W O R L D'], ['R', 'mem', 'Z R U O G', '', 'ok']], [['L', 'R', '+3']], 'Same rule for the second word.', 'The algorithm is the secret'],
    ] },
];

LECTURE['crypto-apps'] = [
  { slide: 18, title: 'Log in with an SSH key', q: 'Make an ed25519 key pair with a passphrase, put the public half on a server you have access to, and log in with it. Then use the SSH agent so you type the passphrase once.',
    hint: '<code>ssh-keygen</code> makes the pair. The public key goes into <code>~/.ssh/authorized_keys</code> on the server.',
    code: 'ssh-keygen -t ed25519 -C "you@example.com"\nls ~/.ssh                      # id_ed25519 (secret), id_ed25519.pub (public)\nssh-copy-id you@server         # adds the .pub line to authorized_keys\nssh you@server                 # asks for the passphrase\n\neval "$(ssh-agent)"            # keep the key in memory\nssh-add                        # type the passphrase once\nssh you@server\nkill "$SSH_AGENT_PID"',
    see: 'You log in with the key instead of the server password, and after <code>ssh-add</code> nothing is asked.',
    frames: [
      [[['L', 'client', 'your computer', 'private key', 'a'], ['R', 'proc', 'server', 'public key']], [['L', 'R', '.pub']], 'Only the public half is copied to the server.', 'authorized_keys'],
      [[['L', 'client', 'your computer', 'signs a challenge', 'a'], ['R', 'proc', 'server', 'checks it', 'ok']], [['L', 'R', 'proof', 'ok']], 'You prove you hold the private key without ever sending it.', 'Public-key authentication'],
    ] },
  { slide: 23, title: 'The birthday attack', q: 'A birthday attack succeeds when the attacker finds…',
    opts: ['Two images that look the same but differ in their bytes', 'Two students with the same birthday', 'A second document matching the hash of one given document', 'A harmless and a harmful document with the same hash'], ans: 3,
    exp: 'The attacker may vary both documents until any two hashes match, which is far easier than matching one fixed document (that is the weak-collision case).',
    frames: [
      [[['L', 'file', 'good contract', 'many variants', 'a'], ['R', 'file', 'evil contract', 'many variants', 'a']], [], 'Make thousands of harmless-looking tweaks to both.', 'Free to choose both'],
      [[['L', 'file', 'good contract', 'hash 9f3c'], ['R', 'file', 'evil contract', 'hash 9f3c', 'bad'], ['BC', 'kernel', 'signature', 'fits both', 'bad']], [['L', 'BC', 'signed'], ['R', 'BC', 'reused', 'b']], 'One pair collides. A signature on the good one also fits the bad one.', 'Collision resistance'],
    ] },
];

['sockets', 'afinet', 'multiclient', 'pipes', 'shm', 'crypto-algo', 'crypto-apps'].forEach(Lecture.addPictures);
})();
