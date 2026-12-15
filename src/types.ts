export interface Game {
  id: string
  title: string
  playedOn: string
  platforms: string[]
  releaseDate: string | null
  genre: string
  needsReview?: boolean
  note?: string
  imageFile: string | null
  imageUrl?: string | null
}
export interface Category { id: string; name: string; max: number }
export type Stage = 'play' | 'finale'
export interface Session {
  version: 1
  scale: Category[]
  showStandings: boolean
  randomize: boolean
  groups: string[]
  queue: string[]
  customGames: Game[]
  /** scores aligned with scale order; null = skipped */
  ratings: Record<string, number[] | null>
  history: string[]
  index: number
  stage: Stage
}
export type Screen = 'start' | 'setup' | 'play' | 'finale' | 'stats'
export const GROUPS = ['Xbox/PS', 'PC', 'Web', 'Wii', 'Mobile'] as const
