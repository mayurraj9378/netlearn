// Practice progress. Stored in this browser only (localStorage) until user accounts arrive in M6.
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

export const recordDrill = (correct) => save(applyDrill(loadProgress(), correct))
export const recordQuiz = (slug, score, total) => save(applyQuiz(loadProgress(), slug, score, total))
export const resetProgress = () => save(emptyProgress())
