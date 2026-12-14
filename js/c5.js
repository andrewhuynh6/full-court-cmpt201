// CMPT201 LAB — Topic 5: Networking (slides 10.1 Sockets, 10.2 AF_INET, 10.3 Multiple Clients)

// ═══ Slides 10.1: Networking stack and the socket interface ═══
defLesson('t5', {
  id: 'sockets', deck: '10.1 Networking: Sockets', title: 'The Network Stack & Sockets',
  analogy: `Think of sending a package.<br>Each layer has one job:<br><strong>Application</strong> writes the letter.<br><strong>Transport</strong> tracks it.<br><strong>IP</strong> writes the address.<br><strong>Link</strong> carries it down your street.<br><strong>Physical</strong> is the truck.<br>A <strong>socket</strong> is the post office counter: you hand things to it, and the layers below do the rest.`,
  goals: ['Name the five network layers and their jobs', 'Compare TCP and UDP, and their calls', 'Tell server calls from client calls'],
  recap: ['Layers, bottom-up: Physical, Link (MAC), IP, Transport, Application.', 'MAC: <code>05:35:5a:30:f9:05</code>. IP: <code>192.168.7.53</code>. Port: <code>80</code>, <code>443</code>.', 'Five key calls: <code>socket</code>, <code>bind</code>, <code>listen</code>, <code>accept</code>, <code>connect</code>.', 'TCP (<code>SOCK_STREAM</code>): connection-oriented, in order. UDP (<code>SOCK_DGRAM</code>): connectionless.', 'TCP server: socket, bind, listen, accept, read/write, close.', 'TCP client: socket, connect, write/read, close.', 'UDP server: socket, bind, recvfrom, sendto, close.', 'UDP client: socket, sendto, recvfrom, close.'],
  steps: [
    step('The networking stack',
      `<p>How does software do something complicated like networking? <strong>Layers!</strong></p><ul><li>Each layer provides a service to the layer above it.</li><li>Top to bottom: <strong>Application</strong>, <strong>Transport</strong>, <strong>IP</strong>, <strong>Link (MAC)</strong>, <strong>Physical</strong>.</li></ul><p>Programs can talk:</p><ul><li>across a network (wifi, wired)</li><li>or on the same computer</li></ul>`,
      'Each layer solves its own problem.',
      'Mixing up the order. Physical is at the bottom. Application is at the top.',
      mc('Which layer is directly below the Application layer?', ['Transport', 'IP', 'Link', 'Physical'], 'The stack is Application, Transport, IP, Link (MAC), Physical from top to bottom.')),
    step('What each layer does',
      `<p><strong>Physical</strong></p><ul><li>Sends and receives signals (voltage).</li></ul><p><strong>Link (MAC)</strong> (Medium Access Control)</p><ul><li>Works inside one small <strong>local</strong> network (LAN = Local Area Network).</li><li>Uses <strong>MAC addresses</strong>: <code>05:35:5a:30:f9:05</code></li></ul><p><strong>IP</strong> (Internet Protocol)</p><ul><li>Addressing and routing <strong>between</strong> networks (e.g. wired and wireless).</li><li>IPv4: <code>192.168.7.53</code></li><li>IPv6: <code style="overflow-wrap:anywhere">2001:0db8:0000:0000:0000:ff00:0042:8329</code></li></ul><p><strong>Transport</strong></p><ul><li>Packets can be <strong>lost</strong> (a truck crashes).</li><li>They can arrive <strong>out of order</strong> (different routes).</li><li>They can be <strong>duplicated</strong> (sent again by mistake).</li><li><strong>TCP</strong> protects against all three: an in-order, reliable byte stream.</li><li><strong>UDP</strong> gives no protection: raw datagrams (packets).</li><li>A <strong>port number</strong> (<code>80</code>, <code>443</code>) picks the application.</li></ul><p><strong>Application</strong></p><ul><li>What the app is doing. Common protocols: HTTP, FTP.</li></ul>`,
      'You must tell an IP address, a MAC address and a port apart.',
      'A port is not a computer\'s address. It picks the application on a computer.',
      mc('Which of these is a MAC address?', ['19:02:16:08:07:01', '153.10.23.103', '8001', '0xF5325E850005235F'], 'A MAC address is written as six hex pairs. 153.10.23.103 is an IP address and 8001 is a port.')),
    step('socket() and the five syscalls',
      `<p>A <strong>socket</strong> lets an application talk to another process (local or remote).</p><p><strong>Five key calls:</strong> <code>socket()</code>, <code>bind()</code>, <code>listen()</code>, <code>accept()</code>, <code>connect()</code></p>` + codeBlock(`int socket(int domain, int type, int protocol);`) + `<ul><li>Returns a <strong>file descriptor</strong>.</li><li>Send and receive with <code>send()</code>, <code>recv()</code>, <code>sendto()</code>, <code>recvfrom()</code>.</li><li>Or with plain <code>read()</code> and <code>write()</code>.</li></ul><p><strong>domain</strong>: which protocol (a protocol is a set of rules both sides follow)</p><ul><li><code>AF_UNIX</code>: this computer only</li><li><code>AF_INET</code>: IPv4</li><li><code>AF_INET6</code>: IPv6</li></ul><p><strong>type</strong></p><ul><li><code>SOCK_STREAM</code> (TCP): reliable, in order, two-way byte stream, with a connection</li><li><code>SOCK_DGRAM</code> (UDP): datagrams (packets with a max length), no connection, not reliable</li></ul><p><strong>protocol</strong></p><ul><li>Always <code>0</code> for us.</li><li>Some domains offer more than one. Ours do not need it.</li></ul>`,
      'This one call picks the address type and how you talk.',
      'Passing a protocol number. In this course it is always 0.',
      mc('Which type argument selects TCP?', ['SOCK_STREAM', 'SOCK_DGRAM', 'AF_INET', 'AF_UNIX'], 'SOCK_STREAM is TCP and SOCK_DGRAM is UDP. AF_* values are domains.')),
    step('The TCP call sequence',
      `<p>Two kinds of socket:</p><ul><li><strong>Passive</strong> (server): waits for a connection</li><li><strong>Active</strong> (client): starts the connection</li></ul><p><strong>Server:</strong> <code>socket()</code> → <code>bind()</code> → <code>listen()</code> → <code>accept()</code> → <code>read()</code>/<code>write()</code> → <code>close()</code></p><p><strong>Client:</strong> <code>socket()</code> → <code>connect()</code> → <code>write()</code>/<code>read()</code> → <code>close()</code></p><ul><li><code>bind()</code>: gives the socket an address.</li><li><code>listen()</code>: makes the socket passive. Every socket starts active.</li><li><code>accept()</code>: waits (<strong>blocks</strong>) for a client, then returns a <strong>new</strong> socket for it. The first socket only accepts.</li><li><code>connect()</code>: connects to the server. This is what "connection-oriented" means.</li></ul><p><code>bind()</code> takes a generic address struct, plus its size:</p>` + codeBlock(`struct sockaddr {
    sa_family_t sa_family;
    char        sa_data[14];   // size varies
};`) + `<p>Each protocol has its own version of this struct.</p>`,
      'Know this sequence by heart.',
      'Calling read() on the listening socket. Read from the socket accept() returned.',
      mc('Which is the most likely call sequence for a TCP server?', ['socket, bind, listen, accept, read, write, close', 'socket, bind, listen, read, accept, write, close', 'socket, bind, write, listen, accept, read, close', 'socket, connect, accept, listen, read, write, close'], 'A server creates the socket, binds an address, listens, accepts a connection and then communicates.'), 'tcpflow'),
    step('The UDP call sequence',
      `<p>UDP is <strong>connectionless</strong>.</p><ul><li>No connection first.</li><li>Like an SMS: each message stands alone.</li><li>Each time, you are told who sent it.</li><li>No passive or active sockets: no <code>listen()</code>, <code>accept()</code> or <code>connect()</code>.</li></ul><p><strong>Server:</strong> <code>socket()</code> → <code>bind()</code> → <code>recvfrom()</code> → <code>sendto()</code> → <code>close()</code></p><p><strong>Client:</strong> <code>socket()</code> → <code>sendto()</code> → <code>recvfrom()</code> → <code>close()</code></p><ul><li><code>sendto()</code>: you give the receiver's address every time.</li><li><code>recvfrom()</code>: waits (blocks) for a message, and tells you who sent it.</li></ul>`,
      'UDP is simpler, but nothing promises the message arrives.',
      'Calling listen() or accept() on a UDP socket. Those are only for TCP.',
      mc('Which calls does a UDP client use?', ['socket, sendto, recvfrom, close', 'socket, listen, accept, close', 'socket, connect, accept, close', 'socket, bind, listen, close'], 'A UDP client creates a socket and then sends and receives datagrams.')),
    step('Local sockets with AF_UNIX',
      `<p><code>AF_UNIX</code> sockets work on <strong>one computer</strong>. The address is a file path (see <code>man unix</code>).</p>` + codeBlock(`struct sockaddr_un {
    sa_family_t sun_family;   /* AF_UNIX */
    char sun_path[108];       /* pathname */
};`) + `<ul><li><code>memset</code> the struct to 0.</li><li>Set the family, then <code>strncpy</code> the path.</li><li><code>bind()</code> fails if the path already exists. <code>remove()</code> it first.</li><li>Then use the same calls as TCP or UDP.</li></ul>`,
      'The easiest way to practise the calls on one machine.',
      'Forgetting to remove the old socket file, so bind() fails.',
      mc('Why might <code>bind()</code> fail on an AF_UNIX socket?', ['The path name already exists as a file', 'The port number is already in use', 'The domain was set to AF_INET instead', 'listen() was not called before bind()'], 'The socket file stays after the program ends, so remove it before binding again.')),
  ],
  practice: [
    mc('What does <code>accept()</code> return?', ['A new socket for that connection', 'The listening socket again', 'The client\'s IP address', 'A port number'], 'accept returns a new socket for the new connection. The original keeps accepting.'),
    mc('Which layer uses port numbers to find the right application?', ['Transport', 'Link', 'Physical', 'IP'], 'The transport layer (TCP/UDP) uses port numbers.'),
    mc('UDP is described as:', ['Connectionless', 'Connection-oriented', 'In-order and reliable', 'Always encrypted'], 'UDP has no connection and gives no ordering or delivery guarantee.'),
  ],
  hands: [
    bug('This TCP server never serves a client. Tap the line that is wrong.', ['int sfd = socket(AF_INET, SOCK_STREAM, 0);', 'bind(sfd, (struct sockaddr *)&addr, sizeof addr);', 'listen(sfd, 5);', 'read(sfd, buf, sizeof buf);'], 3, 'The listening socket only accepts. Call <code>accept()</code> and read from the socket it returns.'),
    blank('Fill in the blank to create a UDP socket.', 'int s = socket(AF_INET, ____, 0);', ['SOCK_DGRAM', 'SOCK_STREAM', 'SOCK_UDP', 'AF_DGRAM'], 'SOCK_DGRAM selects datagram (UDP) behaviour.'),
    order('Put the TCP client calls in order.', ['socket()', 'connect()', 'write()', 'close()'], 'A client creates a socket, connects, sends and receives, then closes.'),
  ],
  quiz: [
    mc('Which calls would you most likely see in a TCP server? (not in order)', ['accept, bind, listen, read, socket, write, close', 'connect, read, socket, write, close, send', 'bind, recvfrom, sendto, socket, close, send', 'sendto, recvfrom, socket, close, wait'], 'A TCP server binds, listens and accepts. The client side uses connect.'),
    mc('Which calls would you most likely see in a UDP server? (not in order)', ['bind, recvfrom, sendto, socket, close', 'accept, bind, listen, read, socket, write', 'connect, read, socket, write, close', 'listen, accept, socket, close'], 'A UDP server binds and then receives and sends datagrams, with no listen or accept.'),
    mc('What problem can occur in the transport layer that TCP protects against?', ['Packets lost, reordered or duplicated', 'Voltage changes on the physical wire', 'Wrong MAC addresses on the local network', 'Broken routing tables inside the IP layer'], 'TCP gives an in-order reliable byte stream despite lost, out-of-order or duplicate packets.'),
    mc('What does <code>listen()</code> do to a socket?', ['Marks it passive so it can accept', 'Sends a connection request to a server', 'Closes the socket after the last client', 'Reads the next data from a client'], 'By default a socket is active; listen makes it passive so it can accept connections.'),
    mc('The IP layer is mainly responsible for:', ['Addressing and routing across networks', 'Voltage and signalling on the wire', 'Port numbers for each application', 'Sending HTTP requests and replies'], 'IP provides a common addressing and routing scheme across different kinds of local networks.'),
  ],
});

// ═══ Slides 10.2: AF_INET and byte order ═══
defLesson('t5', {
  id: 'afinet', deck: '10.2 Networking: AF_INET', title: 'AF_INET, Byte Order & Hosts',
  analogy: `Two computers can write the same number in opposite byte order.<br>Then they read each other wrong.<br><strong>Network byte order</strong> is the order everyone agrees to use.`,
  goals: ['Fill in a struct sockaddr_in', 'Convert addresses with inet_pton and inet_ntop', 'Use htons, htonl, ntohs and ntohl'],
  recap: ['<code>AF_INET</code>: 4-byte IPv4 address, in <code>struct sockaddr_in</code> (family, port, address).', '<code>inet_pton</code>: text to binary. <code>inet_ntop</code>: binary to text.', '<code>INADDR_LOOPBACK</code>: this machine only. <code>INADDR_ANY</code>: any network card.', 'Network byte order is big-endian (biggest byte first).', '<code>htons</code>/<code>htonl</code>: host to network. <code>ntohs</code>/<code>ntohl</code>: network to host.', 'Only multi-byte values need converting.', '<code>recv()</code>/<code>send()</code>: like read/write, plus flags.'],
  steps: [
    step('IPv4 addresses and sockaddr_in',
      `<ul><li><code>AF_INET</code> (IPv4): <strong>4 bytes</strong>, e.g. <code>192.168.7.2</code></li><li><code>AF_INET6</code> (IPv6): <strong>16 bytes</strong>, e.g. <code style="overflow-wrap:anywhere">2F10:C203:A135:DC3F:35:6F2:1:F603</code></li><li>We focus on <code>AF_INET</code>. More info: <code>man 7 ip</code>, <code>man 7 ipv6</code>.</li></ul><p><code>AF_INET</code> uses <code>struct sockaddr_in</code> ("in" means Internet):</p>` + codeBlock(`struct sockaddr_in {
    sa_family_t    sin_family;   // AF_INET
    in_port_t      sin_port;     // port number
    struct in_addr sin_addr;     // IPv4 address
    unsigned char  __pad[X];
};
struct in_addr { in_addr_t s_addr; };`),
      'You fill in this struct for bind() and connect().',
      'Using the wrong struct. Use sockaddr_in, then cast it when you call.',
      mc('How many bytes does an AF_INET (IPv4) address use?', ['4', '16', '2', '6'], 'IPv4 addresses are 4 bytes. IPv6 (AF_INET6) addresses are 16 bytes.')),
    step('Addresses: inet_pton and inet_ntop',
      `<ul><li>Humans write <code>"192.168.7.1"</code>.</li><li>The computer stores it as a <strong>4-byte</strong> binary value.</li></ul><p><strong>Convert:</strong></p><ul><li><code>inet_pton()</code>: <strong>p</strong>resentation <strong>to</strong> <strong>n</strong>etwork (text → binary)</li><li><code>inet_ntop()</code>: <strong>n</strong>etwork <strong>to</strong> <strong>p</strong>resentation (binary → text)</li></ul><p>Both work for IPv4 and IPv6.</p><p>Longest text length (in <code>&lt;netinet/in.h&gt;</code>): <code>INET_ADDRSTRLEN</code>, <code>INET6_ADDRSTRLEN</code>.</p>` + codeBlock(`inet_pton(AF_INET, "127.0.0.1", &addr.sin_addr);`),
      'Every client uses inet_pton.',
      'Putting the dotted text straight into s_addr.',
      mc('Which function converts the string "192.168.0.1" to binary?', ['inet_pton()', 'inet_ntop()', 'htons()', 'getaddrinfo()'], 'pton means presentation to network. ntop goes the other way.')),
    step('Special addresses: loopback and wildcard',
      `<p><strong>Loopback</strong>: <code>127.0.0.1</code> (<code>INADDR_LOOPBACK</code>)</p><ul><li>For talking on this machine only, like UNIX domain sockets.</li><li>Nothing goes out to the network.</li></ul><p><strong>Wildcard</strong>: <code>INADDR_ANY</code></p><ul><li>A machine can have several network cards (wifi, Ethernet).</li><li>Each card has its own IP address.</li><li><code>bind()</code> to <code>INADDR_ANY</code> to listen on <strong>all</strong> of them.</li></ul>`,
      'A server normally binds to INADDR_ANY.',
      'Binding a server to 127.0.0.1. Other machines cannot reach it.',
      mc('A server binds to <code>INADDR_ANY</code>. What does that mean?', ['It accepts connections on any of its IPs', 'It accepts only connections from this host', 'It binds to port zero by default', 'It switches the socket over to UDP'], 'The wildcard address matches every network interface on the machine.')),
    step('Ports',
      `<ul><li><code>bind()</code> needs an IP address <strong>and a port</strong>.</li><li>A port number picks one socket on the machine.</li></ul><p><strong>Well-known ports</strong> (clients know where to look):</p><ul><li>SSH: <code>22</code></li><li>HTTP: <code>80</code></li></ul><p><strong>Ephemeral port</strong></p><ul><li>If you do not <code>bind()</code> to a port, TCP or UDP picks an unused "random" one.</li></ul>`,
      'A server needs a known port so clients can find it.',
      'Letting a server use a random port. Clients would not know where to connect.',
      mc('Which port is the well-known port for HTTP?', ['80', '22', '8000', '443'], 'HTTP is on port 80 and SSH on port 22.')),
    step('Byte order and network byte order',
      `<p>Computers store multi-byte numbers in different orders. Example: <code>12345 = 0x3039</code></p><ul><li><strong>Little endian</strong>: little part first, the least significant byte (<code>39 30</code>)</li><li><strong>Big endian</strong>: big part first, the most significant byte (<code>30 39</code>: <code>0x30</code>, then <code>0x39</code>)</li></ul><p><strong>Network byte order = big endian</strong></p><ul><li>Port numbers and IP addresses are sent biggest byte first.</li><li>Single bytes (chars) are just sent one at a time.</li></ul>`,
      'This is how different machines agree.',
      'Converting single chars. Only multi-byte values need it.',
      mc('Which byte order does the network use?', ['Big-endian', 'Little-endian', 'Whatever the sender uses', 'Random'], 'Network byte order is big-endian: the most significant byte first.'), 'byteorder'),
    step('htons, htonl, ntohs and ntohl',
      `<p>From <code>&lt;arpa/inet.h&gt;</code> (see <code>man byteorder</code>):</p>` + codeBlock(`uint32_t htonl(uint32_t hostlong);   // host to network, long (32-bit)
uint16_t htons(uint16_t hostshort);  // host to network, short (16-bit)
uint32_t ntohl(uint32_t netlong);    // network to host, long (32-bit)
uint16_t ntohs(uint16_t netshort);   // network to host, short (16-bit)`) + `<ul><li>Going out: <code>htons()</code> for the port, <code>htonl()</code> for the address.</li><li>Reading back: <code>ntohs()</code>, <code>ntohl()</code>.</li></ul>`,
      'These four come up all the time.',
      'Forgetting htons() on the port. Port 8000 turns into a different number.',
      mc('Which call puts the port 8000 into the struct correctly?', ['addr.sin_port = htons(8000);', 'addr.sin_port = 8000;', 'addr.sin_port = ntohs(8000);', 'addr.sin_port = htonl(8000);'], 'The port is a 16-bit value going to the network, so use htons.')),
    step('Setting up an AF_INET TCP address',
      `<ul><li><strong>Server</strong>: uses <code>INADDR_ANY</code> and a port.</li><li><strong>Client</strong>: converts the server's IP text.</li></ul>` + codeBlock(`memset(&addr, 0, sizeof(struct sockaddr_in));
addr.sin_family = AF_INET;
addr.sin_port = htons(8000);
addr.sin_addr.s_addr = htonl(INADDR_ANY);              // server

inet_pton(AF_INET, "127.0.0.1", &addr.sin_addr);       // client`) + `<ul><li>No socket file is made, so nothing to delete before <code>bind()</code>.</li><li>Course examples: <code>inet_tcp_server.c</code>, <code>inet_tcp_client.c</code>.</li></ul>`,
      'You copy this setup into every network program.',
      'Skipping memset, so the padding holds garbage.',
      mc('What is the purpose of <code>memset(&amp;addr, 0, sizeof addr)</code>?', ['Clear the struct, including its padding', 'Set the port to the default value', 'Bind the socket to an address', 'Create the socket in the kernel'], 'Zeroing the struct makes sure unused fields and padding are not garbage.')),
    step('Host names, recv() and send()',
      `<p><strong>Host names</strong> (the computer's name) work instead of IP addresses.</p><ul><li><code>getaddrinfo()</code>: host name → all matching options (IP and port structs)</li><li><code>getnameinfo()</code>: the reverse, IP → host name</li></ul><p><strong><code>recv()</code> and <code>send()</code></strong></p>` + codeBlock(`ssize_t recv(int sockfd, void *buf, size_t len, int flags);
ssize_t send(int sockfd, const void *buf, size_t len, int flags);`) + `<ul><li>Like <code>read()</code> and <code>write()</code>, but only for sockets.</li><li>Flags give more control:</li><li><code>MSG_DONTWAIT</code>: do not block</li><li><code>MSG_PEEK</code>: read, but leave the data there</li></ul>`,
      'Real programs rarely type an IP address into the code.',
      'Using MSG_PEEK and expecting the data to be removed.',
      mc('What does the <code>MSG_PEEK</code> flag do for <code>recv()</code>?', ['Reads the data without removing it', 'Makes the call non-blocking', 'Sends urgent data', 'Closes the socket'], 'MSG_PEEK looks at the data but leaves it in the socket buffer.')),
  ],
  practice: [
    mc('What does <code>htons()</code> convert?', ['A 16-bit value, host to network order', 'A 32-bit value, network to host order', 'A string, converted into an IP address', 'A host name, converted into an IP'], 'htons means host to network short (16 bits).'),
    mc('Which special address keeps traffic on the local machine?', ['127.0.0.1 (loopback)', 'INADDR_ANY', '0.0.0.0 on the network', '255.255.255.255'], 'The loopback address sends nothing out onto the network.'),
    mc('Which function converts a binary address back to a string?', ['inet_ntop()', 'inet_pton()', 'ntohl()', 'getaddrinfo()'], 'inet_ntop goes from the network (binary) form to presentation text.'),
  ],
  hands: [
    bug('Clients cannot reach the server on port 8000. Tap the faulty line.', ['addr.sin_family = AF_INET;', 'addr.sin_port = 8000;', 'addr.sin_addr.s_addr = htonl(INADDR_ANY);', 'bind(sfd, (struct sockaddr *)&addr, sizeof addr);'], 1, 'The port must be in network byte order: <code>htons(8000)</code>.'),
    blank('Fill in the blank to convert a 16-bit network value to host order.', 'int port = ____(addr.sin_port);', ['ntohs', 'htons', 'ntohl', 'htonl'], 'ntohs converts a 16-bit value from network to host byte order.'),
    order('Put the lines in order to set up a server address.', ['memset(&addr, 0, sizeof addr);', 'addr.sin_family = AF_INET;', 'addr.sin_port = htons(8000);', 'addr.sin_addr.s_addr = htonl(INADDR_ANY);'], 'Clear the struct, then fill the family, port and address.'),
  ],
  quiz: [
    mc('The number 12345 is 0x3039. Which bytes does a big-endian machine store, lowest address first?', ['30 39', '39 30', '12 34', '03 09'], 'Big-endian stores the most significant byte first: 0x30 then 0x39.'),
    mc('Why must the port be converted with <code>htons()</code>?', ['The network uses big-endian; the host may not', 'Ports are stored as text strings', 'bind rejects any plain numbers', 'Ports are 32-bit values on the wire'], 'Hosts may be little-endian, but the network expects big-endian multi-byte values.'),
    mc('A host has a wireless and an Ethernet card. A server binds to <code>INADDR_ANY</code>. It listens on:', ['Both addresses', 'Only the first network card', 'Only the loopback interface', 'Neither of the two addresses'], 'The wildcard matches every interface.'),
    mc('Which of these needs no byte-order conversion?', ['A single char sent on its own', 'A port number', 'An IPv4 address', 'A 32-bit integer'], 'Single-byte data has no byte order. Multi-byte values need conversion.'),
    mc('What does <code>getaddrinfo()</code> do?', ['Converts a host name to address structs', 'Converts an IP address to a host name', 'Sends a datagram to a peer', 'Binds a socket to a given port'], 'getaddrinfo turns a host name into possible IP and port options. getnameinfo does the reverse.'),
  ],
});

// ═══ Slides 10.3: Handling multiple clients ═══
defLesson('t5', {
  id: 'multiclient', deck: '10.3 Networking: Multiple Clients', title: 'Serving Many Clients: Threads, Polling & epoll',
  analogy: `One waiter, many tables. Three choices:<br><strong>Threads</strong>: clone the waiter for each table.<br><strong>Polling</strong>: he keeps running around checking every table.<br><strong>epoll</strong>: each table rings a bell, and he goes only there.`,
  goals: ['Say why a server must handle many sockets', 'Compare the three ways to do it', 'Name the three epoll calls'],
  recap: ['<code>accept()</code> returns a new socket for each client, so a server has many sockets.', 'Idea 1, a thread per client: clean, but costs memory and kernel time.', 'Idea 2, non-blocking loop: no threads, but wastes CPU (busy-wait).', 'Idea 3, <code>select</code>/<code>poll</code>/<code>epoll</code>: the kernel tells you which sockets are ready. More complex code.', 'epoll: <code>epoll_create</code>, <code>epoll_ctl</code>, <code>epoll_wait</code>.'],
  steps: [
    step('The problem: many clients',
      `<p>Remember the TCP server:</p><ul><li>Open the first socket and call <code>accept()</code>.</li><li><code>accept()</code> returns a <strong>new socket</strong> for each client.</li></ul><p><strong>The problem:</strong></p><ul><li>A simple <code>accept()</code> then <code>read()</code> loop serves <strong>one</strong> client at a time.</li><li>While it waits on client A, client B waits too.</li></ul><p>How do we handle <strong>many client sockets</strong>?</p>`,
      'Every real server (web, chat, game) has this problem.',
      'Expecting an accept-then-read loop to serve two clients at once.',
      mc('What is wrong with a server that does accept, then read in a loop?', ['It handles one client socket at a time', 'It cannot accept connections at all', 'It leaks a socket on every client', 'It only works when using UDP'], 'While it blocks reading one client, every other client has to wait.')),
    step('Idea 1: one thread per connection',
      `<p>Make a <strong>new thread</strong> (or child process) for each connection. It handles that client's socket.</p><ul><li><strong>Pro</strong>: handles many clients cleanly.</li><li><strong>Con</strong>: creating threads or processes costs more.</li><li>Too many use too much <strong>RAM</strong> and kernel time.</li></ul>`,
      'Easy to write, but not for very many clients.',
      'A thread per client for thousands of quiet connections.',
      mc('What is the main weakness of a thread per client?', ['Too many threads use too many resources', 'It handles only a single client at once', 'It wastes CPU time by polling', 'It needs epoll to work at all'], 'Each thread costs memory and kernel overhead, which does not scale.'), 'clients'),
    step('Idea 2: non-blocking sockets',
      `<p><strong>Non-blocking</strong> <code>accept()</code>:</p><ul><li>accepts a connection right away,</li><li>or returns right away if there is none.</li></ul><p>Use non-blocking <code>read()</code> and <code>write()</code> too.</p><p><strong>The server loops forever:</strong></p><ol><li>Non-blocking <code>accept</code>: add any new socket to an array.</li><li>Non-blocking read or write on each socket in the array.</li></ol><ul><li><strong>Pro</strong>: no new threads or processes.</li><li><strong>Con</strong>: <strong>wastes CPU</strong> (busy-wait: always checking).</li></ul>`,
      'It saves threads but burns CPU doing nothing.',
      'Looping over sockets with no pause. The CPU runs at 100%.',
      mc('What is the main drawback of looping over non-blocking sockets?', ['It wastes CPU time busy-waiting', 'It needs one thread per client', 'It handles one client at a time', 'It cannot read'], 'The loop keeps checking sockets even when nothing is ready.')),
    step('Idea 3: the kernel notifies you',
      `<p>Let the <strong>kernel tell you</strong> when something happens on a socket.</p><ul><li>This is <strong>I/O multiplexing</strong>: one call watches many file descriptors.</li><li>Calls: <code>select()</code>, <code>poll()</code>, <code>epoll()</code>.</li><li>Use non-blocking sockets.</li></ul><p><strong>How it works:</strong></p><ol><li>Add file descriptors to the watch list.</li><li>Say which events you want (read, write).</li><li>Call the blocking wait (<code>select()</code> or <code>epoll_wait()</code>).</li><li>It returns when one is ready (or has an error).</li><li>Do the I/O on the ready ones.</li></ol><ul><li><strong>Pro</strong>: no thread cost, no polling.</li><li><strong>Con</strong>: more complex code, because you manage the watch list.</li></ul>`,
      'Big servers handle huge numbers of connections this way.',
      'Reading every descriptor after epoll_wait() returns. Read only the ready ones.',
      mc('What is the main drawback of I/O multiplexing?', ['More complex code', 'Wasted CPU time', 'One thread per client', 'It handles one socket at a time'], 'It avoids threads and polling, but the code is harder to write.'), 'epoll'),
    step('epoll in three calls',
      `<ul><li><code>epoll_create()</code>: makes an <strong>epoll instance</strong>, a monitor that holds the watch list.</li><li><code>epoll_ctl()</code>: <strong>add, modify or remove</strong> a descriptor.</li><li><code>epoll_wait()</code>: <strong>waits</strong> until a descriptor is ready.</li></ul><ul><li>First, watch the listening socket (for <code>accept()</code>).</li><li>Add each new descriptor from <code>accept()</code> to the list.</li><li>Course example: <code>tcp_server_epoll.c</code>.</li></ul>` + codeBlock(`int ep = epoll_create1(0);
struct epoll_event ev = { .events = EPOLLIN, .data.fd = lfd };
epoll_ctl(ep, EPOLL_CTL_ADD, lfd, &ev);        // watch the listening socket
for (;;) {
    int n = epoll_wait(ep, evs, 64, -1);        // block until something is ready
    for (int i = 0; i < n; i++) {
        if (evs[i].data.fd == lfd) { /* accept, then epoll_ctl(ep, EPOLL_CTL_ADD, client_fd, &ev) */ }
        else { /* read from evs[i].data.fd */ }
    }
}`),
      'These three calls are the whole recipe.',
      'Calling read() on the listening socket instead of accept().',
      mc('In the epoll loop, the ready descriptor is the listening socket. What should the code do?', ['accept() and add the new socket with epoll_ctl', 'read() from the listening socket', 'close() the listening socket', 'call epoll_create again'], 'A ready listening socket means a connection is waiting, so accept it and add the new socket to the set.')),
    step('Matching each idea to its problem',
      `<table class="mini"><tr><th>Design</th><th>Problem</th></tr><tr><td>Accept then read, in a simple loop</td><td>Handles only one socket at a time</td></tr><tr><td>Non-blocking I/O in a loop</td><td>Wastes CPU time</td></tr><tr><td>epoll to watch sockets</td><td>More complex code</td></tr><tr><td>Thread per client</td><td>Too much RAM and kernel overhead</td></tr></table><p><strong>Thread per client</strong> (blocking I/O)</p><ul><li>Idle CPU: about 0% (threads sleep on <code>read</code>).</li><li>Memory: high, about 1–8 MB of stack per thread, plus context switches.</li><li>Struggles at around 10,000 clients (the "C10K" problem).</li><li>Good when clients are few, or each request needs heavy CPU work.</li></ul><p><strong>Non-blocking loop</strong> (<code>O_NONBLOCK</code>)</p><ul><li>Idle CPU: 100%. It burns a whole core and power.</li><li>Memory: tiny (one stack and a fixed array).</li></ul><p><strong>I/O multiplexing</strong></p><ul><li>Idle CPU: about 0% (sleeps until an event).</li><li>Memory: low.</li><li>Harder code (state machines). One slow CPU job blocks every client.</li><li>Used by Nginx, Redis and Node.js, often with worker threads for heavy jobs.</li></ul>`,
      'Exams ask you to match each design to its weakness.',
      'Mixing up which one wastes CPU and which one uses too much memory.',
      mc('Which design is likely to use too much RAM or kernel overhead?', ['A thread per client', 'epoll to watch sockets', 'Non-blocking I/O in a loop', 'A single accept loop'], 'Many threads each use a stack and cost the kernel scheduling work.')),
  ],
  practice: [
    mc('Which design wastes CPU time because it keeps checking sockets?', ['Non-blocking I/O in a loop', 'epoll', 'Thread per client', 'A blocking accept'], 'Polling every socket repeatedly burns CPU while nothing is ready.'),
    mc('Which call waits until a monitored descriptor is ready?', ['epoll_wait()', 'epoll_create()', 'epoll_ctl()', 'accept()'], 'epoll_wait blocks until some descriptor can do I/O.'),
    mc('Which syscalls can monitor many file descriptors for the kernel to notify you?', ['select, poll and epoll', 'fork and exec', 'bind and listen', 'sleep and wait'], 'These three provide I/O multiplexing.'),
  ],
  hands: [
    bug('The epoll server never serves clients. Tap the faulty line inside the loop.', ['int n = epoll_wait(ep, evs, 64, -1);', 'for (int i = 0; i < n; i++) {', '    if (evs[i].data.fd == lfd)', '        read(lfd, buf, sizeof buf);'], 3, 'A ready listening socket means a connection is waiting. Call <code>accept()</code>, not <code>read()</code>.'),
    blank('Fill in the blank to add a new client socket to the epoll set.', 'epoll_ctl(ep, ____, client_fd, &ev);', ['EPOLL_CTL_ADD', 'EPOLL_CTL_DEL', 'EPOLLIN', 'EPOLL_WAIT'], 'EPOLL_CTL_ADD registers a descriptor to be monitored.'),
    order('Put the epoll setup in order.', ['int ep = epoll_create1(0);', 'struct epoll_event ev = { .events = EPOLLIN, .data.fd = lfd };', 'epoll_ctl(ep, EPOLL_CTL_ADD, lfd, &ev);', 'int n = epoll_wait(ep, evs, 64, -1);'], 'Create the instance, describe the event, register the descriptor, then wait.'),
  ],
  quiz: [
    mc('Why does <code>accept()</code> make serving many clients a design problem?', ['It returns a new socket for every client', 'It always blocks forever on the socket', 'It closes the listening socket itself', 'It can be called only a single time'], 'Each client gets its own socket, so the server must handle many sockets at once.'),
    mc('Which of these is a benefit of I/O multiplexing with epoll?', ['No thread overhead and no polling', 'Simpler code than using threads', 'It needs one thread for each client', 'It works only with UDP datagrams'], 'epoll avoids both per-client threads and busy-waiting.'),
    mc('In Idea 2, what does a non-blocking <code>accept()</code> do when no client is waiting?', ['Returns immediately', 'Blocks until one arrives', 'Creates a thread', 'Closes the socket'], 'Non-blocking calls return right away if they cannot proceed.'),
    mc('What does <code>epoll_ctl()</code> do?', ['Adds, changes or removes descriptors', 'Waits for an event on a descriptor', 'Creates the listening socket itself', 'Reads bytes from a ready socket'], 'ctl controls the set of descriptors that the epoll instance monitors.'),
    mc('Which pair matches a design with its weakness correctly?', ['Thread per client: too many resources', 'epoll: wastes CPU time', 'Non-blocking loop: complex code', 'Simple accept loop: uses too much RAM'], 'Threads cost RAM and kernel overhead. Polling wastes CPU, and epoll is more complex.'),
  ],
});
