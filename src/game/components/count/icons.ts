import beads from './beads.svg?url'
import fortune from './fortune.svg?url'

export type CountKind = 'beads' | 'fortune'

export const COUNT_KINDS: readonly CountKind[] = ['beads', 'fortune']

export const COUNT_ICON_WIDTH = 28
export const FORTUNE_ICON_HEIGHT = 34

export const COUNT_ICONS: Record<CountKind, { src: string; look: string }> = {
  beads: { src: beads, look: 'size-6' },
  fortune: { src: fortune, look: 'h-8.5 w-7 opacity-85' }
}
