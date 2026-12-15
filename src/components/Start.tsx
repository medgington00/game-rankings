import { motion } from 'framer-motion'

export default function Start({ hasSaved, onNew, onResume, onStats, progress }: { hasSaved: boolean; onNew: () => void; onResume: () => void; onStats: () => void; progress: string }) {
  return (
    <div className="start">
      <div className="spot s1" /><div className="spot s2" />
      <motion.p className="eyebrow" initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}>★ The Official ★</motion.p>
      <motion.h1 className="mega" initial={{ scale: 1.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 160, damping: 14 }}>
        Game Night<br /><span className="gold">Rankings</span>
      </motion.h1>
      <motion.p className="lede" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}>Every game we've ever played. One scoreboard. No mercy.</motion.p>
      <motion.div className="row center gap wrap" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8 }}>
        {hasSaved && <button className="btn big primary" autoFocus onClick={onResume}>Resume ranking <small>{progress}</small></button>}
        <button className={'btn big ' + (hasSaved ? 'ghost' : 'primary')} autoFocus={!hasSaved} onClick={onNew}>Start new ranking</button>
        {hasSaved && <button className="btn big ghost" onClick={onStats}>Stats</button>}
      </motion.div>
    </div>
  )
}
