import { describe, test, expect } from 'vite-plus/test'
import { dialogCardPlacement } from '@/overlay/placement/dialog-card'

describe('dialogCardPlacement', () => {
  test('is a centred, full-bleed sheet form', () => {
    const placement = dialogCardPlacement('md')

    expect(placement.base).toBe('center')
    expect(placement.full_bleed).toBe(true)
  })

  test.each([
    ['sm', '160x160'],
    ['md', '160x160'],
    ['lg', '160x208'],
    ['xl', '240x208']
  ])('size %s sheets below %s', (size, point) => {
    expect(dialogCardPlacement(size).sheet_below).toBe(point)
  })

  test('defaults to the md size', () => {
    expect(dialogCardPlacement()).toEqual(dialogCardPlacement('md'))
  })
})
