import { useCallback, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import confetti from 'canvas-confetti'
import type { Game, Session } from '../types'
import { GROUPS } from '../types'
import { fmt, maxTotal, rankBy, ratedRows, valueOf, type Row } from '../lib/scoring'
import { Cover } from './ui'
import { hashHue } from '../lib/art'

interface Props { base: Game[]; session: Session; onStats: () => void; onHome: () => void; onResume: (() => void) | null }

export default function Finale({ base, session, onStats, onHome, onResume }: Props) {
  const rows = useMemo(() => ratedRows(base, session), [base, session])
  const sections = useMemo(() => [...session.scale.map((c, i) => ({ key: c.id, title: `Best ${c.name}`, cat: i as number | 'total', max: c.max })), { key: 'total', title: 'Grand Total Champion', cat: 'total' as const, max: maxTotal(session) }], [session])
  const [sec, setSec] = useState(0)
  const [revealed, setRevealed] = useState(0)
  const [view, setView] = useState<'podium' | 'list'>(rows.length === 0 ? 'list' : 'podium')
  const reduce = useReducedMotion()

  const cur = sections[sec]
  const ranked = useMemo(() => rankBy(rows, cur.cat), [rows, cur.cat])
  const order = useMemo(() => [3, 2, 1].filter(r => ranked[r - 1]), [ranked])
  const revealedRanks = order.slice(0, revealed)

  const advance = useCallback(() => {
    if (view !== 'podium') return
    if (revealed < order.length) {
      const next = order[revealed]
      setRevealed(revealed + 1)
      if (next === 1) {
        const isTotal = sec === sections.length - 1
        confetti({ particleCount: isTotal ? 220 : 120, spread: 90, origin: { y: 0.6 }, disableForReducedMotion: true })
        if (isTotal) setTimeout(() => { confetti({ particleCount: 150, angle: 60, spread: 70, origin: { x: 0, y: 0.7 }, disableForReducedMotion: true }); confetti({ particleCount: 150, angle: 120, spread: 70, origin: { x: 1, y: 0.7 }, disableForReducedMotion: true }) }, 350)
      }
    } else if (sec < sections.length - 1) { setSec(sec + 1); setRevealed(0) }
    else setView('list')
  }, [view, revealed, order, sec, sections.length])

  useEffect(() => {
    if (view !== 'podium') return
    const f = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.code === 'Space' && !/INPUT|TEXTAREA|SELECT|BUTTON/.test(t.tagName)) { e.preventDefault(); advance() }
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [view, advance])

  useEffect(() => () => { confetti.reset() }, [])

  if (view === 'list') return <FullList rows={rows} session={session} onStats={onStats} onHome={onHome} onResume={onResume} onReplay={rows.length ? () => { setSec(0); setRevealed(0); setView('podium') } : null} />

  const done = revealed >= order.length
  const slots = [2, 1, 3]
  const hint = !done ? `Click or press Space to reveal ${ordinal(order[revealed])} place` : sec < sections.length - 1 ? 'Click or press Space for the next award' : 'Click or press Space for the full list'
  return (
    <div className="finale" onClick={e => { if (!(e.target as HTMLElement).closest('button')) advance() }}>
      <div className="topline row between"><span className="eyebrow">Award {sec + 1} of {sections.length}</span><button className="btn ghost sm" onClick={() => setView('list')}>Skip to full list →</button></div>
      <AnimatePresence mode="wait">
        <motion.h1 key={cur.key} className="award-title" initial={{ opacity: 0, y: -30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>🏆 {cur.title}</motion.h1>
      </AnimatePresence>
      <div className="podium" key={cur.key}>
        {slots.map(rank => {
          const r = ranked[rank - 1]
          const shown = revealedRanks.includes(rank)
          const tied = r && (ranked[rank] && valueOf(ranked[rank], cur.cat) === valueOf(r, cur.cat) || (rank > 1 && valueOf(ranked[rank - 2], cur.cat) === valueOf(r, cur.cat)))
          return (
            <div key={rank} className={`slot r${rank}`}>
              <div className="slot-top">
                <AnimatePresence>
                  {r && shown && (
                    <motion.div className="winner" style={{ ['--h' as string]: hashHue(r.game.title) }} initial={{ y: -300, opacity: 0, scale: 0.7 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 120, damping: 12 }}>
                      <Cover game={r.game} className="wcover" />
                      <div className="wname">{r.game.title}</div>
                      <div className="wscore">{fmt(valueOf(r, cur.cat))}<small> / {fmt(cur.max)}</small></div>
                      {tied && <div className="tie">tie · decided by {cur.cat === 'total' ? 'title' : 'total score'}</div>}
                    </motion.div>
                  )}
                </AnimatePresence>
                {!r && <div className="empty-slot">—</div>}
              </div>
              <motion.div className="block" initial={false} animate={{ height: shown ? (rank === 1 ? 190 : rank === 2 ? 130 : 90) : 56 }} transition={{ duration: reduce ? 0 : 0.6 }}>
                <span>{rank}</span>
              </motion.div>
            </div>
          )
        })}
      </div>
      {rows.length < 3 && <p className="muted center-t small">Only {rows.length} rated game{rows.length === 1 ? '' : 's'} — a partial podium.</p>}
      <div className="hint pulse">{hint}</div>
    </div>
  )
}
const ordinal = (n: number) => (n === 1 ? '1st' : n === 2 ? '2nd' : '3rd')

type SortKey = 'total' | 'title' | number
function FullList({ rows, session, onStats, onHome, onResume, onReplay }: { rows: Row[]; session: Session; onStats: () => void; onHome: () => void; onResume: (() => void) | null; onReplay: (() => void) | null }) {
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'total', dir: -1 })
  const [group, setGroup] = useState('')
  const [genre, setGenre] = useState('')
  const mt = maxTotal(session)
  const overall = useMemo(() => new Map(rankBy(rows, 'total').map((r, i) => [r.game.id, i + 1])), [rows])
  const genres = useMemo(() => [...new Set(rows.map(r => r.game.genre))].sort(), [rows])
  const groups = useMemo(() => [...GROUPS.filter(g => rows.some(r => r.game.playedOn === g)), ...(rows.some(r => r.game.playedOn === 'Custom') ? ['Custom'] : [])], [rows])
  const list = useMemo(() => {
    const f = rows.filter(r => r.game.title.toLowerCase().includes(q.toLowerCase()) && (!group || r.game.playedOn === group) && (!genre || r.game.genre === genre))
    return f.sort((a, b) => {
      if (sort.key === 'title') return sort.dir * a.game.title.localeCompare(b.game.title)
      const va = valueOf(a, sort.key), vb = valueOf(b, sort.key)
      return sort.dir * (va - vb) || b.total - a.total || a.game.title.localeCompare(b.game.title)
    })
  }, [rows, q, group, genre, sort])
  const head = (key: SortKey, label: string) => (
    <button className={'sortbtn' + (sort.key === key ? ' on' : '')} onClick={() => setSort(s => (s.key === key ? { key, dir: (-s.dir) as 1 | -1 } : { key, dir: key === 'title' ? 1 : -1 }))}>
      {label}{sort.key === key ? (sort.dir === -1 ? ' ↓' : ' ↑') : ''}
    </button>
  )
  return (
    <div className="page list">
      <div className="row between wrap gap">
        <h1 className="h1">The <span className="gold">Full Ranking</span></h1>
        <div className="row gap wrap">
          {onReplay && <button className="btn ghost sm" onClick={onReplay}>▶ Replay podiums</button>}
          {onResume && <button className="btn ghost sm" onClick={onResume}>↩ Back to rating</button>}
          <button className="btn ghost sm" onClick={onStats}>📈 Stats</button>
          <button className="btn ghost sm" onClick={onHome}>Home</button>
        </div>
      </div>
      <div className="filters">
        <input className="search" placeholder="Search…" value={q} onChange={e => setQ(e.target.value)} />
        <select value={group} onChange={e => setGroup(e.target.value)} aria-label="Platform group"><option value="">All platforms</option>{groups.map(g => <option key={g}>{g}</option>)}</select>
        <select value={genre} onChange={e => setGenre(e.target.value)} aria-label="Genre"><option value="">All genres</option>{genres.map(g => <option key={g}>{g}</option>)}</select>
      </div>
      <div className="sorts"><span className="muted small">Sort:</span>{head('total', 'Total')}{session.scale.map((c, i) => head(i, c.name))}{head('title', 'Title')}</div>
      {rows.length === 0 && <p className="muted">No games rated yet.</p>}
      <ol className="rank">
        <AnimatePresence initial={false}>
          {list.map(r => (
            <motion.li layout="position" key={r.game.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className={'rrow' + (overall.get(r.game.id)! <= 3 ? ' top top' + overall.get(r.game.id) : '')}>
              <span className="rk">#{overall.get(r.game.id)}</span>
              <Cover game={r.game} className="thumb" />
              <div className="rmain">
                <div className="rt"><b>{r.game.title}</b><small>{r.game.genre} · {r.game.playedOn}</small></div>
                <div className="tbar"><motion.i initial={{ width: 0 }} animate={{ width: `${(r.total / mt) * 100}%` }} /><span>{fmt(r.total)} / {fmt(mt)}</span></div>
                <div className="cats">{session.scale.map((c, i) => <span key={c.id} title={c.name}>{c.name} <b>{fmt(r.scores[i])}</b></span>)}</div>
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>
      {rows.length > 0 && list.length === 0 && <p className="muted">No games match those filters.</p>}
    </div>
  )
}
