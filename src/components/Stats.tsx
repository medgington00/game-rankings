import { useMemo, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from 'recharts'
import type { Game, Session } from '../types'
import { GROUPS } from '../types'
import { dateLabel, fmt, maxTotal, rankBy, ratedRows, sum, yearOf, type Row } from '../lib/scoring'

const ACCENT = '#ffc83d', GRID = 'rgba(255,255,255,.08)', TICK = '#a9a9c0'
const tip = { contentStyle: { background: '#15151f', border: '1px solid #33334a', borderRadius: 10, color: '#fff' }, itemStyle: { color: '#fff' }, labelStyle: { color: '#ffc83d' }, cursor: { fill: 'rgba(255,255,255,.06)' } }

const avg = (a: number[]) => (a.length ? sum(a) / a.length : 0)
const group = <T,>(xs: T[], key: (x: T) => string | null) => {
  const m = new Map<string, T[]>()
  for (const x of xs) { const k = key(x); if (k == null) continue; m.set(k, [...(m.get(k) ?? []), x]) }
  return m
}

function Card({ title, sub, children, empty, wide }: { title: string; sub?: string; children: ReactNode; empty?: boolean; wide?: boolean }) {
  return (
    <motion.section className={'panel stat' + (wide ? ' wide' : '')} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
      <h3>{title}</h3>{sub && <p className="muted small">{sub}</p>}
      {empty ? <p className="muted nodata">Not enough data yet.</p> : children}
    </motion.section>
  )
}
function Bars({ data, horizontal, domain, unit = '', height }: { data: { name: string; value: number; n?: number }[]; horizontal?: boolean; domain?: [number, number]; unit?: string; height?: number }) {
  const h = height ?? (horizontal ? Math.max(180, data.length * 30 + 30) : 260)
  const fm = (v: number) => fmt(Math.round(v * 10) / 10) + unit
  return (
    <div role="img" aria-label="bar chart" style={{ height: h }}>
      <ResponsiveContainer>
        <BarChart data={data} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ left: horizontal ? 10 : -10, right: 20, top: 8 }} barCategoryGap="22%">
          <CartesianGrid stroke={GRID} horizontal={!horizontal} vertical={!!horizontal} />
          {horizontal ? (<><XAxis type="number" domain={domain ?? [0, 'auto']} tick={{ fill: TICK, fontSize: 12 }} stroke={GRID} /><YAxis type="category" dataKey="name" width={110} tick={{ fill: '#ddd', fontSize: 12 }} stroke={GRID} interval={0} /></>) : (<><XAxis dataKey="name" tick={{ fill: TICK, fontSize: 12 }} stroke={GRID} interval={0} angle={data.length > 10 ? -45 : 0} textAnchor={data.length > 10 ? 'end' : 'middle'} height={data.length > 10 ? 50 : 30} /><YAxis domain={domain ?? [0, 'auto']} tick={{ fill: TICK, fontSize: 12 }} stroke={GRID} allowDecimals={false} /></>)}
          <Tooltip {...tip} formatter={(v: number, _n, p) => [fm(v) + (p?.payload?.n != null ? `  (${p.payload.n} games)` : ''), 'Value']} />
          <Bar dataKey="value" fill={ACCENT} radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]} maxBarSize={28}>
            {data.map((_, i) => <Cell key={i} fill={ACCENT} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

interface Super { label: string; icon: string; game: string; detail: string }

export function buildStats(base: Game[], session: Session) {
  const rows = ratedRows(base, session)
  const mt = maxTotal(session)
  const ranked = rankBy(rows, 'total')
  const pct = (r: Row) => (mt ? (r.total / mt) * 100 : 0)
  const byGenre = [...group(rows, r => r.game.genre || null)].map(([name, rs]) => ({ name, value: avg(rs.map(r => r.total)), n: rs.length })).sort((a, b) => b.value - a.value)
  const withYear = rows.filter(r => yearOf(r.game) != null)
  const perYear = [...group(withYear, r => String(yearOf(r.game)))].map(([name, rs]) => ({ name, value: rs.length })).sort((a, b) => +a.name - +b.name)
  const byDecade = [...group(withYear, r => `${Math.floor(yearOf(r.game)! / 10) * 10}s`)].map(([name, rs]) => ({ name, value: avg(rs.map(r => r.total)), n: rs.length })).sort((a, b) => a.name.localeCompare(b.name))
  const platCount = new Map<string, number>()
  for (const r of rows) for (const p of r.game.platforms) platCount.set(p, (platCount.get(p) ?? 0) + 1)
  const platforms = [...platCount].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 14)
  const byGroup = [...group(rows, r => r.game.playedOn || null)].map(([name, rs]) => ({ name, value: avg(rs.map(r => r.total)), n: rs.length })).sort((a, b) => b.value - a.value)
  const bins = Array.from({ length: 10 }, (_, i) => ({ name: `${i * 10}–${i === 9 ? 100 : i * 10 + 9}%`, value: 0 }))
  for (const r of rows) bins[Math.min(9, Math.floor(pct(r) / 10))].value++
  const scatter = withYear.map(r => ({ x: yearOf(r.game)!, y: r.total, name: r.game.title }))
  const catAvg = session.scale.map((c, i) => ({ name: c.name, value: avg(rows.map(r => (r.scores[i] / c.max) * 100)) }))

  const sup: Super[] = []
  if (ranked.length) {
    const hi = ranked[0], lo = ranked[ranked.length - 1]
    sup.push({ label: 'Highest total', icon: '👑', game: hi.game.title, detail: `${fmt(hi.total)} / ${fmt(mt)}` })
    sup.push({ label: 'Lowest total', icon: '💩', game: lo.game.title, detail: `${fmt(lo.total)} / ${fmt(mt)}` })
    const dated = withYear.sort((a, b) => (a.game.releaseDate! < b.game.releaseDate! ? -1 : 1))
    if (dated.length) {
      sup.push({ label: 'Oldest game ranked', icon: '🦴', game: dated[0].game.title, detail: dateLabel(dated[0].game) })
      const nw = dated[dated.length - 1]
      sup.push({ label: 'Newest game ranked', icon: '🆕', game: nw.game.title, detail: dateLabel(nw.game) })
    }
    for (const g of GROUPS) {
      const best = ranked.find(r => r.game.playedOn === g)
      if (best) sup.push({ label: `Best on ${g}`, icon: '🥇', game: best.game.title, detail: `${fmt(best.total)} / ${fmt(mt)}` })
    }
    if (session.scale.length >= 2) {
      const gaps = rows.map(r => {
        const ps = session.scale.map((c, i) => (r.scores[i] / c.max) * 100)
        const hiI = ps.indexOf(Math.max(...ps)), loI = ps.indexOf(Math.min(...ps))
        return { r, gap: ps[hiI] - ps[loI], hiI, loI, ps }
      }).sort((a, b) => b.gap - a.gap)[0]
      if (gaps && gaps.gap > 0) sup.push({ label: 'Biggest category gap', icon: '↕️', game: gaps.r.game.title, detail: `${session.scale[gaps.hiI].name} ${Math.round(gaps.ps[gaps.hiI])}% vs ${session.scale[gaps.loI].name} ${Math.round(gaps.ps[gaps.loI])}%` })
      const fi = session.scale.findIndex(c => c.name.toLowerCase() === 'fun'), pi = session.scale.findIndex(c => c.name.toLowerCase() === 'price')
      if (fi >= 0 && pi >= 0) {
        const d = rows.map(r => ({ r, d: (r.scores[fi] / session.scale[fi].max - r.scores[pi] / session.scale[pi].max) * 100 }))
        const a = [...d].sort((x, y) => y.d - x.d)[0], b = [...d].sort((x, y) => x.d - y.d)[0]
        if (a.d > 0) sup.push({ label: 'Fun ≫ Price (worth every penny)', icon: '💸', game: a.r.game.title, detail: `Fun beats Price by ${Math.round(a.d)} pts` })
        if (b.d < 0) sup.push({ label: 'Price ≫ Fun (cheap but meh)', icon: '🪙', game: b.r.game.title, detail: `Price beats Fun by ${Math.round(-b.d)} pts` })
      }
    }
    const perfect = rows.filter(r => r.total >= mt).length
    sup.push({ label: 'Perfect scores', icon: '💯', game: String(perfect), detail: perfect === 1 ? 'game maxed every category' : 'games maxed every category' })
  }
  const skipped = Object.values(session.ratings).filter(v => v === null).length
  return { rows, ranked, mt, byGenre, perYear, byDecade, platforms, byGroup, bins, scatter, catAvg, sup, skipped, avgTotal: avg(rows.map(r => r.total)) }
}

export function resultsText(base: Game[], session: Session): string {
  const s = buildStats(base, session)
  const L: string[] = ['🎮 GAME NIGHT RANKINGS', `${s.rows.length} games ranked${s.skipped ? `, ${s.skipped} skipped` : ''} · max ${fmt(s.mt)} pts`, '']
  const medal = ['🥇', '🥈', '🥉']
  if (!s.rows.length) return L.concat('No games rated yet.').join('\n')
  L.push('TOP 10 OVERALL')
  s.ranked.slice(0, 10).forEach((r, i) => L.push(`${medal[i] ?? i + 1 + '.'} ${r.game.title} — ${fmt(r.total)}/${fmt(s.mt)}`))
  session.scale.forEach((c, i) => {
    const t = rankBy(s.rows, i).slice(0, 3)
    L.push('', `BEST ${c.name.toUpperCase()}`, ...t.map((r, j) => `${medal[j]} ${r.game.title} — ${fmt(r.scores[i])}/${fmt(c.max)}`))
  })
  L.push('', 'SUPERLATIVES', ...s.sup.map(x => `${x.icon} ${x.label}: ${x.game} (${x.detail})`))
  if (s.byGenre.length) L.push('', 'AVG SCORE BY GENRE', ...s.byGenre.slice(0, 8).map(g => `${g.name}: ${fmt(Math.round(g.value * 10) / 10)}`))
  return L.join('\n')
}

export default function Stats({ base, session, onBack }: { base: Game[]; session: Session; onBack: () => void }) {
  const s = useMemo(() => buildStats(base, session), [base, session])
  const [copied, setCopied] = useState<'' | 'ok' | 'fail'>('')
  const copy = async () => {
    const text = resultsText(base, session)
    try { await navigator.clipboard.writeText(text); setCopied('ok') } catch {
      try { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); setCopied('ok') } catch { setCopied('fail') }
    }
    setTimeout(() => setCopied(''), 2000)
  }
  const none = s.rows.length === 0
  return (
    <div className="page stats">
      <div className="row between wrap gap">
        <h1 className="h1">The <span className="gold">Stats</span></h1>
        <div className="row gap"><button className="btn primary sm" onClick={copy}>{copied === 'ok' ? '✓ Copied!' : copied === 'fail' ? 'Copy failed' : 'Copy results as text'}</button><button className="btn ghost sm" onClick={onBack}>← Back</button></div>
      </div>
      {none && <p className="muted">Rate a few games and the charts will fill in.</p>}
      <div className="kpis">
        <div><b>{s.rows.length}</b><span>rated</span></div><div><b>{s.skipped}</b><span>skipped</span></div>
        <div><b>{none ? '–' : fmt(Math.round(s.avgTotal * 10) / 10)}</b><span>avg total / {fmt(s.mt)}</span></div>
      </div>
      <h2 className="sec">Superlatives</h2>
      {s.sup.length === 0 ? <p className="muted">No superlatives yet.</p> : (
        <div className="supers">{s.sup.map(x => <div className="super" key={x.label}><span className="ico">{x.icon}</span><small>{x.label}</small><b>{x.game}</b><em>{x.detail}</em></div>)}</div>
      )}
      <h2 className="sec">Charts</h2>
      <div className="grid2">
        <Card title="Average score by genre" sub={`Average total out of ${fmt(s.mt)}`} empty={!s.byGenre.length}><Bars horizontal data={s.byGenre} domain={[0, s.mt]} /></Card>
        <Card title="Average score by platform group" empty={!s.byGroup.length}><Bars horizontal data={s.byGroup} domain={[0, s.mt]} /></Card>
        <Card title="Games ranked per release year" empty={!s.perYear.length} sub="Games with an unknown date are left out"><Bars data={s.perYear} /></Card>
        <Card title="Average score by decade" empty={!s.byDecade.length}><Bars data={s.byDecade} domain={[0, s.mt]} /></Card>
        <Card title="Platform breakdown" sub="Original release platforms" empty={!s.platforms.length}><Bars horizontal data={s.platforms} /></Card>
        <Card title="Score distribution" sub="Games per % of max score" empty={none}><Bars data={s.bins} /></Card>
        <Card title="Release year vs score" empty={!s.scatter.length} wide>
          <div style={{ height: 320 }} role="img" aria-label="scatter plot of release year versus score">
            <ResponsiveContainer>
              <ScatterChart margin={{ left: -5, right: 20, top: 10 }}>
                <CartesianGrid stroke={GRID} />
                <XAxis type="number" dataKey="x" name="Year" domain={['dataMin - 1', 'dataMax + 1']} tick={{ fill: TICK, fontSize: 12 }} stroke={GRID} tickFormatter={v => String(v)} allowDecimals={false} />
                <YAxis type="number" dataKey="y" name="Score" domain={[0, s.mt]} tick={{ fill: TICK, fontSize: 12 }} stroke={GRID} />
                <ZAxis range={[70, 70]} />
                <Tooltip {...tip} cursor={{ stroke: GRID }} content={({ payload }) => payload?.length ? <div style={tip.contentStyle} className="ctip"><b>{payload[0].payload.name}</b><br />{payload[0].payload.x} · {fmt(payload[0].payload.y)} pts</div> : null} />
                <Scatter data={s.scatter} fill={ACCENT} stroke="#0b0b12" strokeWidth={2} />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card title="Average % of max, per category" empty={none} wide><Bars horizontal data={s.catAvg} domain={[0, 100]} unit="%" /></Card>
      </div>
    </div>
  )
}
