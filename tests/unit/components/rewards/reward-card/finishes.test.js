import { describe, test, expect } from 'vite-plus/test'
import {
  FINISHES,
  cardPatternStyle,
  sheenDuration
} from '@/components/rewards/reward-card/finishes'

describe('FINISHES', () => {
  test('offers plain, foil and holo', () => {
    expect(Object.keys(FINISHES)).toEqual(['plain', 'foil', 'holo'])
  })

  test('plain draws no css effects and no sparks', () => {
    expect(FINISHES.plain).toEqual({ overlay: false, glide: false, hueShift: false, sparks: null })
  })

  test('foil adds the css overlay and glide with white sparks', () => {
    expect(FINISHES.foil).toEqual({ overlay: true, glide: true, hueShift: false, sparks: 'white' })
  })

  test('holo adds the hue shift with rainbow sparks', () => {
    expect(FINISHES.holo).toEqual({ overlay: true, glide: true, hueShift: true, sparks: 'rainbow' })
  })
})

describe('sheenDuration', () => {
  test.each([
    ['plain', '1.1s'],
    ['foil', '1.6s'],
    ['holo', '1.6s']
  ])('%s sweeps for its surface sweep duration', (finish, duration) => {
    expect(sheenDuration(finish)).toBe(duration)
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
