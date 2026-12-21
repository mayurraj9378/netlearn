// Subnetting practice: random questions with checked answers and step-by-step explanations.
import { calcSubnet, maskFromPrefix, parseIPv4, splitSubnet, toBinary, toIPv4 } from './subnet.js'

export const LEVELS = {
  easy: { label: 'Easy', hint: '/24 to /30, only the last octet changes', prefixes: [24, 30], types: ['network', 'broadcast', 'hosts', 'mask'] },
  medium: { label: 'Medium', hint: '/16 to /30, includes first and last host', prefixes: [16, 30], types: ['network', 'broadcast', 'first', 'last', 'hosts', 'mask', 'prefix'] },
  hard: { label: 'Hard', hint: '/8 to /30, plus same-subnet and splitting', prefixes: [8, 30], types: ['network', 'broadcast', 'first', 'last', 'hosts', 'mask', 'prefix', 'same', 'split'] },
}

export const TYPE_LABELS = {
  network: 'Network address', broadcast: 'Broadcast address', first: 'First usable host', last: 'Last usable host',
  hosts: 'Usable hosts', mask: 'Subnet mask', prefix: 'Prefix length', same: 'Same subnet?', split: 'Splitting networks',
}

/** Small seedable random generator, so tests are repeatable. Without a seed use Math.random. */
export function makeRng(seed) {
  if (seed === undefined) return Math.random
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const int = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1))
const pick = (rng, list) => list[Math.floor(rng() * list.length)]
const groupBits = (n) => toBinary(n).match(/.{8}/g).join('.')

function randomAddress(rng) {
  const kind = int(rng, 0, 2)
  const a = kind === 0 ? 10 : kind === 1 ? 172 : 192
  const b = kind === 0 ? int(rng, 0, 255) : kind === 1 ? int(rng, 16, 31) : 168
  return parseIPv4(`${a}.${b}.${int(rng, 0, 255)}.${int(rng, 1, 254)}`)
}

/** A random host address that is not itself the network or broadcast address, so the question is not trivial. */
function interestingAddress(rng, prefix) {
  for (let i = 0; i < 30; i++) {
    const ip = randomAddress(rng)
    const s = calcSubnet(ip, prefix)
    if (ip !== s.network && ip !== s.broadcast) return ip
  }
  return randomAddress(rng)
}

/** Explains how to find the network part with the "block size" method. */
function boundarySteps(ip, prefix) {
  const s = calcSubnet(ip, prefix)
  const steps = [`The mask for /${prefix} is ${s.text.mask}.`]
  if (prefix % 8 === 0) {
    steps.push(`/${prefix} ends exactly on an octet boundary: the first ${prefix / 8} octet(s) are the network part and the rest are host bits.`)
  } else {
    const i = Math.floor(prefix / 8)
    const maskOctet = (s.mask >>> (8 * (3 - i))) & 255
    const block = 256 - maskOctet
    const ipOctet = (s.address >>> (8 * (3 - i))) & 255
    const start = Math.floor(ipOctet / block) * block
    steps.push(`The interesting octet is octet ${i + 1}, where the mask is ${maskOctet}. Block size = 256 - ${maskOctet} = ${block}.`)
    steps.push(`Subnets in that octet start at multiples of ${block}. The value ${ipOctet} falls in the block that starts at ${start} (it ends at ${start + block - 1}).`)
  }
  return steps
}

function textQuestion(type, prompt, answer, steps, check, extra = {}) {
  return { type, kind: 'text', prompt, answerText: String(answer), steps, check, ...extra }
}
const ipCheck = (expected) => (input) => parseIPv4(input) === expected
const numberCheck = (expected) => (input) => {
  const cleaned = String(input).trim().replace(/^\//, '').replace(/[,\s]/g, '')
  return /^\d+$/.test(cleaned) && Number(cleaned) === expected
}

const GENERATORS = {
  network(rng, [lo, hi]) {
    const p = int(rng, lo, hi); const ip = interestingAddress(rng, p); const s = calcSubnet(ip, p)
    return textQuestion('network', `What is the network address of ${toIPv4(ip)}/${p}?`, s.text.network,
      [...boundarySteps(ip, p), `Keep the network bits and set every host bit to 0. Network address = ${s.text.network}.`],
      ipCheck(s.network), { placeholder: 'e.g. 192.168.1.0' })
  },
  broadcast(rng, [lo, hi]) {
    const p = int(rng, lo, hi); const ip = interestingAddress(rng, p); const s = calcSubnet(ip, p)
    return textQuestion('broadcast', `What is the broadcast address of ${toIPv4(ip)}/${p}?`, s.text.broadcast,
      [...boundarySteps(ip, p), `Keep the network bits and set every host bit to 1. Broadcast address = ${s.text.broadcast}.`],
      ipCheck(s.broadcast), { placeholder: 'e.g. 192.168.1.255' })
  },
  first(rng, [lo, hi]) {
    const p = int(rng, lo, hi); const ip = interestingAddress(rng, p); const s = calcSubnet(ip, p)
    return textQuestion('first', `What is the first usable host address in ${toIPv4(ip)}/${p}?`, s.text.first,
      [...boundarySteps(ip, p), `The network address is ${s.text.network}. The first usable host is the next address: ${s.text.first}.`],
      ipCheck(s.first), { placeholder: 'e.g. 192.168.1.1' })
  },
  last(rng, [lo, hi]) {
    const p = int(rng, lo, hi); const ip = interestingAddress(rng, p); const s = calcSubnet(ip, p)
    return textQuestion('last', `What is the last usable host address in ${toIPv4(ip)}/${p}?`, s.text.last,
      [...boundarySteps(ip, p), `The broadcast address is ${s.text.broadcast}. The last usable host is the address just before it: ${s.text.last}.`],
      ipCheck(s.last), { placeholder: 'e.g. 192.168.1.254' })
  },
  hosts(rng, [lo, hi]) {
    const p = int(rng, lo, hi); const s = calcSubnet(randomAddress(rng), p); const h = 32 - p
    return textQuestion('hosts', `How many usable host addresses are in a /${p} network?`, s.usable,
      [`Host bits = 32 - ${p} = ${h}.`, `Total addresses = 2^${h} = ${s.total.toLocaleString('en-US')}.`,
        `Subtract the network and broadcast addresses: ${s.total.toLocaleString('en-US')} - 2 = ${s.usable.toLocaleString('en-US')}.`],
      numberCheck(s.usable), { placeholder: 'a number' })
  },
  mask(rng, [lo, hi]) {
    const p = int(rng, lo, hi); const m = maskFromPrefix(p)
    return textQuestion('mask', `What is the subnet mask for /${p}?`, toIPv4(m),
      [`/${p} means ${p} one-bits followed by ${32 - p} zero-bits.`, `In binary: ${groupBits(m)}.`, `Convert each octet to decimal: ${toIPv4(m)}.`],
      ipCheck(m), { placeholder: 'e.g. 255.255.255.0' })
  },
  prefix(rng, [lo, hi]) {
    const p = int(rng, lo, hi); const m = maskFromPrefix(p)
    return textQuestion('prefix', `What prefix length (CIDR) does the subnet mask ${toIPv4(m)} have?`, `/${p}`,
      [`In binary the mask is ${groupBits(m)}.`, `Count the one-bits: there are ${p}.`, `So the prefix length is /${p}.`],
      numberCheck(p), { placeholder: 'e.g. /24' })
  },
  same(rng, [lo, hi]) {
    const p = int(rng, lo, Math.min(hi, 30)); const a = randomAddress(rng); const sa = calcSubnet(a, p)
    const sameNet = rng() < 0.5
    let b
    if (sameNet) {
      b = sa.first + Math.floor(rng() * sa.usable)
    } else {
      const size = 2 ** (32 - p)
      const next = sa.network + size <= 0xffffffff ? sa.network + size : sa.network - size
      b = next + Math.floor(rng() * size)
    }
    const sb = calcSubnet(b, p); const same = sa.network === sb.network
    return {
      type: 'same', kind: 'choice', choices: ['Yes', 'No'], answerText: same ? 'Yes' : 'No',
      prompt: `Are ${toIPv4(a)} and ${toIPv4(b)} in the same subnet when the prefix is /${p}?`,
      steps: [`Network of ${toIPv4(a)}/${p} is ${sa.text.network}.`, `Network of ${toIPv4(b)}/${p} is ${sb.text.network}.`,
        same ? 'The networks are equal, so they are in the same subnet.' : 'The networks are different, so they are in different subnets.'],
      check: (input) => input === (same ? 'Yes' : 'No'),
    }
  },
  split(rng, [lo]) {
    const p = int(rng, Math.max(lo, 8), 26); const np = int(rng, p + 1, Math.min(30, p + 6))
    const count = 2 ** (np - p)
    return textQuestion('split', `How many /${np} subnets can you get from one /${p} network?`, count,
      [`The prefix grows from /${p} to /${np}, so ${np - p} host bit(s) become subnet bits.`, `Number of subnets = 2^${np - p} = ${count}.`],
      numberCheck(count), { placeholder: 'a number' })
  },
}

/** One random question for a level (optionally restricted to a list of types). */
export function generateQuestion(level, rng = Math.random, types) {
  const cfg = LEVELS[level] || LEVELS.easy
  const allowed = (types?.length ? types : cfg.types).filter((t) => cfg.types.includes(t))
  const type = pick(rng, allowed.length ? allowed : cfg.types)
  return GENERATORS[type](rng, cfg.prefixes)
}

export { splitSubnet }
