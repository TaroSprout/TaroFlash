import { FINISHES as SURFACES, type FinishName } from '@/utils/finish'

export type RewardFinish = FinishName

export type RewardSparks = 'white' | 'rainbow'

type FinishSpec = {
  overlay: boolean
  glide: boolean
  hueShift: boolean
  sparks: RewardSparks | null
}

const CARD_PATTERN = { pattern: 'aztec', size: 0.2389 } as const

export const FINISHES = {
  plain: { overlay: false, glide: false, hueShift: false, sparks: null },
  foil: { overlay: true, glide: true, hueShift: false, sparks: 'white' },
  holo: { overlay: true, glide: true, hueShift: true, sparks: 'rainbow' }
} satisfies Record<RewardFinish, FinishSpec>

export function sheenDuration(finish: RewardFinish) {
  return `${SURFACES[finish].sweep_duration}s`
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
