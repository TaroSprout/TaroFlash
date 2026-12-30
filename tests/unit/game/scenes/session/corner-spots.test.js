import { describe, test, expect } from 'vite-plus/test'
import { cornerOf, isNarrow } from '@/game/scenes/session/corner-spots'

describe('cornerOf', () => {
  test.each([
    ['desktop', { width: 1440, sidebar: 0 }, [400, 102.5, 132.5, 1.3], false],
    ['Duo landscape', { width: 951, sidebar: 0 }, [117, 97, 119, 1], false],
    ['Duo portrait', { width: 669, sidebar: 0 }, [117, 97, 119, 1], false],
    ['closed Duo', { width: 466, sidebar: 84 }, [76, 97, 119, 1], true],
    ['mobile', { width: 390, sidebar: 0 }, [84, 98, 120, 1], true]
  ])('is as mocked on %s', (_, space, [x, score_y, target_y, text_scale], is_narrow) => {
    expect(cornerOf(space)).toEqual({ x, score_y, target_y, text_scale })
    expect(isNarrow(space)).toBe(is_narrow)
  })

  test('runs evenly from the open Duo to desktop with no jump, and stays put beyond', () => {
    const across = (width) => cornerOf({ width, sidebar: 0 }).x

    expect(across(1195.5)).toBe(258.5)
    expect(across(952) - across(950)).toBeLessThan(1)
    expect(across(1441) - across(1439)).toBeLessThan(1)
    expect(across(1920)).toBe(400)
  })
})
