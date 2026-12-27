import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  addBookmark, deleteAccount as apiDeleteAccount, getMe, getMyProgress, importProgress, loginAccount, markCompleted,
  registerAccount, removeBookmark, setUnauthorizedHandler, unmarkCompleted,
} from '../api.js'
import AuthDialog from '../components/AuthDialog'
import { clearLocalProgress, loadProgress, replaceLocalProgress } from '../visuals/progress.js'
import { clearToken, getToken, setToken } from './token.js'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

const hasData = (p) => p.drill.attempts > 0 || Object.keys(p.quizzes).length > 0

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)
  const [bookmarks, setBookmarks] = useState(() => new Set())
  const [completed, setCompleted] = useState(() => new Set())
  const [dialog, setDialog] = useState(null) // { mode, reason }

  const forget = useCallback(() => {
    setUser(null); setBookmarks(new Set()); setCompleted(new Set())
  }, [])

  // after logging in: copy this browser's guest progress into an empty account, then show the account's data
  const syncProgress = useCallback(async () => {
    let server = await getMyProgress()
    const local = loadProgress()
    if (!hasData(server) && hasData(local)) {
      server = await importProgress({ drill: local.drill, quizzes: local.quizzes })
    }
    replaceLocalProgress(server)
    setBookmarks(new Set(server.bookmarks))
    setCompleted(new Set(server.completed))
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(forget)  // the saved login expired
    let cancelled = false
    ;(async () => {
      if (getToken()) {
        try {
          const me = await getMe()
          if (cancelled) return
          setUser(me)
          await syncProgress()
        } catch {
          clearToken()
        }
      }
      if (!cancelled) setReady(true)
    })()
    return () => { cancelled = true }
  }, [forget, syncProgress])

  const finish = async ({ token, user: u }) => {
    setToken(token)
    setUser(u)
    try { await syncProgress() } catch { /* the account still works, progress will sync next time */ }
    setDialog(null)
  }
  const login = async (email, password) => finish(await loginAccount(email, password))
  const register = async (name, email, password) => finish(await registerAccount(name, email, password))
  const logout = () => { clearToken(); clearLocalProgress(); forget() }

  const deleteAccount = async (password) => {
    await apiDeleteAccount(password)
    logout()
  }

  const openAuth = (mode = 'login', reason = '') => setDialog({ mode, reason })

  // saves or removes one item, updating the screen first and undoing it if the server refuses
  const toggle = (set, setSet, add, remove, reason) => async (slug) => {
    if (!user) { openAuth('login', reason); return }
    const had = set.has(slug)
    const next = new Set(set)
    had ? next.delete(slug) : next.add(slug)
    setSet(next)
    try {
      await (had ? remove(slug) : add(slug))
    } catch {
      setSet(set)
    }
  }
  const toggleBookmark = toggle(bookmarks, setBookmarks, addBookmark, removeBookmark, 'Log in to save lessons.')
  const toggleCompleted = toggle(completed, setCompleted, markCompleted, unmarkCompleted, 'Log in to track your progress.')

  const value = useMemo(
    () => ({ user, ready, bookmarks, completed, login, register, logout, deleteAccount, openAuth, toggleBookmark, toggleCompleted }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, ready, bookmarks, completed],
  )

  return (
    <AuthContext.Provider value={value}>
      {children}
      {dialog && (
        <AuthDialog mode={dialog.mode} reason={dialog.reason} onClose={() => setDialog(null)}
          onSwitch={(mode) => setDialog({ mode, reason: '' })} onLogin={login} onRegister={register} />
      )}
    </AuthContext.Provider>
  )
}
