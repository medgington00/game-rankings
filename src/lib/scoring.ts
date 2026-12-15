import type { Game, Session } from '../types'

export interface Row { game: Game; scores: number[]; total: number }

export const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)
export const clampScore = (v: number, max: number) =>
  Number.isFinite(v) ? Math.min(max, Math.max(0, Math.round(v * 2) / 2)) : 0
export const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, ''))
export const maxTotal = (s: Session) => sum(s.scale.map(c => c.max))

export function allGames(base: Game[], s: Session): Game[] {
  return [...base, ...s.customGames]
}
export function ratedRows(base: Game[], s: Session): Row[] {
  const map = new Map(allGames(base, s).map(g => [g.id, g]))
  const rows: Row[] = []
  for (const [id, sc] of Object.entries(s.ratings)) {
    const game = map.get(id)
    if (!game || !sc) continue
    const scores = s.scale.map((_, i) => sc[i] ?? 0)
    rows.push({ game, scores, total: sum(scores) })
  }
  return rows
}
/** Ties: higher primary, then higher total, then title A-Z */
export function rankBy(rows: Row[], cat: number | 'total'): Row[] {
  const val = (r: Row) => (cat === 'total' ? r.total : r.scores[cat] ?? 0)
  return [...rows].sort(
    (a, b) => val(b) - val(a) || b.total - a.total || a.game.title.localeCompare(b.game.title),
  )
}
export const valueOf = (r: Row, cat: number | 'total') => (cat === 'total' ? r.total : r.scores[cat] ?? 0)

export function yearOf(g: Game): number | null {
  if (!g.releaseDate) return null
  const y = parseInt(g.releaseDate.slice(0, 4), 10)
  return Number.isFinite(y) ? y : null
}
export function dateLabel(g: Game): string {
  const d = g.releaseDate
  if (!d) return 'Release date unknown'
  if (d.length >= 10) {
    const dt = new Date(d + 'T12:00:00')
    if (!isNaN(+dt)) return dt.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
  }
  return d.slice(0, 4)
}
export function shuffle<T>(a: T[]): T[] {
  const b = [...a]
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[b[i], b[j]] = [b[j], b[i]]
  }
  return b
}
