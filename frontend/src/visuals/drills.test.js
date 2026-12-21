import test from 'node:test'
import assert from 'node:assert/strict'
import { generateQuestion, LEVELS, makeRng, TYPE_LABELS } from './drills.js'
import { parseIPv4, toIPv4 } from './subnet.js'

// --- an independent calculator (string based, shares no code with subnet.js) to cross-check the answers ---
const bin = (ip) => parseIPv4(ip).toString(2).padStart(32, '0')
const fromBin = (b) => toIPv4(parseInt(b, 2) >>> 0)
const refNetwork = (ip, p) => fromBin(bin(ip).slice(0, p) + '0'.repeat(32 - p))
const refBroadcast = (ip, p) => fromBin(bin(ip).slice(0, p) + '1'.repeat(32 - p))
const refMask = (p) => fromBin('1'.repeat(p) + '0'.repeat(32 - p))
const addOne = (ip, d) => toIPv4(parseIPv4(ip) + d)

function parsePrompt(q) {
  const m = q.prompt.match(/(\d+\.\d+\.\d+\.\d+)\/(\d+)/)
  return m ? [m[1], Number(m[2])] : null
}

test('every level and type generates questions whose own answer is accepted and a wrong one is rejected', () => {
  const rng = makeRng(2026)
  for (const level of Object.keys(LEVELS)) {
    for (const type of LEVELS[level].types) {
      for (let i = 0; i < 150; i++) {
        const q = generateQuestion(level, rng, [type])
        assert.equal(q.type, type)
        assert.ok(q.prompt.endsWith('?'), q.prompt)
        assert.ok(q.steps.length >= 2, `${type}: needs explanation steps`)
        const own = q.kind === 'choice' ? q.answerText : q.answerText
        assert.ok(q.check(own), `${level}/${type}: own answer rejected -> ${q.prompt} / ${own}`)
        assert.ok(!q.check('banana'), `${level}/${type}: garbage accepted`)
        assert.ok(!q.check(''), `${level}/${type}: empty accepted`)
      }
    }
  }
})

test('answers agree with the independent calculator', () => {
  const rng = makeRng(7)
  let checked = 0
  for (let i = 0; i < 1500; i++) {
    const q = generateQuestion('hard', rng)
    const parsed = parsePrompt(q)
    if (q.type === 'network') { const [ip, p] = parsed; assert.equal(q.answerText, refNetwork(ip, p), q.prompt); checked++ }
    if (q.type === 'broadcast') { const [ip, p] = parsed; assert.equal(q.answerText, refBroadcast(ip, p), q.prompt); checked++ }
    if (q.type === 'first') { const [ip, p] = parsed; assert.equal(q.answerText, addOne(refNetwork(ip, p), 1), q.prompt); checked++ }
    if (q.type === 'last') { const [ip, p] = parsed; assert.equal(q.answerText, addOne(refBroadcast(ip, p), -1), q.prompt); checked++ }
    if (q.type === 'mask') { const p = Number(q.prompt.match(/\/(\d+)/)[1]); assert.equal(q.answerText, refMask(p), q.prompt); checked++ }
    if (q.type === 'prefix') { const m = q.prompt.match(/mask (\d+\.\d+\.\d+\.\d+)/)[1]; assert.equal(q.answerText, `/${bin(m).replace(/0/g, '').length}`, q.prompt); checked++ }
    if (q.type === 'hosts') { const p = Number(q.prompt.match(/\/(\d+)/)[1]); assert.equal(Number(q.answerText), 2 ** (32 - p) - 2, q.prompt); checked++ }
    if (q.type === 'split') { const [, np, p] = q.prompt.match(/\/(\d+) subnets .* \/(\d+) network/).map(Number); assert.equal(Number(q.answerText), 2 ** (np - p), q.prompt); checked++ }
    if (q.type === 'same') {
      const [, a, b, p] = q.prompt.match(/Are (\S+) and (\S+) in the same subnet .* \/(\d+)\?/)
      assert.equal(q.answerText, refNetwork(a, +p) === refNetwork(b, +p) ? 'Yes' : 'No', q.prompt); checked++
    }
  }
  assert.ok(checked > 1400)
})

test('answer checking is forgiving about format but strict about value', () => {
  const rng = makeRng(11)
  const host = generateQuestion('easy', rng, ['hosts'])
  const n = Number(host.answerText)
  assert.ok(host.check(String(n)) && host.check(` ${n} `) && host.check(n.toLocaleString('en-US')))
  assert.ok(!host.check(String(n + 1)))
  const prefix = generateQuestion('medium', rng, ['prefix'])
  const p = prefix.answerText.slice(1)
  assert.ok(prefix.check(p) && prefix.check('/' + p) && !prefix.check(String(Number(p) + 1)))
  const net = generateQuestion('easy', rng, ['network'])
  assert.ok(net.check(` ${net.answerText} `) && !net.check('300.1.1.1'))
})

test('questions are never trivial and levels stay in range', () => {
  const rng = makeRng(99)
  const range = { easy: [24, 30], medium: [16, 30], hard: [8, 30] }
  for (const level of Object.keys(range)) {
    for (let i = 0; i < 300; i++) {
      const q = generateQuestion(level, rng, ['network'])
      const [ip, p] = parsePrompt(q)
      assert.ok(p >= range[level][0] && p <= range[level][1], `${level}: /${p}`)
      assert.notEqual(ip, q.answerText, 'the address in the question should not already be the network address')
    }
  }
})

test('type labels exist for every type', () => {
  for (const level of Object.values(LEVELS)) for (const t of level.types) assert.ok(TYPE_LABELS[t], t)
})
