import { useEffect, useRef } from 'react'
import mermaid from 'mermaid'

mermaid.initialize({ startOnLoad: false, theme: 'dark', securityLevel: 'strict' })

export default function Diagram({ code }) {
  const ref = useRef(null)
  useEffect(() => {
    if (!code || !ref.current) return
    let cancelled = false
    const id = 'd' + Math.random().toString(36).slice(2)
    mermaid
      .render(id, code)
      .then(({ svg }) => { if (!cancelled && ref.current) ref.current.innerHTML = svg })
      .catch(() => { if (!cancelled && ref.current) ref.current.textContent = 'Diagram unavailable' })
    return () => { cancelled = true }
  }, [code])
  if (!code) return null
  return <div ref={ref} className="overflow-x-auto rounded-lg bg-slate-900 p-4" />
}
