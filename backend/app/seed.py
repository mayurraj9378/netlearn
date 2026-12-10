from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import Concept

SEED = [
    {
        "slug": "osi-model",
        "title": "OSI Model",
        "category": "Fundamentals",
        "level": "beginner",
        "summary": "A 7-layer reference model that splits network communication into separate jobs.",
        "theory": (
            "The OSI model divides networking into seven layers so each layer solves one problem and "
            "talks only to the layers above and below it.\n\n"
            "7 Application - what apps use (HTTP, DNS, SMTP)\n"
            "6 Presentation - encoding, compression, encryption (TLS is often placed here)\n"
            "5 Session - starting, managing and ending conversations\n"
            "4 Transport - end-to-end delivery, ports, reliability (TCP, UDP)\n"
            "3 Network - addressing and routing between networks (IP, routers)\n"
            "2 Data Link - delivery on one local link using MAC addresses (Ethernet, Wi-Fi, switches)\n"
            "1 Physical - bits on the wire, radio or fibre\n\n"
            "When you send data, it moves down the layers on your device, each layer adding its own "
            "header (encapsulation). The receiver moves it back up, removing headers (decapsulation). "
            "In practice the internet uses the simpler 4-layer TCP/IP model, but OSI is the common "
            "language for troubleshooting ('is this a layer 2 or layer 3 problem?')."
        ),
        "example": (
            "You open http://example.com. The browser creates an HTTP request (L7). TCP splits it into "
            "segments with source port 52344 and destination port 80 (L4). IP wraps each segment in a "
            "packet from 192.168.1.10 to 203.0.113.10 (L3). Ethernet wraps that in a frame addressed "
            "to your router's MAC address (L2). The NIC sends the bits (L1)."
        ),
        "diagram": (
            "flowchart TB\n"
            "  A[7 Application: HTTP] --> B[6 Presentation: TLS/encoding]\n"
            "  B --> C[5 Session]\n"
            "  C --> D[4 Transport: TCP port 80]\n"
            "  D --> E[3 Network: IP address]\n"
            "  E --> F[2 Data Link: MAC address]\n"
            "  F --> G[1 Physical: bits]"
        ),
    },
    {
        "slug": "tcp-three-way-handshake",
        "title": "TCP Three-Way Handshake",
        "category": "Transport",
        "level": "beginner",
        "summary": "How TCP opens a reliable connection using SYN, SYN-ACK and ACK.",
        "theory": (
            "TCP is connection-oriented: before sending data, both sides agree they are ready and "
            "exchange starting sequence numbers.\n\n"
            "1. SYN - the client says 'I want to connect, my initial sequence number is X'.\n"
            "2. SYN-ACK - the server says 'OK, my sequence number is Y, and I expect X+1 next'.\n"
            "3. ACK - the client confirms 'I expect Y+1 next'.\n\n"
            "After this the connection is ESTABLISHED and data can flow in both directions. Sequence "
            "numbers let TCP re-order segments, detect loss and retransmit. Closing a connection uses "
            "FIN/ACK exchanges (or RST to abort)."
        ),
        "example": (
            "Client 192.168.1.10:52344 -> Server 203.0.113.10:80 [SYN] Seq=0\n"
            "Server -> Client [SYN, ACK] Seq=0 Ack=1\n"
            "Client -> Server [ACK] Seq=1 Ack=1\n"
            "Then the browser sends GET / HTTP/1.1."
        ),
        "diagram": (
            "sequenceDiagram\n"
            "  participant C as Client\n"
            "  participant S as Server\n"
            "  C->>S: SYN (seq=x)\n"
            "  S->>C: SYN-ACK (seq=y, ack=x+1)\n"
            "  C->>S: ACK (ack=y+1)\n"
            "  Note over C,S: Connection ESTABLISHED"
        ),
    },
    {
        "slug": "dns-resolution",
        "title": "DNS Resolution",
        "category": "Application",
        "level": "beginner",
        "summary": "How a domain name like www.example.com is turned into an IP address.",
        "theory": (
            "DNS is the internet's phone book. Your device asks a recursive resolver (from your ISP or "
            "a public one like 8.8.8.8). If the answer is not cached, the resolver walks the hierarchy:\n\n"
            "1. Root server - points to the .com servers\n"
            "2. TLD server (.com) - points to example.com's authoritative servers\n"
            "3. Authoritative server - returns the actual record (A for IPv4, AAAA for IPv6)\n\n"
            "Answers carry a TTL so they can be cached. Common records: A, AAAA, CNAME (alias), MX "
            "(mail), NS (name servers), TXT. DNS usually runs over UDP port 53, falling back to TCP "
            "for large answers."
        ),
        "example": (
            "Query: A www.example.com -> resolver 8.8.8.8\n"
            "Resolver asks root, then .com TLD, then example.com's name server.\n"
            "Answer: www.example.com A 203.0.113.10 (TTL 300). The browser now connects to that IP."
        ),
        "diagram": (
            "sequenceDiagram\n"
            "  participant B as Browser\n"
            "  participant R as Resolver 8.8.8.8\n"
            "  participant Root as Root server\n"
            "  participant T as .com TLD\n"
            "  participant A as example.com NS\n"
            "  B->>R: A www.example.com?\n"
            "  R->>Root: www.example.com?\n"
            "  Root-->>R: ask .com servers\n"
            "  R->>T: www.example.com?\n"
            "  T-->>R: ask example.com NS\n"
            "  R->>A: www.example.com?\n"
            "  A-->>R: 203.0.113.10\n"
            "  R-->>B: 203.0.113.10"
        ),
    },
]


def seed(db: Session) -> None:
    existing = set(db.scalars(select(Concept.slug)).all())
    for item in SEED:
        if item["slug"] not in existing:
            db.add(Concept(**item))
    db.commit()
