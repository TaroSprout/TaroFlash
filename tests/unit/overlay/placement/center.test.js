import { describe, test, expect } from 'vite-plus/test'
import { centerMotion, centerSurfaceClass } from '@/overlay/placement/center'

describe('centerMotion', () => {
  test('a plain centred layer pops', () => {
    expect(centerMotion('center')).toBe('pop')
  })

  test('a sheet form that is not full bleed rises', () => {
    expect(centerMotion({ base: 'center', sheet_below: '208' })).toBe('rise')
  })

  test('a full-bleed sheet form pops', () => {
    expect(centerMotion({ base: 'center', sheet_below: '208', full_bleed: true })).toBe('pop')
  })
})

describe('centerSurfaceClass', () => {
  test('a full-bleed placement drops the downgrade padding classes', () => {
    const padded = centerSurfaceClass({ base: 'center', sheet_below: '208' })
    const bleed = centerSurfaceClass({ base: 'center', sheet_below: '208', full_bleed: true })

    expect(bleed).not.toBe(padded)
    expect(bleed.length).toBeLessThan(padded.length)
  })

  test('plain centre and a non-bleed sheet form share the padded surface', () => {
    expect(centerSurfaceClass('center')).toBe(
      centerSurfaceClass({ base: 'center', sheet_below: '208' })
    )
  })
})
