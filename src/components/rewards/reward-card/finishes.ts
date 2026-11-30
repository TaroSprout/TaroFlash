import type { FinishName } from '@/utils/finish'

export type RewardFinish = FinishName

export type RewardSparks = 'white' | 'rainbow'

const CARD_PATTERN = { pattern: 'aztec', size: 0.2389 } as const

export const SPARKS: Record<RewardFinish, RewardSparks | null> = {
  plain: null,
  foil: 'white',
  holo: 'rainbow'
}

export function cardPatternStyle(): Record<string, string> {
  const { pattern, size } = CARD_PATTERN

  return {
    '--bgx-image': `var(--bgx-${pattern})`,
    '--bgx-size': `calc(var(--cw) * ${size})`,
    '--bgx-fill': 'var(--card-pattern-fill)',
    '--bgx-opacity-light': 'var(--card-pattern-opacity)',
    '--bgx-opacity-dark': 'var(--card-pattern-opacity)'
  }
}
