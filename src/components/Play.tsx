import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import type { Game, Session } from '../types'
import { clampScore, dateLabel, fmt, maxTotal, rankBy, ratedRows, sum } from '../lib/scoring'
import { clearUpload, getUpload, storeUpload, useArt, useThemeHue } from '../lib/art'
import { Confirm, Cover, Modal } from './ui'

type Phase = 'intro' | 'rate' | 'standings'
type Update = (fn: (s: Session) => Session) => void
interface Props {
  session: Session; base: Game[]; update: Update
  onFinish: () => void; onStats: () => void; onRestart: () => void
}

const INTRO_STEPS = [300, 1000, 2100, 2700, 3300, 4300] // ms at which step n begins; last = done

export default function Play({ session, base, update, onFinish, onStats, onRestart }: Props) {
  const reduce = useReducedMotion()
  const byId = useMemo(() => new Map([...base, ...session.customGames].map(g => [g.id, g])), [base, session.customGames])
  const [phase, setPhase] = useState<Phase>('intro')
  const [last, setLast] = useState<{ id: string; scores: number[] } | null>(null)
  const [prefill, setPrefill] = useState<{ id: string; scores: number[] } | null>(null)
  const [editing, setEditing] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [menu, setMenu] = useState(false)

  const gameId = session.queue[session.index]
  const game = gameId ? byId.get(gameId) : undefined
  const finished = session.index >= session.queue.length

  useEffect(() => { if (finished && phase !== 'standings') onFinish() }, [finished, phase, onFinish])
  // new game -> restart intro (unless undo prefilled)
  useEffect(() => { if (gameId && !(prefill && prefill.id === gameId)) setPhase(p => (p === 'standings' ? p : 'intro')) }, [gameId]) // eslint-disable-line react-hooks/exhaustive-deps

  const submit = useCallback((scores: number[]) => {
    if (!game) return
    update(s => ({ ...s, ratings: { ...s.ratings, [game.id]: scores }, history: [...s.history, game.id], index: s.index + 1 }))
    setPrefill(null)
    if (session.showStandings) { setLast({ id: game.id, scores }); setPhase('standings') } else setPhase('intro')
  }, [game, update, session.showStandings])

  const skip = () => {
    if (!game) return
    update(s => ({ ...s, ratings: { ...s.ratings, [game.id]: null }, history: [...s.history, game.id], index: s.index + 1 }))
    setPrefill(null); setPhase('intro')
  }
  const undo = () => {
    const id = session.history[session.history.length - 1]
    if (!id) return
    const old = session.ratings[id]
    update(s => {
      const r = { ...s.ratings }; delete r[id]
      return { ...s, ratings: r, history: s.history.slice(0, -1), index: Math.max(0, s.queue.indexOf(id)) }
    })
    setPrefill(old ? { id, scores: old } : null)
    setLast(null); setPhase('rate')
  }
  const toggleStandings = () => update(s => ({ ...s, showStandings: !s.showStandings }))

  const done = Object.keys(session.ratings).length
  return (
    <div className="play">
      <TopBar session={session} menu={menu} setMenu={setMenu}
        onEdit={() => { setMenu(false); setEditing(true) }} onToggle={toggleStandings}
        onRestart={() => { setMenu(false); setConfirm(true) }} onStats={() => { setMenu(false); onStats() }}
        onFinish={() => { setMenu(false); onFinish() }} done={done} />
      {game ? (
        <Stage key={game.id + (prefill ? 'u' : '')} game={game} session={session} phase={phase} setPhase={setPhase} reduce={!!reduce}
          prefill={prefill?.id === game.id ? prefill.scores : undefined} onSubmit={submit} onSkip={skip} onUndo={undo} canUndo={session.history.length > 0} />
      ) : <div className="stage" />}
      <AnimatePresence>
        {phase === 'standings' && last && (
          <Standings key="st" base={base} session={session} lastId={last.id} finished={finished}
            onNext={() => { setPhase('intro'); setLast(null) }} />
        )}
        {editing && <EditDrawer key="ed" base={base} session={session} update={update} onClose={() => setEditing(false)} />}
        {confirm && <Confirm title="Restart ranking?" body="This erases all scores and returns to the start screen. This can't be undone." confirmLabel="Yes, restart" onCancel={() => setConfirm(false)} onConfirm={() => { setConfirm(false); onRestart() }} />}
      </AnimatePresence>
    </div>
  )
}

function TopBar({ session, menu, setMenu, onEdit, onToggle, onRestart, onStats, onFinish, done }: {
  session: Session; menu: boolean; setMenu: (b: boolean) => void; onEdit: () => void; onToggle: () => void; onRestart: () => void; onStats: () => void; onFinish: () => void; done: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!menu) return
    const f = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setMenu(false) }
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false) }
    document.addEventListener('mousedown', f); document.addEventListener('keydown', k)
    return () => { document.removeEventListener('mousedown', f); document.removeEventListener('keydown', k) }
  }, [menu, setMenu])
  const n = session.queue.length
  const shown = Math.min(session.index + 1, n)
  return (
    <header className="topbar">
      <div className="brand">GAME NIGHT</div>
      <div className="progress" aria-label="Progress">
        <b>{shown} / {n}</b>
        <div className="bar"><motion.i animate={{ width: `${(done / Math.max(1, n)) * 100}%` }} /></div>
      </div>
      <div className="menuwrap" ref={ref}>
        <button className="btn ghost sm" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>⚙ Settings</button>
        {menu && (
          <div className="menu" role="menu">
            <button role="menuitem" onClick={onEdit}>✏️ Edit previous rankings</button>
            <button role="menuitem" onClick={onToggle}>📊 Standings after each game: <b>{session.showStandings ? 'ON' : 'OFF'}</b></button>
            <button role="menuitem" onClick={onStats}>📈 Stats</button>
            <button role="menuitem" onClick={onFinish}>🏁 Finish &amp; reveal winners</button>
            <button role="menuitem" className="danger-t" onClick={onRestart}>♻️ Restart</button>
            <div className="menu-scale"><small>🔒 Scale (locked)</small>
              {session.scale.map(c => <span key={c.id}>{c.name} {c.max}</span>)}
              <span><b>Total {maxTotal(session)}</b></span>
            </div>
          </div>
        )}
      </div>
    </header>
  )
}

function Stage({ game, session, phase, setPhase, reduce, prefill, onSubmit, onSkip, onUndo, canUndo }: {
  game: Game; session: Session; phase: Phase; setPhase: (p: Phase) => void; reduce: boolean
  prefill?: number[]; onSubmit: (s: number[]) => void; onSkip: () => void; onUndo: () => void; canUndo: boolean
}) {
  const { src, kind } = useArt(game)
  const hue = useThemeHue(game, src)
  const [step, setStep] = useState(prefill ? INTRO_STEPS.length : 0)
  const fileRef = useRef<HTMLInputElement>(null)
  const intro = phase === 'intro'

  useEffect(() => {
    if (prefill) { setPhase('rate'); return }
    if (reduce) { setStep(INTRO_STEPS.length); const t = setTimeout(() => setPhase('rate'), 900); return () => clearTimeout(t) }
    const ts = INTRO_STEPS.map((ms, i) => setTimeout(() => { setStep(i + 1); if (i === INTRO_STEPS.length - 1) setPhase('rate') }, ms))
    return () => ts.forEach(clearTimeout)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const skipIntro = useCallback(() => { setStep(INTRO_STEPS.length); setPhase('rate') }, [setPhase])
  useEffect(() => {
    if (!intro) return
    const f = (e: KeyboardEvent) => { if (e.code === 'Space') { e.preventDefault(); skipIntro() } }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [intro, skipIntro])

  const [uploadMsg, setUploadMsg] = useState('')
  const onFile = async (f?: File | null) => {
    if (!f) return
    try { setUploadMsg((await storeUpload(game.id, f)) ? '' : 'Storage full — image not saved') } catch { setUploadMsg('Could not read that image') }
  }
  const show = (n: number) => step >= n
  const meta = (cls: string, n: number, text: string) => (
    <motion.div className={cls} initial={false} animate={show(n) ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }} transition={{ duration: reduce ? 0 : 0.45 }}>{text}</motion.div>
  )
  const letters = [...game.title]
  return (
    <div className="stage" style={{ ['--h' as string]: hue }} onClick={intro ? skipIntro : undefined}>
      <div className="stage-bg" />
      <motion.div layout transition={{ duration: reduce ? 0 : 0.7, type: 'spring', bounce: 0.18 }} className={'gcard ' + (intro ? 'big' : 'small')}>
        <motion.div layout="position" className="cover-wrap" initial={false}
          animate={show(1) ? { opacity: 1, scale: 1, rotate: 0 } : { opacity: 0, scale: 0.4, rotate: -8 }} transition={{ type: 'spring', stiffness: 140, damping: 14 }}>
          <Cover game={game} className="cover" />
        </motion.div>
        <motion.div layout="position" className="ginfo">
          <h2 className="gtitle" aria-label={game.title}>
            {letters.map((ch, i) => (
              <motion.span key={i} aria-hidden initial={false} style={{ display: 'inline-block', whiteSpace: 'pre' }}
                animate={show(2) ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: -60, scale: 2 }}
                transition={{ delay: reduce ? 0 : i * 0.035, type: 'spring', stiffness: 400, damping: 18 }}>{ch}</motion.span>
            ))}
          </h2>
          {meta('gmeta date', 3, '📅 ' + dateLabel(game))}
          {meta('gmeta plat', 4, '🎮 ' + (game.platforms.length ? game.platforms.join(' · ') : game.playedOn))}
          {meta('gmeta genre', 5, '🏷 ' + game.genre)}
          {!intro && (
            <div className="art-actions">
              <button className="btn ghost xs" onClick={() => fileRef.current?.click()}>Upload image</button>
              {getUpload(game.id) && kind === 'upload' && <button className="btn ghost xs" onClick={() => clearUpload(game.id)}>Reset image</button>}
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={e => { onFile(e.target.files?.[0]); e.target.value = '' }} />
              {uploadMsg && <small className="err">{uploadMsg}</small>}
            </div>
          )}
        </motion.div>
      </motion.div>
      {intro && <div className="hint pulse">Click or press Space to skip</div>}
      <AnimatePresence>
        {!intro && (
          <motion.div className="rate" initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }} transition={{ type: 'spring', stiffness: 120, damping: 18, delay: reduce ? 0 : 0.25 }}>
            <RatingForm key={game.id} session={session} prefill={prefill} onSubmit={onSubmit} onSkip={onSkip} onUndo={onUndo} canUndo={canUndo} disabled={phase === 'standings'} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function RatingForm({ session, prefill, onSubmit, onSkip, onUndo, canUndo, disabled }: {
  session: Session; prefill?: number[]; onSubmit: (s: number[]) => void; onSkip: () => void; onUndo: () => void; canUndo: boolean; disabled: boolean
}) {
  const [vals, setVals] = useState<string[]>(() => session.scale.map((_, i) => (prefill ? fmt(prefill[i] ?? 0) : '')))
  const first = useRef<HTMLInputElement>(null)
  useEffect(() => { if (!disabled) first.current?.focus({ preventScroll: true }) }, [disabled])
  const nums = session.scale.map((c, i) => clampScore(parseFloat(vals[i]), c.max))
  const total = sum(nums)
  const mt = maxTotal(session)
  return (
    <form className="rateform" onSubmit={e => { e.preventDefault(); if (!disabled) onSubmit(nums) }}>
      <div className="fields">
        {session.scale.map((c, i) => {
          const raw = parseFloat(vals[i])
          const over = raw > c.max
          return (
            <label key={c.id} className={'field' + (over ? ' over' : '')}>
              <span>{c.name}<small> / {fmt(c.max)}</small></span>
              <input ref={i === 0 ? first : undefined} type="number" inputMode="decimal" min={0} max={c.max} step={0.5} placeholder="0" value={vals[i]}
                onChange={e => setVals(v => v.map((x, j) => (j === i ? e.target.value : x)))}
                onBlur={() => { if (vals[i] !== '') setVals(v => v.map((x, j) => (j === i ? fmt(nums[i]) : x))) }} />
            </label>
          )
        })}
        <div className="livetotal" aria-live="polite"><span>Total</span><b>{fmt(total)}</b><small>/ {fmt(mt)}</small></div>
      </div>
      <div className="row center gap wrap">
        <button type="button" className="btn ghost" onClick={onUndo} disabled={!canUndo}>↶ Undo last</button>
        <button type="button" className="btn ghost" onClick={onSkip}>Skip, we haven't played this</button>
        <button type="submit" className="btn primary">Submit ⏎</button>
      </div>
    </form>
  )
}

function Standings({ base, session, lastId, finished, onNext }: { base: Game[]; session: Session; lastId: string; finished: boolean; onNext: () => void }) {
  const ranked = useMemo(() => rankBy(ratedRows(base, session), 'total'), [base, session])
  const pos = ranked.findIndex(r => r.game.id === lastId)
  const top = ranked.slice(0, 10)
  const mt = maxTotal(session)
  const btn = useRef<HTMLButtonElement>(null)
  useEffect(() => { const t = setTimeout(() => btn.current?.focus(), 50); return () => clearTimeout(t) }, [])
  return (
    <motion.div className="backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="modal standings" role="dialog" aria-label="Current standings" initial={{ scale: 0.9, y: 30 }} animate={{ scale: 1, y: 0 }}>
        <h2>Current standings</h2>
        <ol className="stlist">
          {top.map((r, i) => (
            <motion.li key={r.game.id} className={r.game.id === lastId ? 'me' : ''} initial={{ x: -30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: i * 0.04 }}>
              <span className="rk">{i + 1}</span><span className="nm">{r.game.title}</span><span className="sc">{fmt(r.total)}<small>/{fmt(mt)}</small></span>
            </motion.li>
          ))}
          {pos >= 10 && (
            <>
              <li className="gap-row">⋮</li>
              <li className="me"><span className="rk">{pos + 1}</span><span className="nm">{ranked[pos].game.title}</span><span className="sc">{fmt(ranked[pos].total)}<small>/{fmt(mt)}</small></span></li>
            </>
          )}
        </ol>
        <p className="muted center-t">{pos < 10 ? `It landed at #${pos + 1}!` : `It landed at #${pos + 1} of ${ranked.length}.`}</p>
        <div className="row center"><button className="btn primary big" ref={btn} onClick={onNext}>{finished ? 'See the finale' : 'Next game'}</button></div>
      </motion.div>
    </motion.div>
  )
}

function EditDrawer({ base, session, update, onClose }: { base: Game[]; session: Session; update: Update; onClose: () => void }) {
  const [q, setQ] = useState('')
  const games = useMemo(() => [...base, ...session.customGames], [base, session.customGames])
  const rated = useMemo(() => games.filter(g => Array.isArray(session.ratings[g.id])), [games, session.ratings])
  const skipped = useMemo(() => games.filter(g => session.ratings[g.id] === null), [games, session.ratings])
  const [draft, setDraft] = useState<Record<string, string[]>>({})
  const get = (id: string) => draft[id] ?? (session.ratings[id] ? session.ratings[id]!.map(fmt) : session.scale.map(() => ''))
  const set = (id: string, i: number, v: string) => setDraft(d => { const c = [...get(id)]; c[i] = v; return { ...d, [id]: c } })
  const filt = (g: Game) => g.title.toLowerCase().includes(q.toLowerCase())
  const save = () => {
    update(s => {
      const ratings = { ...s.ratings }
      for (const [id, vals] of Object.entries(draft)) {
        if (ratings[id] === null && vals.every(v => v === '')) continue
        ratings[id] = s.scale.map((c, i) => clampScore(parseFloat(vals[i]), c.max))
      }
      return { ...s, ratings }
    })
    onClose()
  }
  const row = (g: Game) => (
    <div className="erow" key={g.id}>
      <div className="et">{g.title}<small>{fmt(sum(get(g.id).map(parseFloat).filter(Number.isFinite)))} pts</small></div>
      <div className="ef">
        {session.scale.map((c, i) => (
          <label key={c.id}><small>{c.name}</small>
            <input type="number" min={0} max={c.max} step={0.5} value={get(g.id)[i] ?? ''} aria-label={`${g.title} ${c.name}`}
              onChange={e => set(g.id, i, e.target.value)}
              onBlur={() => { const v = get(g.id)[i]; if (v !== '') set(g.id, i, fmt(clampScore(parseFloat(v), c.max))) }} />
          </label>
        ))}
      </div>
    </div>
  )
  return (
    <Modal title="Edit previous rankings" onClose={onClose} wide>
      <input className="search" placeholder="Search games…" value={q} onChange={e => setQ(e.target.value)} autoFocus />
      <div className="elist">
        {rated.filter(filt).map(row)}
        {rated.length === 0 && <p className="muted">Nothing rated yet.</p>}
        {skipped.filter(filt).length > 0 && <h3>Skipped <small className="muted">enter scores to rate them</small></h3>}
        {skipped.filter(filt).map(row)}
      </div>
      <div className="row end gap"><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn primary" onClick={save}>Save changes</button></div>
    </Modal>
  )
}
