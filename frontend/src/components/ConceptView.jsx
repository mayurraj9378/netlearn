import { useEffect, useState } from 'react'
import { getRelated } from '../api'
import { useAuth } from '../auth/AuthContext'
import Diagram from './Diagram'
import Interactive from './Interactive'
import LevelBadge from './LevelBadge'
import Markdown from './Markdown'
import ReportDialog from './ReportDialog'
import { FLOWS } from '../visuals/flows'

const Section = ({ title, onFlag, children }) => (
  <section className="mb-6">
    <div className="mb-2 flex items-center justify-between">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-sky-400">{title}</h3>
      {onFlag && (
        <button onClick={onFlag} className="text-xs text-slate-500 hover:text-sky-300">⚑ Report</button>
      )}
    </div>
    {children}
  </section>
)

export default function ConceptView({ concept, onSelect, onQuiz }) {
  const [related, setRelated] = useState([])
  const { bookmarks, completed, toggleBookmark, toggleCompleted } = useAuth()
  const [dialog, setDialog] = useState(null)

  useEffect(() => {
    setDialog(null)
    if (!concept) { setRelated([]); return }
    let cancelled = false
    getRelated(concept.slug).then((r) => { if (!cancelled) setRelated(r) }).catch(() => setRelated([]))
    return () => { cancelled = true }
  }, [concept?.slug])

  if (!concept) {
    return <p className="text-slate-400">Pick a topic on the left or use the search bar to start learning.</p>
  }
  return (
    <article>
      <div className="mb-2 flex items-center gap-2 text-xs uppercase text-slate-400">
        <span>{concept.category}</span>
        <LevelBadge level={concept.level} />
      </div>
      <h2 className="mb-2 text-2xl font-bold">{concept.title}</h2>
      <p className="mb-4 text-slate-300">{concept.summary}</p>
      <div className="mb-6 flex flex-wrap gap-2">
        <button onClick={() => toggleBookmark(concept.slug)} aria-pressed={bookmarks.has(concept.slug)}
          className={`rounded border px-3 py-1 text-sm ${bookmarks.has(concept.slug) ? 'border-amber-600 bg-amber-950 text-amber-300' : 'border-slate-700 text-slate-300 hover:border-slate-500'}`}>
          {bookmarks.has(concept.slug) ? '★ Saved' : '☆ Save lesson'}
        </button>
        <button onClick={() => toggleCompleted(concept.slug)} aria-pressed={completed.has(concept.slug)}
          className={`rounded border px-3 py-1 text-sm ${completed.has(concept.slug) ? 'border-emerald-600 bg-emerald-950 text-emerald-300' : 'border-slate-700 text-slate-300 hover:border-slate-500'}`}>
          {completed.has(concept.slug) ? '✓ Completed' : 'Mark as completed'}
        </button>
      </div>
      <Section title="Theory" onFlag={() => setDialog({ section: 'theory' })}>
        <Markdown breaks>{concept.theory}</Markdown>
      </Section>
      {concept.example && (
        <Section title="Example" onFlag={() => setDialog({ section: 'example' })}>
          <pre className="whitespace-pre-wrap rounded-lg bg-slate-900 p-4 font-mono text-sm">{concept.example}</pre>
        </Section>
      )}
      <Interactive slug={concept.slug} onReport={setDialog} />
      {concept.diagram && !FLOWS[concept.slug] && (
        <Section title="Visual">
          <Diagram code={concept.diagram} />
        </Section>
      )}
      {related.length > 0 && (
        <Section title="Related topics">
          <div className="flex flex-wrap gap-2">
            {related.map((r) => (
              <button key={r.slug} onClick={() => onSelect(r.slug)}
                className="rounded-full border border-slate-700 px-3 py-1 text-sm hover:border-sky-500 hover:text-sky-300">
                {r.title}
              </button>
            ))}
          </div>
        </Section>
      )}
      {onQuiz && (
        <Section title="Test yourself">
          <button onClick={() => onQuiz(concept.slug)}
            className="rounded bg-sky-700 px-4 py-2 text-sm font-medium hover:bg-sky-600">
            Take a 5-question quiz on this lesson
          </button>
        </Section>
      )}
      <div className="mt-8 border-t border-slate-800 pt-4">
        <button onClick={() => setDialog({ section: 'other' })}
          className="rounded border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:border-sky-500 hover:text-sky-300">
          ⚑ Found a mistake? Report a problem with this lesson
        </button>
      </div>
      {dialog && <ReportDialog slug={concept.slug} title={concept.title} initial={dialog} onClose={() => setDialog(null)} />}
    </article>
  )
}
