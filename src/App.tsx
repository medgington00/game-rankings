import { useCallback, useEffect, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import gamesJson from './data/games.json'
import type { Game, Screen, Session } from './types'
import { loadSession, saveSession } from './lib/storage'
import Start from './components/Start'
import Setup from './components/Setup'
import Play from './components/Play'
import Finale from './components/Finale'
import Stats from './components/Stats'
import { Confirm } from './components/ui'

const BASE = gamesJson as unknown as Game[]

export default function App() {
  const [session, setSession] = useState<Session | null>(() => loadSession())
  const [screen, setScreen] = useState<Screen>('start')
  const [back, setBack] = useState<Screen>('start')
  const [confirmNew, setConfirmNew] = useState(false)

  useEffect(() => { saveSession(session) }, [session])

  const update = useCallback((fn: (s: Session) => Session) => setSession(s => (s ? fn(s) : s)), [])
  const finish = useCallback(() => { update(s => (s.stage === 'finale' ? s : { ...s, stage: 'finale' })); setScreen('finale') }, [update])
  const restart = useCallback(() => { setSession(null); setScreen('start') }, [])
  const openStats = (from: Screen) => { setBack(from); setScreen('stats') }

  const progress = session ? `${Object.keys(session.ratings).length} / ${session.queue.length}` : ''
  const resume = () => session && setScreen(session.stage === 'finale' ? 'finale' : 'play')

  return (
    <AnimatePresence mode="wait">
      <div key={screen === 'play' ? 'play' : screen} className="screen">
        {screen === 'start' && (
          <Start hasSaved={!!session} progress={progress} onResume={resume} onStats={() => openStats('start')}
            onNew={() => (session ? setConfirmNew(true) : setScreen('setup'))} />
        )}
        {screen === 'setup' && <Setup games={BASE} onBack={() => setScreen('start')} onBegin={s => { setSession(s); setScreen('play') }} />}
        {screen === 'play' && session && <Play session={session} base={BASE} update={update} onFinish={finish} onStats={() => openStats('play')} onRestart={restart} />}
        {screen === 'finale' && session && (
          <Finale base={BASE} session={session} onStats={() => openStats('finale')} onHome={() => setScreen('start')}
            onResume={session.index < session.queue.length ? () => { update(s => ({ ...s, stage: 'play' })); setScreen('play') } : null} />
        )}
        {screen === 'stats' && session && <Stats base={BASE} session={session} onBack={() => setScreen(back)} />}
        {screen === 'stats' && !session && <div className="page"><p className="muted">No ranking yet.</p><button className="btn ghost" onClick={() => setScreen('start')}>Back</button></div>}
        {confirmNew && (
          <Confirm title="Replace saved ranking?" body="Starting a new ranking erases your saved progress."
            confirmLabel="Start new" onCancel={() => setConfirmNew(false)} onConfirm={() => { setConfirmNew(false); setSession(null); setScreen('setup') }} />
        )}
      </div>
    </AnimatePresence>
  )
}
