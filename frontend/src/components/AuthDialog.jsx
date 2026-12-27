import { useEffect, useState } from 'react'

const input = 'w-full rounded bg-slate-800 px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-sky-500'

export default function AuthDialog({ mode, reason, onClose, onSwitch, onLogin, onRegister }) {
  const register = mode === 'register'
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const submit = async () => {
    if (busy) return
    if (!email.trim() || !password) { setError('Enter your email and password.'); return }
    if (register && password.length < 8) { setError('Use at least 8 characters for the password.'); return }
    setBusy(true); setError('')
    try {
      if (register) await onRegister(name.trim(), email.trim(), password)
      else await onLogin(email.trim(), password)
    } catch (e) {
      setError(e.message || 'Something went wrong. Please try again.')
      setBusy(false)
    }
  }
  const enter = (e) => { if (e.key === 'Enter') submit() }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onMouseDown={onClose}>
      <div className="w-full max-w-sm rounded-lg border border-slate-700 bg-slate-900 p-5 shadow-xl" onMouseDown={(e) => e.stopPropagation()}>
        <h3 className="mb-1 text-lg font-semibold">{register ? 'Create your account' : 'Welcome back'}</h3>
        <p className="mb-4 text-xs text-slate-400">
          {reason || (register
            ? 'Save your quiz results, bookmark lessons and follow learning paths. Progress you already made in this browser is copied to your account.'
            : 'Log in to see your saved progress.')}
        </p>
        {register && (
          <>
            <label className="mb-1 block text-xs text-slate-400" htmlFor="auth-name">Name (optional)</label>
            <input id="auth-name" className={`${input} mb-3`} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={enter} maxLength={60} autoComplete="name" />
          </>
        )}
        <label className="mb-1 block text-xs text-slate-400" htmlFor="auth-email">Email</label>
        <input id="auth-email" type="email" className={`${input} mb-3`} value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={enter} autoFocus autoComplete="email" />
        <label className="mb-1 block text-xs text-slate-400" htmlFor="auth-password">Password {register && '(8 or more characters)'}</label>
        <div className="mb-3 flex gap-2">
          <input id="auth-password" type={show ? 'text' : 'password'} className={input} value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={enter}
            maxLength={128} autoComplete={register ? 'new-password' : 'current-password'} />
          <button onClick={() => setShow((s) => !s)} className="rounded bg-slate-800 px-3 text-xs hover:bg-slate-700" type="button">{show ? 'Hide' : 'Show'}</button>
        </div>
        {error && <p role="alert" className="mb-3 text-sm text-red-400">{error}</p>}
        <button onClick={submit} disabled={busy} className="mb-3 w-full rounded bg-sky-600 px-4 py-2 text-sm font-medium hover:bg-sky-500 disabled:opacity-50">
          {busy ? 'Please wait…' : register ? 'Create account' : 'Log in'}
        </button>
        <div className="flex items-center justify-between text-xs text-slate-400">
          <button onClick={() => onSwitch(register ? 'login' : 'register')} className="hover:text-sky-300">
            {register ? 'I already have an account' : 'Create an account'}
          </button>
          <button onClick={onClose} className="hover:text-sky-300">Continue as guest</button>
        </div>
      </div>
    </div>
  )
}
