import { clearToken, getToken } from './auth/token.js'

// On the live site the API is on another address (set VITE_API_BASE when building). Locally this stays empty.
const BASE = String(import.meta.env?.VITE_API_BASE || '').replace(/\/+$/, '')

let onUnauthorized = () => {}
/** Called when the server says the saved login is no longer valid (expired token). */
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn }

async function req(path, options = {}, { noAuth = false } = {}) {
  const token = noAuth ? null : getToken()
  const headers = { ...(options.headers || {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) }
  const res = await fetch(BASE + path, { ...options, headers })
  if (!res.ok) {
    if (res.status === 401 && token) { clearToken(); onUnauthorized() }
    let msg = res.statusText
    try {
      const detail = (await res.json()).detail
      if (typeof detail === 'string') msg = detail
    } catch { /* ignore */ }
    throw new Error(msg)
  }
  return res.status === 204 ? null : res.json()
}

const json = (method, body) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

// ---- lessons, search, tutor, reports, quizzes
export const listConcepts = () => req('/api/concepts')
export const getConcept = (slug) => req(`/api/concepts/${slug}`)
export const getRelated = (slug) => req(`/api/concepts/${slug}/related`)
export const search = (q, smart = false) =>
  req(`/api/search?q=${encodeURIComponent(q)}${smart ? '&smart=true' : ''}`)
export const ask = (question, concept_slug, level, history = []) =>
  req('/api/tutor/ask', json('POST', { question, concept_slug, level, history }))
export const report = (slug, body) => req(`/api/concepts/${slug}/reports`, json('POST', body))
export const listQuizzes = () => req('/api/quizzes')
export const lessonQuiz = (slug, n = 5) => req(`/api/concepts/${slug}/quiz?n=${n}`)
export const mixedQuiz = (n = 10) => req(`/api/quiz/mixed?n=${n}`)

// ---- accounts and progress
export const registerAccount = (name, email, password) => req('/api/auth/register', json('POST', { name, email, password }), { noAuth: true })
export const loginAccount = (email, password) => req('/api/auth/login', json('POST', { email, password }), { noAuth: true })
export const getMe = () => req('/api/auth/me')
export const deleteAccount = (password) => req('/api/auth/delete-account', json('POST', { password }))
export const getMyProgress = () => req('/api/me/progress')
export const postQuizResult = (slug, score, total) => req('/api/me/quiz-results', json('POST', { slug, score, total }))
export const postDrillAnswer = (correct) => req('/api/me/drill', json('POST', { correct }))
export const importProgress = (data) => req('/api/me/import', json('POST', data))
export const resetMyProgress = () => req('/api/me/progress', { method: 'DELETE' })
export const addBookmark = (slug) => req(`/api/me/bookmarks/${slug}`, { method: 'PUT' })
export const removeBookmark = (slug) => req(`/api/me/bookmarks/${slug}`, { method: 'DELETE' })
export const markCompleted = (slug) => req(`/api/me/completed/${slug}`, { method: 'PUT' })
export const unmarkCompleted = (slug) => req(`/api/me/completed/${slug}`, { method: 'DELETE' })
export const listPaths = () => req('/api/paths')

// ---- admin (the server refuses these unless the account is listed in ADMIN_USER_IDS)
export const adminSummary = () => req('/api/admin/summary')
export const adminReports = (status = 'open') => req(`/api/admin/reports?status=${status}`)
export const adminResolveReport = (id) => req(`/api/admin/reports/${id}/resolve`, { method: 'POST' })
export const adminReopenReport = (id) => req(`/api/admin/reports/${id}/reopen`, { method: 'POST' })
export const adminUsers = () => req('/api/admin/users')
