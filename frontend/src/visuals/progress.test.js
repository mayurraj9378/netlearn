import test from 'node:test'
import assert from 'node:assert/strict'
import { applyDrill, applyQuiz, emptyProgress, loadProgress, recordDrill } from './progress.js'

test('drill counters and streaks', () => {
  let p = emptyProgress()
  for (const ok of [true, true, true, false, true]) p = applyDrill(p, ok)
  assert.deepEqual(p.drill, { attempts: 5, correct: 4, streak: 1, bestStreak: 3 })
})

test('quiz keeps the best score and counts attempts', () => {
  let p = emptyProgress()
  p = applyQuiz(p, 'dhcp', 2, 3, new Date('2026-12-16T10:00:00Z'))
  p = applyQuiz(p, 'dhcp', 3, 3, new Date('2026-12-17T10:00:00Z'))
  p = applyQuiz(p, 'dhcp', 1, 3, new Date('2026-12-18T10:00:00Z'))
  assert.deepEqual(p.quizzes.dhcp, { best: 3, last: 1, total: 3, attempts: 3, at: '2026-12-18T10:00:00.000Z' })
})

test('helpers do not change the object they are given', () => {
  const p = emptyProgress()
  applyDrill(p, true)
  assert.equal(p.drill.attempts, 0)
})

test('storage failures never crash (no localStorage in node)', () => {
  assert.deepEqual(loadProgress(), emptyProgress())
  assert.doesNotThrow(() => recordDrill(true))
})
