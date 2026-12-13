import { useEffect, useState } from 'react'
import { getRelated } from '../api'
import Diagram from './Diagram'
import LevelBadge from './LevelBadge'
import Interactive from './Interactive'
import Markdown from './Markdown'
import { FLOWS } from '../visuals/flows'

const Section = ({ title, children }) => (
  <section className="mb-6">
    <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-sky-400">{title}</h3>
    {children}
  </section>
)

export default function ConceptView({ concept, onSelect }) {
  const [related, setRelated] = useState([])

  useEffect(() => {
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
      <p className="mb-6 text-slate-300">{concept.summary}</p>
      <Section title="Theory">
        <Markdown breaks>{concept.theory}</Markdown>
      </Section>
      {concept.example && (
        <Section title="Example">
          <pre className="whitespace-pre-wrap rounded-lg bg-slate-900 p-4 font-mono text-sm">{concept.example}</pre>
        </Section>
      )}
      <Interactive slug={concept.slug} />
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
    </article>
  )
}
