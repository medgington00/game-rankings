import type { Session } from '../types'
const KEY = 'gr.session.v1'
export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const s = JSON.parse(raw) as Session
    if (s?.version !== 1 || !Array.isArray(s.scale) || !Array.isArray(s.queue)) return null
    return s
  } catch { return null }
}
export function saveSession(s: Session | null) {
  try {
    if (s) localStorage.setItem(KEY, JSON.stringify(s))
    else localStorage.removeItem(KEY)
  } catch { /* quota */ }
}
