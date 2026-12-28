import { useCallback, useEffect, useState } from 'react'
import { adminReopenReport, adminReports, adminResolveReport, adminSummary, adminUsers } from '../api.js'

const card = 'rounded-lg border border-slate-800 bg-slate-900 p-4'
const tab = (on) => `rounded-full border px-3 py-1 text-sm ${on ? 'border-sky-500 bg-sky-900 text-sky-200' : 'border-slate-700 text-slate-300 hover:border-slate-500'}`

const LABELS = [
  ['users', 'Users'], ['users_last_7_days', 'New this week'], ['open_reports', 'Open reports'], ['resolved_reports', 'Resolved reports'],
  ['quiz_attempts', 'Quiz attempts'], ['drill_answers', 'Drill answers'], ['lessons', 'Lessons'], ['bookmarks', 'Bookmarks'],
]

export default function AdminPage({ onOpenLesson }) {
  const [summary, setSummary] = useState(null)
  const [status, setStatus] = useState('open')
  const [reports, setReports] = useState(null)
  const [users, setUsers] = useState(null)
  const [error, setError] = useState('')

  const loadReports = useCallback(
    (which) => adminReports(which).then(setReports).catch((e) => setError(e.message)),
    [],
  )
  const refresh = useCallback(() => {
    adminSummary().then(setSummary).catch((e) => setError(e.message))
  }, [])

  useEffect(() => {
    refresh()
    adminUsers().then(setUsers).catch((e) => setError(e.message))
  }, [refresh])
  useEffect(() => { setReports(null); loadReports(status) }, [status, loadReports])

  const change = async (report) => {
    setError('')
    try {
      await (report.status === 'open' ? adminResolveReport(report.id) : adminReopenReport(report.id))
      await loadReports(status)
      refresh()
    } catch (e) {
      setError(e.message)
    }
  }

  const where = (r) => `${r.section}${r.step ? `, step ${r.step}` : ''}`

  return (
    <div className="mx-auto max-w-5xl">
      <h2 className="mb-1 text-2xl font-bold">Admin</h2>
      <p className="mb-5 text-sm text-slate-400">Visible only to administrator accounts. The server checks this on every request.</p>
      {error && <p role="alert" className="mb-4 text-red-400">{error}</p>}

      {summary && (
        <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {LABELS.map(([key, label]) => (
            <div key={key} className={card}><div className="text-2xl font-semibold">{summary[key]}</div><div className="text-xs text-slate-400">{label}</div></div>
          ))}
        </div>
      )}

      <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-sky-400">Problem reports</h3>
      <div className="mb-4 flex gap-2">
        {['open', 'resolved', 'all'].map((s) => <button key={s} onClick={() => setStatus(s)} className={tab(status === s)}>{s[0].toUpperCase() + s.slice(1)}</button>)}
      </div>
      {reports === null && <p className="text-slate-400">Loading…</p>}
      {reports && reports.length === 0 && <p className="text-sm text-slate-500">No {status === 'all' ? '' : status} reports.</p>}
      <div className="mb-10 space-y-3">
        {(reports || []).map((r) => (
          <div key={r.id} className={card}>
            <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span className="font-semibold text-slate-200">#{r.id}</span>
              <button onClick={() => onOpenLesson(r.slug)} className="text-sky-400 hover:underline">{r.slug}</button>
              <span>· {where(r)}</span>
              <span>· {new Date(r.created_at).toLocaleString()}</span>
              <span>· {r.reporter || 'guest'}</span>
              <span className={`rounded px-2 py-0.5 ${r.status === 'open' ? 'bg-amber-900 text-amber-200' : 'bg-emerald-900 text-emerald-200'}`}>{r.status}</span>
            </div>
            <p className="mb-2 whitespace-pre-wrap text-sm">{r.message}</p>
            {r.context && <p className="mb-2 whitespace-pre-wrap rounded bg-slate-950 p-2 text-xs text-slate-400">{r.context}</p>}
            <button onClick={() => change(r)} className="rounded bg-slate-800 px-3 py-1 text-sm hover:bg-slate-700">
              {r.status === 'open' ? 'Mark as resolved' : 'Reopen'}
            </button>
          </div>
        ))}
      </div>

      <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-sky-400">Users</h3>
      {users === null ? <p className="text-slate-400">Loading…</p> : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-slate-500"><tr><th className="py-1">ID</th><th>Email</th><th>Name</th><th>Joined</th><th>Quizzes taken</th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-t border-slate-800">
                  <td className="py-1">{u.id}</td><td>{u.email}{u.is_admin ? ' (admin)' : ''}</td><td>{u.name}</td>
                  <td>{new Date(u.created_at).toLocaleDateString()}</td><td>{u.quizzes_taken}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
