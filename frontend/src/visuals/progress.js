// Practice progress. Guests: stored in this browser (localStorage). Logged-in users: also saved to their account.
import { postDrillAnswer, postQuizResult, resetMyProgress } from '../api.js'
import { getToken } from '../auth/token.js'

const KEY = 'netlearn:progress:v1'

export const emptyProgress = () => ({
  drill: { attempts: 0, correct: 0, streak: 0, bestStreak: 0 },
  quizzes: {}, // slug -> { best, last, total, attempts, at }
})

/** Pure helpers (easy to test). They return a new object. */
export function applyDrill(p, correct) {
  const d = p.drill
  const streak = correct ? d.streak + 1 : 0
  return { ...p, drill: { attempts: d.attempts + 1, correct: d.correct + (correct ? 1 : 0), streak, bestStreak: Math.max(d.bestStreak, streak) } }
}

export function applyQuiz(p, slug, score, total, now = new Date()) {
  const old = p.quizzes[slug]
  const entry = { best: Math.max(old?.best ?? 0, score), last: score, total, attempts: (old?.attempts ?? 0) + 1, at: now.toISOString() }
  return { ...p, quizzes: { ...p.quizzes, [slug]: entry } }
}

export function loadProgress() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return emptyProgress()
    const parsed = JSON.parse(raw)
    return { ...emptyProgress(), ...parsed, drill: { ...emptyProgress().drill, ...parsed.drill } }
  } catch {
    return emptyProgress()
  }
}

function save(p) {
  try { localStorage.setItem(KEY, JSON.stringify(p)) } catch { /* storage may be blocked */ }
  return p
}

// Logged-in users: every result is also sent to the server (fire and forget; the local copy keeps working offline).
function push(call) {
  if (getToken()) call().catch(() => {})
}

export const recordDrill = (correct) => {
  const p = save(applyDrill(loadProgress(), correct))
  push(() => postDrillAnswer(correct))
  return p
}
export const recordQuiz = (slug, score, total) => {
  const p = save(applyQuiz(loadProgress(), slug, score, total))
  push(() => postQuizResult(slug, score, total))
  return p
}
export const resetProgress = () => {
  const p = save(emptyProgress())
  push(() => resetMyProgress())
  return p
}

/** Used on log out, so the next person on this browser starts clean. Does not touch the server. */
export const clearLocalProgress = () => save(emptyProgress())

/** Used after log in: the account on the server is the truth, the browser keeps a copy for display. */
export const replaceLocalProgress = (server) =>
  save({ ...emptyProgress(), drill: { ...emptyProgress().drill, ...(server.drill || {}) }, quizzes: server.quizzes || {} })
