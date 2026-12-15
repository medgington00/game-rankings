import { useEffect, useRef, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import type { Game } from '../types'
import { useArt } from '../lib/art'

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [onClose])
  return (
    <motion.div className="backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <motion.div role="dialog" aria-modal="true" aria-label={title} className={'modal' + (wide ? ' wide' : '')} initial={{ y: 30, scale: 0.96 }} animate={{ y: 0, scale: 1 }} exit={{ y: 20, opacity: 0 }}>
        <div className="modal-head"><h2>{title}</h2><button className="btn ghost sm" onClick={onClose} aria-label="Close">✕</button></div>
        {children}
      </motion.div>
    </motion.div>
  )
}

export function Confirm({ title, body, confirmLabel, onConfirm, onCancel }: { title: string; body: string; confirmLabel: string; onConfirm: () => void; onCancel: () => void }) {
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => ref.current?.focus(), [])
  return (
    <Modal title={title} onClose={onCancel}>
      <p className="muted">{body}</p>
      <div className="row end gap">
        <button className="btn ghost" onClick={onCancel} ref={ref}>Cancel</button>
        <button className="btn danger" onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </Modal>
  )
}

export function Cover({ game, className }: { game: Game; className?: string }) {
  const { src } = useArt(game)
  return <img className={className} src={src} alt={`${game.title} cover`} draggable={false} />
}

export const platformGroupClass = (g: string) => 'pg pg-' + g.replace(/[^a-z]/gi, '').toLowerCase()
