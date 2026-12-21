import { useEffect, useRef, useState } from 'react'
import { ask } from '../api'
import { recordQuiz } from '../visuals/progress'
import Markdown from './Markdown'
import Quiz from './Quiz'
import ReportDialog from './ReportDialog'

const TOOL_LABELS = {
  subnet_calculator: 'Subnet calculator', split_network: 'Subnet splitter', same_subnet: 'Same-subnet check',
  mask_convert: 'Mask converter', search_lessons: 'Lesson search', get_lesson: 'Lesson lookup', make_quiz: 'Quiz maker',
}

// the tutor remembers the last few messages: the browser sends them with every question
function buildHistory(messages) {
  return messages
    .filter((m) => m.role === 'user' || m.role === 'ai')
    .slice(-8)
    .map((m) => ({ role: m.role === 'ai' ? 'assistant' : 'user', content: String(m.text).slice(0, 3900) }))
}

export default function TutorChat({ conceptSlug, onOpenLesson }) {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [level, setLevel] = useState('beginner')
  const [busy, setBusy] = useState(false)
  const [dialog, setDialog] = useState(null)
  const bottom = useRef(null)

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, busy])

  const send = async (override) => {
    const q = String(override ?? input).trim()
    if (!q || busy) return
    setInput('')
    const history = buildHistory(messages)
    setMessages((m) => [...m, { role: 'user', text: q }])
    setBusy(true)
    try {
      const r = await ask(q, conceptSlug, level, history)
      const first = r.sources?.[0]
      setMessages((m) => [...m, {
        role: 'ai', text: r.answer, sources: r.sources, model: r.model_used, question: q,
        tools: r.tools_used || [], lessons: r.lessons || [], quiz: r.quiz || null,
        reportSlug: conceptSlug || first?.slug, reportTitle: first?.title || conceptSlug,
      }])
    } catch (e) {
      setMessages((m) => [...m, { role: 'error', text: e.message }])
    } finally {
      setBusy(false)
    }
  }

  const closeQuiz = (index) => setMessages((m) => m.map((x, i) => (i === index ? { ...x, quizClosed: true } : x)))

  const starters = [
    conceptSlug ? 'Quiz me on this lesson' : 'Quiz me on networking basics',
    'What is the network address of 192.168.10.77/26?',
    conceptSlug ? 'Explain this lesson in simpler words' : 'What should I learn first?',
  ]

  return (
    <aside className="flex h-full flex-col rounded-lg border border-slate-800 bg-slate-900">
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2">
        <h3 className="font-semibold">AI Tutor</h3>
        <select value={level} onChange={(e) => setLevel(e.target.value)}
          className="rounded bg-slate-800 px-2 py-1 text-sm">
          <option value="beginner">Beginner</option>
          <option value="experienced">Experienced</option>
        </select>
      </div>
      <div className="flex-1 space-y-3 overflow-auto p-4 text-sm">
        {messages.length === 0 && (
          <div>
            <p className="mb-3 text-slate-400">Have a doubt? Ask here. I know the lesson you have open, I can calculate subnets exactly, and I can quiz you.</p>
            <div className="flex flex-col items-start gap-2">
              {starters.map((s) => (
                <button key={s} onClick={() => send(s)}
                  className="rounded-full border border-slate-700 px-3 py-1 text-left text-xs text-slate-300 hover:border-sky-500 hover:text-sky-300">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={m.role === 'user' ? 'text-right' : ''}>
            <div className={`inline-block max-w-full rounded-lg px-3 py-2 text-left ${
              m.role === 'user' ? 'whitespace-pre-wrap bg-sky-700'
              : m.role === 'error' ? 'whitespace-pre-wrap bg-red-900' : 'bg-slate-800'}`}>
              {m.role === 'ai' ? <Markdown>{m.text}</Markdown> : m.text}
            </div>

            {m.tools?.length > 0 && (
              <div className="mt-1 text-xs text-slate-500">
                Used: {m.tools.map((t, k) => (
                  <span key={k} title={t.summary} className={t.ok ? '' : 'text-amber-500'}>
                    {k > 0 ? ', ' : ''}{TOOL_LABELS[t.name] || t.name}{t.ok ? '' : ' (failed)'}
                  </span>
                ))}
              </div>
            )}

            {m.quiz && !m.quizClosed && (
              <div className="mt-2 rounded-lg border border-sky-800 bg-slate-950 p-3 text-left">
                <Quiz key={`quiz-${i}`}
                  slug={new Set(m.quiz.map((q) => q.slug)).size === 1 ? m.quiz[0].slug : 'mixed'}
                  title="Tutor quiz" initialQuestions={m.quiz}
                  onResult={(slug, score, total) => recordQuiz(slug, score, total)}
                  onBack={() => closeQuiz(i)} onOpenLesson={onOpenLesson} />
              </div>
            )}

            {m.lessons?.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-1 text-left">
                <span className="text-xs text-slate-500">Open lesson:</span>
                {m.lessons.map((l) => (
                  <button key={l.slug} onClick={() => onOpenLesson?.(l.slug)}
                    className="rounded-full border border-slate-700 px-2 py-0.5 text-xs text-sky-300 hover:border-sky-500">
                    {l.title}
                  </button>
                ))}
              </div>
            )}

            {m.sources?.length > 0 && (
              <div className="mt-1 text-xs text-slate-500">Sources: {m.sources.map((s) => s.title).join(', ')} · {m.model}</div>
            )}
            {m.role === 'ai' && m.reportSlug && (
              <button className="mt-1 text-xs text-slate-500 hover:text-sky-300"
                onClick={() => setDialog({
                  slug: m.reportSlug, title: m.reportTitle, section: 'tutor-answer',
                  context: `Question: ${m.question}\nAnswer: ${m.text}`,
                })}>
                ⚑ Report this answer
              </button>
            )}
          </div>
        ))}
        {busy && <div className="text-slate-400">Thinking…</div>}
        <div ref={bottom} />
      </div>
      <div className="flex gap-2 border-t border-slate-800 p-3">
        <input value={input} onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send()}
          placeholder="Ask a question…"
          className="flex-1 rounded bg-slate-800 px-3 py-2 outline-none focus:ring-1 focus:ring-sky-500" />
        <button onClick={() => send()} disabled={busy} className="rounded bg-sky-600 px-4 py-2 disabled:opacity-50">Ask</button>
      </div>
      {dialog && <ReportDialog slug={dialog.slug} title={dialog.title} initial={dialog} onClose={() => setDialog(null)} />}
    </aside>
  )
}
