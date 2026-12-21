import { useEffect, useState } from 'react'
import { listQuizzes } from '../api'
import { loadProgress, recordDrill, recordQuiz, resetProgress } from '../visuals/progress'
import Quiz from './Quiz'
import SubnetDrill from './SubnetDrill'

const tab = (on) => `rounded-t px-4 py-2 text-sm font-medium ${on ? 'border-b-2 border-sky-500 text-sky-300' : 'text-slate-400 hover:text-slate-200'}`

function Stat({ label, value }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900 px-4 py-3">
      <div className="text-xl font-semibold">{value}</div>
      <div className="text-xs text-slate-400">{label}</div>
    </div>
  )
}

export default function Practice({ initialQuiz = null, onOpenLesson }) {
  const [tabName, setTabName] = useState(initialQuiz ? 'quiz' : 'drill')
  const [active, setActive] = useState(initialQuiz)   // lesson slug, "mixed" or null
  const [quizzes, setQuizzes] = useState([])
  const [error, setError] = useState('')
  const [progress, setProgress] = useState(loadProgress)

  useEffect(() => { listQuizzes().then(setQuizzes).catch((e) => setError(e.message)) }, [])

  const titleOf = (slug) => (slug === 'mixed' ? 'Mixed quiz' : quizzes.find((q) => q.slug === slug)?.title || slug)
  const d = progress.drill
  const accuracy = d.attempts ? `${Math.round((d.correct / d.attempts) * 100)}%` : '-'
  const taken = Object.keys(progress.quizzes).length

  return (
    <div className="mx-auto max-w-3xl">
      <h2 className="mb-1 text-2xl font-bold">Practice</h2>
      <p className="mb-4 text-sm text-slate-400">Test what you learned. Your results are saved in this browser.</p>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Drill questions answered" value={d.attempts} />
        <Stat label="Drill accuracy" value={accuracy} />
        <Stat label="Best streak" value={d.bestStreak} />
        <Stat label="Lessons quizzed" value={`${taken} / ${quizzes.length || 23}`} />
      </div>

      <div className="mb-5 flex gap-2 border-b border-slate-800">
        <button className={tab(tabName === 'drill')} onClick={() => setTabName('drill')}>Subnetting drills</button>
        <button className={tab(tabName === 'quiz')} onClick={() => { setTabName('quiz'); setActive(null) }}>Lesson quizzes</button>
      </div>

      {tabName === 'drill' && <SubnetDrill onAnswer={(ok) => setProgress(recordDrill(ok))} />}

      {tabName === 'quiz' && active && (
        <Quiz key={active} slug={active} title={titleOf(active)}
          onResult={(slug, score, total) => setProgress(recordQuiz(slug, score, total))}
          onBack={() => setActive(null)} onOpenLesson={onOpenLesson} />
      )}

      {tabName === 'quiz' && !active && (
        <div>
          {error && <p className="mb-3 text-red-400">Could not load quizzes: {error}</p>}
          <button onClick={() => setActive('mixed')}
            className="mb-4 w-full rounded-lg border border-sky-700 bg-sky-950 px-4 py-3 text-left hover:bg-sky-900">
            <div className="font-semibold">Mixed quiz</div>
            <div className="text-xs text-slate-300">10 random questions from all lessons</div>
          </button>
          <div className="grid gap-2 sm:grid-cols-2">
            {quizzes.map((q) => {
              const best = progress.quizzes[q.slug]
              return (
                <button key={q.slug} onClick={() => setActive(q.slug)}
                  className="rounded-lg border border-slate-800 px-4 py-3 text-left hover:border-sky-500">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{q.title}</span>
                    {best && <span className="rounded bg-emerald-900 px-2 py-0.5 text-xs text-emerald-300">best {best.best}/{best.total}</span>}
                  </div>
                  <div className="text-xs text-slate-500">{q.count} questions in the bank, 5 per round</div>
                </button>
              )
            })}
          </div>
        </div>
      )}

      <div className="mt-8 border-t border-slate-800 pt-3 text-right">
        <button onClick={() => { if (window.confirm('Reset all your practice results in this browser?')) setProgress(resetProgress()) }}
          className="text-xs text-slate-500 hover:text-red-300">Reset my results</button>
      </div>
    </div>
  )
}
