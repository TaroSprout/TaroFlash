import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { ref } from 'vue'
import { WIDE, resetViewport, setViewport, viewport } from '@tests/helpers/viewport'

vi.mock('@/layout-context', async () => {
  const { viewport } = await import('@tests/helpers/viewport')
  return { useViewport: () => viewport }
})

import {
  anchoredOf,
  basePlacementOf,
  dockedOf,
  isFullBleed,
  isPlaceable,
  isSheetForm,
  sheetPointOf,
  useResolvedPlacement,
  useSheetFlush,
  useSheetPoint,
  useViewportFits
} from '@/overlay/placement/resolve'

const anchored = { anchor: () => undefined }
const docked = (side) => ({ kind: 'docked', anchor: () => undefined, side: () => side })

beforeEach(() => {
  resetViewport()
})

describe('placement shape helpers', () => {
  test('isSheetForm is true only for an object carrying sheet_below', () => {
    expect(isSheetForm({ base: 'center', sheet_below: '208' })).toBe(true)
    expect(isSheetForm('center')).toBe(false)
    expect(isSheetForm(anchored)).toBe(false)
  })

  test('basePlacementOf unwraps a sheet form and passes a bare base through', () => {
    expect(basePlacementOf({ base: anchored, sheet_below: '208' })).toBe(anchored)
    expect(basePlacementOf('center')).toBe('center')
    expect(basePlacementOf(anchored)).toBe(anchored)
  })

  test('sheetPointOf reads the point or is undefined', () => {
    expect(sheetPointOf({ base: 'center', sheet_below: '176x208' })).toBe('176x208')
    expect(sheetPointOf('center')).toBeUndefined()
  })

  test('isFullBleed is true only for a sheet form flagged full_bleed', () => {
    expect(isFullBleed({ base: 'center', sheet_below: '208', full_bleed: true })).toBe(true)
    expect(isFullBleed({ base: 'center', sheet_below: '208' })).toBe(false)
    expect(isFullBleed('center')).toBe(false)
  })

  test('anchoredOf returns the anchored base or undefined for centre', () => {
    expect(anchoredOf(anchored)).toBe(anchored)
    expect(anchoredOf({ base: anchored, sheet_below: '208' })).toBe(anchored)
    expect(anchoredOf('center')).toBeUndefined()
    expect(anchoredOf({ base: 'center', sheet_below: '208' })).toBeUndefined()
  })

  test('anchoredOf is undefined for a docked base', () => {
    expect(anchoredOf(docked('left'))).toBeUndefined()
  })

  test('dockedOf returns the docked base, also inside a sheet form, or undefined', () => {
    const base = docked('above')

    expect(dockedOf(base)).toBe(base)
    expect(dockedOf({ base, sheet_below: '208' })).toBe(base)
    expect(dockedOf(anchored)).toBeUndefined()
    expect(dockedOf('center')).toBeUndefined()
  })

  test('isPlaceable is false only for a docked base whose side is undefined', () => {
    expect(isPlaceable(docked('left'))).toBe(true)
    expect(isPlaceable(docked('above'))).toBe(true)
    expect(isPlaceable(docked(undefined))).toBe(false)
    expect(isPlaceable(anchored)).toBe(true)
    expect(isPlaceable('center')).toBe(true)
  })
})

describe('useSheetPoint', () => {
  test('is never true without a point', () => {
    setViewport({ width: 10, height: 10 })

    expect(useSheetPoint(undefined).value).toBe(false)
  })

  test('is false for a null viewport', () => {
    viewport.value = null

    expect(useSheetPoint('208').value).toBe(false)
    expect(useSheetPoint('160x208').value).toBe(false)
  })

  test('a width-only point flips between width 831 and 832', () => {
    setViewport({ width: 831, height: 1000 })
    expect(useSheetPoint('208').value).toBe(true)

    setViewport({ width: 832, height: 1000 })
    expect(useSheetPoint('208').value).toBe(false)
  })

  test('a width-only point ignores the height', () => {
    setViewport({ width: 1400, height: 1 })

    expect(useSheetPoint('208').value).toBe(false)
  })

  test('a width-by-height point downgrades on height alone', () => {
    setViewport({ width: 1400, height: 831 })
    expect(useSheetPoint('160x208').value).toBe(true)

    setViewport({ width: 1400, height: 832 })
    expect(useSheetPoint('160x208').value).toBe(false)
  })

  test('a width-by-height point downgrades on width alone', () => {
    setViewport({ width: 639, height: 1000 })
    expect(useSheetPoint('160x208').value).toBe(true)

    setViewport({ width: 640, height: 1000 })
    expect(useSheetPoint('160x208').value).toBe(false)
  })

  test('the 240x224 point flips on width 959/960 and on height 895/896', () => {
    setViewport({ width: 959, height: 896 })
    expect(useSheetPoint('240x224').value).toBe(true)

    setViewport({ width: 960, height: 895 })
    expect(useSheetPoint('240x224').value).toBe(true)

    setViewport({ width: 960, height: 896 })
    expect(useSheetPoint('240x224').value).toBe(false)
  })

  test('follows the viewport as it changes', () => {
    const below = useSheetPoint('208')
    expect(below.value).toBe(false)

    setViewport({ width: 400, height: 1000 })
    expect(below.value).toBe(true)

    setViewport(WIDE)
    expect(below.value).toBe(false)
  })
})

describe('useSheetFlush', () => {
  test('is never true without a point', () => {
    setViewport({ width: 10, height: 10 })

    expect(useSheetFlush(undefined).value).toBe(false)
  })

  test('is false for a null viewport', () => {
    viewport.value = null

    expect(useSheetFlush('208').value).toBe(false)
  })

  test('flips between width 639 and 640 for a width-by-height point', () => {
    setViewport({ width: 639, height: 1000 })
    expect(useSheetFlush('160x208').value).toBe(true)

    setViewport({ width: 640, height: 1000 })
    expect(useSheetFlush('160x208').value).toBe(false)
  })

  test('the 240x224 point flushes on width 959 and not at 960', () => {
    setViewport({ width: 959, height: 1000 })
    expect(useSheetFlush('240x224').value).toBe(true)

    setViewport({ width: 960, height: 100 })
    expect(useSheetFlush('240x224').value).toBe(false)
  })

  test('ignores a height-only downgrade', () => {
    setViewport({ width: 1400, height: 100 })

    expect(useSheetFlush('160x208').value).toBe(false)
  })

  test('follows the viewport as it changes', () => {
    const flush = useSheetFlush('208')

    setViewport({ width: 400, height: 1000 })
    expect(flush.value).toBe(true)

    setViewport(WIDE)
    expect(flush.value).toBe(false)
  })
})

describe('useViewportFits', () => {
  test('is false before any viewport is measured', () => {
    viewport.value = null

    expect(useViewportFits('240').value).toBe(false)
    expect(useViewportFits('240x224').value).toBe(false)
  })

  test('a width-only point is true at exactly its width and false one pixel below', () => {
    setViewport({ width: 960, height: 1 })
    expect(useViewportFits('240').value).toBe(true)

    setViewport({ width: 959, height: 1000 })
    expect(useViewportFits('240').value).toBe(false)
  })

  test('a width-only point ignores the height', () => {
    setViewport({ width: 1400, height: 1 })

    expect(useViewportFits('256').value).toBe(true)
  })

  test('a width-by-height point is true when both axes meet it exactly', () => {
    setViewport({ width: 960, height: 896 })

    expect(useViewportFits('240x224').value).toBe(true)
  })

  test('a width-by-height point is false when only the width falls short', () => {
    setViewport({ width: 959, height: 896 })

    expect(useViewportFits('240x224').value).toBe(false)
  })

  test('a width-by-height point is false when only the height falls short', () => {
    setViewport({ width: 960, height: 895 })

    expect(useViewportFits('240x224').value).toBe(false)
  })

  test('follows the viewport as it changes', () => {
    const fits = useViewportFits('272')

    setViewport({ width: 1087, height: 1000 })
    expect(fits.value).toBe(false)

    setViewport({ width: 1088, height: 1000 })
    expect(fits.value).toBe(true)
  })
})

describe('useResolvedPlacement', () => {
  test('centre resolves to center', () => {
    expect(useResolvedPlacement('center').value).toBe('center')
  })

  test('an anchored base resolves to anchored', () => {
    expect(useResolvedPlacement(anchored).value).toBe('anchored')
  })

  test('a docked base resolves to docked', () => {
    expect(useResolvedPlacement(docked('left')).value).toBe('docked')
  })

  test('a sheet form resolves to its base while the viewport is above the point', () => {
    expect(useResolvedPlacement({ base: 'center', sheet_below: '208' }).value).toBe('center')
    expect(useResolvedPlacement({ base: anchored, sheet_below: '208' }).value).toBe('anchored')
  })

  test('a sheet form flips to sheet when the viewport drops below the point and back again', () => {
    const resolved = useResolvedPlacement({ base: anchored, sheet_below: '208' })

    setViewport({ width: 400, height: 1000 })
    expect(resolved.value).toBe('sheet')

    setViewport(WIDE)
    expect(resolved.value).toBe('anchored')
  })

  test('accepts a getter and follows it', () => {
    const option = ref('center')
    const resolved = useResolvedPlacement(() => option.value)

    option.value = anchored

    expect(resolved.value).toBe('anchored')
  })
})
