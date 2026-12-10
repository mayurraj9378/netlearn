import Diagram from './Diagram'

const Section = ({ title, children }) => (
  <section className="mb-6">
    <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-sky-400">{title}</h3>
    {children}
  </section>
)

export default function ConceptView({ concept }) {
  if (!concept) {
    return <p className="text-slate-400">Pick a topic on the left or use the search bar to start learning.</p>
  }
  return (
    <article>
      <div className="mb-1 text-xs uppercase text-slate-400">{concept.category} · {concept.level}</div>
      <h2 className="mb-2 text-2xl font-bold">{concept.title}</h2>
      <p className="mb-6 text-slate-300">{concept.summary}</p>
      <Section title="Theory">
        <p className="whitespace-pre-wrap leading-relaxed">{concept.theory}</p>
      </Section>
      {concept.example && (
        <Section title="Example">
          <pre className="whitespace-pre-wrap rounded-lg bg-slate-900 p-4 font-mono text-sm">{concept.example}</pre>
        </Section>
      )}
      {concept.diagram && (
        <Section title="Visual">
          <Diagram code={concept.diagram} />
        </Section>
      )}
    </article>
  )
}
