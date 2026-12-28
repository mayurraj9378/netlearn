import { useEffect, useState } from 'react'
import { listConcepts, listPaths } from '../api.js'
import { useAuth } from '../auth/AuthContext'
import { loadProgress } from '../visuals/progress.js'
import LevelBadge from './LevelBadge'

const card = 'rounded-lg border border-slate-800 bg-slate-900 p-4'

function PathCard({ path, completed, signedIn, onOpenLesson }) {
  const done = path.lessons.filter((l) => completed.has(l.slug)).length
  const pct = Math.round((done / path.lessons.length) * 100)
  return (
    <div className={card}>
      <div className="mb-1 flex items-center gap-2"><h4 className="font-semibold">{path.title}</h4><LevelBadge level={path.level} /></div>
      <p className="mb-3 text-sm text-slate-400">{path.description}</p>
      {signedIn ? (
        <div className="mb-3">
          <div className="mb-1 flex justify-between text-xs text-slate-400"><span>{done} of {path.lessons.length} lessons completed</span><span>{pct}%</span></div>
          <div className="h-2 overflow-hidden rounded bg-slate-800" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
          </div>
        </div>
      ) : (
        <p className="mb-3 text-xs text-slate-500">{path.lessons.length} lessons. Log in to track your progress.</p>
      )}
      <ol className="space-y-1 text-sm">
        {path.lessons.map((l, i) => (
          <li key={l.slug}>
            <button onClick={() => onOpenLesson(l.slug)} className="flex w-full items-center gap-2 rounded px-1 py-0.5 text-left hover:bg-slate-800">
              <span className={`flex h-5 w-5 items-center justify-center rounded-full text-xs ${completed.has(l.slug) ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400'}`}>
                {completed.has(l.slug) ? '✓' : i + 1}
              </span>
              {l.title}
            </button>
          </li>
        ))}
      </ol>
    </div>
  )
}

export default function LearningPage({ onOpenLesson }) {
  const { user, completed, bookmarks, openAuth, logout, deleteAccount } = useAuth()
  const [paths, setPaths] = useState([])
  const [titles, setTitles] = useState({})
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [password, setPassword] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const progress = loadProgress()

  useEffect(() => {
    listPaths().then(setPaths).catch((e) => setError(e.message))
    listConcepts().then((c) => setTitles(Object.fromEntries(c.map((x) => [x.slug, x.title])))).catch(() => {})
  }, [])

  const title = (slug) => titles[slug] || slug
  const quizzes = Object.entries(progress.quizzes)
  const d = progress.drill

  const remove = async () => {
    setDeleteError('')
    try { await deleteAccount(password) } catch (e) { setDeleteError(e.message) }
  }

  return (
    <div className="mx-auto max-w-4xl">
      <h2 className="mb-1 text-2xl font-bold">{user ? `Hello, ${user.name}` : 'My learning'}</h2>
      <p className="mb-5 text-sm text-slate-400">
        {user ? 'Follow a learning path, and pick up where you stopped.' : 'Learning paths guide you through the lessons in a sensible order.'}
      </p>

      {!user && (
        <div className={`${card} mb-6 flex flex-wrap items-center justify-between gap-3 border-sky-800`}>
          <div className="text-sm">
            <div className="font-semibold">Create a free account</div>
            <div className="text-slate-400">Save quiz results, bookmark lessons and see your progress on every path.</div>
          </div>
          <div className="flex gap-2">
            <button onClick={() => openAuth('register')} className="rounded bg-sky-600 px-4 py-2 text-sm font-medium hover:bg-sky-500">Sign up</button>
            <button onClick={() => openAuth('login')} className="rounded bg-slate-800 px-4 py-2 text-sm hover:bg-slate-700">Log in</button>
          </div>
        </div>
      )}

      <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-sky-400">Learning paths</h3>
      {error && <p className="mb-3 text-red-400">Could not load the paths: {error}</p>}
      <div className="mb-8 grid gap-4 md:grid-cols-2">
        {paths.map((p) => <PathCard key={p.id} path={p} completed={completed} signedIn={!!user} onOpenLesson={onOpenLesson} />)}
      </div>

      {user && (
        <>
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-sky-400">Saved lessons</h3>
          <div className="mb-8">
            {bookmarks.size === 0 && <p className="text-sm text-slate-500">Nothing saved yet. Use “Save lesson” on any lesson page.</p>}
            <div className="flex flex-wrap gap-2">
              {[...bookmarks].sort().map((slug) => (
                <button key={slug} onClick={() => onOpenLesson(slug)} className="rounded-full border border-slate-700 px-3 py-1 text-sm hover:border-sky-500 hover:text-sky-300">★ {title(slug)}</button>
              ))}
            </div>
          </div>

          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-sky-400">Practice results</h3>
          <div className="mb-8">
            <p className="mb-2 text-sm text-slate-300">
              Subnetting drills: {d.attempts} answered, {d.attempts ? Math.round((d.correct / d.attempts) * 100) : 0}% correct, best streak {d.bestStreak}.
            </p>
            {quizzes.length === 0 ? <p className="text-sm text-slate-500">No quizzes taken yet.</p> : (
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-slate-500"><tr><th className="py-1">Quiz</th><th>Best</th><th>Last</th><th>Attempts</th></tr></thead>
                <tbody>
                  {quizzes.map(([slug, q]) => (
                    <tr key={slug} className="border-t border-slate-800">
                      <td className="py-1">{slug === 'mixed' ? 'Mixed quiz' : title(slug)}</td>
                      <td>{q.best} / {q.total}</td><td>{q.last} / {q.total}</td><td>{q.attempts}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-sky-400">Account</h3>
          <div className={card}>
            <div className="mb-1 text-sm text-slate-300">Signed in as <b>{user.email}</b></div>
            <div className="mb-3 text-xs text-slate-500">Account ID: {user.id}{user.is_admin ? ' · administrator' : ''}</div>
            <div className="flex flex-wrap items-center gap-2">
              <button onClick={logout} className="rounded bg-slate-800 px-4 py-2 text-sm hover:bg-slate-700">Log out</button>
              {!confirming && <button onClick={() => setConfirming(true)} className="text-xs text-slate-500 hover:text-red-300">Delete my account</button>}
            </div>
            {confirming && (
              <div className="mt-3 rounded border border-red-900 bg-red-950 p-3 text-sm">
                <p className="mb-2">This permanently deletes your account, results, bookmarks and completed lessons. Enter your password to confirm.</p>
                <div className="flex flex-wrap gap-2">
                  <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password"
                    className="rounded bg-slate-800 px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-red-500" />
                  <button onClick={remove} disabled={!password} className="rounded bg-red-700 px-4 py-2 text-sm hover:bg-red-600 disabled:opacity-40">Delete forever</button>
                  <button onClick={() => { setConfirming(false); setPassword(''); setDeleteError('') }} className="rounded bg-slate-800 px-4 py-2 text-sm hover:bg-slate-700">Cancel</button>
                </div>
                {deleteError && <p role="alert" className="mt-2 text-red-300">{deleteError}</p>}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
