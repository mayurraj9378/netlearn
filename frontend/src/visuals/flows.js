// Packet-flow lessons, keyed by lesson slug. Pure data: add a new flow here and it shows up automatically.
//
// node:  { id, label, sub?, sub2?, x, y }         (canvas is 720 x 320)
// links: [[idA, idB], ...]                         (the cables drawn in the background)
// step:  { title, tag?, tone: 'req'|'resp'|'info', summary,
//          legs: [[from, to], ...]  (packets travel one after another, or all at once if parallel: true),
//          fields: { name: value }, status?: { nodeId: 'text' }, focus?: [nodeId] }

export const FLOWS = {
  'tcp-three-way-handshake': {
    title: 'TCP three-way handshake',
    note: 'Sequence numbers are relative, like in Wireshark. Real connections start from a random number.',
    nodes: [
      { id: 'client', label: 'Client', sub: '192.168.1.10', sub2: 'port 52344', x: 110, y: 150 },
      { id: 'server', label: 'Server', sub: '203.0.113.10', sub2: 'port 80', x: 610, y: 150 },
    ],
    links: [['client', 'server']],
    steps: [
      {
        title: 'SYN', tag: 'SYN', tone: 'req', legs: [['client', 'server']],
        summary: 'The client wants to open a connection. It sends a SYN segment with its starting sequence number. The server has not agreed to anything yet.',
        fields: { Flags: 'SYN', Seq: '0', Ack: '-', From: '192.168.1.10:52344', To: '203.0.113.10:80' },
        status: { client: 'SYN_SENT', server: 'LISTEN' },
      },
      {
        title: 'SYN-ACK', tag: 'SYN-ACK', tone: 'resp', legs: [['server', 'client']],
        summary: "The server agrees. It acknowledges the client's number (Ack = client Seq + 1) and sends its own starting sequence number in the same segment.",
        fields: { Flags: 'SYN, ACK', Seq: '0', Ack: '1', From: '203.0.113.10:80', To: '192.168.1.10:52344' },
        status: { server: 'SYN_RECEIVED' },
      },
      {
        title: 'ACK', tag: 'ACK', tone: 'req', legs: [['client', 'server']],
        summary: "The client acknowledges the server's number. Both sides now know the other is ready, so the connection is ESTABLISHED.",
        fields: { Flags: 'ACK', Seq: '1', Ack: '1', From: '192.168.1.10:52344', To: '203.0.113.10:80' },
        status: { client: 'ESTABLISHED', server: 'ESTABLISHED' },
      },
      {
        title: 'Data', tag: 'GET /', tone: 'req', legs: [['client', 'server']],
        summary: 'Now real data can flow. Here the browser sends an HTTP request over the connection it just opened.',
        fields: { Flags: 'PSH, ACK', Seq: '1', Ack: '1', Payload: 'GET / HTTP/1.1' },
      },
    ],
  },

  'dns-resolution': {
    title: 'DNS lookup for www.example.com',
    note: 'Root, TLD and authoritative servers are shown by role, not by real IP address.',
    nodes: [
      { id: 'client', label: 'Your PC', sub: '192.168.1.10', x: 80, y: 160 },
      { id: 'resolver', label: 'Resolver', sub: '8.8.8.8', x: 300, y: 160 },
      { id: 'root', label: 'Root server', sub: '"."', x: 610, y: 60 },
      { id: 'tld', label: '.com TLD server', sub: 'knows .com domains', x: 610, y: 160 },
      { id: 'auth', label: 'example.com', sub: 'authoritative server', x: 610, y: 255 },
    ],
    links: [['client', 'resolver'], ['resolver', 'root'], ['resolver', 'tld'], ['resolver', 'auth']],
    steps: [
      {
        title: 'PC asks the resolver', tag: 'A?', tone: 'req', legs: [['client', 'resolver']],
        summary: 'Your PC asks its resolver to find the IP of www.example.com. The resolver checks its cache first. This answer is not cached yet.',
        fields: { Transport: 'UDP port 53', Question: 'www.example.com, type A', 'Recursion desired (RD)': '1' },
        status: { resolver: 'cache miss' },
      },
      {
        title: 'Resolver asks a root server', tag: 'A?', tone: 'req', legs: [['resolver', 'root']],
        summary: 'The resolver starts at the top of the hierarchy. Root servers do not know the IP, but they know who runs .com.',
        fields: { Question: 'www.example.com, type A', 'Recursion desired (RD)': '0' },
      },
      {
        title: 'Root sends a referral', tag: 'ask .com', tone: 'resp', legs: [['root', 'resolver']],
        summary: 'The root server does not answer the question. It refers the resolver to the .com TLD servers.',
        fields: { Type: 'Referral, not an answer', Records: 'NS records for .com' },
      },
      {
        title: 'Resolver asks the .com server', tag: 'A?', tone: 'req', legs: [['resolver', 'tld']],
        summary: 'The resolver asks the same question again, this time to a .com TLD server.',
        fields: { Question: 'www.example.com, type A' },
      },
      {
        title: '.com sends a referral', tag: 'ask example.com', tone: 'resp', legs: [['tld', 'resolver']],
        summary: 'The TLD server knows which servers are responsible for example.com and refers the resolver to them.',
        fields: { Type: 'Referral, not an answer', Records: 'NS records for example.com' },
      },
      {
        title: 'Resolver asks example.com', tag: 'A?', tone: 'req', legs: [['resolver', 'auth']],
        summary: "Now the resolver asks the authoritative server, the one that holds example.com's records.",
        fields: { Question: 'www.example.com, type A' },
      },
      {
        title: 'Authoritative answer', tag: '203.0.113.10', tone: 'resp', legs: [['auth', 'resolver']],
        summary: 'This server owns the zone, so it gives the real answer.',
        fields: { Answer: 'www.example.com  A  203.0.113.10', TTL: '300 seconds', 'Authoritative (AA)': '1' },
      },
      {
        title: 'Resolver answers your PC', tag: '203.0.113.10', tone: 'resp', legs: [['resolver', 'client']],
        summary: 'The resolver passes the answer back. Your browser can now open a TCP connection to 203.0.113.10.',
        fields: { Answer: '203.0.113.10', 'Recursion available (RA)': '1' },
        status: { client: 'knows 203.0.113.10' },
      },
      {
        title: 'Resolver caches the answer', tone: 'info', legs: [], focus: ['resolver'],
        summary: 'The resolver keeps the answer for the TTL (300 seconds), so the next lookup of this name is answered instantly from the cache.',
        fields: { 'Cache entry': 'www.example.com -> 203.0.113.10', 'Time to live': '300 seconds' },
        status: { resolver: 'cached for 300 s' },
      },
    ],
  },

  'mac-addresses-and-arp': {
    title: 'ARP: finding a MAC address on the LAN',
    note: 'MAC addresses come from the documentation range 00:00:5e:00:53:xx.',
    nodes: [
      { id: 'a', label: 'Host A', sub: '192.168.1.10', sub2: '00:00:5e:00:53:0a', x: 90, y: 150 },
      { id: 'sw', label: 'Switch', sub: 'learns MACs', x: 360, y: 150 },
      { id: 'b', label: 'Host B', sub: '192.168.1.20', sub2: '00:00:5e:00:53:14', x: 630, y: 70 },
      { id: 'c', label: 'Host C', sub: '192.168.1.30', sub2: '00:00:5e:00:53:1e', x: 630, y: 235 },
    ],
    links: [['a', 'sw'], ['sw', 'b'], ['sw', 'c']],
    steps: [
      {
        title: 'ARP request (broadcast)', tag: 'who has .20?', tone: 'req', legs: [['a', 'sw']],
        summary: 'Host A wants to send to 192.168.1.20 but only knows its IP address, not its MAC address. It broadcasts: "Who has 192.168.1.20? Tell 192.168.1.10."',
        fields: {
          'Ethernet dst': 'ff:ff:ff:ff:ff:ff (broadcast)', 'Ethernet src': '00:00:5e:00:53:0a', Operation: 'request',
          Sender: '192.168.1.10 / 00:00:5e:00:53:0a', Target: '192.168.1.20 / 00:00:00:00:00:00 (unknown)',
        },
        status: { a: 'ARP cache empty' },
      },
      {
        title: 'Switch floods the broadcast', tag: 'who has .20?', tone: 'req', parallel: true, legs: [['sw', 'b'], ['sw', 'c']],
        summary: 'A switch sends broadcasts out of every port except the one they arrived on, so Host B and Host C both receive the request. It also remembers that A lives on that first port.',
        fields: { 'Ethernet dst': 'ff:ff:ff:ff:ff:ff', Sent: 'to all ports except the one it came from' },
      },
      {
        title: 'B replies (unicast)', tag: 'I am .20', tone: 'resp', legs: [['b', 'sw']],
        summary: 'Host C sees that the target IP is not its own and ignores the request. Host B recognises its IP and replies directly to A, not as a broadcast.',
        fields: {
          'Ethernet dst': '00:00:5e:00:53:0a', 'Ethernet src': '00:00:5e:00:53:14', Operation: 'reply',
          Sender: '192.168.1.20 / 00:00:5e:00:53:14', Target: '192.168.1.10 / 00:00:5e:00:53:0a',
        },
        status: { c: 'ignored the request' },
      },
      {
        title: 'Reply reaches A', tag: 'I am .20', tone: 'resp', legs: [['sw', 'a']],
        summary: "The switch already learned A's MAC address from the request, so it forwards the reply out of A's port only.",
        fields: { 'Forwarded to': "A's port only (MAC table lookup)" },
      },
      {
        title: 'A stores the answer', tone: 'info', legs: [], focus: ['a'],
        summary: 'Host A saves the mapping in its ARP cache (usually for a few minutes). It can now put the right destination MAC in its frames to B.',
        fields: { 'ARP cache entry': '192.168.1.20 -> 00:00:5e:00:53:14' },
        status: { a: 'ARP cache updated' },
      },
    ],
  },

  dhcp: {
    title: 'DHCP: DORA (Discover, Offer, Request, Acknowledge)',
    note: 'DHCP uses UDP: the server listens on port 67 and the client on port 68.',
    nodes: [
      { id: 'client', label: 'New device', sub: 'MAC 00:00:5e:00:53:0a', sub2: 'no IP address yet', x: 110, y: 150 },
      { id: 'server', label: 'DHCP server', sub: '192.168.1.1', sub2: 'pool 192.168.1.50-200', x: 610, y: 150 },
    ],
    links: [['client', 'server']],
    steps: [
      {
        title: 'Discover', tag: 'DISCOVER', tone: 'req', legs: [['client', 'server']],
        summary: 'A new device has no IP address, so it shouts to the whole network (broadcast): "Is there a DHCP server?"',
        fields: { Message: 'DHCPDISCOVER', 'IP src -> dst': '0.0.0.0:68 -> 255.255.255.255:67', 'Ethernet dst': 'ff:ff:ff:ff:ff:ff' },
        status: { client: 'IP: none' },
      },
      {
        title: 'Offer', tag: 'OFFER', tone: 'resp', legs: [['server', 'client']],
        summary: 'The server picks an unused address from its pool and offers it, together with the other settings the device needs.',
        fields: {
          Message: 'DHCPOFFER', 'Offered IP': '192.168.1.50', 'Subnet mask': '255.255.255.0',
          'Default gateway': '192.168.1.1', 'DNS server': '8.8.8.8', 'Lease time': '86400 s (24 hours)',
        },
      },
      {
        title: 'Request', tag: 'REQUEST', tone: 'req', legs: [['client', 'server']],
        summary: 'The client accepts the offer. This message is still a broadcast, so any other DHCP server on the network knows its offer was declined.',
        fields: { Message: 'DHCPREQUEST', 'Requested IP': '192.168.1.50', 'Chosen server': '192.168.1.1', 'IP src -> dst': '0.0.0.0:68 -> 255.255.255.255:67' },
      },
      {
        title: 'Acknowledge', tag: 'ACK', tone: 'resp', legs: [['server', 'client']],
        summary: 'The server confirms the lease. The device now configures 192.168.1.50 and can talk on the network. It will renew the lease before it expires.',
        fields: { Message: 'DHCPACK', 'Assigned IP': '192.168.1.50', 'Lease time': '86400 s (24 hours)' },
        status: { client: 'IP: 192.168.1.50', server: 'lease recorded' },
      },
    ],
  },

  'icmp-ping-traceroute': {
    title: 'How traceroute finds each hop',
    note: 'Real tools send 3 probes per hop. This shows one probe per TTL value.',
    nodes: [
      { id: 'pc', label: 'Your PC', sub: '192.168.1.10', x: 80, y: 150 },
      { id: 'r1', label: 'Router 1', sub: '192.168.1.1', x: 265, y: 150 },
      { id: 'r2', label: 'Router 2', sub: '198.51.100.1', x: 450, y: 150 },
      { id: 'srv', label: 'Server', sub: '203.0.113.10', x: 635, y: 150 },
    ],
    links: [['pc', 'r1'], ['r1', 'r2'], ['r2', 'srv']],
    steps: [
      {
        title: 'Probe with TTL = 1', tag: 'TTL 1', tone: 'req', legs: [['pc', 'r1']],
        summary: 'traceroute sends a probe to the server with TTL 1. TTL is a hop limit: every router subtracts 1 and drops the packet when it reaches 0.',
        fields: { Probe: 'ICMP Echo Request', 'IP TTL': '1', Destination: '203.0.113.10' },
      },
      {
        title: 'Router 1 reports back', tag: 'Time Exceeded', tone: 'resp', legs: [['r1', 'pc']],
        summary: 'Router 1 lowers the TTL to 0, drops the probe and tells the sender. The source address of that message reveals hop 1.',
        fields: { Message: 'ICMP Time Exceeded (type 11)', From: '192.168.1.1', 'TTL at Router 1': '1 -> 0, dropped' },
        status: { r1: 'hop 1' },
      },
      {
        title: 'Probe with TTL = 2', tag: 'TTL 2', tone: 'req', legs: [['pc', 'r1'], ['r1', 'r2']],
        summary: 'This time Router 1 can forward the probe, because the TTL is still above 0 after it subtracts 1.',
        fields: { 'TTL leaving the PC': '2', 'After Router 1': '1' },
      },
      {
        title: 'Router 2 reports back', tag: 'Time Exceeded', tone: 'resp', legs: [['r2', 'r1'], ['r1', 'pc']],
        summary: 'Router 2 drops the probe at TTL 0 and sends Time Exceeded back. Now we know hop 2.',
        fields: { Message: 'ICMP Time Exceeded (type 11)', From: '198.51.100.1', 'TTL at Router 2': '1 -> 0, dropped' },
        status: { r2: 'hop 2' },
      },
      {
        title: 'Probe with TTL = 3', tag: 'TTL 3', tone: 'req', legs: [['pc', 'r1'], ['r1', 'r2'], ['r2', 'srv']],
        summary: 'With TTL 3 the probe survives both routers and reaches the server.',
        fields: { 'TTL leaving the PC': '3', 'After Router 1': '2', 'After Router 2': '1' },
      },
      {
        title: 'Server replies', tag: 'Echo Reply', tone: 'resp', legs: [['srv', 'r2'], ['r2', 'r1'], ['r1', 'pc']],
        summary: 'The destination answers, so traceroute stops. The path is the addresses it collected: 192.168.1.1, then 198.51.100.1, then 203.0.113.10.',
        fields: { Message: 'ICMP Echo Reply', From: '203.0.113.10', Result: '3 hops' },
        status: { srv: 'hop 3 (destination)' },
      },
    ],
  },

  'tls-handshake': {
    title: 'TLS 1.3 handshake',
    note: 'TLS 1.3 needs one round trip before data. A TCP connection must already exist (see the TCP handshake lesson).',
    nodes: [
      { id: 'client', label: 'Browser', sub: '192.168.1.10', x: 110, y: 150 },
      { id: 'server', label: 'Web server', sub: '203.0.113.10', sub2: 'port 443', x: 610, y: 150 },
    ],
    links: [['client', 'server']],
    steps: [
      {
        title: 'ClientHello', tag: 'ClientHello', tone: 'req', legs: [['client', 'server']],
        summary: 'The browser says what it supports and already sends its half of a key exchange, so the handshake needs only one round trip.',
        fields: {
          'TLS versions': 'TLS 1.3 (and 1.2 as a fallback)', 'Cipher suites': 'TLS_AES_128_GCM_SHA256, TLS_AES_256_GCM_SHA384, ...',
          'Key share': "client's public key (X25519)", 'Server name (SNI)': 'www.example.com',
        },
      },
      {
        title: 'ServerHello', tag: 'ServerHello', tone: 'resp', legs: [['server', 'client']],
        summary: 'The server picks the version and cipher suite and sends its own public key. Both sides can now compute the same secret, so everything after this message is encrypted.',
        fields: { 'Chosen version': 'TLS 1.3', 'Cipher suite': 'TLS_AES_128_GCM_SHA256', 'Key share': "server's public key (X25519)" },
        status: { client: 'handshake keys', server: 'handshake keys' },
      },
      {
        title: 'Certificate and Finished', tag: 'Certificate', tone: 'resp', legs: [['server', 'client']],
        summary: 'Still in the same flight, encrypted: the server proves who it is. The certificate carries its public key, a signature proves it owns the matching private key, and Finished protects the whole handshake from tampering.',
        fields: {
          Messages: 'EncryptedExtensions, Certificate, CertificateVerify, Finished',
          Certificate: 'www.example.com, signed by a certificate authority', Encrypted: 'yes, with the handshake keys',
        },
      },
      {
        title: 'Browser verifies the certificate', tone: 'info', legs: [], focus: ['client'],
        summary: 'The browser decides whether to trust the server. If any check fails, it shows a warning and stops.',
        fields: {
          Chain: 'leaf -> intermediate -> a root the browser trusts', Hostname: 'certificate name matches www.example.com',
          Validity: 'not expired, not revoked', Signature: 'CertificateVerify is valid',
        },
        status: { client: 'certificate verified' },
      },
      {
        title: 'Client Finished', tag: 'Finished', tone: 'req', legs: [['client', 'server']],
        summary: 'The browser confirms it saw the same handshake. Both sides switch to fresh keys for the actual data. The handshake took one round trip.',
        fields: { Message: 'Finished (encrypted)', Result: 'both sides now hold the application keys' },
        status: { client: 'application keys', server: 'application keys' },
      },
      {
        title: 'Encrypted application data', tag: 'GET /', tone: 'req', legs: [['client', 'server']],
        summary: 'Now the browser can send its HTTP request. On the wire it is just an encrypted TLS record.',
        fields: {
          'Record type': 'application data (encrypted)', 'Visible to an eavesdropper': 'IP addresses, ports, sizes and the server name (SNI)',
          Hidden: 'URL path, headers, cookies and content',
        },
      },
    ],
  },

  'http-and-https': {
    title: 'One HTTPS request, from first packet to last',
    note: 'Simplified: TCP, then TLS, then HTTP. Closing a TCP connection is shown in one step.',
    nodes: [
      { id: 'client', label: 'Browser', sub: '192.168.1.10', sub2: 'port 52344', x: 110, y: 150 },
      { id: 'server', label: 'Web server', sub: '203.0.113.10', sub2: 'port 443', x: 610, y: 150 },
    ],
    links: [['client', 'server']],
    steps: [
      {
        title: 'TCP: SYN', tag: 'SYN', tone: 'req', legs: [['client', 'server']],
        summary: 'Every web request starts with a TCP connection. The browser sends SYN to the web server on port 443.',
        fields: { Flags: 'SYN', From: '192.168.1.10:52344', To: '203.0.113.10:443' },
      },
      {
        title: 'TCP: SYN-ACK', tag: 'SYN-ACK', tone: 'resp', legs: [['server', 'client']],
        summary: 'The server agrees to the connection.',
        fields: { Flags: 'SYN, ACK' },
      },
      {
        title: 'TCP: ACK', tag: 'ACK', tone: 'req', legs: [['client', 'server']],
        summary: 'The browser confirms. The TCP connection is now open, but nothing is encrypted yet.',
        fields: { Flags: 'ACK' },
        status: { client: 'TCP open', server: 'TCP open' },
      },
      {
        title: 'TLS: ClientHello', tag: 'ClientHello', tone: 'req', legs: [['client', 'server']],
        summary: 'HTTPS means HTTP inside TLS. The browser starts the TLS handshake: supported ciphers, a key share, and the site name.',
        fields: { 'TLS version': '1.3', 'Server name (SNI)': 'www.example.com' },
      },
      {
        title: 'TLS: ServerHello and certificate', tag: 'ServerHello+Cert', tone: 'resp', legs: [['server', 'client']],
        summary: 'The server chooses the cipher, completes the key exchange and proves its identity with a certificate. The browser checks that certificate.',
        fields: { Certificate: 'www.example.com', Encrypted: 'everything after ServerHello' },
        status: { client: 'certificate verified' },
      },
      {
        title: 'TLS: Finished', tag: 'Finished', tone: 'req', legs: [['client', 'server']],
        summary: 'Both sides now share keys. From here on, all traffic on this connection is encrypted.',
        fields: { Message: 'Finished (encrypted)' },
        status: { client: 'TLS encrypted', server: 'TLS encrypted' },
      },
      {
        title: 'HTTP request', tag: 'GET', tone: 'req', legs: [['client', 'server']],
        summary: 'Finally the HTTP request is sent. Inside the encrypted record it is plain HTTP; an eavesdropper only sees scrambled bytes.',
        fields: { 'Inside the encryption': 'GET /index.html HTTP/1.1, Host: www.example.com', 'On the wire': 'encrypted TLS record' },
      },
      {
        title: 'HTTP response', tag: '200 OK', tone: 'resp', legs: [['server', 'client']],
        summary: 'The server answers with a status code, headers and the page. The browser renders the HTML.',
        fields: { Status: '200 OK', 'Content-Type': 'text/html', Body: '<html> ... </html>' },
      },
      {
        title: 'Close the connection', tag: 'FIN', tone: 'info', parallel: true, legs: [['client', 'server'], ['server', 'client']],
        summary: 'When both sides are done, each sends a FIN and the other acknowledges it, and the connection closes. (Browsers often keep it open for the next request.)',
        fields: { Flags: 'FIN, ACK in both directions' },
        status: { client: 'closed', server: 'closed' },
      },
    ],
  },

  'nat-and-pat': {
    title: 'PAT: many private devices share one public IP',
    note: 'The router rewrites the source address and port on the way out, and the destination on the way back.',
    nodes: [
      { id: 'pc', label: 'Your PC', sub: '192.168.1.10', sub2: 'private address', x: 90, y: 150 },
      { id: 'rt', label: 'NAT router', sub: '192.168.1.1 (inside)', sub2: '198.51.100.7 (outside)', x: 360, y: 150 },
      { id: 'srv', label: 'Web server', sub: '203.0.113.10', sub2: 'port 443', x: 630, y: 150 },
    ],
    links: [['pc', 'rt'], ['rt', 'srv']],
    steps: [
      {
        title: 'PC sends a packet', tag: 'src .10:51000', tone: 'req', legs: [['pc', 'rt']],
        summary: 'The PC uses a private address, which cannot be routed on the internet. It sends the packet to its default gateway, the router.',
        fields: { Source: '192.168.1.10:51000', Destination: '203.0.113.10:443' },
      },
      {
        title: 'Router translates and remembers', tone: 'info', legs: [], focus: ['rt'],
        summary: 'The router replaces the private source with its own public address and picks a free port. It stores the pair in its NAT table so it can undo this later.',
        fields: {
          'New source': '198.51.100.7:40001', 'NAT table entry': '192.168.1.10:51000 <-> 198.51.100.7:40001',
        },
        status: { rt: 'NAT table updated' },
      },
      {
        title: 'Packet leaves with the public address', tag: 'src 198.51.100.7', tone: 'req', legs: [['rt', 'srv']],
        summary: 'The server sees the router, not the PC. Many PCs can share one public address because each gets a different port.',
        fields: { Source: '198.51.100.7:40001', Destination: '203.0.113.10:443' },
      },
      {
        title: 'Server replies to the router', tag: 'dst 198.51.100.7', tone: 'resp', legs: [['srv', 'rt']],
        summary: 'The server answers the address and port it saw.',
        fields: { Source: '203.0.113.10:443', Destination: '198.51.100.7:40001' },
      },
      {
        title: 'Router translates back', tone: 'info', legs: [], focus: ['rt'],
        summary: 'The router looks up port 40001 in its NAT table and rewrites the destination to the private PC. A packet with no matching entry is dropped, which is why NAT also blocks unsolicited incoming traffic.',
        fields: { Lookup: 'port 40001', 'New destination': '192.168.1.10:51000' },
        status: { rt: 'reply translated' },
      },
      {
        title: 'Reply reaches the PC', tag: 'dst .10:51000', tone: 'resp', legs: [['rt', 'pc']],
        summary: 'The PC receives the reply as if it had talked to the server directly.',
        fields: { Source: '203.0.113.10:443', Destination: '192.168.1.10:51000' },
      },
    ],
  },
}
