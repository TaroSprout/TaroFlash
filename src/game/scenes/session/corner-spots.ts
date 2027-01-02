import type { TableSpace } from '@/game/stage'
import { clamp } from '@/utils/clamp'

export type Corner = { x: number; score_y: number; target_y: number; text_scale: number }

const CLOSED_DUO: Corner = { x: 76, score_y: 97, target_y: 119, text_scale: 1 }
const MOBILE: Corner = { x: 84, score_y: 98, target_y: 120, text_scale: 1 }
const OPEN_DUO: Corner = { x: 117, score_y: 97, target_y: 119, text_scale: 1 }
const DESKTOP: Corner = { x: 400, score_y: 102.5, target_y: 132.5, text_scale: 1.3 }

const OPEN_DUO_WIDTH = 951
const DESKTOP_WIDTH = 1440
const NARROW_BELOW = 600

export function isNarrow({ width, sidebar }: TableSpace): boolean {
  return width - sidebar < NARROW_BELOW
}

export function isMobile(space: TableSpace): boolean {
  return space.sidebar === 0 && isNarrow(space)
}

export function cornerOf(space: TableSpace): Corner {
  if (space.sidebar > 0) return CLOSED_DUO
  if (isMobile(space)) return MOBILE

  return wideCornerAt(space.width)
}

export function progressToDesktop(width: number): number {
  return clamp((width - OPEN_DUO_WIDTH) / (DESKTOP_WIDTH - OPEN_DUO_WIDTH), 0, 1)
}

function wideCornerAt(width: number): Corner {
  const progress = progressToDesktop(width)
  const between = (key: keyof Corner) => OPEN_DUO[key] + (DESKTOP[key] - OPEN_DUO[key]) * progress

  return {
    x: between('x'),
    score_y: between('score_y'),
    target_y: between('target_y'),
    text_scale: between('text_scale')
  }
}
