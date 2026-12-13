// Pure IPv4 subnet maths (no dependencies). Used by the Subnet Visualizer.

const OCTET = '(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)'
const IPV4 = new RegExp(`^${OCTET}\\.${OCTET}\\.${OCTET}\\.${OCTET}$`)

/** "192.168.1.10" -> 3232235786, or null if invalid */
export function parseIPv4(text) {
  const m = IPV4.exec(String(text).trim())
  if (!m) return null
  const [a, b, c, d] = m.slice(1).map(Number)
  return a * 16777216 + b * 65536 + c * 256 + d
}

export function toIPv4(n) {
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.')
}

export function maskFromPrefix(prefix) {
  return prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0
}

/** 32-character binary string */
export function toBinary(n) {
  return (n >>> 0).toString(2).padStart(32, '0')
}

export function addressType(n) {
  const in8 = (net, bits) => (n >>> (32 - bits)) === (net >>> (32 - bits))
  const p = (s) => parseIPv4(s)
  if (in8(p('127.0.0.0'), 8)) return 'Loopback (127.0.0.0/8)'
  if (in8(p('10.0.0.0'), 8) || in8(p('172.16.0.0'), 12) || in8(p('192.168.0.0'), 16)) return 'Private (RFC 1918)'
  if (in8(p('169.254.0.0'), 16)) return 'Link-local (169.254.0.0/16)'
  if (in8(p('100.64.0.0'), 10)) return 'Shared address space (CGNAT)'
  if (in8(p('192.0.2.0'), 24) || in8(p('198.51.100.0'), 24) || in8(p('203.0.113.0'), 24)) return 'Documentation (examples only)'
  if (in8(p('224.0.0.0'), 4)) return 'Multicast'
  if (n === 0xffffffff) return 'Limited broadcast'
  return 'Public (routable on the internet)'
}

/** Everything about one subnet. `ip` is a string or number, `prefix` is 0..32. Returns null if invalid. */
export function calcSubnet(ip, prefix) {
  const addr = typeof ip === 'number' ? ip : parseIPv4(ip)
  if (addr === null || !Number.isInteger(prefix) || prefix < 0 || prefix > 32) return null
  const mask = maskFromPrefix(prefix)
  const wildcard = (~mask) >>> 0
  const network = (addr & mask) >>> 0
  const broadcast = (network | wildcard) >>> 0
  const total = 2 ** (32 - prefix)
  let first, last, usable
  if (prefix <= 30) {
    first = network + 1; last = broadcast - 1; usable = total - 2
  } else if (prefix === 31) {          // point-to-point link, RFC 3021
    first = network; last = broadcast; usable = 2
  } else {                              // /32 single host
    first = network; last = network; usable = 1
  }
  return {
    address: addr, prefix, mask, wildcard, network, broadcast, total, usable, first, last,
    text: {
      address: toIPv4(addr), mask: toIPv4(mask), wildcard: toIPv4(wildcard),
      network: toIPv4(network), broadcast: toIPv4(broadcast),
      first: toIPv4(first), last: toIPv4(last), type: addressType(addr),
    },
  }
}

/** Split ip/prefix into equal subnets of newPrefix. Returns { count, subnets } (subnets limited to `limit`). */
export function splitSubnet(ip, prefix, newPrefix, limit = 16) {
  const base = calcSubnet(ip, prefix)
  if (!base || !Number.isInteger(newPrefix) || newPrefix <= prefix || newPrefix > 32) return null
  const size = 2 ** (32 - newPrefix)
  const count = 2 ** (newPrefix - prefix)
  const subnets = []
  for (let i = 0; i < Math.min(count, limit); i++) subnets.push(calcSubnet(base.network + i * size, newPrefix))
  return { count, subnets }
}
