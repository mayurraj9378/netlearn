import test from 'node:test'
import assert from 'node:assert/strict'
import { FLOWS } from './flows.js'

test('every flow is well formed', () => {
  assert.ok(Object.keys(FLOWS).length >= 5)
  for (const [slug, flow] of Object.entries(FLOWS)) {
    const ids = new Set(flow.nodes.map((n) => n.id))
    assert.equal(ids.size, flow.nodes.length, `${slug}: duplicate node ids`)
    for (const n of flow.nodes) {
      assert.ok(n.x >= 70 && n.x <= 650 && n.y >= 50 && n.y <= 260, `${slug}/${n.id}: node outside canvas`)
    }
    for (const [a, b] of flow.links) assert.ok(ids.has(a) && ids.has(b), `${slug}: bad link ${a}-${b}`)
    assert.ok(flow.steps.length >= 4, `${slug}: too few steps`)
    for (const [i, s] of flow.steps.entries()) {
      const where = `${slug} step ${i + 1}`
      assert.ok(s.title && s.summary, `${where}: missing title or summary`)
      assert.ok(Array.isArray(s.legs), `${where}: legs must be an array`)
      for (const [a, b] of s.legs) assert.ok(ids.has(a) && ids.has(b) && a !== b, `${where}: bad leg ${a}->${b}`)
      for (const id of s.focus || []) assert.ok(ids.has(id), `${where}: bad focus ${id}`)
      for (const id of Object.keys(s.status || {})) assert.ok(ids.has(id), `${where}: bad status node ${id}`)
      assert.ok(s.legs.length > 0 || (s.focus && s.focus.length), `${where}: a step without packets needs focus`)
    }
  }
})

test('every lesson has an animation', () => {
  const lessons = [
    'osi-model', 'tcp-ip-model', 'tcp-three-way-handshake', 'dns-resolution', 'ipv4-addressing', 'subnetting-cidr',
    'mac-addresses-and-arp', 'ethernet-and-switching', 'vlans-and-trunking', 'ip-routing-basics', 'ospf', 'bgp-basics',
    'nat-and-pat', 'dhcp', 'icmp-ping-traceroute', 'tcp-vs-udp', 'tcp-flow-and-congestion-control', 'http-and-https',
    'tls-handshake', 'firewalls-and-acls', 'vpn-basics', 'wifi-basics', 'ipv6-basics',
  ]
  assert.equal(lessons.length, 23)
  for (const slug of lessons) assert.ok(FLOWS[slug], `missing animation for ${slug}`)
})
