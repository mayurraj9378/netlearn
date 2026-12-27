// The login token lives in this browser only.
const KEY = 'netlearn:token:v1'

export function getToken() {
  try { return localStorage.getItem(KEY) } catch { return null }
}
export function setToken(token) {
  try { localStorage.setItem(KEY, token) } catch { /* storage may be blocked */ }
}
export function clearToken() {
  try { localStorage.removeItem(KEY) } catch { /* ignore */ }
}
