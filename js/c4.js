// CMPT201 LAB — Topic 4: File I/O (slides 09.1 File I/O Calls, 09.2 File Systems)

// ═══ Slides 09.1: File I/O syscalls and buffering ═══
defLesson('t4', {
  id: 'fileio', deck: '09.1 File I/O: Calls', title: 'File I/O Syscalls & Buffering',
  analogy: `Writing to a file is like mailing letters.<br><code>write()</code> drops each letter straight in the postbox (a system call).<br><code>fprintf()</code> collects letters in your desk tray and mails a batch later.<br>Even the post office holds the batch before it arrives.`,
  goals: ['Use open, read, write, close and lseek, and explain the file offset', 'Explain the difference between write() and fprintf(), and file descriptors vs streams', 'Explain user-level and kernel-level buffering, and fflush() vs fsync()'],
  recap: ['Five basic syscalls: <code>open</code>, <code>read</code>, <code>write</code>, <code>close</code>, <code>fcntl</code> (plus <code>lseek</code> to move the offset).', 'The file offset is where read and write happen; both advance it automatically.', '<code>open</code> returns a small non-negative file descriptor; flags like <code>O_CREAT</code>, <code>O_APPEND</code>, <code>O_TRUNC</code> are OR-ed in.', '<code>read</code> returns 0 at end of file; fewer bytes than requested is not an error.', 'stdio (<code>fprintf</code>) buffers data in user space and calls <code>write</code> later; <code>fflush</code> sends it to the kernel; <code>fsync</code> forces the kernel to write to disk.', 'Blocking calls wait; non-blocking (<code>O_NONBLOCK</code>) return immediately.'],
  steps: [
    step('The file offset and the five syscalls',
      `<p><strong>System calls for file I/O</strong></p><ul><li><code>open</code>, <code>read</code>, <code>write</code>, <code>close</code></li><li><code>lseek</code> (move around)</li><li><code>fcntl</code> (file control)</li></ul><p><strong>File offset</strong></p><ul><li>A pointer to a byte in the file: where you are working.</li><li><code>read()</code> and <code>write()</code> both use it (one pointer).</li><li>Both <strong>move it forward</strong> by themselves, so the next call carries on.</li><li><code>lseek()</code> moves it anywhere.</li></ul>`,
      'The offset is why two reads in a row return different bytes.',
      'Forgetting that a read moves the offset, then reading the same bytes twice by mistake.',
      mc('After <code>read(fd, buf, 10)</code> twice in a row, where does the next read begin?', ['Byte 20', 'Byte 10', 'Byte 0', 'Byte 11'], 'Each read advanced the offset by 10, so the next one starts at byte 20.')),
    step('open() and its flags',
      `<p><code>open()</code> takes 2 or 3 arguments:</p>` + codeBlock(`int open(const char *pathname, int flags);
int open(const char *pathname, int flags,
         mode_t mode);`) + `<p><strong>Flags must have one of</strong> <code>O_RDONLY</code>, <code>O_WRONLY</code>, <code>O_RDWR</code>.</p><p><strong>Add more with bitwise OR</strong> (<code>|</code>), which sets more bits:</p><ul><li><code>O_APPEND</code>: every write goes to the end.</li><li><code>O_CREAT</code>: create the file if missing.</li><li><code>O_TRUNC</code>: empty the file when opened for writing.</li><li><code>O_TMPFILE</code>: a temporary file with no name.</li></ul><p><strong>Mode = permissions</strong></p><ul><li>Only used when creating (<code>O_CREAT</code> or <code>O_TMPFILE</code>).</li><li>Read <code>S_I</code> + <code>R</code>/<code>W</code>/<code>X</code> + <code>USR</code>/<code>GRP</code>/<code>OTH</code>.</li><li><code>S_IRWXU</code>: user can read, write, run.</li><li><code>S_IRUSR | S_IWUSR</code>: user can read and write.</li><li>Bit masks: <code>man 2 chmod</code>.</li></ul><p><strong>Returns a file descriptor</strong></p><ul><li>A small non-negative <code>int</code>: your handle on the file.</li><li>It can differ each time you open.</li></ul>`,
      'The flag combination decides whether you create, overwrite or append.',
      'Using O_WRONLY | O_CREAT without a mode. The new file gets unpredictable permissions.',
      mc('Which flags open a file for writing and create it if it is missing?', ['O_WRONLY | O_CREAT', 'O_RDONLY | O_CREAT', 'O_APPEND only', 'O_TRUNC only'], 'O_WRONLY chooses write-only, and O_CREAT creates the file when it does not exist.')),
    step('read() and write()',
      `<p><code>ssize_t write(int fd, const void *buf, size_t count);</code></p><ul><li>Returns the number of bytes written. <code>-1</code> = failed.</li><li>It may write <strong>less</strong> than asked: disk full, or a signal interrupted it.</li><li>Writes at the offset, then moves it by what was written.</li></ul><p><code>ssize_t read(int fd, void *buf, size_t count);</code></p><ul><li>Returns the number of bytes read. <code>-1</code> = failed.</li><li>Reads from the offset, then moves it.</li><li>At or past the end of file: returns <strong>0</strong>.</li><li>Fewer bytes than asked is <strong>not an error</strong>: near the end, a pipe or terminal, or a signal.</li></ul>`,
      'Always use the return value, never the number you asked for.',
      'Assuming read always returns the full count. Loop until you have what you need.',
      mc('What does <code>read()</code> return at the end of a file?', ['0', '-1', 'The file size', 'EOF as a character'], 'A return of 0 means the offset is at or past end of file.')),
    step('close() and lseek()',
      `<p><code>int close(int fd);</code></p><ul><li>Closes the descriptor. Buffered data gets written.</li><li>Returns <code>0</code>, or <code>-1</code> with <code>errno</code> set.</li></ul><p><code>off_t lseek(int fd, off_t offset, int whence);</code></p><p>New position = <code>whence</code> + <code>offset</code>. The offset can be negative.</p><ul><li><code>SEEK_SET</code>: start of file.</li><li><code>SEEK_CUR</code>: where you are now.</li><li><code>SEEK_END</code>: the first byte after the data.</li></ul><p>Seek past the end and write: the gap fills with zeros.</p><p><strong>Example</strong>: the file holds <code>Hello!</code> (6 bytes).</p><ul><li><code>lseek(fd, 4, SEEK_SET)</code>, read 1 byte: <code>o</code></li><li><code>lseek(fd, -1, SEEK_END)</code>, read 1 byte: <code>!</code></li></ul>`,
      'lseek is how a program jumps around inside a file.',
      'Counting from 1. Offsets start at 0, so offset 4 is the fifth byte.',
      mc('A file holds <code>Hello!</code>. After <code>lseek(fd, -1, SEEK_END)</code>, what does a 1-byte read return?', ['!', 'o', 'H', 'nothing'], 'SEEK_END is the first byte after the data (offset 6), so -1 is offset 5, which holds "!".')),
    step('Each open file has its own offset',
      `<p>Where does the offset live?</p><ul><li>In the <strong>open file description</strong> that <code>open()</code> creates.</li><li>Not in the file. Not in the process.</li></ul><p>So:</p><ul><li>Two <code>open()</code> calls = <strong>two offsets</strong>.</li><li><code>dup()</code> and <code>fork()</code> = <strong>one shared offset</strong>.</li></ul>` + codeBlock(`int a = open("f", O_RDONLY);
int b = open("f", O_RDONLY);   // separate offsets
int c = dup(a);     // c and a share one offset`),
      'This is why sequential reads and writes work without passing a position, and why a child continues where its parent stopped.',
      'Thinking the offset is a property of the file itself.',
      mc('After <code>int c = dup(a);</code> you read 5 bytes through <code>c</code>. What is the offset seen through <code>a</code>?', ['Also advanced by 5', 'Unchanged', 'Reset to 0', 'Undefined'], 'a and c refer to one open file description, so they share the offset.'), 'offset'),
    step('Blocking and non-blocking I/O, and fcntl()',
      `<p><strong>Blocking call</strong></p><ul><li>Does not return until it can do the job.</li><li>e.g. <code>read()</code> waits until there is something to read.</li></ul><p><strong>Non-blocking call</strong> (<code>O_NONBLOCK</code>)</p><ul><li>If it cannot do it right now, it returns an error, usually <code>EAGAIN</code>.</li><li>Set it with <code>open()</code>, or with <code>fcntl()</code> + <code>F_SETFL</code>.</li></ul><p><strong><code>fcntl()</code></strong> = file control. It can change a file's flags after opening:</p>` + codeBlock(`int curr_status = fcntl(fd, F_GETFL);
fcntl(fd, F_SETFL, curr_status | O_NONBLOCK);`),
      'Non-blocking I/O is the base for servers that watch many files at once.',
      'Setting O_NONBLOCK and then treating an immediate "nothing yet" return as a failure.',
      mc('What does a non-blocking read do when no data is available?', ['Returns immediately', 'Waits until data arrives', 'Closes the file', 'Reads zeros forever'], 'O_NONBLOCK makes an operation that cannot be done at once return right away.')),
    step('Syscalls vs library functions',
      `<p><strong>System calls</strong>: <code>read()</code>, <code>write()</code>, …</p><ul><li>Take a <strong>file descriptor</strong> (<code>int</code>).</li><li>Go straight to the kernel. Raw bytes.</li></ul><p><strong>stdio library functions</strong></p><ul><li>With <code>f</code>: <code>fprintf</code>, <code>fscanf</code>, <code>fputs</code>, <code>fgets</code></li><li>Without: <code>printf</code>, <code>scanf</code>, <code>puts</code></li><li>Take a <strong>stream</strong> (<code>FILE *</code>).</li></ul><p><strong>A stream</strong> = a file descriptor plus a buffer.</p><p><strong>Why <code>fprintf()</code>?</strong></p><ul><li>It writes into a buffer first, then calls <code>write()</code>.</li><li>Fewer syscalls, so faster.</li><li>This is <strong>buffered I/O</strong>.</li></ul><p><strong>Switching between them</strong></p><ul><li><code>fdopen(fd, "r")</code>: descriptor to stream.</li><li><code>fileno(f)</code>: stream to descriptor.</li></ul>`,
      'This is the answer to "why is there fprintf when write exists?".',
      'Mixing the types: <code>fprintf</code> needs a <code>FILE *</code>, <code>write</code> needs an int.',
      mc('Which is a buffered I/O function?', ['fprintf', 'write', 'read', 'lseek'], 'fprintf is part of stdio. It collects data in a user-space buffer before calling write.')),
    step('User-level buffering and fflush()',
      `<p>What happens to <code>fprintf()</code> data:</p><ul><li>It goes into the <strong>stdio buffer</strong>, in your program's memory.</li><li>Later, <code>write()</code> sends it to the kernel.</li><li>The kernel writes it to disk.</li></ul><p><strong>So</strong>: <code>fprintf()</code>, then sleep with the file open: the file is still empty. Close it and the text appears. It was <strong>buffered</strong>.</p><p><strong>Send it now</strong></p><ul><li><code>fflush()</code>: pushes the buffer to the kernel right away.</li><li><code>setbuf(f, NULL)</code>: no buffering at all. See <code>man setbuf</code>.</li></ul>`,
      'This explains why output sometimes does not appear when a program crashes or sleeps.',
      'Expecting <code>fprintf</code> data to be in the file before it is flushed or closed.',
      mc('A program calls fprintf, then sleeps with the file still open. Why is the file empty?', ['The data is still in the stdio buffer', 'fprintf failed silently', 'sleep deleted the file', 'The kernel refused the write'], 'The data waits in the user-space buffer until fflush or fclose sends it to the kernel.'), 'bufio'),
    step('Kernel buffering and fsync()',
      `<p>The kernel has <strong>buffers</strong> too.</p><ul><li>Even <code>write()</code> data may not be on disk yet.</li><li><code>fsync()</code>: forces the kernel to write it to disk.</li><li><code>O_SYNC</code> in <code>open()</code>: does that automatically.</li></ul><p><strong>Two levels side by side</strong></p><ul><li><code>fflush()</code> flushes <strong>your</strong> buffer. <code>fsync()</code> flushes the <strong>kernel's</strong>.</li><li><code>setbuf(NULL)</code> and <code>O_SYNC</code> both mean "no waiting in a buffer".</li></ul>`,
      'A crash or power loss can still lose data that is only in a buffer.',
      'Believing a successful write() means the bytes are on the disk.',
      mc('Which call forces the KERNEL buffer to be flushed to disk?', ['fsync()', 'fflush()', 'setbuf()', 'lseek()'], 'fflush empties the stdio buffer into the kernel. fsync pushes the kernel buffer to disk.')),
  ],
  practice: [
    mc('Which flag makes every write happen at the end of the file?', ['O_APPEND', 'O_TRUNC', 'O_CREAT', 'O_RDWR'], 'O_APPEND forces writes to the end of the file.'),
    mc('What is the main reason <code>fprintf()</code> makes fewer syscalls than <code>write()</code>?', ['It buffers data and writes in batches', 'It skips the kernel completely', 'It writes only numbers to files', 'It compresses the data it writes'], 'Buffering collects small writes into larger ones, so fewer system calls are needed.'),
    mc('Which pair is correct?', ['fflush flushes the stdio buffer; fsync flushes the kernel buffer', 'fsync flushes the stdio buffer; fflush flushes the kernel buffer', 'Both flush only the CPU cache', 'Neither flushes anything'], 'fflush works at the user level, and fsync works at the kernel level.'),
  ],
  hands: [
    bug('Tap the FALSE statement about file I/O.', ['read() advances the file offset.', 'open() returns a file descriptor.', 'A read that returns fewer bytes than requested is always an error.', 'lseek() moves the file offset.'], 2, 'Fewer bytes than requested is not an error: near the end of a file, or on a pipe or terminal, fewer bytes may be available.'),
    blank('Fill in the blank so the call reports the current offset without moving it.', 'off_t pos = lseek(fd, 0, ____);', ['SEEK_CUR', 'SEEK_SET', 'SEEK_END', 'O_APPEND'], 'SEEK_CUR measures from the current offset, so an offset of 0 just reports it.'),
    order('Put these stdio lines in order so "start" is in the file before the program continues.', ['FILE *f = fopen("log.txt", "w");', 'fputs("start\\n", f);', 'fflush(f);', 'fclose(f);'], 'Open, write into the buffer, flush it out, then close.'),
  ],
  quiz: [
    mc('A file holds <code>Hello!</code> and the offset is 2. After <code>lseek(fd, 4, SEEK_SET)</code> a 1-byte read returns:', ['o', 'l', '!', 'H'], 'SEEK_SET counts from the start of the file, so offset 4 holds "o".'),
    mc('Two separate <code>open()</code> calls on one file each read 8 bytes. The first descriptor reads again. Which bytes does it get?', ['Bytes 8 to 15', 'Bytes 16 to 23', 'Bytes 0 to 7', 'Bytes 4 to 11'], 'Separate open calls have separate offsets. The other read did not move this one.'),
    mc('What does <code>O_TRUNC</code> do?', ['Empties the file when opened for writing', "Appends all new data to the file's end", 'Creates an unnamed temporary file', 'Opens the file strictly for reading only'], 'O_TRUNC truncates the file to zero length when opened for writing.'),
    mc('Why should a program that must not lose data call <code>fsync()</code>?', ['Kernel buffers may not be on disk yet', 'It closes the file descriptor safely', 'It makes fprintf run a lot faster', 'It resets the file offset back to zero'], 'Even after write(), the data may sit in the kernel buffer until it is flushed.'),
    mc('What is a stream (<code>FILE *</code>)?', ['A wrapper around a file descriptor', 'A structure used only by the kernel', 'A special kind of network socket', 'A type of disk partition table'], 'Streams are what stdio functions use. Each wraps an underlying file descriptor.'),
  ],
});

// ═══ Slides 09.2: File systems, inodes and links ═══
defLesson('t4', {
  id: 'filesys', deck: '09.2 File I/O: File Systems', title: 'File Systems, Inodes & Links',
  analogy: `Think of a library catalogue.<br>Each book has one card (the <strong>i-node</strong>) with its details and where it sits.<br>A <strong>hard link</strong> is a second title on the same card.<br>A <strong>soft link</strong> is a sticky note saying "the book is in aisle 7". Move the book and the note is wrong.`,
  goals: ['Explain "everything is a file" and the standard file descriptors', 'Describe partitions, i-nodes, and hard and soft links', 'Explain mounting and the virtual file system'],
  recap: ['UNIX gives access to files, devices, networks and process info through file operations (<code>/proc</code>, <code>/dev</code>, <code>/sys</code>).', 'File descriptors 0, 1, 2 are stdin, stdout, stderr and are always open; fork clones them.', 'A disk is split into partitions, usually each holding a file system.', 'An i-node holds a file\'s metadata (type, permissions, owner, timestamps) and is identified by a number; names live in directories.', 'Hard link: another name for the same file (same i-node); soft link: a separate file containing a path.', 'Mounting attaches file systems to directories (mount points) to form one tree starting at <code>/</code>.'],
  steps: [
    step('Everything is a file',
      `<p>In UNIX, file operations reach many things:</p><ul><li>actual files</li><li><strong>devices</strong> (keyboard, hard drive, LEDs)</li><li><strong>networks</strong></li><li><strong>process information</strong></li></ul><p><strong><code>/proc</code></strong></p><ul><li>System and process info, read with <code>open()</code> / <code>read()</code>.</li><li>Not real files on disk: the kernel fills them in on the fly.</li></ul><ul><li><code>/proc/cpuinfo</code>: CPU</li><li><code>/proc/meminfo</code>: memory</li><li><code>/proc/PID/status</code>: a process</li><li><code>/proc/PID/fd</code>: its file descriptors</li><li><code>/proc/PID/task/TID</code>: a thread</li></ul>`,
      'One small set of calls (open, read, write, close) works on almost everything.',
      'Thinking /proc files are stored on disk.',
      mc('Where can you see a process\'s status information as a file?', ['/proc/PID/status', '/dev/null', '/sys/leds', '/etc/shadow'], '/proc exposes process and system information as files that are not stored on disk.')),
    step('Standard file descriptors',
      `<p>A terminal program always has 3 files open:</p><table class="mini"><tr><th>FD</th><th>Purpose</th><th>POSIX name</th><th>stdio</th></tr><tr><td>0</td><td>Standard input</td><td>STDIN_FILENO</td><td>stdin</td></tr><tr><td>1</td><td>Standard output</td><td>STDOUT_FILENO</td><td>stdout</td></tr><tr><td>2</td><td>Standard error</td><td>STDERR_FILENO</td><td>stderr</td></tr></table><ul><li>The <code>init</code> process opens them.</li><li><code>fork()</code> clones open descriptors, so children have them too.</li></ul><p><strong>Redirect stdout yourself</strong></p>` + codeBlock(`close(STDOUT_FILENO);
open("out.log", O_WRONLY | O_CREAT | O_TRUNC, 0644);
printf("This goes to out.log\\n");`) + `<p><strong>Why it works:</strong></p><ul><li><code>close()</code> frees descriptor 1.</li><li><code>open()</code> takes the <strong>lowest free number</strong>: 1.</li><li><code>printf()</code> prints to descriptor 1.</li></ul>`,
      'The shell uses these numbers to redirect output with > and |.',
      'Writing errors to stdout (1). Errors belong on stderr (2).',
      mc('Which file descriptor number is standard error?', ['2', '0', '1', '3'], '0 is stdin, 1 is stdout and 2 is stderr.'), 'fdtable'),
    step('Device files and /sys',
      `<p>Many devices have a file in <code>/dev/</code>, called a <strong>node</strong>. Some are real (mouse, disk), some virtual:</p><ul><li><code>/dev/null</code>: a "black hole". Whatever you write is thrown away.</li><li><code>/dev/zero</code>: endless null characters.</li><li><code>/dev/random</code>, <code>/dev/urandom</code>: random numbers.</li></ul>` + codeBlock(`# print a random number
od -vAn -N2 -tu2 < /dev/urandom`) + `<p><strong><code>/sys</code></strong> shows kernel-internal info (devices, subsystems):</p><ul><li>control LEDs</li><li>reach secondary processors</li><li>talk to an accelerometer</li></ul><p><strong><code>ioctl()</code></strong></p><ul><li>For I/O that does not fit the read/write model.</li><li>e.g. change the speed of a serial port.</li></ul>`,
      'Even hardware is reached with ordinary file calls.',
      'Expecting to read data back from /dev/null. It discards everything.',
      mc('What happens to data written to <code>/dev/null</code>?', ['It is discarded', 'It is stored in RAM', 'It is sent over the network', 'It fills the disk'], '/dev/null is a black hole that accepts and throws away all data.')),
    step('Disk partitions and file systems',
      `<p>A disk is split into <strong>partitions</strong>.</p><ul><li>See them in <code>/proc/partitions</code>. Windows calls them <code>C:</code>, <code>D:</code>.</li><li>A partition usually holds a <strong>file system</strong> (it manages files and folders).</li><li>Each partition can use a different type.</li></ul><p><strong>Example</strong>: a BeagleY-AI SD card has 2:</p><ul><li>FAT32: config data, readable from Windows.</li><li>EXT4: the rest of Linux.</li></ul><p><strong>What you see</strong></p><ul><li>One file tree starting at <code>/</code>.</li><li>Each partition holds its own tree.</li></ul><p><strong>Swap partition</strong></p><ul><li>Extra room for memory management (paging).</li><li>See <code>/proc/swaps</code>. You don't always need one.</li></ul>`,
      'Partitions let one disk hold several independent file systems.',
      'Thinking one disk can only have one file system.',
      mc('What is a partition typically used as?', ['A file system', 'A CPU cache', 'A kernel thread', 'A process'], 'A partition normally holds a file system; one can also be a swap partition.')),
    step('I-nodes',
      `<p>Every file has an <strong>i-node</strong>.</p><ul><li>It stores <strong>metadata</strong>: type, permissions, owner, timestamps, where the data is.</li><li>It is identified by a number: <code>ls -li</code>, first column.</li><li>The <strong>name is not in it</strong>. A directory entry maps name to number.</li></ul><p><strong>Reading it</strong></p><ul><li><code>stat()</code>, <code>lstat()</code>, <code>fstat()</code> (they make system calls).</li><li>See <code>man 2 stat</code>, <code>man 3 stat</code>, <code>man inode</code>.</li><li><code>S_ISREG(st_mode)</code>: regular file? <code>S_ISDIR(st_mode)</code>: directory?</li></ul>` + codeBlock(`struct stat sb;
stat(path, &sb);
if (S_ISREG(sb.st_mode)) puts("Regular file");
else if (S_ISDIR(sb.st_mode)) puts("Directory");`),
      'Everything about a file except its name and contents is in the i-node.',
      'Saying the i-node holds the file name. A directory entry does.',
      mc('Which command shows i-node numbers?', ['ls -li', 'ls -a', 'cat -n', 'df -h'], '<code>ls -li</code> lists i-node numbers in the first column.')),
    step('Hard links',
      `<p>A <strong>hard link</strong> is <strong>another name</strong> for an existing file.</p><ul><li>Both names have the <strong>same i-node</strong>.</li><li>Make one: <code>ln original link</code></li><li><code>ls -li</code> shows the link count (third column) going up.</li><li>Change one, the other shows it.</li></ul><p><strong>Limits</strong></p><ul><li><strong>No directories</strong> (that would allow circular links).</li><li><strong>Same file system</strong> only.</li></ul><p><strong>How <code>rm</code> works</strong></p><ul><li><code>rm</code> is really <strong>unlink</strong>: it removes one name (<code>unlink()</code>, <code>remove()</code>).</li><li>The file is deleted only when no links are left.</li></ul>`,
      'Changing the content through one name shows through every name.',
      'Thinking rm deletes the file data immediately. It removes one name.',
      mc('When is the data of a file actually deleted?', ['When no links to it are left', 'When rm is run on any one name', 'When the file is closed', 'When its i-node number changes'], 'rm removes one hard link (name). The file goes away when the link count reaches zero.'), 'links'),
    step('Soft links (symbolic links)',
      `<p>A <strong>soft link</strong> (symbolic link) is a <strong>real file of its own</strong>.</p><ul><li>Its content is the <strong>path</strong> to the original.</li><li>It has its <strong>own i-node</strong>.</li><li>Make one: <code>ln -s</code> or <code>symlink()</code></li></ul><p><strong>No hard-link limits</strong></p><ul><li>Directories are fine.</li><li>Other file systems are fine.</li></ul><p><strong>Watch out</strong></p><ul><li>The original's link count does not change.</li><li>Delete the original and the link points to nothing: a <strong>dangling link</strong>.</li></ul>`,
      'A symlink is like a shortcut: it follows a path, not the file itself.',
      'Expecting a symlink to keep working after the original is removed.',
      mc('What is the content of a soft link?', ['The path to the original file', 'A copy of the original data', 'The i-node number of the original', 'Nothing'], 'A symbolic link stores a path, so it breaks if the target is deleted or moved.')),
    step('Setuid, setgid and the sticky bit',
      `<p>Normally a program runs with <strong>your</strong> permissions.</p><p><strong>Setuid</strong>: you run it as its <strong>owner</strong>.</p><ul><li><code>passwd</code> must write <code>/etc/shadow</code>, owned by root.</li><li>With setuid it acts as root.</li></ul><p><strong>Setgid</strong>: you run it as a member of its <strong>group</strong>.</p><p><strong>Sticky bit</strong> (on a shared directory)</p><ul><li>You can delete or rename a file only if you own it or have write permission for it.</li><li>It changes the directory, not file access.</li><li>Set it: <code>chmod +t shared_photos/</code></li></ul><p><strong>Example</strong>: dr-evil puts <code>selfie.jpg</code> in a folder anyone can write.</p><ul><li>No sticky bit: boogieman can delete it.</li><li>Sticky bit: boogieman cannot.</li></ul>`,
      'These optional bits control who may act as whom.',
      'Thinking the sticky bit changes who can read the files in the directory.',
      mc('What does the sticky bit on a shared directory do?', ['Only the owner or a writer can delete or rename a file', 'Makes every file in the directory read-only', 'Lets any user run any program found there', 'Hides the directory from other users'], 'It restricts deleting and renaming inside the directory, even if the directory is world-writable.')),
    step('VFS and mounting',
      `<p><strong>VFS (Virtual File System)</strong></p><ul><li>An interface in the kernel: open, read, write, close, …</li><li>Anything that implements it can act as a Linux file system.</li><li>e.g. <code>/sys</code>, <code>/proc</code>, <code>/dev</code></li></ul><p><strong>Mounting</strong> = joining file trees into one.</p><ul><li>Linux shows <strong>one tree</strong> from <code>/</code>, made of many partitions and disks.</li><li>The folder where one is attached is the <strong>mount point</strong>.</li><li><code>mount</code> attaches, and shows the setup (like <code>/proc/mounts</code>).</li><li><code>umount</code> detaches.</li></ul>` + codeBlock(`mount -t <type> -o <options> <source> <mount_point>

# 100 MB file system in RAM
sudo mount -t tmpfs -o size=100M tmpfs /mnt/ramdisk
# an ISO file
sudo mount -o loop ubuntu-desktop.iso /mnt/iso
# a USB drive
sudo mount -t vfat /dev/sdb1 /mnt/usb`),
      'Mounting is how many partitions and disks look like one file tree.',
      'Confusing the VFS interface with a real file system on disk.',
      mc('What is the directory where a file system is attached called?', ['A mount point', 'A partition', 'An i-node', 'A device node'], 'mount attaches a file system to a target directory known as the mount point.')),
  ],
  practice: [
    mc('What does an i-node NOT contain?', ['The file name', 'The file type', 'The permissions', 'The timestamps'], 'The i-node holds metadata, while the name lives in the directory entry that points to it.'),
    mc('Which file gives you endless zero bytes?', ['/dev/zero', '/dev/null', '/proc/cpuinfo', '/dev/urandom'], '/dev/zero supplies an infinite stream of null characters.'),
    mc('Why can you not create a hard link to a directory?', ['It would allow circular links', 'Directories have no i-node', 'Hard links are read-only', 'Only root may create one'], 'A hard link to a directory could make a child directory link back to its parent.'),
  ],
  hands: [
    bug('Tap the FALSE statement about links.', ['A hard link shares the i-node of the original.', 'A soft link has its own i-node.', 'A soft link must be on the same file system as its target.', 'rm removes one hard link.'], 2, 'Soft links have no such limit: they can cross file systems and point to directories.'),
    blank('Fill in the blank to make a symbolic link.', 'ln ____ original.txt shortcut.txt', ['-s', '-h', '-l', '-i'], '<code>ln -s</code> creates a symbolic (soft) link.'),
    order('Put the steps in order to display whether a path is a directory.', ['struct stat sb;', 'stat(path, &sb);', 'if (S_ISDIR(sb.st_mode))', '    puts("Directory");'], 'Declare the struct, call stat, then test st_mode with S_ISDIR.'),
  ],
  quiz: [
    mc('You hard link <code>b</code> to <code>a</code>, then run <code>rm a</code>. What happens to the data?', ['It stays, because b still names it', 'It is deleted at once', 'It becomes a symlink', 'It moves to /tmp'], 'The link count dropped from 2 to 1, so the file still exists under the name b.'),
    mc('You create a symlink <code>c</code> to <code>a</code>, then run <code>rm a</code>. What is <code>c</code> now?', ['A dangling link', 'A hard link to a', 'A copy of a', 'A directory'], 'c still holds the path to a, which no longer exists.'),
    mc('Which pair is correctly matched?', ['/proc: process and system info; /dev: devices', '/dev: process info; /proc: devices', '/sys: user files; /proc: disks', '/proc: swap; /dev: i-nodes'], '/proc shows system and process information, and /dev holds the device files.'),
    mc('Why does <code>passwd</code> use the setuid bit?', ['It must write to a file owned by root', 'It needs more memory', 'It runs faster', 'It ignores permissions'], 'With setuid, passwd acts as its owner (root) to change the password file.'),
    mc('What does <code>ls -li</code> show about a hard link and its original?', ['The same i-node number', 'Different i-node numbers', 'No i-node number at all', 'A smaller size for the link'], 'Hard links are two names for the same i-node, so the numbers match.'),
  ],
});
