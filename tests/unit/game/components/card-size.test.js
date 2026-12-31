import { describe, test, expect } from 'vite-plus/test'
import { largeCardScale } from '@/game/components/card-size'

describe('largeCardScale', () => {
  test.each([
    ['desktop', 1440, 1],
    ['an open Duo in landscape', 951, 1],
    ['an open Duo in portrait', 669, 1],
    ['the narrowest large cloth', 600, 1],
    ['the widest small cloth', 599, 0.85],
    ['a closed Duo', 466, 0.85],
    ['mobile', 390, 0.85]
  ])('on %s', (_, table_width, scale) => {
    expect(largeCardScale(table_width)).toBe(scale)
  })
})
