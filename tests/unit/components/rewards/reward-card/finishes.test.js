import { describe, test, expect } from 'vite-plus/test'
import { FINISHES, finishPatternStyle } from '@/components/rewards/reward-card/finishes'

describe('FINISHES', () => {
  test('offers plain, foil and holo', () => {
    expect(Object.keys(FINISHES)).toEqual(['plain', 'foil', 'holo'])
  })

  test('plain is the aztec paper card with no effects', () => {
    expect(FINISHES.plain).toEqual({
      pattern: 'aztec',
      patternSize: 0.2389,
      sheenDuration: '1.1s',
      overlay: false,
      glide: false,
      sparks: false,
      hueShift: false
    })
  })

  test('foil adds the overlay, glide and sparks on a bank-note pattern', () => {
    expect(FINISHES.foil).toEqual({
      pattern: 'bank-note',
      patternSize: 0.549,
      sheenDuration: '1.6s',
      overlay: true,
      glide: true,
      sparks: true,
      hueShift: false
    })
  })

  test('holo carries every foil effect plus the hue shift', () => {
    expect(FINISHES.holo).toEqual({
      pattern: 'endless-clouds',
      patternSize: 0.478,
      sheenDuration: '1.6s',
      overlay: true,
      glide: true,
      sparks: true,
      hueShift: true
    })
  })
})

describe('finishPatternStyle', () => {
  test.each([
    ['plain', 'aztec', 0.2389],
    ['foil', 'bank-note', 0.549],
    ['holo', 'endless-clouds', 0.478]
  ])('%s binds the %s pattern scaled to the card width', (finish, pattern, size) => {
    expect(finishPatternStyle(finish)).toEqual({
      '--bgx-image': `var(--bgx-${pattern})`,
      '--bgx-size': `calc(var(--cw) * ${size})`,
      '--bgx-fill': 'var(--card-pattern-fill)',
      '--bgx-opacity-light': 'var(--card-pattern-opacity)',
      '--bgx-opacity-dark': 'var(--card-pattern-opacity)'
    })
  })
})
