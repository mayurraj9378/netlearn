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

  'osi-model': {
    title: 'Encapsulation: how data moves down and up the layers',
    note: 'Each layer adds its own header on the way down (encapsulation) and removes it on the way up.',
    nodes: [
      { id: 's_app', label: 'Application', sub: 'Sender: layers 7-5', x: 90, y: 85 },
      { id: 's_tr', label: 'Transport', sub: 'Sender: layer 4', x: 260, y: 85 },
      { id: 's_net', label: 'Network', sub: 'Sender: layer 3', x: 430, y: 85 },
      { id: 's_link', label: 'Data Link', sub: 'Sender: layer 2', x: 600, y: 85 },
      { id: 'r_link', label: 'Data Link', sub: 'Receiver: layer 2', x: 600, y: 235 },
      { id: 'r_net', label: 'Network', sub: 'Receiver: layer 3', x: 430, y: 235 },
      { id: 'r_tr', label: 'Transport', sub: 'Receiver: layer 4', x: 260, y: 235 },
      { id: 'r_app', label: 'Application', sub: 'Receiver: layers 7-5', x: 90, y: 235 },
    ],
    links: [['s_app', 's_tr'], ['s_tr', 's_net'], ['s_net', 's_link'], ['s_link', 'r_link'], ['r_link', 'r_net'], ['r_net', 'r_tr'], ['r_tr', 'r_app']],
    steps: [
      {
        title: 'The application creates the data', tone: 'info', legs: [], focus: ['s_app'],
        summary: 'The browser builds an HTTP request. Layers 7 to 5 also deal with encoding and encryption (for example TLS) and with managing the session.',
        fields: { Layers: '7 Application, 6 Presentation, 5 Session', 'PDU name': 'Data', Content: 'GET / HTTP/1.1' },
        status: { s_app: 'GET / HTTP/1.1' },
      },
      {
        title: 'Transport adds a TCP header', tag: 'segment', tone: 'req', legs: [['s_app', 's_tr']],
        summary: 'Layer 4 splits the data into pieces and adds a header with port numbers and sequence numbers, so the right program gets the data and nothing is lost.',
        fields: { Added: 'source port 52344, destination port 80, sequence numbers', 'PDU name': 'Segment' },
        status: { s_tr: '+ TCP header' },
      },
      {
        title: 'Network adds an IP header', tag: 'packet', tone: 'req', legs: [['s_tr', 's_net']],
        summary: 'Layer 3 adds the source and destination IP addresses, so routers know where to send it across networks.',
        fields: { Added: 'source IP 192.168.1.10, destination IP 203.0.113.10', 'PDU name': 'Packet' },
        status: { s_net: '+ IP header' },
      },
      {
        title: 'Data link adds a frame header and trailer', tag: 'frame', tone: 'req', legs: [['s_net', 's_link']],
        summary: 'Layer 2 adds the MAC addresses for the next hop on this local link, and a checksum at the end to detect damage.',
        fields: { Added: 'destination MAC (next hop), source MAC, FCS trailer', 'PDU name': 'Frame' },
        status: { s_link: '+ Ethernet header' },
      },
      {
        title: 'Physical layer sends the bits', tag: 'bits', tone: 'req', legs: [['s_link', 'r_link']],
        summary: 'Layer 1 turns the frame into electrical, light or radio signals. (In a real network the frame crosses routers on the way. Here we show one hop.)',
        fields: { 'PDU name': 'Bits', Medium: 'copper cable, fibre or radio' },
      },
      {
        title: 'Data link removes the frame', tag: 'packet', tone: 'resp', legs: [['r_link', 'r_net']],
        summary: 'The receiver checks the checksum and the destination MAC address, removes the Ethernet header and trailer, and passes the packet up.',
        fields: { Checks: 'FCS and destination MAC', Removed: 'Ethernet header and trailer' },
      },
      {
        title: 'Network removes the IP header', tag: 'segment', tone: 'resp', legs: [['r_net', 'r_tr']],
        summary: 'Layer 3 checks that the packet is addressed to this host, removes the IP header and hands the segment to TCP.',
        fields: { Checks: 'destination IP is mine', Removed: 'IP header' },
      },
      {
        title: 'Transport removes the TCP header', tag: 'data', tone: 'resp', legs: [['r_tr', 'r_app']],
        summary: 'TCP uses the port number to find the right program, puts the pieces back in order and removes its header.',
        fields: { Checks: 'port 80, sequence numbers', Removed: 'TCP header' },
      },
      {
        title: 'The application receives the request', tone: 'info', legs: [], focus: ['r_app'],
        summary: 'The web server gets exactly the HTTP request the browser created. Each layer only talked to the same layer on the other side.',
        fields: { Received: 'GET / HTTP/1.1' },
        status: { r_app: 'GET / HTTP/1.1' },
      },
    ],
  },

  'tcp-ip-model': {
    title: 'The TCP/IP layers on a path through a router',
    note: 'A router only works up to the Internet layer. Only the two end hosts use all four layers.',
    nodes: [
      { id: 'a', label: 'Host A', sub: '192.168.1.10', x: 100, y: 150 },
      { id: 'rt', label: 'Router', sub: '192.168.1.1', x: 360, y: 150 },
      { id: 'b', label: 'Host B', sub: '203.0.113.10', x: 620, y: 150 },
    ],
    links: [['a', 'rt'], ['rt', 'b']],
    steps: [
      {
        title: 'Host A builds the packet', tone: 'info', legs: [], focus: ['a'],
        summary: 'Going down the four layers, each adds its own information around the data.',
        fields: {
          Application: 'HTTP request', Transport: 'TCP, destination port 80', Internet: 'IP, destination 203.0.113.10',
          'Network access': 'Ethernet, destination MAC = the router',
        },
        status: { a: 'uses all 4 layers' },
      },
      {
        title: 'The frame travels to the router', tag: 'frame', tone: 'req', legs: [['a', 'rt']],
        summary: 'Host B is on another network, so Host A sends the frame to its default gateway, the router. The IP destination stays B, but the MAC destination is the router.',
        fields: { 'Ethernet dst': 'router MAC address', 'IP dst': '203.0.113.10' },
      },
      {
        title: 'The router works at the Internet layer', tone: 'info', legs: [], focus: ['rt'],
        summary: 'The router removes the Ethernet header, reads only the IP header, looks up the route and builds a new frame. It never looks at TCP or HTTP.',
        fields: { Reads: 'IP destination and TTL', Ignores: 'TCP and HTTP data', Does: 'lowers TTL by 1, picks the next hop' },
        status: { rt: 'link + internet layers only' },
      },
      {
        title: 'A new frame travels to Host B', tag: 'frame', tone: 'req', legs: [['rt', 'b']],
        summary: 'The IP packet is the same (apart from TTL), but the Ethernet header is new, with the router as source and Host B as destination.',
        fields: { 'Ethernet src': 'router MAC', 'Ethernet dst': 'Host B MAC', 'IP header': 'same addresses, TTL lowered' },
      },
      {
        title: 'Host B climbs the stack', tone: 'info', legs: [], focus: ['b'],
        summary: 'Host B removes the Ethernet header, then the IP header, then the TCP header, and delivers the HTTP request to the web server.',
        fields: { Order: 'network access, internet, transport, application' },
        status: { b: 'delivers to web server' },
      },
    ],
  },

  'ethernet-and-switching': {
    title: 'How a switch learns MAC addresses',
    note: 'Ports: Host A is on port 1, Host B on port 2, Host C on port 3.',
    nodes: [
      { id: 'a', label: 'Host A', sub: '00:00:5e:00:53:0a', sub2: 'port 1', x: 90, y: 150 },
      { id: 'sw', label: 'Switch', sub: 'MAC address table', x: 360, y: 150 },
      { id: 'b', label: 'Host B', sub: '00:00:5e:00:53:14', sub2: 'port 2', x: 630, y: 70 },
      { id: 'c', label: 'Host C', sub: '00:00:5e:00:53:1e', sub2: 'port 3', x: 630, y: 235 },
    ],
    links: [['a', 'sw'], ['sw', 'b'], ['sw', 'c']],
    steps: [
      {
        title: 'A sends a frame to B', tag: 'A -> B', tone: 'req', legs: [['a', 'sw']],
        summary: "The switch's MAC table is empty. It reads the source MAC of the frame and learns that Host A is reachable on port 1.",
        fields: { 'Frame dst': '00:00:5e:00:53:14 (B)', 'Frame src': '00:00:5e:00:53:0a (A)', 'MAC table': 'A = port 1' },
        status: { sw: 'learned A on port 1' },
      },
      {
        title: 'Unknown destination: flood', tag: 'A -> B', tone: 'req', parallel: true, legs: [['sw', 'b'], ['sw', 'c']],
        summary: 'The switch does not know where B is yet, so it sends the frame out of every port except the one it arrived on. Host C receives it but ignores it, because the destination MAC is not its own.',
        fields: { Action: 'flood to ports 2 and 3', 'MAC table': 'A = port 1' },
        status: { c: 'ignores the frame' },
      },
      {
        title: 'B replies', tag: 'B -> A', tone: 'resp', legs: [['b', 'sw']],
        summary: 'Host B answers. The switch reads the source MAC of the reply and learns that B is on port 2.',
        fields: { 'Frame dst': '00:00:5e:00:53:0a (A)', 'Frame src': '00:00:5e:00:53:14 (B)', 'MAC table': 'A = port 1, B = port 2' },
        status: { sw: 'learned B on port 2' },
      },
      {
        title: 'Forwarded to A only', tag: 'B -> A', tone: 'resp', legs: [['sw', 'a']],
        summary: 'The switch already knows where A is, so it sends the reply out of port 1 only. Host C does not see it.',
        fields: { Lookup: 'A = port 1', Action: 'forward to port 1 only' },
      },
      {
        title: 'Next frame: no more flooding', tag: 'A -> B', tone: 'req', legs: [['a', 'sw'], ['sw', 'b']],
        summary: 'Now both addresses are in the table. The switch sends the frame straight to port 2. This is why switches are more efficient than hubs, which repeat everything to everyone.',
        fields: { Lookup: 'B = port 2', Action: 'forward to port 2 only' },
        status: { c: '' },
      },
    ],
  },

  'vlans-and-trunking': {
    title: 'VLANs and a trunk between two switches',
    note: 'VLAN 10 and VLAN 20 are separate networks. Traffic between them has to go through a router.',
    nodes: [
      { id: 'pc1', label: 'PC1', sub: 'VLAN 10', sub2: '192.168.10.11', x: 90, y: 70 },
      { id: 'pc2', label: 'PC2', sub: 'VLAN 20', sub2: '192.168.20.21', x: 90, y: 235 },
      { id: 'sw1', label: 'Switch 1', sub: 'access ports + trunk', x: 280, y: 150 },
      { id: 'sw2', label: 'Switch 2', sub: 'access ports + trunk', x: 460, y: 150 },
      { id: 'pc3', label: 'PC3', sub: 'VLAN 10', sub2: '192.168.10.12', x: 630, y: 70 },
      { id: 'rt', label: 'Router', sub: 'inter-VLAN routing', x: 630, y: 235 },
    ],
    links: [['pc1', 'sw1'], ['pc2', 'sw1'], ['sw1', 'sw2'], ['sw2', 'pc3'], ['sw2', 'rt']],
    steps: [
      {
        title: 'PC1 sends a broadcast', tag: 'broadcast', tone: 'req', legs: [['pc1', 'sw1']],
        summary: 'PC1 is plugged into an access port that belongs to VLAN 10. The frame arrives with no VLAN tag. The switch remembers that it came from VLAN 10.',
        fields: { Port: 'access port, VLAN 10', 'Frame on the cable': 'untagged Ethernet' },
      },
      {
        title: 'Across the trunk, with a tag', tag: 'VLAN 10', tone: 'req', legs: [['sw1', 'sw2']],
        summary: 'The broadcast is only sent to VLAN 10 ports and the trunk. PC2 (VLAN 20) never sees it. On the trunk the switch adds an 802.1Q tag so the other switch knows which VLAN the frame belongs to.',
        fields: { Link: 'trunk', '802.1Q tag': 'VLAN ID 10', Sent: 'VLAN 10 ports and the trunk only' },
        status: { pc2: 'sees nothing' },
      },
      {
        title: 'Switch 2 removes the tag', tag: 'broadcast', tone: 'req', legs: [['sw2', 'pc3']],
        summary: 'Switch 2 removes the tag and delivers the frame to the VLAN 10 port where PC3 is connected. PC3 and PC1 are on the same VLAN, so they can talk directly.',
        fields: { Port: 'access port, VLAN 10', 'Frame on the cable': 'untagged Ethernet' },
        status: { pc3: 'receives it' },
      },
      {
        title: 'PC1 talks to PC2 (other VLAN)', tag: 'to PC2', tone: 'req', legs: [['pc1', 'sw1'], ['sw1', 'sw2'], ['sw2', 'rt']],
        summary: 'PC2 is in a different subnet, so PC1 sends the frame to its default gateway, the router. It travels up the trunk, tagged with VLAN 10.',
        fields: { 'Destination MAC': 'router (default gateway)', 'IP destination': '192.168.20.21', Why: 'different VLAN means different subnet' },
      },
      {
        title: 'The router moves it to VLAN 20', tone: 'info', legs: [], focus: ['rt'],
        summary: 'The router receives the packet from VLAN 10, looks at its routing table, and sends it out toward the VLAN 20 subnet. This is inter-VLAN routing.',
        fields: { In: 'VLAN 10 (192.168.10.0/24)', Out: 'VLAN 20 (192.168.20.0/24)' },
        status: { rt: 'routes VLAN 10 to 20' },
      },
      {
        title: 'Delivered to PC2', tag: 'VLAN 20', tone: 'resp', legs: [['rt', 'sw2'], ['sw2', 'sw1'], ['sw1', 'pc2']],
        summary: 'The router sends the frame back over the trunk, tagged with VLAN 20. Switch 1 removes the tag and delivers it to PC2.',
        fields: { 'Trunk tag': 'VLAN ID 20', 'Last hop': 'untagged, to the VLAN 20 access port' },
        status: { pc2: 'receives it' },
      },
    ],
  },

  'ip-routing-basics': {
    title: 'How routers forward a packet',
    note: 'TTL starts at 64 and every router subtracts 1. At 0 the packet is dropped.',
    nodes: [
      { id: 'pc', label: 'Your PC', sub: '192.168.1.10', x: 80, y: 150 },
      { id: 'r1', label: 'Router 1', sub: '192.168.1.1', sub2: '198.51.100.1', x: 265, y: 150 },
      { id: 'r2', label: 'Router 2', sub: '198.51.100.2', sub2: '203.0.113.1', x: 450, y: 150 },
      { id: 'srv', label: 'Server', sub: '203.0.113.10', x: 635, y: 150 },
    ],
    links: [['pc', 'r1'], ['r1', 'r2'], ['r2', 'srv']],
    steps: [
      {
        title: 'The PC decides: local or remote?', tone: 'info', legs: [], focus: ['pc'],
        summary: 'The PC compares the destination with its own network. 203.0.113.10 is not inside 192.168.1.0/24, so the packet must go to the default gateway.',
        fields: { 'My network': '192.168.1.0/24', Destination: '203.0.113.10 (not local)', 'Next hop': '192.168.1.1 (default gateway)' },
      },
      {
        title: 'Packet sent to the gateway', tag: 'TTL 64', tone: 'req', legs: [['pc', 'r1']],
        summary: "The IP destination is the server, but the Ethernet destination is Router 1's MAC address.",
        fields: { 'IP src -> dst': '192.168.1.10 -> 203.0.113.10', 'Ethernet dst': 'MAC of 192.168.1.1', TTL: '64' },
      },
      {
        title: 'Router 1 checks its routing table', tone: 'info', legs: [], focus: ['r1'],
        summary: 'Two routes match the destination. The router chooses the most specific one, the longest prefix match: /24 beats /0.',
        fields: {
          'Route 1': '203.0.113.0/24 via 198.51.100.2   (matches, /24)', 'Route 2': '0.0.0.0/0 via 198.51.100.254   (matches, /0)',
          Chosen: 'Route 1, the longest prefix', 'TTL after': '63',
        },
        status: { r1: 'next hop 198.51.100.2' },
      },
      {
        title: 'Forwarded to Router 2', tag: 'TTL 63', tone: 'req', legs: [['r1', 'r2']],
        summary: 'Router 1 puts the packet in a new frame for the next hop. The IP addresses stay the same.',
        fields: { 'IP src -> dst': '192.168.1.10 -> 203.0.113.10 (unchanged)', 'Ethernet dst': 'MAC of 198.51.100.2', TTL: '63' },
      },
      {
        title: 'Router 2 is directly connected', tone: 'info', legs: [], focus: ['r2'],
        summary: 'The destination network 203.0.113.0/24 is attached to Router 2, so there is no next router. It will deliver the packet directly (after finding the server MAC with ARP).',
        fields: { Route: '203.0.113.0/24 directly connected', 'TTL after': '62' },
        status: { r2: 'delivers locally' },
      },
      {
        title: 'Delivered to the server', tag: 'TTL 62', tone: 'req', legs: [['r2', 'srv']],
        summary: 'The last hop uses the server\'s own MAC address as the Ethernet destination.',
        fields: { 'Ethernet dst': 'MAC of 203.0.113.10', TTL: '62' },
      },
    ],
  },

  ospf: {
    title: 'OSPF: neighbours, shared map, shortest path',
    note: 'OSPF runs directly on IP (protocol 89), not on TCP or UDP. Costs here are example values.',
    nodes: [
      { id: 'r1', label: 'Router 1', sub: 'ID 1.1.1.1', x: 90, y: 150 },
      { id: 'r2', label: 'Router 2', sub: 'ID 2.2.2.2', x: 320, y: 65 },
      { id: 'r3', label: 'Router 3', sub: 'ID 3.3.3.3', x: 320, y: 235 },
      { id: 'r4', label: 'Router 4', sub: 'ID 4.4.4.4', sub2: 'has the LAN 10.4.0.0/24', x: 570, y: 150 },
    ],
    links: [['r1', 'r2'], ['r1', 'r3'], ['r2', 'r4'], ['r3', 'r4']],
    steps: [
      {
        title: 'Routers say Hello', tag: 'Hello', tone: 'req', parallel: true, legs: [['r1', 'r2'], ['r1', 'r3']],
        summary: 'Router 1 sends Hello packets out of its OSPF interfaces to find neighbours. Every router does the same.',
        fields: { Protocol: 'IP protocol 89', Destination: '224.0.0.5 (all OSPF routers)', Repeats: 'every 10 s by default' },
      },
      {
        title: 'Neighbours answer', tag: 'Hello', tone: 'resp', parallel: true, legs: [['r2', 'r1'], ['r3', 'r1']],
        summary: "Each Hello lists the neighbours the sender has seen. When Router 1 finds its own ID in a reply, both sides know they can hear each other (the 2-Way state) and they become neighbours.",
        fields: { 'Seen in the reply': 'Router 1 ID 1.1.1.1', State: '2-Way, then Full adjacency' },
        status: { r1: 'neighbours: R2, R3' },
      },
      {
        title: 'Routers send their link information', tag: 'LSA', tone: 'req', parallel: true, legs: [['r1', 'r2'], ['r1', 'r3']],
        summary: 'Each router describes its own links in a Link State Advertisement (LSA): who it is connected to and the cost of each link.',
        fields: { 'LSA from Router 1': 'link to R2 cost 10, link to R3 cost 10' },
      },
      {
        title: 'LSAs are flooded onward', tag: 'LSA', tone: 'req', parallel: true, legs: [['r2', 'r4'], ['r3', 'r4']],
        summary: 'Every router passes the LSAs it receives to its other neighbours, so the information spreads to the whole area.',
        fields: { 'LSA from Router 2': 'R1 cost 10, R4 cost 10', 'LSA from Router 3': 'R1 cost 10, R4 cost 30' },
      },
      {
        title: 'Everyone has the same map', tone: 'info', legs: [], focus: ['r1', 'r2', 'r3', 'r4'],
        summary: 'Each router now holds an identical link-state database: a complete map of the area. This is what makes OSPF a link-state protocol.',
        fields: { Database: 'LSDB, the same on every router in the area' },
        status: { r1: 'map complete', r2: 'map complete', r3: 'map complete', r4: 'map complete' },
      },
      {
        title: 'Each router runs SPF', tone: 'info', legs: [], focus: ['r1'],
        summary: "Router 1 runs Dijkstra's shortest path first algorithm on the map and adds up the costs of each possible path to Router 4's network.",
        fields: { 'Path via R2': '10 + 10 = 20', 'Path via R3': '10 + 30 = 40', 'Best path': 'via Router 2 (lowest cost)' },
      },
      {
        title: 'The best route is installed', tone: 'info', legs: [], focus: ['r1'],
        summary: 'Router 1 adds the winning route to its routing table. If a link fails, new LSAs are flooded and every router recalculates.',
        fields: { 'Routing table entry': '10.4.0.0/24 via Router 2, cost 20' },
        status: { r1: '10.4.0.0/24 via R2 (20)' },
      },
    ],
  },

  'bgp-basics': {
    title: 'BGP: networks (ASes) announcing routes to each other',
    note: 'AS numbers 64500-64511 are reserved for documentation. BGP trusts what neighbours announce.',
    nodes: [
      { id: 'isp', label: 'Your ISP', sub: 'AS 64500', x: 110, y: 130 },
      { id: 'transit', label: 'Transit network', sub: 'AS 64510', x: 360, y: 130 },
      { id: 'host', label: 'Hosting company', sub: 'AS 64511', sub2: 'owns 203.0.113.0/24', x: 610, y: 130 },
      { id: 'rogue', label: 'Another network', sub: 'AS 64666', x: 360, y: 245 },
    ],
    links: [['isp', 'transit'], ['transit', 'host'], ['rogue', 'transit']],
    steps: [
      {
        title: 'Neighbours open a TCP session', tag: 'TCP 179', tone: 'req', parallel: true, legs: [['host', 'transit'], ['transit', 'isp']],
        summary: 'Two routers that are configured as BGP neighbours open a TCP connection on port 179. Because they are in different AS numbers, this is eBGP.',
        fields: { Port: 'TCP 179', Type: 'eBGP (different AS numbers)' },
      },
      {
        title: 'OPEN: introduce each other', tag: 'OPEN', tone: 'req', parallel: true, legs: [['host', 'transit'], ['transit', 'isp']],
        summary: 'The routers swap OPEN messages with their AS number and settings. KEEPALIVE messages then keep the session alive.',
        fields: { Message: 'OPEN', Contains: 'AS number, hold time, router ID' },
        status: { host: 'session up', transit: 'session up', isp: 'session up' },
      },
      {
        title: 'The hosting company announces its prefix', tag: 'UPDATE', tone: 'req', legs: [['host', 'transit']],
        summary: 'An UPDATE message says: "I can deliver traffic for 203.0.113.0/24." The AS_PATH records which networks the route passed through.',
        fields: { Prefix: '203.0.113.0/24', AS_PATH: '64511', 'Next hop': '198.51.100.2' },
      },
      {
        title: 'Transit adds its own AS number', tag: 'UPDATE', tone: 'req', legs: [['transit', 'isp']],
        summary: 'The transit network passes the route on and puts its own AS number in front. The longer the AS_PATH, the more networks the traffic must cross.',
        fields: { Prefix: '203.0.113.0/24', AS_PATH: '64510 64511' },
        status: { isp: 'knows 203.0.113.0/24' },
      },
      {
        title: 'Traffic follows the route', tag: 'packets', tone: 'req', legs: [['isp', 'transit'], ['transit', 'host']],
        summary: 'Packets for 203.0.113.10 now travel through AS 64510 to AS 64511. There is no central map: each network only knows what its neighbours told it.',
        fields: { Destination: '203.0.113.10', Path: 'AS 64500 -> 64510 -> 64511' },
      },
      {
        title: 'Problem: a wrong announcement', tag: 'UPDATE', tone: 'req', legs: [['rogue', 'transit']],
        summary: 'BGP believes its neighbours. If another network announces a prefix it does not own, by mistake or on purpose, traffic can be pulled toward it. This has happened in real life, for example with Pakistan Telecom and YouTube in 2008.',
        fields: { Prefix: '203.0.113.0/24', AS_PATH: '64666', Problem: 'AS 64666 does not own this prefix' },
        status: { rogue: 'false announcement' },
      },
      {
        title: 'Defence: check who owns the prefix', tone: 'info', legs: [], focus: ['transit'],
        summary: 'With RPKI, the owner of a prefix publishes which AS may announce it. Routers that check this can reject the false route.',
        fields: { Check: 'RPKI route origin validation', Result: '203.0.113.0/24 may only be announced by AS 64511' },
        status: { transit: 'rejects invalid route' },
      },
    ],
  },

  'tcp-vs-udp': {
    title: 'TCP vs UDP when a packet is lost',
    note: 'The network drops a packet in both cases. Watch how each protocol reacts.',
    nodes: [
      { id: 'c', label: 'Sender', sub: '192.168.1.10', x: 90, y: 150 },
      { id: 'net', label: 'Network', sub: 'routers and links', x: 360, y: 150 },
      { id: 's', label: 'Receiver', sub: '203.0.113.10', x: 630, y: 150 },
    ],
    links: [['c', 'net'], ['net', 's']],
    steps: [
      {
        title: 'TCP: segment 1 is delivered', tag: 'Seq 1', tone: 'req', legs: [['c', 'net'], ['net', 's']],
        summary: 'TCP numbers every byte so the receiver can check what arrived.',
        fields: { Protocol: 'TCP', Seq: '1', Length: '100 bytes' },
      },
      {
        title: 'TCP: the receiver acknowledges', tag: 'ACK 101', tone: 'resp', legs: [['s', 'net'], ['net', 'c']],
        summary: 'The ACK means: "I have everything up to byte 100, send byte 101 next."',
        fields: { Ack: '101 (next byte expected)' },
      },
      {
        title: 'TCP: segment 2 is lost', tag: 'Seq 101', tone: 'req', legs: [['c', 'net']],
        summary: 'The network is busy and drops this segment. The receiver never sees it.',
        fields: { Seq: '101', Length: '100 bytes' },
        status: { net: 'drops Seq 101' },
      },
      {
        title: 'TCP: the sender notices', tone: 'info', legs: [], focus: ['c'],
        summary: 'No ACK arrives before the retransmission timer expires, so the sender knows something went wrong.',
        fields: { Reason: 'no ACK for Seq 101 within the timeout' },
        status: { c: 'timeout: resend' },
      },
      {
        title: 'TCP: retransmission', tag: 'Seq 101 again', tone: 'req', legs: [['c', 'net'], ['net', 's']],
        summary: 'TCP sends the same data again, and this time it arrives.',
        fields: { Seq: '101', Length: '100 bytes' },
        status: { net: '', c: '' },
      },
      {
        title: 'TCP: everything arrived, in order', tag: 'ACK 201', tone: 'resp', legs: [['s', 'net'], ['net', 'c']],
        summary: 'The receiver now has bytes 1 to 200. TCP guarantees delivery and order, at the cost of extra waiting.',
        fields: { Ack: '201' },
      },
      {
        title: 'UDP: datagram 1 is delivered', tag: 'UDP 1', tone: 'req', legs: [['c', 'net'], ['net', 's']],
        summary: 'UDP just sends. There is no connection, no numbering and no acknowledgement.',
        fields: { Protocol: 'UDP', 'Source port': '50000', 'Destination port': '5000', ACK: 'none' },
      },
      {
        title: 'UDP: datagram 2 is lost', tag: 'UDP 2', tone: 'req', legs: [['c', 'net']],
        summary: 'The network drops it, exactly as before.',
        fields: { Protocol: 'UDP' },
        status: { net: 'drops datagram 2' },
      },
      {
        title: 'UDP: nobody notices', tone: 'info', legs: [], focus: ['c', 's'],
        summary: 'There is no ACK and no retransmission. UDP is fast and light, so it suits video calls, games and DNS, where a late packet is worse than a missing one. The application must cope with the gap.',
        fields: { Sender: 'does not know it was lost', Receiver: 'got 1 of 2' },
        status: { c: 'does not know', s: 'got 1 of 2' },
      },
    ],
  },

  'tcp-flow-and-congestion-control': {
    title: 'TCP slow start and congestion control',
    note: 'cwnd is the sender\'s congestion window, counted here in segments.',
    nodes: [
      { id: 'snd', label: 'Sender', sub: '192.168.1.10', x: 110, y: 150 },
      { id: 'rcv', label: 'Receiver', sub: '203.0.113.10', x: 610, y: 150 },
    ],
    links: [['snd', 'rcv']],
    steps: [
      {
        title: 'Slow start: send 1 segment', tag: '1 segment', tone: 'req', legs: [['snd', 'rcv']],
        summary: 'TCP does not know how much the network can carry, so it starts small: a congestion window (cwnd) of 1 segment.',
        fields: { cwnd: '1 segment' },
        status: { snd: 'cwnd = 1' },
      },
      {
        title: 'The ACK returns', tag: 'ACK', tone: 'resp', legs: [['rcv', 'snd']],
        summary: 'Each ACK lets the window grow by 1 segment. The ACK also carries the receiver\'s window (flow control): the sender never has more in flight than the smaller of cwnd and the receive window.',
        fields: { 'Receive window (rwnd)': '65535 bytes', Rule: 'each ACK adds 1 segment to cwnd' },
        status: { snd: 'cwnd = 2' },
      },
      {
        title: 'Send 2 segments', tag: '2 segments', tone: 'req', legs: [['snd', 'rcv'], ['snd', 'rcv']],
        summary: 'With a window of 2 the sender can have two segments in flight at once.',
        fields: { cwnd: '2 segments' },
      },
      {
        title: 'Two ACKs return', tag: 'ACK', tone: 'resp', legs: [['rcv', 'snd'], ['rcv', 'snd']],
        summary: 'Two ACKs add 2 segments, so the window doubles every round trip. That is exponential growth, despite the name "slow" start.',
        fields: { cwnd: '4 segments' },
        status: { snd: 'cwnd = 4' },
      },
      {
        title: 'Send 4 segments', tag: '4 segments', tone: 'req', legs: [['snd', 'rcv'], ['snd', 'rcv'], ['snd', 'rcv'], ['snd', 'rcv']],
        summary: 'The window keeps doubling while everything is delivered.',
        fields: { cwnd: '4 segments' },
      },
      {
        title: 'Four ACKs return', tag: 'ACK', tone: 'resp', legs: [['rcv', 'snd'], ['rcv', 'snd'], ['rcv', 'snd'], ['rcv', 'snd']],
        summary: 'The window is now 8 segments. Growth continues until a loss happens or a threshold (ssthresh) is reached.',
        fields: { cwnd: '8 segments' },
        status: { snd: 'cwnd = 8' },
      },
      {
        title: 'Packet loss is detected', tone: 'info', legs: [], focus: ['snd'],
        summary: 'Loss is TCP\'s signal that the network is congested. The sender backs off sharply instead of making things worse.',
        fields: { Signal: '3 duplicate ACKs or a timeout', Reaction: 'ssthresh = cwnd / 2 = 4, cwnd drops to about 4' },
        status: { snd: 'cwnd cut to 4' },
      },
      {
        title: 'Congestion avoidance', tone: 'info', legs: [], focus: ['snd'],
        summary: 'Above ssthresh the window grows more carefully, by about 1 segment per round trip instead of doubling. TCP keeps probing for more capacity, and backs off again when it hits the limit.',
        fields: { Growth: '+1 segment per round trip', Pattern: 'grow, hit the limit, cut, repeat' },
        status: { snd: 'cwnd = 5, 6, 7...' },
      },
    ],
  },

  'firewalls-and-acls': {
    title: 'A stateful firewall with an implicit deny',
    note: 'Rules are checked from top to bottom. The first match wins.',
    nodes: [
      { id: 'user', label: 'Internet user', sub: '198.51.100.50', x: 90, y: 150 },
      { id: 'fw', label: 'Firewall', sub: 'stateful', sub2: 'implicit deny at the end', x: 360, y: 150 },
      { id: 'srv', label: 'Web server', sub: '192.168.1.10', sub2: 'port 443 only', x: 630, y: 150 },
    ],
    links: [['user', 'fw'], ['fw', 'srv']],
    steps: [
      {
        title: 'The rule set', tone: 'info', legs: [], focus: ['fw'],
        summary: 'The firewall has one explicit rule: allow HTTPS to the web server. Anything that matches no rule hits the implicit deny at the end.',
        fields: { 'Rule 1': 'permit tcp any host 192.168.1.10 eq 443', 'Rule 2': 'deny ip any any   (implicit, always last)' },
      },
      {
        title: 'An HTTPS request arrives', tag: 'TCP 443', tone: 'req', legs: [['user', 'fw']],
        summary: 'The packet is compared with the rules, top to bottom. It matches Rule 1, so it is allowed.',
        fields: { Packet: '198.51.100.50:49152 -> 192.168.1.10:443, TCP', Match: 'Rule 1, action permit' },
        status: { fw: 'rule 1: permit' },
      },
      {
        title: 'The firewall forwards it', tag: 'TCP 443', tone: 'req', legs: [['fw', 'srv']],
        summary: 'A stateful firewall also remembers the connection in its state table.',
        fields: { 'State table entry': '198.51.100.50:49152 <-> 192.168.1.10:443 (established)' },
        status: { fw: 'connection saved' },
      },
      {
        title: 'The reply is allowed automatically', tag: 'reply', tone: 'resp', legs: [['srv', 'fw'], ['fw', 'user']],
        summary: 'No rule mentions this direction, but the firewall recognises the reply as part of an allowed connection. A stateless ACL would need an extra rule for it.',
        fields: { Lookup: 'matches the state table entry', Action: 'permit' },
      },
      {
        title: 'A Telnet request arrives', tag: 'TCP 23', tone: 'req', legs: [['user', 'fw']],
        summary: 'This packet is addressed to port 23. It does not match Rule 1.',
        fields: { Packet: '198.51.100.50:49153 -> 192.168.1.10:23, TCP', 'Rule 1': 'no match (port is not 443)' },
        status: { fw: 'no rule matches' },
      },
      {
        title: 'Dropped by the implicit deny', tone: 'info', legs: [], focus: ['fw'],
        summary: 'The packet falls through to the last rule, which denies everything else. The server never sees it. Good firewall design is "allow only what is needed, deny the rest".',
        fields: { Match: 'Rule 2, action deny', Result: 'dropped, the server is never reached' },
        status: { fw: 'deny: dropped' },
      },
    ],
  },

  'vpn-basics': {
    title: 'A VPN tunnel to the office network',
    note: 'The tunnel address (10.8.0.2) is assigned by the VPN. Everyone on the internet sees only encrypted data.',
    nodes: [
      { id: 'laptop', label: 'Laptop', sub: '192.168.1.10', x: 80, y: 150 },
      { id: 'net', label: 'Internet', sub: 'sees only encrypted data', x: 265, y: 150 },
      { id: 'gw', label: 'VPN gateway', sub: '198.51.100.7', x: 450, y: 150 },
      { id: 'srv', label: 'Office server', sub: '10.0.0.20', sub2: 'private network', x: 635, y: 150 },
    ],
    links: [['laptop', 'net'], ['net', 'gw'], ['gw', 'srv']],
    steps: [
      {
        title: 'Build the tunnel', tag: 'handshake', tone: 'req', legs: [['laptop', 'net'], ['net', 'gw']],
        summary: 'The laptop and the VPN gateway prove who they are (with keys, certificates or a password) and agree on encryption keys.',
        fields: { Protocols: 'IKE for IPsec, or the WireGuard handshake', Result: 'shared session keys' },
        status: { laptop: 'tunnel up, IP 10.8.0.2', gw: 'tunnel up' },
      },
      {
        title: 'An app sends a private packet', tone: 'info', legs: [], focus: ['laptop'],
        summary: 'The laptop wants the office server. The VPN software intercepts the packet before it is sent.',
        fields: { 'Inner packet': '10.8.0.2 -> 10.0.0.20', Problem: '10.0.0.20 is a private address that cannot be routed on the internet' },
      },
      {
        title: 'Encrypt and wrap it', tag: 'encrypted', tone: 'req', legs: [['laptop', 'net'], ['net', 'gw']],
        summary: 'The whole inner packet is encrypted and placed inside a new outer packet addressed to the VPN gateway. This is tunnelling. Anyone watching sees only traffic between the laptop and the gateway.',
        fields: {
          'Outer packet': '192.168.1.10 -> 198.51.100.7 (UDP)', Payload: 'the encrypted inner packet',
          'Visible to eavesdroppers': 'outer addresses and size only',
        },
      },
      {
        title: 'The gateway unwraps it', tag: '10.8.0.2 -> 10.0.0.20', tone: 'req', legs: [['gw', 'srv']],
        summary: 'The gateway decrypts the packet, checks it, and forwards the inner packet into the private network, as if the laptop were plugged in at the office.',
        fields: { 'Inner packet': '10.8.0.2 -> 10.0.0.20' },
        status: { gw: 'decrypts and forwards' },
      },
      {
        title: 'The reply goes back through the tunnel', tag: 'reply', tone: 'resp', legs: [['srv', 'gw'], ['gw', 'net'], ['net', 'laptop']],
        summary: 'The server replies to 10.8.0.2. The gateway encrypts the reply, wraps it, and sends it to the laptop, which unwraps it.',
        fields: { 'Inner reply': '10.0.0.20 -> 10.8.0.2', 'Outer packet': '198.51.100.7 -> 192.168.1.10 (encrypted)' },
      },
    ],
  },

  'wifi-basics': {
    title: 'Joining a Wi-Fi network (WPA2-Personal)',
    note: 'WPA3 replaces the open authentication step with a stronger password exchange (SAE). The rest is similar.',
    nodes: [
      { id: 'laptop', label: 'Laptop', sub: '00:00:5e:00:53:0a', x: 110, y: 150 },
      { id: 'ap', label: 'Access point', sub: 'SSID: HomeWiFi', sub2: '5 GHz, channel 36', x: 360, y: 150 },
      { id: 'rt', label: 'Router', sub: '192.168.1.1', sub2: 'DHCP server', x: 610, y: 150 },
    ],
    links: [['laptop', 'ap'], ['ap', 'rt']],
    steps: [
      {
        title: 'The access point advertises itself', tag: 'Beacon', tone: 'resp', legs: [['ap', 'laptop']],
        summary: 'Beacon frames are sent about ten times a second. They announce the network name, the supported speeds and the security type.',
        fields: { SSID: 'HomeWiFi', Security: 'WPA2-Personal', Band: '5 GHz, channel 36' },
      },
      {
        title: 'Authentication', tag: 'Auth', tone: 'req', legs: [['laptop', 'ap'], ['ap', 'laptop']],
        summary: 'The old-style open authentication step. It does not check the password. Real security comes in the 4-way handshake.',
        fields: { Type: 'open system authentication', Result: 'accepted' },
      },
      {
        title: 'Association', tag: 'Assoc', tone: 'req', legs: [['laptop', 'ap'], ['ap', 'laptop']],
        summary: 'The laptop asks to join, and the access point replies with an association ID. The laptop is now connected, but not yet allowed to send data.',
        fields: { Request: 'association request (supported rates, security)', Reply: 'association response (association ID)' },
        status: { laptop: 'associated' },
      },
      {
        title: 'The 4-way handshake', tag: 'EAPOL', tone: 'req', legs: [['ap', 'laptop'], ['laptop', 'ap'], ['ap', 'laptop'], ['laptop', 'ap']],
        summary: 'Both sides combine the Wi-Fi password with two random numbers to create a fresh session key. The password itself is never sent over the air. A wrong password makes this step fail.',
        fields: { Messages: 'EAPOL-Key 1, 2, 3, 4', Inputs: 'password (PSK) + two random numbers', Result: 'session key for this connection' },
        status: { laptop: 'encrypted link', ap: 'encrypted link' },
      },
      {
        title: 'Get an IP address', tag: 'DHCP', tone: 'req', legs: [['laptop', 'ap'], ['ap', 'rt']],
        summary: 'Now the laptop is on the local network and asks for an IP address with DHCP, the same process as on a cable.',
        fields: { Message: 'DHCPDISCOVER (broadcast)', Result: '192.168.1.50' },
        status: { laptop: 'IP 192.168.1.50' },
      },
      {
        title: 'Encrypted data', tag: 'data', tone: 'req', legs: [['laptop', 'ap'], ['ap', 'rt']],
        summary: 'Data over the air is encrypted with the session key. Anyone nearby can capture the radio signal, but cannot read it.',
        fields: { 'Wi-Fi encryption': 'AES-CCMP', 'Over the cable': 'normal Ethernet, no Wi-Fi encryption' },
      },
    ],
  },

  'ipv6-basics': {
    title: 'IPv6: a host builds its own address',
    note: '2001:db8::/32 is the IPv6 documentation range.',
    nodes: [
      { id: 'host', label: 'Host', sub: 'fe80::a1b2', sub2: 'link-local address', x: 110, y: 150 },
      { id: 'rt', label: 'Router', sub: 'fe80::1', sub2: 'prefix 2001:db8:1::/64', x: 360, y: 150 },
      { id: 'srv', label: 'Server', sub: '2001:db8:2::80', x: 610, y: 150 },
    ],
    links: [['host', 'rt'], ['rt', 'srv']],
    steps: [
      {
        title: 'The host makes a link-local address', tone: 'info', legs: [], focus: ['host'],
        summary: 'Every IPv6 interface gives itself an address starting with fe80:: as soon as it starts. It only works on the local link, but it is enough to talk to the router.',
        fields: { Prefix: 'fe80::/10', 'Interface ID': 'built from the MAC address or random' },
        status: { host: 'fe80::a1b2' },
      },
      {
        title: 'Router Solicitation', tag: 'RS', tone: 'req', legs: [['host', 'rt']],
        summary: 'The host asks: "Are there any routers here?" It sends the question to the all-routers multicast address.',
        fields: { Message: 'ICMPv6 type 133', Destination: 'ff02::2 (all routers)' },
      },
      {
        title: 'Router Advertisement', tag: 'RA', tone: 'resp', legs: [['rt', 'host']],
        summary: 'The router answers with the network prefix and tells the host to use it as its default router.',
        fields: { Message: 'ICMPv6 type 134', Prefix: '2001:db8:1::/64', 'Default router': 'fe80::1' },
      },
      {
        title: 'SLAAC builds the global address', tone: 'info', legs: [], focus: ['host'],
        summary: 'The host adds its own interface ID to the prefix. It then checks that nobody else uses the address (duplicate address detection). No DHCP server is needed for the address. This is stateless address autoconfiguration (SLAAC).',
        fields: { Address: '2001:db8:1:: + a1b2 = 2001:db8:1::a1b2', Check: 'duplicate address detection' },
        status: { host: '2001:db8:1::a1b2' },
      },
      {
        title: 'Talking to a server', tag: 'IPv6 packet', tone: 'req', legs: [['host', 'rt'], ['rt', 'srv']],
        summary: 'Every device has a public (global) address, so there is no NAT. The addresses stay the same all the way to the server.',
        fields: { Source: '2001:db8:1::a1b2', Destination: '2001:db8:2::80', NAT: 'not needed' },
      },
    ],
  },

  'subnetting-cidr': {
    title: 'How the subnet mask decides: local or remote?',
    note: 'Use the subnet visualizer below to try your own addresses and masks.',
    nodes: [
      { id: 'pc', label: 'Your PC', sub: '192.168.1.10', sub2: 'mask 255.255.255.0', x: 90, y: 150 },
      { id: 'local', label: 'Printer', sub: '192.168.1.20', sub2: 'same subnet', x: 360, y: 65 },
      { id: 'gw', label: 'Gateway', sub: '192.168.1.1', x: 360, y: 235 },
      { id: 'remote', label: 'Web server', sub: '203.0.113.10', sub2: 'another network', x: 630, y: 235 },
    ],
    links: [['pc', 'local'], ['pc', 'gw'], ['gw', 'remote']],
    steps: [
      {
        title: 'Is 192.168.1.20 on my network?', tone: 'info', legs: [], focus: ['pc'],
        summary: 'The PC does a bitwise AND of the destination address with its subnet mask and compares the result with its own network address.',
        fields: { 'Destination AND mask': '192.168.1.20 AND 255.255.255.0 = 192.168.1.0', 'My network': '192.168.1.0', Result: 'equal, so it is local' },
      },
      {
        title: 'Local: send directly', tag: 'direct', tone: 'req', legs: [['pc', 'local']],
        summary: 'For a destination on the same subnet, the PC uses ARP to find its MAC address and sends the frame straight to it. No router is involved.',
        fields: { 'Next hop': 'the printer itself', 'Ethernet dst': "printer's MAC" },
      },
      {
        title: 'Is 203.0.113.10 on my network?', tone: 'info', legs: [], focus: ['pc'],
        summary: 'The same test for another destination gives a different answer.',
        fields: { 'Destination AND mask': '203.0.113.10 AND 255.255.255.0 = 203.0.113.0', 'My network': '192.168.1.0', Result: 'different, so it is remote' },
      },
      {
        title: 'Remote: send to the gateway', tag: 'to gateway', tone: 'req', legs: [['pc', 'gw']],
        summary: "The IP destination is still the web server, but the Ethernet destination is the gateway's MAC address. The router takes over from here.",
        fields: { 'IP dst': '203.0.113.10', 'Ethernet dst': "gateway's MAC", 'Next hop': '192.168.1.1' },
      },
      {
        title: 'The gateway forwards it', tag: 'routed', tone: 'req', legs: [['gw', 'remote']],
        summary: 'The gateway looks up the destination in its routing table and sends the packet toward the web server.',
        fields: { Action: 'route lookup, forward to the next hop' },
      },
    ],
  },

  'ipv4-addressing': {
    title: 'Where do different IPv4 addresses go?',
    note: 'Private addresses (10/8, 172.16/12, 192.168/16) are never routed on the public internet.',
    nodes: [
      { id: 'pc', label: 'Your PC', sub: '192.168.1.10', x: 90, y: 150 },
      { id: 'lo', label: 'Loopback', sub: '127.0.0.1', sub2: 'inside the same PC', x: 90, y: 245 },
      { id: 'lan', label: 'Printer', sub: '192.168.1.20', sub2: 'private, same LAN', x: 360, y: 60 },
      { id: 'gw', label: 'Home router', sub: '192.168.1.1', sub2: 'public IP 198.51.100.7', x: 360, y: 230 },
      { id: 'net', label: 'Public server', sub: '203.0.113.10', sub2: 'public address', x: 630, y: 230 },
    ],
    links: [['pc', 'lo'], ['pc', 'lan'], ['pc', 'gw'], ['gw', 'net']],
    steps: [
      {
        title: 'Loopback: ping 127.0.0.1', tag: 'ping', tone: 'req', legs: [['pc', 'lo']],
        summary: 'Anything in 127.0.0.0/8 refers to the PC itself. The packet never leaves the machine. It is used to test the local network stack.',
        fields: { Destination: '127.0.0.1', Range: '127.0.0.0/8', Leaves: 'never leaves the PC' },
        status: { lo: 'stays inside the PC' },
      },
      {
        title: 'Private address on the LAN', tag: 'ping', tone: 'req', legs: [['pc', 'lan']],
        summary: '192.168.1.20 is a private (RFC 1918) address in the same subnet, so the PC sends it directly to the printer.',
        fields: { Destination: '192.168.1.20', Range: '192.168.0.0/16 (private)', Route: 'local, no router needed' },
      },
      {
        title: 'Public address: via the router', tag: 'ping', tone: 'req', legs: [['pc', 'gw']],
        summary: '203.0.113.10 is not in the local subnet, so the PC sends the packet to its default gateway.',
        fields: { Destination: '203.0.113.10', 'Next hop': '192.168.1.1' },
      },
      {
        title: 'NAT swaps the private source address', tag: 'src 198.51.100.7', tone: 'req', legs: [['gw', 'net']],
        summary: 'Private addresses cannot be routed on the internet, so the home router replaces the source address with its own public one (see the NAT lesson).',
        fields: { 'Source before': '192.168.1.10', 'Source after': '198.51.100.7' },
        status: { gw: 'source rewritten' },
      },
    ],
  },
}
