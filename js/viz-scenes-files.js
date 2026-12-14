// CMPT201 LAB — 3D scenes for lecture 09 (file I/O and file systems). Format: viz-scene-kit.js.

// ── 09.1 File I/O calls ───────────────────────────────────────
scene('fileio', 'The file offset and the five syscalls', 'The offset is your bookmark', {
  a: ['thread', 'Program', 'proc', 'fd = 3'],
  b: ['book', 'file', 'file', 'Hello!'],
  c: ['sheet', 'offset', 'mem', '0'],
}, [
  ['An open file has one offset: the spot you are working at.', 'File offset', { c: [null, 'a'] }],
  ['read() takes bytes from that spot and moves it on.', 'read(fd, buf, 2)', { a: ['got He', 'ok'], c: ['2', 'a'] }, [['b', 'a', 'He', 'ok']]],
  ['The next call carries on from there.', 'read(fd, buf, 2)', { a: ['got ll', 'ok'], c: ['4', 'a'] }, [['b', 'a', 'll', 'ok']]],
  ['lseek() moves the offset anywhere you like.', 'lseek(fd, 0, SEEK_SET)', { c: ['0', 'ok'], a: ['rewind', 'a'] }, [['a', 'b', 'lseek']]],
]);

scene('fileio', 'open() and its flags', 'What open() hands back', {
  a: ['thread', 'Program', 'proc', 'wants log.txt'],
  b: ['door', 'kernel', 'kernel', 'checks flags'],
  c: ['sheet', 'log.txt', 'file', 'not there'],
}, [
  ['You ask to write to a file, adding at the end.', 'O_WRONLY | O_APPEND | O_CREAT', { a: [null, 'a'] }, [['a', 'b', 'open()']]],
  ['It is missing, so O_CREAT makes it. The mode sets permissions.', 'S_IRUSR | S_IWUSR', { b: ['creating', 'a', 'door-open'], c: ['new, empty', 'ok'] }, [['b', 'c', 'make']]],
  ['You get back a file descriptor: a small number for this open file.', 'fd = 3', { a: ['has fd 3', 'ok'], b: ['done'] }, [['b', 'a', '3', 'ok']]],
]);

scene('fileio', 'read() and write()', 'The return value tells the truth', {
  a: ['thread', 'Program', 'proc', 'has 6 bytes'],
  c: ['disk', 'file', 'file', 'empty'],
}, [
  ['You ask write() to send 6 bytes.', 'write(fd, buf, 6)', { a: ['sending', 'a'] }, [['a', 'c', 'write']]],
  ['It may write fewer than asked, so check what it returns.', 'returns 4', { c: ['holds 4', 'a'], a: ['2 left', 'bad'] }, [['c', 'a', '4', 'b']]],
  ['Write the rest. -1 would mean it failed.', 'returns 2', { c: ['holds 6', 'ok'], a: ['all sent', 'ok'] }, [['a', 'c', 'write']]],
  ['read() past the end returns 0: end of file.', 'read() == 0', { a: ['got 0: EOF', 'a'] }, [['c', 'a', '0']]],
]);

scene('fileio', 'close() and lseek()', 'Jumping around a file', {
  a: ['thread', 'Program', 'proc', 'fd = 3'],
  b: ['book', 'Hello!', 'file', '6 bytes'],
  c: ['sheet', 'offset', 'mem', '0'],
}, [
  ['SEEK_SET counts from the start.', 'lseek(fd, 4, SEEK_SET)', { c: ['4', 'a'], a: ['reads o', 'ok'] }, [['b', 'a', 'o', 'ok']]],
  ['SEEK_END counts from just after the last byte.', 'lseek(fd, -1, SEEK_END)', { c: ['5', 'a'], a: ['reads !', 'ok'] }, [['b', 'a', '!', 'ok']]],
  ['Seek past the end and write: the gap fills with zeros.', 'lseek(fd, 10, SEEK_SET)', { c: ['10', 'a'], b: ['gap of 0s', 'a'], a: ['writing', 'a'] }, [['a', 'b', 'write']]],
  ['close() gives the descriptor back.', 'close(fd)', { a: ['closed', 'ok'], c: ['gone', 'dim'] }],
]);

scene('fileio', 'Blocking and non-blocking I/O, and fcntl()', 'Wait, or come back later', {
  a: ['thread', 'Program', 'proc', 'wants data'],
  c: ['pipe', 'pipe', 'kernel', 'empty'],
}, [
  ['A blocking read() on an empty pipe just waits.', 'blocking', { a: ['asleep', 'dim'] }, [['a', 'c', 'read']]],
  ['With O_NONBLOCK it returns at once with an error.', 'returns -1, errno = EAGAIN', { a: ['told: later', 'a'] }, [['c', 'a', 'EAGAIN', 'b']]],
  ['So the program can do other work meanwhile.', 'fcntl(fd, F_SETFL, flags | O_NONBLOCK)', { a: ['working', 'ok'] }],
  ['Later, data has arrived and read() succeeds.', 'read() again', { c: ['has data', 'ok'], a: ['got it', 'ok'] }, [['c', 'a', 'data', 'ok']]],
]);

scene('fileio', 'Syscalls vs library functions', 'A shop assistant with a basket', {
  a: ['thread', 'Program', 'proc', 'prints a lot'],
  b: ['parcel', 'stdio buffer', 'mem', 'empty'],
  c: ['gear', 'Kernel', 'kernel', '0 syscalls'],
}, [
  ['fprintf() does not call the kernel right away.', 'FILE * = descriptor + buffer', { a: [null, 'a'] }],
  ['It drops text into a buffer in your program.', 'fprintf(f, "a")', { b: ['a', 'a'] }, [['a', 'b', 'a']]],
  ['More text piles up there. Still no syscall.', 'fprintf(f, "b"); fprintf(f, "c");', { b: ['abc', 'a'] }, [['a', 'b', 'b, c']]],
  ['Then one write() carries it all. Fewer syscalls, faster.', 'write(fd, buf, 3)', { b: ['empty'], c: ['1 syscall', 'ok'] }, [['b', 'c', 'abc', 'ok']]],
]);

scene('fileio', 'Kernel buffering and fsync()', 'Two buffers before the disk', {
  a: ['parcel', 'your buffer', 'mem', 'data'],
  b: ['parcel', 'kernel buffer', 'kernel', 'empty'],
  c: ['disk', 'disk', 'file', 'old data'],
}, [
  ['Your data starts in your program’s buffer.', 'after fprintf()', { a: [null, 'a'] }],
  ['fflush() pushes it to the kernel.', 'fflush(f)', { a: ['empty'], b: ['data', 'a'] }, [['a', 'b', 'fflush']]],
  ['It can still be only in memory. A power cut would lose it.', 'not on disk yet', { b: ['data', 'bad'] }, [], { say: 'power cut = lost', sayLook: 'bad' }],
  ['fsync() forces it onto the disk.', 'fsync(fd)', { b: ['clean', 'ok'], c: ['data', 'ok'] }, [['b', 'c', 'fsync']]],
]);

// ── 09.2 File systems ─────────────────────────────────────────
scene('filesys', 'Everything is a file', 'The same calls for everything', {
  b: ['thread', 'Program', 'proc', 'open, read'],
  d: ['disk', 'a file', 'file', 'on disk'],
  e: ['laptop', 'a device', 'mem', '/dev'],
  f: ['cpu', 'system info', 'kernel', '/proc'],
}, [
  ['A program uses open() and read() for a normal file.', 'open("notes.txt")', { d: [null, 'a'] }, [['b', 'd', 'read']]],
  ['The very same calls talk to a device.', 'open("/dev/urandom")', { e: [null, 'a'] }, [['b', 'e', 'read']]],
  ['And they read facts about the system. The kernel makes them up on the fly.', 'open("/proc/meminfo")', { f: [null, 'a'] }, [['b', 'f', 'read']]],
]);

scene('filesys', 'Device files and /sys', 'Devices that look like files', {
  b: ['thread', 'Program', 'proc', 'writing'],
  d: ['bin', '/dev/null', 'kernel', 'black hole'],
  e: ['coins', '/dev/zero', 'mem', 'endless 0s'],
  f: ['gear', '/dev/urandom', 'file', 'random'],
}, [
  ['Write to /dev/null and it is thrown away.', 'command > /dev/null', { d: [null, 'a'], b: [null, 'a'] }, [['b', 'd', 'junk', 'b']]],
  ['Read /dev/zero and you get zeros for as long as you like.', '/dev/zero', { e: [null, 'a'], b: ['reading'] }, [['e', 'b', '0 0 0']]],
  ['Read /dev/urandom for random numbers.', 'od -vAn -N2 -tu2 < /dev/urandom', { f: [null, 'a'], b: ['got 41873', 'ok'] }, [['f', 'b', 'random', 'ok']]],
]);

scene('filesys', 'Disk partitions and file systems', 'One card, two partitions', {
  b: ['disk', 'SD card', 'kernel', 'one disk'],
  d: ['folder', 'FAT32', 'file', 'config'],
  f: ['folder', 'EXT4', 'mem', 'Linux'],
}, [
  ['One physical disk can be cut into partitions.', '/proc/partitions', { b: [null, 'a'] }],
  ['The BeagleY-AI card keeps config files on FAT32, which Windows can read.', 'partition 1: FAT32', { d: [null, 'a'] }, [['b', 'd', 'part 1']]],
  ['The rest of Linux sits on EXT4. Each partition has its own tree.', 'partition 2: EXT4', { f: [null, 'a'] }, [['b', 'f', 'part 2']]],
]);

scene('filesys', 'I-nodes', 'The name points to the i-node', {
  a: ['sheet', 'directory', 'file', 'name list'],
  b: ['cert', 'i-node 42', 'kernel', 'the facts'],
  c: ['disk', 'data blocks', 'mem', 'the bytes'],
}, [
  ['A directory maps a file name to a number.', '"notes.txt" → 42', { a: ['notes.txt', 'a'] }, [['a', 'b', '42']]],
  ['The i-node holds type, permissions, owner and times. Not the name.', 'stat(), ls -li', { b: ['owner, times', 'a'] }],
  ['It also says where the data is.', 'i-node → blocks', { c: [null, 'a'] }, [['b', 'c', 'find']]],
]);

scene('filesys', 'Soft links (symbolic links)', 'A signpost, not a second door', {
  a: ['cert', 'link', 'client', 'path: orig'],
  b: ['sheet', 'orig', 'file', 'name'],
  c: ['disk', 'data', 'mem', 'Hello'],
}, [
  ['A soft link is its own little file. It holds a path.', 'ln -s orig link', { a: [null, 'a'] }, [['a', 'b', 'path']]],
  ['Opening the link follows the path to the original.', 'cat link', { b: [null, 'a'] }, [['a', 'b', 'follow'], ['b', 'c', 'read']]],
  ['Delete the original name.', 'rm orig', { b: ['deleted', 'bad'], c: ['gone', 'dim'] }],
  ['The signpost now points to nothing.', 'dangling link', { a: ['dangling', 'bad'] }, [['a', 'b', '?', 'b']]],
]);

scene('filesys', 'Setuid, setgid and the sticky bit', 'Who may delete in a shared folder', {
  a: ['thread', 'dr-evil', 'proc', 'owns selfie'],
  b: ['folder', 'shared folder', 'file', 'anyone writes'],
  c: ['ghost', 'boogieman', 'client', 'not owner'],
}, [
  ['dr-evil puts selfie.jpg in a folder anyone can write to.', 'shared_photos/', { b: ['selfie.jpg', 'a'] }, [['a', 'b', 'add']]],
  ['Without the sticky bit, anyone there can delete it.', 'no sticky bit', { b: ['deleted!', 'bad'], c: ['rm', 'a'] }, [['c', 'b', 'rm', 'b']]],
  ['Set the sticky bit on the folder.', 'chmod +t shared_photos/', { b: ['sticky set', 'ok', 'lock-shut'], c: ['not owner'] }],
  ['Now only the owner can remove the file.', 'Operation not permitted', { b: ['selfie.jpg', 'ok'], c: ['blocked', 'bad'] }, [['c', 'b', 'no', 'b']]],
]);

scene('filesys', 'VFS and mounting', 'One tree from many disks', {
  a: ['folder', '/', 'kernel', 'the root'],
  c: ['disk', 'USB drive', 'file', 'its own tree'],
  e: ['folder', '/mnt/usb', 'mem', 'empty folder'],
}, [
  ['Linux shows one file tree that starts at /.', 'one tree', { a: [null, 'a'] }],
  ['A USB drive has a tree of its own, not yet joined.', '/dev/sdb1', { c: [null, 'a'] }],
  ['mount attaches it at a folder: the mount point.', 'sudo mount -t vfat /dev/sdb1 /mnt/usb', { e: ['USB files', 'ok'], c: ['attached', 'ok'] }, [['c', 'e', 'mount'], ['a', 'e', '']]],
  ['open() works the same on it, because it fits the VFS interface.', 'VFS', { e: ['open, read', 'a'] }],
]);
