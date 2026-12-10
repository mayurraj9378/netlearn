import { useEffect, useState } from 'react'
import { search } from '../api'

export default function SearchBar({ onSelect }) {
  const [q, setQ] = useState('')
  const [results, setResults] = useState([])
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!q.trim()) { setResults([]); return }
    const t = setTimeout(() => {
      search(q).then(setResults).catch(() => setResults([]))
    }, 250)
    return () => clearTimeout(t)
  }, [q])

  const pick = (slug) => { onSelect(slug); setOpen(false); setQ('') }

  return (
    <div className="relative w-full max-w-xl">
      <input
        value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true) }}
        onFocus={() => setOpen(true)}
        placeholder="Search any networking concept… (e.g. DNS, handshake, OSI)"
        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 outline-none focus:border-sky-500"
      />
      {open && q.trim() && (
        <ul className="absolute z-10 mt-1 max-h-72 w-full overflow-auto rounded-lg border border-slate-700 bg-slate-900 shadow-xl">
          {results.length === 0 && <li className="px-4 py-2 text-slate-400">No match yet</li>}
          {results.map((r) => (
            <li key={r.slug}>
              <button onClick={() => pick(r.slug)} className="block w-full px-4 py-2 text-left hover:bg-slate-800">
                <div className="font-medium">{r.title}</div>
                <div className="text-sm text-slate-400">{r.summary}</div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
