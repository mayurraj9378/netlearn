import { useEffect, useMemo, useState } from 'react'
import { getConcept, listConcepts } from './api'
import SearchBar from './components/SearchBar'
import ConceptView from './components/ConceptView'
import TutorChat from './components/TutorChat'

export default function App() {
  const [concepts, setConcepts] = useState([])
  const [current, setCurrent] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    listConcepts().then(setConcepts).catch((e) => setError(e.message))
  }, [])

  const open = (slug) => getConcept(slug).then(setCurrent).catch((e) => setError(e.message))

  const grouped = useMemo(() => {
    const g = {}
    concepts.forEach((c) => { (g[c.category] ||= []).push(c) })
    return g
  }, [concepts])

  return (
    <div className="flex h-screen flex-col">
      <header className="flex items-center gap-6 border-b border-slate-800 px-6 py-3">
        <h1 className="text-xl font-bold text-sky-400">NetLearn</h1>
        <SearchBar onSelect={open} />
      </header>
      {error && <div className="bg-red-900 px-6 py-2 text-sm">API error: {error}</div>}
      <main className="grid min-h-0 flex-1 grid-cols-[16rem_1fr_24rem]">
        <nav className="overflow-auto border-r border-slate-800 p-4">
          {Object.entries(grouped).map(([cat, items]) => (
            <div key={cat} className="mb-4">
              <div className="mb-1 text-xs font-semibold uppercase text-slate-500">{cat}</div>
              {items.map((c) => (
                <button key={c.slug} onClick={() => open(c.slug)}
                  className={`block w-full rounded px-2 py-1 text-left text-sm hover:bg-slate-800 ${
                    current?.slug === c.slug ? 'bg-slate-800 text-sky-300' : ''}`}>
                  {c.title}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <section className="overflow-auto p-8"><ConceptView concept={current} /></section>
        <div className="min-h-0 p-4"><TutorChat conceptSlug={current?.slug} /></div>
      </main>
    </div>
  )
}
