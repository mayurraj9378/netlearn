import { useState } from 'react'
import { generateQuestion, LEVELS, TYPE_LABELS } from '../visuals/drills'

const COUNT = 10
const chip = (on) => `rounded-full border px-3 py-1 text-sm ${on ? 'border-sky-500 bg-sky-900 text-sky-200' : 'border-slate-700 text-slate-300 hover:border-slate-500'}`
const primary = 'rounded bg-sky-600 px-4 py-2 text-sm font-medium hover:bg-sky-500 disabled:opacity-40'
const secondary = 'rounded bg-slate-800 px-4 py-2 text-sm hover:bg-slate-700'

export default function SubnetDrill({ onAnswer }) {
  const [level, setLevel] = useState('easy')
  const [types, setTypes] = useState([])
  const [session, setSession] = useState(null)   // { questions, index, score }
  const [input, setInput] = useState('')
  const [result, setResult] = useState(null)     // { correct, given }
  const [hint, setHint] = useState(false)

  const allowed = LEVELS[level].types
  const toggleType = (t) => setTypes((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]))
  const changeLevel = (l) => { setLevel(l); setTypes([]) }

  const start = () => {
    const questions = Array.from({ length: COUNT }, () => generateQuestion(level, Math.random, types))
    setSession({ questions, index: 0, score: 0 }); setInput(''); setResult(null); setHint(false)
  }

  const submit = (value) => {
    const q = session.questions[session.index]
    if (result || !String(value).trim()) return
    const correct = q.check(String(value))
    setResult({ correct, given: String(value) })
    setSession((s) => ({ ...s, score: s.score + (correct ? 1 : 0) }))
    onAnswer?.(correct)
  }

  const next = () => { setSession((s) => ({ ...s, index: s.index + 1 })); setInput(''); setResult(null); setHint(false) }

  // ---------- setup screen ----------
  if (!session) {
    return (
      <div>
        <p className="mb-4 text-sm text-slate-300">Ten random questions per round. Every answer comes with the steps to work it out by hand.</p>
        <div className="mb-4 grid gap-2 sm:grid-cols-3">
          {Object.entries(LEVELS).map(([key, l]) => (
            <button key={key} onClick={() => changeLevel(key)}
              className={`rounded-lg border p-3 text-left ${level === key ? 'border-sky-500 bg-slate-900' : 'border-slate-800 hover:border-slate-600'}`}>
              <div className="font-semibold">{l.label}</div>
              <div className="text-xs text-slate-400">{l.hint}</div>
            </button>
          ))}
        </div>
        <div className="mb-1 text-xs text-slate-400">Question types (leave all off to get a mix)</div>
        <div className="mb-5 flex flex-wrap gap-2">
          {allowed.map((t) => <button key={t} onClick={() => toggleType(t)} className={chip(types.includes(t))}>{TYPE_LABELS[t]}</button>)}
        </div>
        <button onClick={start} className={primary}>Start {COUNT} questions</button>
      </div>
    )
  }

  // ---------- summary screen ----------
  if (session.index >= COUNT) {
    const pct = Math.round((session.score / COUNT) * 100)
    return (
      <div>
        <h4 className="mb-1 text-xl font-semibold">{session.score} / {COUNT} correct ({pct}%)</h4>
        <p className="mb-4 text-sm text-slate-300">
          {pct >= 80 ? 'Excellent. Try the next level.' : pct >= 50 ? 'Good progress. Read the steps for the ones you missed, then try again.' : 'Keep going. Practise on Easy until the block-size method feels natural.'}
        </p>
        <div className="flex gap-2">
          <button onClick={start} className={primary}>Another {COUNT}</button>
          <button onClick={() => setSession(null)} className={secondary}>Change level</button>
        </div>
      </div>
    )
  }

  // ---------- question screen ----------
  const q = session.questions[session.index]
  return (
    <div>
      <div className="mb-3 flex items-center justify-between text-xs text-slate-400">
        <span>Question {session.index + 1} of {COUNT} · {LEVELS[level].label} · {TYPE_LABELS[q.type]}</span>
        <span>Score {session.score}</span>
      </div>
      <h4 className="mb-4 text-lg font-semibold">{q.prompt}</h4>

      {q.kind === 'choice' ? (
        <div className="mb-3 flex gap-2">
          {q.choices.map((c) => (
            <button key={c} disabled={!!result} onClick={() => submit(c)}
              className={`${secondary} w-24 ${result && c === q.answerText ? '!bg-emerald-800' : ''} ${result && c === result.given && !result.correct ? '!bg-red-900' : ''}`}>
              {c}
            </button>
          ))}
        </div>
      ) : (
        <div className="mb-3 flex gap-2">
          <input value={input} onChange={(e) => setInput(e.target.value)} disabled={!!result} autoFocus
            onKeyDown={(e) => e.key === 'Enter' && submit(input)} placeholder={q.placeholder} spellCheck="false"
            className="w-64 rounded bg-slate-800 px-3 py-2 font-mono text-sm outline-none focus:ring-1 focus:ring-sky-500 disabled:opacity-60" />
          <button onClick={() => submit(input)} disabled={!!result || !input.trim()} className={primary}>Check</button>
        </div>
      )}

      {!result && (
        <button onClick={() => setHint((h) => !h)} className="text-xs text-slate-400 hover:text-sky-300">
          {hint ? q.steps[0] : 'Show hint'}
        </button>
      )}

      {result && (
        <div className={`mt-2 rounded-lg border p-4 ${result.correct ? 'border-emerald-700 bg-emerald-950' : 'border-red-800 bg-red-950'}`}>
          <div className="mb-2 font-semibold">
            {result.correct ? 'Correct!' : <>Not quite. The answer is <span className="font-mono">{q.answerText}</span></>}
          </div>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-200">
            {q.steps.map((s, i) => <li key={i}>{s}</li>)}
          </ol>
          <button onClick={next} className={`${primary} mt-4`}>{session.index + 1 === COUNT ? 'See results' : 'Next question'}</button>
        </div>
      )}
    </div>
  )
}
