export type RewardFinish = 'plain' | 'foil' | 'holo'

type FinishSpec = {
  pattern: DeckCoverPattern
  patternSize: number
  sheenDuration: string
  overlay: boolean
  glide: boolean
  sparks: boolean
  hueShift: boolean
}

export const FINISHES = {
  plain: {
    pattern: 'aztec',
    patternSize: 0.2389,
    sheenDuration: '1.1s',
    overlay: false,
    glide: false,
    sparks: false,
    hueShift: false
  },
  foil: {
    pattern: 'bank-note',
    patternSize: 0.549,
    sheenDuration: '1.6s',
    overlay: true,
    glide: true,
    sparks: true,
    hueShift: false
  },
  holo: {
    pattern: 'endless-clouds',
    patternSize: 0.478,
    sheenDuration: '1.6s',
    overlay: true,
    glide: true,
    sparks: true,
    hueShift: true
  }
} satisfies Record<RewardFinish, FinishSpec>

export function finishPatternStyle(finish: RewardFinish): Record<string, string> {
  const { pattern, patternSize } = FINISHES[finish]

  return {
    '--bgx-image': `var(--bgx-${pattern})`,
    '--bgx-size': `calc(var(--cw) * ${patternSize})`,
    '--bgx-fill': 'var(--card-pattern-fill)',
    '--bgx-opacity-light': 'var(--card-pattern-opacity)',
    '--bgx-opacity-dark': 'var(--card-pattern-opacity)'
  }
}
