import { useEffect, useMemo, useState } from 'react'
import { getConcept, listConcepts } from './api'
import SearchBar from './components/SearchBar'
import ConceptView from './components/ConceptView'
import { useAuth } from './auth/AuthContext'
import AdminPage from './components/AdminPage'
import LearningPage from './components/LearningPage'
import Practice from './components/Practice'
import TutorChat from './components/TutorChat'

const selectCls = 'w-full rounded bg-slate-800 px-2 py-1 text-sm'

export default function App() {
  const { user, completed, openAuth, logout } = useAuth()
  const [concepts, setConcepts] = useState([])
  const [current, setCurrent] = useState(null)
  const [error, setError] = useState('')
  const [category, setCategory] = useState('all')
  const [level, setLevel] = useState('all')
  const [mode, setMode] = useState('learn')   // learn | practice | learning
  const [quizSlug, setQuizSlug] = useState(null)
  const [loaded, setLoaded] = useState(false)
  const [slow, setSlow] = useState(false)   // true when the server takes long to answer

  const open = (slug) =>
    getConcept(slug)
      .then((c) => { setCurrent(c); setMode('learn'); window.location.hash = slug })
      .catch((e) => setError(e.message))

  useEffect(() => {
    listConcepts().then((c) => { setConcepts(c); setLoaded(true) }).catch((e) => setError(e.message))
    const t = setTimeout(() => setSlow(true), 4000)
    const slug = window.location.hash.slice(1)  // deep link: http://localhost:5173/#dns-resolution
    if (slug) open(slug)
    return () => clearTimeout(t)
  }, [])

  const categories = useMemo(() => [...new Set(concepts.map((c) => c.category))].sort(), [concepts])

  const grouped = useMemo(() => {
    const g = {}
    concepts
      .filter((c) => (category === 'all' || c.category === category) && (level === 'all' || c.level === level))
      .forEach((c) => { (g[c.category] ||= []).push(c) })
    return g
  }, [concepts, category, level])

  const shown = Object.values(grouped).reduce((n, items) => n + items.length, 0)

  return (
    <div className="flex h-screen flex-col">
      <header className="flex items-center gap-6 border-b border-slate-800 px-6 py-3">
        <h1 className="text-xl font-bold text-sky-400">NetLearn</h1>
        <SearchBar onSelect={open} />
        <nav className="ml-auto flex gap-1">
          {[['learn', 'Learn'], ['practice', 'Practice'], ['learning', 'My learning'], ...(user?.is_admin ? [['admin', 'Admin']] : [])].map(([m, label]) => (
            <button key={m} onClick={() => { setMode(m); if (m === 'practice') setQuizSlug(null) }}
              className={`rounded px-3 py-1 text-sm font-medium ${mode === m ? 'bg-sky-700 text-white' : 'text-slate-300 hover:bg-slate-800'}`}>
              {label}
            </button>
          ))}
          <span className="mx-1 w-px bg-slate-800" />
          {user ? (
            <>
              <span className="self-center px-2 text-sm text-slate-400" title={user.email}>{user.name}</span>
              <button onClick={logout} className="rounded px-3 py-1 text-sm text-slate-300 hover:bg-slate-800">Log out</button>
            </>
          ) : (
            <>
              <button onClick={() => openAuth('login')} className="rounded px-3 py-1 text-sm text-slate-300 hover:bg-slate-800">Log in</button>
              <button onClick={() => openAuth('register')} className="rounded bg-sky-600 px-3 py-1 text-sm font-medium hover:bg-sky-500">Sign up</button>
            </>
          )}
        </nav>
      </header>
      {slow && !loaded && !error && (
        <div role="status" className="bg-amber-900 px-6 py-2 text-sm text-amber-100">
          Waking up the server. Free hosting sleeps when nobody is using it, so the first visit can take up to a minute.
        </div>
      )}
      {error && <div className="bg-red-900 px-6 py-2 text-sm">API error: {error}</div>}
      {mode === 'admin' && user?.is_admin ? (
        <main className="min-h-0 flex-1 overflow-auto p-8">
          <AdminPage onOpenLesson={open} />
        </main>
      ) : mode === 'learning' ? (
        <main className="min-h-0 flex-1 overflow-auto p-8">
          <LearningPage onOpenLesson={open} />
        </main>
      ) : mode === 'practice' ? (
        <main className="min-h-0 flex-1 overflow-auto p-8">
          <Practice key={`${user?.id || 'guest'}-${quizSlug || 'practice'}`} initialQuiz={quizSlug} onOpenLesson={open} />
        </main>
      ) : (
      <main className="grid min-h-0 flex-1 grid-cols-[16rem_1fr_24rem]">
        <nav className="overflow-auto border-r border-slate-800 p-4">
          <div className="mb-4 space-y-2">
            <select value={category} onChange={(e) => setCategory(e.target.value)} className={selectCls}>
              <option value="all">All categories</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={level} onChange={(e) => setLevel(e.target.value)} className={selectCls}>
              <option value="all">All levels</option>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
            <div className="text-xs text-slate-500">{shown} of {concepts.length} lessons</div>
          </div>
          {Object.entries(grouped).map(([cat, items]) => (
            <div key={cat} className="mb-4">
              <div className="mb-1 text-xs font-semibold uppercase text-slate-500">{cat}</div>
              {items.map((c) => (
                <button key={c.slug} onClick={() => open(c.slug)}
                  className={`block w-full rounded px-2 py-1 text-left text-sm hover:bg-slate-800 ${
                    current?.slug === c.slug ? 'bg-slate-800 text-sky-300' : ''}`}>
                  {completed.has(c.slug) ? '✓ ' : ''}{c.title}
                </button>
              ))}
            </div>
          ))}
          {shown === 0 && concepts.length > 0 && <p className="text-sm text-slate-500">No lessons match these filters.</p>}
        </nav>
        <section className="overflow-auto p-8"><ConceptView concept={current} onSelect={open} onQuiz={(slug) => { setQuizSlug(slug); setMode('practice') }} /></section>
        <div className="min-h-0 p-4"><TutorChat conceptSlug={current?.slug} onOpenLesson={open} /></div>
      </main>
      )}
    </div>
  )
}
