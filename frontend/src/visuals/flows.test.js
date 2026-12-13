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

test('the lessons we animate exist in the topic list or seed lessons', () => {
  const expected = ['tcp-three-way-handshake', 'dns-resolution', 'mac-addresses-and-arp', 'dhcp', 'icmp-ping-traceroute', 'tls-handshake', 'http-and-https', 'nat-and-pat']
  for (const slug of expected) assert.ok(FLOWS[slug], slug)
})
