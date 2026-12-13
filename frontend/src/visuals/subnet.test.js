import test from 'node:test'
import assert from 'node:assert/strict'
import { addressType, calcSubnet, parseIPv4, splitSubnet, toIPv4, toBinary } from './subnet.js'

test('parseIPv4 accepts valid and rejects invalid input', () => {
  assert.equal(parseIPv4('192.168.1.10'), 3232235786)
  assert.equal(toIPv4(3232235786), '192.168.1.10')
  for (const bad of ['', '256.1.1.1', '1.2.3', '1.2.3.4.5', 'a.b.c.d', '01.2.3.4', '1.2.3.-4']) {
    assert.equal(parseIPv4(bad), null, bad)
  }
})

test('/24 network', () => {
  const s = calcSubnet('192.168.1.10', 24)
  assert.equal(s.text.network, '192.168.1.0')
  assert.equal(s.text.broadcast, '192.168.1.255')
  assert.equal(s.text.mask, '255.255.255.0')
  assert.equal(s.text.wildcard, '0.0.0.255')
  assert.equal(s.text.first, '192.168.1.1')
  assert.equal(s.text.last, '192.168.1.254')
  assert.equal(s.usable, 254)
  assert.equal(s.total, 256)
})

test('/26 host inside a subnet', () => {
  const s = calcSubnet('192.168.10.70', 26)
  assert.equal(s.text.network, '192.168.10.64')
  assert.equal(s.text.broadcast, '192.168.10.127')
  assert.equal(s.text.mask, '255.255.255.192')
  assert.equal(s.text.wildcard, '0.0.0.63')
  assert.equal(s.usable, 62)
})

test('/30, /31, /32 and /0 edge cases', () => {
  const p = calcSubnet('10.0.0.5', 30)
  assert.deepEqual([p.text.network, p.text.first, p.text.last, p.text.broadcast, p.usable], ['10.0.0.4', '10.0.0.5', '10.0.0.6', '10.0.0.7', 2])
  const l = calcSubnet('10.0.0.5', 31)
  assert.deepEqual([l.text.first, l.text.last, l.usable], ['10.0.0.4', '10.0.0.5', 2])
  const h = calcSubnet('10.0.0.5', 32)
  assert.deepEqual([h.text.first, h.text.last, h.usable, h.total], ['10.0.0.5', '10.0.0.5', 1, 1])
  const all = calcSubnet('1.2.3.4', 0)
  assert.deepEqual([all.text.mask, all.text.network, all.text.broadcast, all.total], ['0.0.0.0', '0.0.0.0', '255.255.255.255', 4294967296])
})

test('invalid inputs return null', () => {
  assert.equal(calcSubnet('999.1.1.1', 24), null)
  assert.equal(calcSubnet('10.0.0.1', 33), null)
  assert.equal(calcSubnet('10.0.0.1', -1), null)
  assert.equal(calcSubnet('10.0.0.1', 24.5), null)
})

test('split 192.168.10.0/24 into /26', () => {
  const r = splitSubnet('192.168.10.0', 24, 26)
  assert.equal(r.count, 4)
  assert.deepEqual(r.subnets.map((s) => s.text.network), ['192.168.10.0', '192.168.10.64', '192.168.10.128', '192.168.10.192'])
  assert.ok(r.subnets.every((s) => s.usable === 62))
  assert.equal(r.subnets[3].text.broadcast, '192.168.10.255')
})

test('split starts from the network address and respects the limit', () => {
  const r = splitSubnet('10.1.2.200', 16, 24, 5)
  assert.equal(r.count, 256)
  assert.equal(r.subnets.length, 5)
  assert.equal(r.subnets[0].text.network, '10.1.0.0')
  assert.equal(splitSubnet('10.0.0.0', 24, 24), null)
  assert.equal(splitSubnet('10.0.0.0', 24, 33), null)
})

test('address types', () => {
  const t = (ip) => addressType(parseIPv4(ip))
  assert.match(t('10.1.1.1'), /Private/)
  assert.match(t('172.20.0.1'), /Private/)
  assert.match(t('172.32.0.1'), /Public/)
  assert.match(t('192.168.0.1'), /Private/)
  assert.match(t('127.0.0.1'), /Loopback/)
  assert.match(t('169.254.1.1'), /Link-local/)
  assert.match(t('203.0.113.5'), /Documentation/)
  assert.match(t('224.0.0.5'), /Multicast/)
  assert.match(t('8.8.8.8'), /Public/)
})

test('binary helper', () => {
  assert.equal(toBinary(parseIPv4('192.168.1.10')), '11000000101010000000000100001010')
})
