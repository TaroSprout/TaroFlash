import { describe, test, expect } from 'vite-plus/test'
import { REWARD_CARD_COLORS } from '@/utils/palette/reward-card'
import { PALETTES } from '@/utils/palette/registry'

const PALETTE_NAMES = ['teal', 'blue', 'green', 'purple', 'pink', 'red', 'orange', 'yellow']
const MODES = ['light', 'dark']
const HEX = /^#[0-9a-f]{6}$/

const CASES = PALETTE_NAMES.flatMap((palette) => MODES.map((mode) => [palette, mode]))

describe('REWARD_CARD_COLORS', () => {
  test('carries reward colours for all eight palettes', () => {
    expect(Object.keys(REWARD_CARD_COLORS).sort()).toEqual([...PALETTE_NAMES].sort())
  })

  test('only names palettes the registry knows', () => {
    for (const palette of Object.keys(REWARD_CARD_COLORS)) {
      expect(PALETTES).toHaveProperty(palette)
    }
  })

  test.each(CASES)('%s %s plain carries every field', (palette, mode) => {
    const { plain } = REWARD_CARD_COLORS[palette][mode]

    expect(Object.keys(plain).sort()).toEqual(['ink', 'panel', 'paper', 'patternOpacity'])
    expect(plain.paper).toMatch(HEX)
    expect(plain.ink).toMatch(HEX)
    expect(plain.panel).toMatch(HEX)
    expect(plain.patternOpacity).toBeGreaterThan(0)
    expect(plain.patternOpacity).toBeLessThanOrEqual(1)
  })

  test.each(CASES)('%s %s foil carries every field', (palette, mode) => {
    const { foil } = REWARD_CARD_COLORS[palette][mode]

    expect(Object.keys(foil).sort()).toEqual([
      'accent',
      'base',
      'flame',
      'ink',
      'panel',
      'patternFill',
      'patternOpacity',
      'wash'
    ])
    for (const colour of [foil.base, foil.accent, foil.ink, foil.panel, foil.patternFill]) {
      expect(colour).toMatch(HEX)
    }
    expect(foil.flame.onDark).toMatch(HEX)
    expect(foil.flame.onWhite).toMatch(HEX)
    expect(foil.patternOpacity).toBeGreaterThan(0)
    expect(foil.patternOpacity).toBeLessThanOrEqual(1)
  })

  test.each(CASES)('%s %s foil wash is six stops that close on the first', (palette, mode) => {
    const { wash } = REWARD_CARD_COLORS[palette][mode].foil

    expect(wash).toHaveLength(6)
    wash.forEach((stop) => expect(stop).toMatch(HEX))
    expect(wash[5]).toBe(wash[0])
  })

  test.each(PALETTE_NAMES)('%s has a dark rendition distinct from its light one', (palette) => {
    const { light, dark } = REWARD_CARD_COLORS[palette]

    expect(dark.plain.paper).not.toBe(light.plain.paper)
    expect(dark.foil.base).not.toBe(light.foil.base)
  })

  test('the teal light renditions match the design mock', () => {
    const { light } = REWARD_CARD_COLORS.teal

    expect(light.plain).toEqual({
      paper: '#eef6f5',
      ink: '#2f8fae',
      panel: '#ffffff',
      patternOpacity: 0.053
    })
    expect(light.foil.base).toBe('#8ad3c3')
  })
})
