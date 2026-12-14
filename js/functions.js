// CMPT201 LAB — the C functions the coding activities use: signature, what each parameter means and what
// comes back. Written once here; each activity shows the ones its solution calls (see lecture.js).
// name: [#include, signature, [[parameter, meaning]], returns]

const FUNCS = {
  // ── Printing and errors ─────────────────────────────────────────
  printf: ['stdio.h', 'int printf(const char *format, ...);', [
    ['format', 'The text to print. %d = int, %s = string, %c = char, %lu = unsigned long, %p = address, \\n = new line.'],
    ['...', 'One value for each % in format, in the same order.']], 'Number of characters printed, or negative on error.'],
  fprintf: ['stdio.h', 'int fprintf(FILE *stream, const char *format, ...);', [
    ['stream', 'Where to write: stdout, stderr or a file from fopen().'],
    ['format', 'Same as printf().'], ['...', 'The values for the % marks.']], 'Number of characters written, or negative on error.'],
  puts: ['stdio.h', 'int puts(const char *s);', [['s', 'String to print. A new line is added for you.']], 'Non-negative, or EOF on error.'],
  perror: ['stdio.h', 'void perror(const char *s);', [['s', 'Your label. It prints the label, then why the last system call failed (errno).']], 'Nothing.'],
  exit: ['stdlib.h', 'void exit(int status);', [['status', '0 or EXIT_SUCCESS = fine, EXIT_FAILURE = something went wrong.']], 'Never returns. Flushes printf buffers, then ends the process.'],
  _exit: ['unistd.h', 'void _exit(int status);', [['status', 'Exit status, same meaning as exit().']], 'Never returns. Ends at once, without flushing printf buffers.'],

  // ── Processes ───────────────────────────────────────────────────
  fork: ['unistd.h', 'pid_t fork(void);', [], '0 in the child, the child’s PID in the parent, -1 if it failed.'],
  getpid: ['unistd.h', 'pid_t getpid(void);', [], 'This process’s PID.'],
  getppid: ['unistd.h', 'pid_t getppid(void);', [], 'The parent’s PID.'],
  execlp: ['unistd.h', 'int execlp(const char *file, const char *arg, ..., (char *) NULL);', [
    ['file', 'Program to run, searched for in PATH (like "ls").'],
    ['arg', 'argv[0]: by habit the program name again.'],
    ['...', 'The other arguments, one by one (like "-l"). The list must end with (char *) NULL.']], 'Only returns if it failed (-1). On success your program is replaced.'],
  wait: ['sys/wait.h', 'pid_t wait(int *wstatus);', [['wstatus', 'Where to store how the child ended. NULL if you don’t care.']], 'PID of the child that ended, or -1 if there are no children.'],
  waitpid: ['sys/wait.h', 'pid_t waitpid(pid_t pid, int *wstatus, int options);', [
    ['pid', 'Which child to wait for. -1 = any child.'],
    ['wstatus', 'Where to store how it ended. NULL if you don’t care.'],
    ['options', '0 = wait until it ends. WNOHANG = don’t wait.']], 'The child’s PID, 0 with WNOHANG if it is still running, or -1 on error.'],
  WIFEXITED: ['sys/wait.h', 'WIFEXITED(wstatus)', [['wstatus', 'The int that wait() or waitpid() filled in.']], 'True if the child ended normally (return or exit).'],
  WEXITSTATUS: ['sys/wait.h', 'WEXITSTATUS(wstatus)', [['wstatus', 'The same int. Only use this when WIFEXITED is true.']], 'The child’s exit status, 0 to 255.'],
  sleep: ['unistd.h', 'unsigned int sleep(unsigned int seconds);', [['seconds', 'How long to pause.']], '0, or the seconds left if a signal woke it early.'],
  usleep: ['unistd.h', 'int usleep(useconds_t usec);', [['usec', 'Microseconds to pause. 1000000 = 1 second.']], '0, or -1 on error.'],

  // ── Signals ─────────────────────────────────────────────────────
  sigaction: ['signal.h', 'int sigaction(int signum, const struct sigaction *act, struct sigaction *oldact);', [
    ['signum', 'Which signal to catch. SIGINT = CTRL-C. SIGKILL and SIGSTOP can’t be caught.'],
    ['act', 'The new action. Set .sa_handler to your function void f(int sig), .sa_flags to 0 or SA_RESTART, and clear .sa_mask with sigemptyset().'],
    ['oldact', 'Where to save the old action. Usually NULL.']], '0, or -1 on error.'],
  sigemptyset: ['signal.h', 'int sigemptyset(sigset_t *set);', [['set', 'The set of signals to empty, such as &act.sa_mask.']], '0, or -1 on error.'],
  kill: ['signal.h', 'int kill(pid_t pid, int sig);', [['pid', 'The process to signal.'], ['sig', 'Which signal: SIGINT, SIGTERM, SIGKILL…']], '0, or -1 on error.'],

  // ── Memory and strings ──────────────────────────────────────────
  malloc: ['stdlib.h', 'void *malloc(size_t size);', [['size', 'Bytes you want, often sizeof(*ptr).']], 'Pointer to memory that is not cleared, or NULL if it failed.'],
  free: ['stdlib.h', 'void free(void *ptr);', [['ptr', 'A pointer from malloc(). Don’t use it after this.']], 'Nothing.'],
  memset: ['string.h', 'void *memset(void *s, int c, size_t n);', [['s', 'Start of the memory.'], ['c', 'Byte to fill with, 0 to clear.'], ['n', 'How many bytes.']], 's.'],
  strncpy: ['string.h', 'char *strncpy(char *dest, const char *src, size_t n);', [
    ['dest', 'Where to copy to.'], ['src', 'The string to copy.'],
    ['n', 'Most bytes to copy. Use sizeof(dest) - 1 on zeroed memory so it still ends with \\0.']], 'dest.'],
  strlen: ['string.h', 'size_t strlen(const char *s);', [['s', 'A string.']], 'Its length, not counting the final \\0.'],
  toupper: ['ctype.h', 'int toupper(int c);', [['c', 'One character.']], 'The capital letter, or c unchanged.'],

  // ── Files ───────────────────────────────────────────────────────
  open: ['fcntl.h', 'int open(const char *pathname, int flags, mode_t mode);', [
    ['pathname', 'The file to open.'],
    ['flags', 'One of O_RDONLY, O_WRONLY, O_RDWR. Add with |: O_CREAT (make it if missing), O_TRUNC (empty it), O_APPEND (write at the end).'],
    ['mode', 'Permissions for a new file, only used with O_CREAT. S_IRUSR | S_IWUSR = you can read and write.']], 'A file descriptor, or -1 on error.'],
  read: ['unistd.h', 'ssize_t read(int fd, void *buf, size_t count);', [
    ['fd', 'Where to read from. STDIN_FILENO = keyboard.'], ['buf', 'Where to put the bytes.'], ['count', 'Most bytes to read.']], 'Bytes read, 0 at end of file (or the other side closed), -1 on error.'],
  write: ['unistd.h', 'ssize_t write(int fd, const void *buf, size_t count);', [
    ['fd', 'Where to write to. STDOUT_FILENO = screen.'], ['buf', 'The bytes to send.'], ['count', 'How many bytes.']], 'Bytes written, or -1 on error.'],
  close: ['unistd.h', 'int close(int fd);', [['fd', 'The file descriptor you are done with.']], '0, or -1 on error.'],
  lseek: ['unistd.h', 'off_t lseek(int fd, off_t offset, int whence);', [
    ['fd', 'An open file.'], ['offset', 'How many bytes to move. Can be negative.'],
    ['whence', 'Move from: SEEK_SET = start, SEEK_CUR = current spot, SEEK_END = end.']], 'The new position counted from the start, or -1 on error.'],
  remove: ['stdio.h', 'int remove(const char *pathname);', [['pathname', 'File to delete, such as an old socket file before bind().']], '0, or -1 on error.'],
  fopen: ['stdio.h', 'FILE *fopen(const char *pathname, const char *mode);', [
    ['pathname', 'The file to open.'], ['mode', '"r" = read, "w" = write (creates or empties), "a" = add at the end.']], 'A FILE pointer, or NULL if it failed.'],
  fflush: ['stdio.h', 'int fflush(FILE *stream);', [['stream', 'Which stream’s buffer to push out now.']], '0, or EOF on error.'],
  fclose: ['stdio.h', 'int fclose(FILE *stream);', [['stream', 'The FILE to close. Flushes its buffer first.']], '0, or EOF on error.'],
  stat: ['sys/stat.h', 'int stat(const char *pathname, struct stat *statbuf);', [
    ['pathname', 'The file to ask about.'], ['statbuf', 'Gets filled in: .st_mode (type and permissions), .st_size, .st_ino, .st_nlink.']], '0, or -1 on error.'],
  fstat: ['sys/stat.h', 'int fstat(int fd, struct stat *statbuf);', [
    ['fd', 'An open file.'], ['statbuf', 'Gets filled in. .st_size is the file size.']], '0, or -1 on error.'],
  S_ISREG: ['sys/stat.h', 'S_ISREG(mode)', [['mode', 'The .st_mode from stat().']], 'True if it is a normal file.'],
  S_ISDIR: ['sys/stat.h', 'S_ISDIR(mode)', [['mode', 'The .st_mode from stat().']], 'True if it is a folder.'],

  // ── Sockets ─────────────────────────────────────────────────────
  socket: ['sys/socket.h', 'int socket(int domain, int type, int protocol);', [
    ['domain', 'AF_UNIX = same machine, AF_INET = IPv4 network.'],
    ['type', 'SOCK_STREAM = connection (TCP), SOCK_DGRAM = separate messages (UDP).'],
    ['protocol', '0 = the default for that type.']], 'A file descriptor, or -1 on error.'],
  bind: ['sys/socket.h', 'int bind(int sockfd, const struct sockaddr *addr, socklen_t addrlen);', [
    ['sockfd', 'Your socket.'],
    ['addr', 'The address to claim. Fill a struct sockaddr_un (.sun_family, .sun_path) or sockaddr_in (.sin_family, .sin_port, .sin_addr), then cast to (struct sockaddr *).'],
    ['addrlen', 'sizeof that struct.']], '0, or -1 on error.'],
  listen: ['sys/socket.h', 'int listen(int sockfd, int backlog);', [['sockfd', 'A bound stream socket.'], ['backlog', 'How many clients may wait in line.']], '0, or -1 on error.'],
  accept: ['sys/socket.h', 'int accept(int sockfd, struct sockaddr *addr, socklen_t *addrlen);', [
    ['sockfd', 'The listening socket.'], ['addr', 'Gets the client’s address. NULL if you don’t care.'], ['addrlen', 'Pointer to the size of addr, or NULL.']], 'A new file descriptor for that client, or -1. It waits until someone connects.'],
  connect: ['sys/socket.h', 'int connect(int sockfd, const struct sockaddr *addr, socklen_t addrlen);', [
    ['sockfd', 'Your socket.'], ['addr', 'The server’s address.'], ['addrlen', 'sizeof that struct.']], '0, or -1 on error.'],
  setsockopt: ['sys/socket.h', 'int setsockopt(int sockfd, int level, int optname, const void *optval, socklen_t optlen);', [
    ['sockfd', 'Your socket.'], ['level', 'SOL_SOCKET.'], ['optname', 'SO_REUSEADDR lets you restart on the same port right away.'],
    ['optval', 'Pointer to an int set to 1 (on).'], ['optlen', 'sizeof that int.']], '0, or -1 on error.'],
  sendto: ['sys/socket.h', 'ssize_t sendto(int sockfd, const void *buf, size_t len, int flags, const struct sockaddr *dest_addr, socklen_t addrlen);', [
    ['sockfd', 'Your datagram socket.'], ['buf', 'The bytes to send.'], ['len', 'How many bytes.'], ['flags', '0.'],
    ['dest_addr', 'Who to send to.'], ['addrlen', 'sizeof that struct.']], 'Bytes sent, or -1 on error.'],
  recvfrom: ['sys/socket.h', 'ssize_t recvfrom(int sockfd, void *buf, size_t len, int flags, struct sockaddr *src_addr, socklen_t *addrlen);', [
    ['sockfd', 'Your datagram socket.'], ['buf', 'Where to put the message.'], ['len', 'Size of buf.'], ['flags', '0.'],
    ['src_addr', 'Gets the sender’s address, so you can reply. Or NULL.'], ['addrlen', 'Pointer to the size of src_addr (set it before the call), or NULL.']], 'Bytes received, or -1 on error.'],
  htons: ['arpa/inet.h', 'uint16_t htons(uint16_t hostshort);', [['hostshort', 'A 16-bit number, usually the port.']], 'The number in network byte order (big-endian).'],
  htonl: ['arpa/inet.h', 'uint32_t htonl(uint32_t hostlong);', [['hostlong', 'A 32-bit number, such as INADDR_ANY (any of this machine’s addresses).']], 'The number in network byte order.'],
  inet_pton: ['arpa/inet.h', 'int inet_pton(int af, const char *src, void *dst);', [
    ['af', 'AF_INET for IPv4.'], ['src', 'Address as text, like "127.0.0.1".'], ['dst', 'Where the binary address goes, such as &addr.sin_addr.']], '1 = worked, 0 = not a valid address, -1 = unknown af.'],

  // ── Pipes and shared memory ─────────────────────────────────────
  pipe: ['unistd.h', 'int pipe(int pipefd[2]);', [['pipefd', 'Gets two descriptors: pipefd[0] reads, pipefd[1] writes.']], '0, or -1 on error.'],
  mkfifo: ['sys/stat.h', 'int mkfifo(const char *pathname, mode_t mode);', [
    ['pathname', 'Name of the named pipe to create.'], ['mode', 'Permissions, such as S_IRUSR | S_IWUSR.']], '0, or -1 on error.'],
  mmap: ['sys/mman.h', 'void *mmap(void *addr, size_t length, int prot, int flags, int fd, off_t offset);', [
    ['addr', 'NULL = let the kernel pick the address.'], ['length', 'Bytes to map.'],
    ['prot', 'What you may do: PROT_READ, PROT_WRITE.'],
    ['flags', 'MAP_SHARED = others see your changes, MAP_PRIVATE = your own copy. Add MAP_ANONYMOUS for memory with no file.'],
    ['fd', 'The file to map, or -1 with MAP_ANONYMOUS.'], ['offset', 'Where in the file to start, usually 0.']], 'Pointer to the memory, or MAP_FAILED on error.'],
  munmap: ['sys/mman.h', 'int munmap(void *addr, size_t length);', [['addr', 'What mmap() gave you.'], ['length', 'The same length.']], '0, or -1 on error.'],
  shm_open: ['sys/mman.h', 'int shm_open(const char *name, int oflag, mode_t mode);', [
    ['name', 'Starts with /, like "/myshm".'], ['oflag', 'Like open(): O_RDWR, O_CREAT…'], ['mode', 'Permissions, such as S_IRUSR | S_IWUSR.']], 'A file descriptor, or -1 on error.'],
  ftruncate: ['unistd.h', 'int ftruncate(int fd, off_t length);', [
    ['fd', 'An open file or shared memory object.'], ['length', 'The new size. A new shared memory object starts at 0.']], '0, or -1 on error.'],
  shm_unlink: ['sys/mman.h', 'int shm_unlink(const char *name);', [['name', 'The name given to shm_open().']], '0, or -1. The memory goes away once everyone unmaps it.'],

  // ── Threads ─────────────────────────────────────────────────────
  pthread_create: ['pthread.h', 'int pthread_create(pthread_t *thread, const pthread_attr_t *attr, void *(*start_routine)(void *), void *arg);', [
    ['thread', 'Where the new thread’s ID is stored.'], ['attr', 'Thread settings. NULL for the defaults.'],
    ['start_routine', 'The function the thread runs: takes a void *, returns a void *.'], ['arg', 'What gets passed to that function.']], '0, or an error number (not -1).'],
  pthread_join: ['pthread.h', 'int pthread_join(pthread_t thread, void **retval);', [
    ['thread', 'The ID of the thread to wait for.'], ['retval', 'Where its return value goes. NULL to ignore it.']], '0, or an error number.'],
  pthread_mutex_lock: ['pthread.h', 'int pthread_mutex_lock(pthread_mutex_t *mutex);', [
    ['mutex', 'Address of the lock (start it with PTHREAD_MUTEX_INITIALIZER). Waits if another thread holds it.']], '0, or an error number.'],
  pthread_mutex_unlock: ['pthread.h', 'int pthread_mutex_unlock(pthread_mutex_t *mutex);', [['mutex', 'A lock this thread holds.']], '0, or an error number.'],
  gettid: ['unistd.h', 'pid_t gettid(void);', [], 'This thread’s ID. Needs #define _GNU_SOURCE above the includes.'],
};
