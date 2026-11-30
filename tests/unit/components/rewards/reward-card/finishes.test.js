import { describe, test, expect } from 'vite-plus/test'
import { SPARKS, cardPatternStyle } from '@/components/rewards/reward-card/finishes'

describe('SPARKS', () => {
  test('plain has none, foil white and holo rainbow sparks', () => {
    expect(SPARKS).toEqual({ plain: null, foil: 'white', holo: 'rainbow' })
  })
})

describe('cardPatternStyle', () => {
  test('binds the aztec pattern scaled to the card width', () => {
    expect(cardPatternStyle()).toEqual({
      '--bgx-image': 'var(--bgx-aztec)',
      '--bgx-size': 'calc(var(--cw) * 0.2389)',
      '--bgx-fill': 'var(--card-pattern-fill)',
      '--bgx-opacity-light': 'var(--card-pattern-opacity)',
      '--bgx-opacity-dark': 'var(--card-pattern-opacity)'
    })
  })
})
