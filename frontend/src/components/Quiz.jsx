import { useEffect, useRef, useState } from 'react'
import { lessonQuiz, mixedQuiz } from '../api'

const primary = 'rounded bg-sky-600 px-4 py-2 text-sm font-medium hover:bg-sky-500'
const secondary = 'rounded bg-slate-800 px-4 py-2 text-sm hover:bg-slate-700'

// slug is a lesson slug or "mixed"
export default function Quiz({ slug, title, onResult, onBack, onOpenLesson, initialQuestions }) {
  const [round, setRound] = useState(0)
  const [questions, setQuestions] = useState(null)
  const [error, setError] = useState('')
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState(null)
  const [score, setScore] = useState(0)
  const [wrong, setWrong] = useState([])
  const reported = useRef(false)

  useEffect(() => {
    let cancelled = false
    setQuestions(null); setError(''); setIndex(0); setPicked(null); setScore(0); setWrong([]); reported.current = false
    if (initialQuestions) { setQuestions(initialQuestions); return () => { cancelled = true } }
    ;(slug === 'mixed' ? mixedQuiz(10) : lessonQuiz(slug, 5))
      .then((q) => { if (!cancelled) setQuestions(q) })
      .catch((e) => { if (!cancelled) setError(e.message) })
    return () => { cancelled = true }
  }, [slug, round])

  const finished = questions && index >= questions.length
  useEffect(() => {
    if (finished && !reported.current) { reported.current = true; onResult?.(slug, score, questions.length) }
  }, [finished])

  if (error) return <div><p className="mb-3 text-red-400">Could not load the quiz: {error}</p><button onClick={onBack} className={secondary}>Back</button></div>
  if (!questions) return <p className="text-slate-400">Loading questions…</p>

  if (finished) {
    const total = questions.length
    return (
      <div>
        <h4 className="mb-1 text-xl font-semibold">{score} / {total} correct</h4>
        <p className="mb-4 text-sm text-slate-300">{score === total ? 'Perfect score!' : wrong.length ? 'Review what you missed below.' : ''}</p>
        {wrong.map((w, i) => (
          <div key={i} className="mb-3 rounded-lg border border-slate-800 bg-slate-900 p-3 text-sm">
            <div className="mb-1 font-medium">{w.q.question}</div>
            <div className="text-red-300">Your answer: {w.q.options[w.picked]}</div>
            <div className="text-emerald-300">Correct answer: {w.q.options[w.q.answer]}</div>
            <div className="mt-1 text-slate-300">{w.q.explanation}</div>
            <button onClick={() => onOpenLesson?.(w.q.slug)} className="mt-2 text-xs text-sky-400 hover:underline">Review this lesson</button>
          </div>
        ))}
        <div className="mt-4 flex gap-2">
          {!initialQuestions && <button onClick={() => setRound((r) => r + 1)} className={primary}>New questions</button>}
          <button onClick={onBack} className={secondary}>{initialQuestions ? 'Close quiz' : 'Back to practice'}</button>
        </div>
      </div>
    )
  }

  const q = questions[index]
  const choose = (i) => {
    if (picked !== null) return
    setPicked(i)
    if (i === q.answer) setScore((s) => s + 1)
    else setWrong((w) => [...w, { q, picked: i }])
  }
  const next = () => { setIndex((n) => n + 1); setPicked(null) }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between text-xs text-slate-400">
        <span>{title} · Question {index + 1} of {questions.length}</span>
        <button onClick={onBack} className="hover:text-sky-300">Quit</button>
      </div>
      <h4 className="mb-4 text-lg font-semibold">{q.question}</h4>
      <div className="mb-3 space-y-2">
        {q.options.map((opt, i) => {
          const state = picked === null ? 'idle' : i === q.answer ? 'right' : i === picked ? 'wrong' : 'dim'
          const cls = { idle: 'border-slate-700 hover:border-sky-500', right: 'border-emerald-600 bg-emerald-950', wrong: 'border-red-700 bg-red-950', dim: 'border-slate-800 opacity-60' }[state]
          return (
            <button key={i} onClick={() => choose(i)} disabled={picked !== null}
              className={`block w-full rounded-lg border px-4 py-3 text-left text-sm ${cls}`}>
              {opt}
            </button>
          )
        })}
      </div>
      {picked !== null && (
        <div className="rounded-lg bg-slate-900 p-4 text-sm">
          <div className={`mb-1 font-semibold ${picked === q.answer ? 'text-emerald-400' : 'text-red-400'}`}>
            {picked === q.answer ? 'Correct!' : 'Not quite.'}
          </div>
          <p className="mb-3 text-slate-300">{q.explanation}</p>
          <button onClick={next} className={primary}>{index + 1 === questions.length ? 'See results' : 'Next question'}</button>
        </div>
      )}
    </div>
  )
}
