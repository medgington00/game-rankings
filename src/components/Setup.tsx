import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import type { Category, Game, Session } from '../types'
import { GROUPS } from '../types'
import { shuffle, sum } from '../lib/scoring'

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
let uid = 0
const newId = () => 'c' + Date.now().toString(36) + (uid++)

export default function Setup({ games, onBegin, onBack }: { games: Game[]; onBegin: (s: Session) => void; onBack: () => void }) {
  const [scale, setScale] = useState<Category[]>([
    { id: 'fun', name: 'Fun', max: 25 }, { id: 'longevity', name: 'Longevity', max: 10 }, { id: 'price', name: 'Price', max: 5 },
  ])
  const [standings, setStandings] = useState(true)
  const [randomize, setRandomize] = useState(false)
  const [groups, setGroups] = useState<string[]>([...GROUPS])
  const [extra, setExtra] = useState('')

  const extraTitles = useMemo(() => {
    const have = new Set(games.map(g => g.title.toLowerCase()))
    const seen = new Set<string>()
    return extra.split('\n').map(s => s.trim()).filter(s => {
      const k = s.toLowerCase()
      if (!s || have.has(k) || seen.has(k)) return false
      seen.add(k); return true
    })
  }, [extra, games])
  const counts = useMemo(() => Object.fromEntries(GROUPS.map(g => [g, games.filter(x => x.playedOn === g).length])), [games])
  const total = sum(scale.map(c => c.max))
  const selected = games.filter(g => groups.includes(g.playedOn)).length + extraTitles.length
  const valid = scale.length >= 1 && scale.length <= 8 && scale.every(c => c.name.trim() && c.max > 0) && selected > 0

  const upd = (id: string, p: Partial<Category>) => setScale(s => s.map(c => (c.id === id ? { ...c, ...p } : c)))

  const begin = () => {
    const names = new Set<string>()
    const cleaned = scale.map((c, i) => {
      let n = c.name.trim() || `Category ${i + 1}`
      while (names.has(n.toLowerCase())) n += ' 2'
      names.add(n.toLowerCase())
      return { id: slug(n) || 'cat' + i, name: n, max: Math.max(0.5, Math.round(c.max * 2) / 2) }
    })
    const custom: Game[] = extraTitles.map(t => {
      let id = 'custom-' + slug(t)
      if (games.some(g => g.id === id)) id += '-x'
      return { id, title: t, playedOn: 'Custom', platforms: [], releaseDate: null, genre: 'Other', imageFile: null }
    })
    const pool = [...games.filter(g => groups.includes(g.playedOn)), ...custom]
    const ids = pool.map(g => g.id)
    onBegin({
      version: 1, scale: cleaned, showStandings: standings, randomize, groups, customGames: custom,
      queue: randomize ? shuffle(ids) : ids, ratings: {}, history: [], index: 0, stage: 'play',
    })
  }

  return (
    <motion.div className="page setup" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}>
      <button className="btn ghost sm" onClick={onBack}>← Back</button>
      <h1 className="h1">Set the <span className="gold">scoreboard</span></h1>
      <div className="grid2">
        <section className="panel">
          <h2>Scale</h2>
          <p className="muted small">Locked once the ranking begins. 1 to 8 categories.</p>
          {scale.map((c, i) => (
            <div className="scale-row" key={c.id}>
              <input aria-label={`Category ${i + 1} name`} value={c.name} maxLength={24} onChange={e => upd(c.id, { name: e.target.value })} />
              <input aria-label={`${c.name} max points`} type="number" min={0.5} step={0.5} value={c.max || ''} onChange={e => upd(c.id, { max: parseFloat(e.target.value) || 0 })} />
              <button className="btn ghost sm" aria-label={`Remove ${c.name}`} disabled={scale.length <= 1} onClick={() => setScale(s => s.filter(x => x.id !== c.id))}>✕</button>
            </div>
          ))}
          <div className="row between center-v">
            <button className="btn ghost sm" disabled={scale.length >= 8} onClick={() => setScale(s => [...s, { id: newId(), name: '', max: 10 }])}>+ Add category</button>
            <div className="total">Max total <b>{total}</b></div>
          </div>
        </section>
        <section className="panel">
          <h2>Options</h2>
          <label className="check"><input type="checkbox" checked={standings} onChange={e => setStandings(e.target.checked)} /> Show current standings after each game</label>
          <label className="check"><input type="checkbox" checked={randomize} onChange={e => setRandomize(e.target.checked)} /> Randomize game order</label>
          <h3>Platforms</h3>
          <div className="chips">
            {GROUPS.map(g => (
              <label key={g} className={'chip' + (groups.includes(g) ? ' on' : '')}>
                <input type="checkbox" checked={groups.includes(g)} onChange={e => setGroups(s => (e.target.checked ? [...s, g] : s.filter(x => x !== g)))} />
                {g} <small>{counts[g]}</small>
              </label>
            ))}
          </div>
          <h3>Extra games <small className="muted">one per line</small></h3>
          <textarea rows={5} value={extra} onChange={e => setExtra(e.target.value)} placeholder={'Halo 3\nMario Kart 8'} />
        </section>
      </div>
      <div className="row center gap wrap begin">
        <span className="muted">{selected} games to rank</span>
        <button className="btn big primary" disabled={!valid} onClick={begin}>Begin</button>
      </div>
    </motion.div>
  )
}
