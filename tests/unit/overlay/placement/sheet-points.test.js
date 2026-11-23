import { describe, test, expect } from 'vite-plus/test'
import { SPACING_PX, sheetPointSize } from '@/overlay/placement/sheet-points'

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

  test('an arbitrary width-only point resolves the same way', () => {
    expect(sheetPointSize('256')).toEqual({ width: 1024 })
  })

  test.each(['160x160', '160x208', '176x208', '208x208', '224x208', '240x224'])(
    'the %s point resolves both axes to positive pixels',
    (point) => {
      const [width, height] = point.split('x').map(Number)
      expect(sheetPointSize(point)).toEqual({
        width: width * SPACING_PX,
        height: height * SPACING_PX
      })
    }
  )

  test.each(['208', '256'])('the width-only %s point carries no height', (point) => {
    expect(sheetPointSize(point)).toEqual({ width: Number(point) * SPACING_PX })
  })
})
