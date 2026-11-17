import { describe, test, expect } from 'vite-plus/test'
import {
  SHEET_POINTS,
  SPACING_PX,
  sheetPointFlushMedia,
  sheetPointMedia,
  sheetPointSize
} from '@/overlay/placement/sheet-points'

describe('sheetPointSize', () => {
  test('a width-only point scales its units by the spacing step', () => {
    expect(sheetPointSize('208')).toEqual({ width: 208 * SPACING_PX })
  })

  test('a width-by-height point scales both axes', () => {
    expect(sheetPointSize('176x208')).toEqual({ width: 176 * SPACING_PX, height: 208 * SPACING_PX })
  })

  test('every listed point resolves to a positive width', () => {
    for (const point of SHEET_POINTS) expect(sheetPointSize(point).width).toBeGreaterThan(0)
  })
})

describe('sheetPointFlushMedia', () => {
  test('a width-only point negates only the min-width query', () => {
    expect(sheetPointFlushMedia('208')).toBe('not all and (min-width: 832px)')
  })

  test('a width-by-height point drops the height clause', () => {
    expect(sheetPointFlushMedia('160x208')).toBe('not all and (min-width: 640px)')
  })
})

describe('sheetPointMedia', () => {
  test('a width-only point negates a min-width query', () => {
    expect(sheetPointMedia('208')).toBe('not all and (min-width: 832px)')
  })

  test('a width-by-height point also negates a min-height query, as an or-list', () => {
    expect(sheetPointMedia('160x208')).toBe(
      'not all and (min-width: 640px), not all and (min-height: 832px)'
    )
  })
})
