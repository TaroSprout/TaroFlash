import { describe, test, expect } from 'vite-plus/test'
import { SHEET_POINTS, SPACING_PX, sheetPointSize } from '@/overlay/placement/sheet-points'

describe('sheetPointSize', () => {
  test('a width-only point scales its units by the spacing step', () => {
    expect(sheetPointSize('208')).toEqual({ width: 208 * SPACING_PX })
  })

  test('a width-by-height point scales both axes', () => {
    expect(sheetPointSize('176x208')).toEqual({ width: 176 * SPACING_PX, height: 208 * SPACING_PX })
  })

  test('the 240x224 point resolves to 960 by 896', () => {
    expect(sheetPointSize('240x224')).toEqual({ width: 960, height: 896 })
  })

  test('a spacing point outside the sheet list resolves the same way', () => {
    expect(sheetPointSize('256')).toEqual({ width: 1024 })
  })

  test('every listed point resolves to a positive width', () => {
    for (const point of SHEET_POINTS) expect(sheetPointSize(point).width).toBeGreaterThan(0)
  })
})
