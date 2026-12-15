import { useEffect, useState } from 'react'
import type { Game } from '../types'

const IMG_KEY = (id: string) => `gr.img.${id}`
const EVT = 'gr-art-change'

export function hashHue(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
  return Math.abs(h) % 360
}
const GLYPH: Record<string, string> = {
  Shooter: '🎯', Sandbox: '⛏️', Survival: '🏕️', Sports: '🏆', Racing: '🏁', Puzzle: '🧩', Party: '🎉',
  Platformer: '🍄', Strategy: '♟️', 'Tower Defense': '🏰', 'City Builder': '🏙️', Simulation: '🛠️',
  Horror: '👻', Roguelike: '🎲', 'Battle Royale': '👑', Fighting: '🥊', Rhythm: '🎵', Fitness: '💪',
  Card: '🃏', Arcade: '🕹️', Adventure: '🧭', Action: '💥', 'Action RPG': '⚔️', 'Action Adventure': '🗡️',
  'Beat em up': '👊', Stealth: '🥷',
}
export const glyphFor = (g: string) => GLYPH[g] ?? '🎮'

const genCache = new Map<string, string>()
export function generatedCard(game: Game): string {
  const hit = genCache.get(game.id)
  if (hit) return hit
  const W = 600, H = 800
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const x = c.getContext('2d')!
  const h = hashHue(game.title)
  const grad = x.createLinearGradient(0, 0, W, H)
  grad.addColorStop(0, `hsl(${h} 85% 46%)`)
  grad.addColorStop(1, `hsl(${(h + 50) % 360} 80% 14%)`)
  x.fillStyle = grad; x.fillRect(0, 0, W, H)
  x.fillStyle = 'rgba(255,255,255,.07)'
  for (let i = -H; i < W; i += 60) { x.save(); x.translate(i, 0); x.rotate(0.6); x.fillRect(0, -200, 26, H * 2); x.restore() }
  x.textAlign = 'center'; x.textBaseline = 'middle'
  x.font = '200px serif'; x.globalAlpha = 0.95
  x.fillText(glyphFor(game.genre), W / 2, 230); x.globalAlpha = 1
  // wrapped title
  const words = game.title.toUpperCase().split(/\s+/)
  let size = 84
  let lines: string[] = []
  for (; size >= 38; size -= 6) {
    x.font = `${size}px "Bowlby One", Impact, sans-serif`
    lines = []; let cur = ''
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w
      if (x.measureText(t).width > W - 80 && cur) { lines.push(cur); cur = w } else cur = t
    }
    lines.push(cur)
    if (lines.length <= 4 && lines.every(l => x.measureText(l).width <= W - 60)) break
  }
  x.fillStyle = '#fff'; x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 14
  const lh = size * 1.08, y0 = 560 - ((lines.length - 1) * lh) / 2
  lines.forEach((l, i) => x.fillText(l, W / 2, y0 + i * lh))
  x.shadowBlur = 0
  x.font = '600 26px Inter, sans-serif'; x.fillStyle = 'rgba(255,255,255,.75)'
  x.fillText(game.genre.toUpperCase(), W / 2, H - 50)
  const url = c.toDataURL('image/jpeg', 0.85)
  genCache.set(game.id, url)
  return url
}

export function getUpload(id: string): string | null {
  try { return localStorage.getItem(IMG_KEY(id)) } catch { return null }
}
export function clearUpload(id: string) {
  try { localStorage.removeItem(IMG_KEY(id)) } catch { /* */ }
  window.dispatchEvent(new Event(EVT))
}
export async function storeUpload(id: string, file: File): Promise<boolean> {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, 600 / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  const url = c.toDataURL('image/jpeg', 0.85)
  try { localStorage.setItem(IMG_KEY(id), url) } catch { return false }
  window.dispatchEvent(new Event(EVT))
  return true
}
const base = import.meta.env.BASE_URL
export function artSrc(game: Game): { src: string; kind: 'upload' | 'file' | 'generated' } {
  const up = getUpload(game.id)
  if (up) return { src: up, kind: 'upload' }
  if (game.imageFile) return { src: base + game.imageFile, kind: 'file' }
  if (game.imageUrl) return { src: game.imageUrl, kind: 'file' }
  return { src: generatedCard(game), kind: 'generated' }
}
export function useArt(game: Game) {
  const [, setN] = useState(0)
  useEffect(() => {
    const f = () => setN(n => n + 1)
    window.addEventListener(EVT, f)
    return () => window.removeEventListener(EVT, f)
  }, [])
  return artSrc(game)
}

/** dominant hue from image (saturation weighted); falls back to title hash */
export function useThemeHue(game: Game, src: string): number {
  const [hue, setHue] = useState(hashHue(game.title))
  useEffect(() => {
    setHue(hashHue(game.title))
    const img = new Image()
    img.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = c.height = 32
        const x = c.getContext('2d')!; x.drawImage(img, 0, 0, 32, 32)
        const d = x.getImageData(0, 0, 32, 32).data
        let sx = 0, sy = 0, w = 0
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255
          const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, dl = mx - mn
          if (dl < 0.12 || l < 0.12 || l > 0.9) continue
          const s = dl / (1 - Math.abs(2 * l - 1))
          let h = mx === r ? ((g - b) / dl) % 6 : mx === g ? (b - r) / dl + 2 : (r - g) / dl + 4
          h *= 60; if (h < 0) h += 360
          const wt = s * s
          sx += Math.cos((h * Math.PI) / 180) * wt; sy += Math.sin((h * Math.PI) / 180) * wt; w += wt
        }
        if (w > 5) setHue(Math.round(((Math.atan2(sy, sx) * 180) / Math.PI + 360) % 360))
      } catch { /* keep hash hue */ }
    }
    img.src = src
  }, [game.id, src, game.title])
  return hue
}
