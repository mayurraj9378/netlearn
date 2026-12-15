import { useEffect, useState } from 'react'
import { report } from '../api'

const SECTIONS = [
  ['theory', 'Theory'],
  ['example', 'Example'],
  ['animation', 'Animation'],
  ['subnet-tool', 'Subnet tool'],
  ['tutor-answer', 'AI tutor answer'],
  ['other', 'Something else'],
]

// initial: { section, step?, context? }   about: text that says what is being reported
export default function ReportDialog({ slug, title, initial, onClose }) {
  const [section, setSection] = useState(initial.section || 'other')
  const [message, setMessage] = useState('')
  const [state, setState] = useState('idle') // idle | sending | done
  const [error, setError] = useState('')

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const send = async () => {
    const text = message.trim()
    if (text.length < 5) { setError('Please describe the problem in a few words.'); return }
    setState('sending'); setError('')
    try {
      await report(slug, {
        section,
        message: text,
        context: (initial.context || '').slice(0, 1900),
        step: section === 'animation' ? initial.step || null : null,
      })
      setState('done')
    } catch (e) {
      setError(e.message || 'Could not send the report. Please try again.')
      setState('idle')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onMouseDown={onClose}>
      <div className="w-full max-w-md rounded-lg border border-slate-700 bg-slate-900 p-5 shadow-xl" onMouseDown={(e) => e.stopPropagation()}>
        {state === 'done' ? (
          <>
            <h3 className="mb-2 text-lg font-semibold text-emerald-400">Thank you!</h3>
            <p className="mb-4 text-sm text-slate-300">Your report was sent. Every report is read and the lesson is fixed if there is a mistake.</p>
            <button onClick={onClose} className="rounded bg-sky-600 px-4 py-2 text-sm">Close</button>
          </>
        ) : (
          <>
            <h3 className="mb-1 text-lg font-semibold">Report a problem</h3>
            <p className="mb-3 text-xs text-slate-400">
              About: {title}{section === 'animation' && initial.step ? ` · animation step ${initial.step}` : ''}
            </p>
            <label className="mb-1 block text-xs text-slate-400">Where is the problem?</label>
            <select value={section} onChange={(e) => setSection(e.target.value)}
              className="mb-3 w-full rounded bg-slate-800 px-2 py-2 text-sm">
              {SECTIONS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
            </select>
            <label className="mb-1 block text-xs text-slate-400">What is wrong? A line or number helps a lot.</label>
            <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={4} maxLength={1000} autoFocus
              placeholder="e.g. The broadcast address should be 192.168.10.127, not .128"
              className="mb-1 w-full rounded bg-slate-800 px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-sky-500" />
            <div className="mb-3 text-right text-xs text-slate-500">{message.length} / 1000</div>
            {error && <p className="mb-3 text-sm text-red-400">{error}</p>}
            <div className="flex justify-end gap-2">
              <button onClick={onClose} className="rounded bg-slate-800 px-4 py-2 text-sm hover:bg-slate-700">Cancel</button>
              <button onClick={send} disabled={state === 'sending'}
                className="rounded bg-sky-600 px-4 py-2 text-sm hover:bg-sky-500 disabled:opacity-50">
                {state === 'sending' ? 'Sending…' : 'Send report'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
