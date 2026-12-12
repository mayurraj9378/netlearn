import { useEffect, useRef, useState } from 'react'
import { search } from '../api'
import LevelBadge from './LevelBadge'

export default function SearchBar({ onSelect }) {
  const [q, setQ] = useState('')
  const [results, setResults] = useState([])
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [loading, setLoading] = useState(false)
  const box = useRef(null)

  // debounced search; if nothing matches, ask the AI to find the closest lesson
  useEffect(() => {
    const text = q.trim()
    if (!text) { setResults([]); setLoading(false); return }
    let cancelled = false
    const t = setTimeout(async () => {
      try {
        let r = await search(text)
        if (cancelled) return
        setResults(r); setActive(0)
        if (r.length === 0 && text.length >= 3) {
          setLoading(true)
          r = await search(text, true)
          if (cancelled) return
          setResults(r); setActive(0)
        }
      } catch {
        if (!cancelled) setResults([])
      } finally {
        if (!cancelled) setLoading(false)
      }
    }, 250)
    return () => { cancelled = true; clearTimeout(t) }
  }, [q])

  useEffect(() => {
    const close = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const pick = (slug) => { onSelect(slug); setOpen(false); setQ('') }

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
    else if (e.key === 'Enter' && results[active]) pick(results[active].slug)
    else if (e.key === 'Escape') setOpen(false)
  }

  return (
    <div ref={box} className="relative w-full max-w-xl">
      <input
        value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true) }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder="Search any concept… e.g. 'how do computers find websites'"
        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 outline-none focus:border-sky-500"
      />
      {open && q.trim() && (
        <ul className="absolute z-10 mt-1 max-h-80 w-full overflow-auto rounded-lg border border-slate-700 bg-slate-900 shadow-xl">
          {loading && <li className="px-4 py-2 text-sm text-slate-400">Asking AI to find the closest lesson…</li>}
          {!loading && results.length === 0 && <li className="px-4 py-2 text-slate-400">No match found</li>}
          {results.map((r, i) => (
            <li key={r.slug}>
              <button
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(r.slug)}
                className={`block w-full px-4 py-2 text-left ${i === active ? 'bg-slate-800' : ''}`}
              >
                <div className="flex items-center gap-2">
                  <span className="font-medium">{r.title}</span>
                  <LevelBadge level={r.level} />
                  {r.via === 'ai' && <span className="rounded bg-violet-900 px-2 py-0.5 text-xs text-violet-300">AI suggested</span>}
                </div>
                <div className="text-xs text-slate-500">{r.category}</div>
                <div className="text-sm text-slate-400">{r.summary}</div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
