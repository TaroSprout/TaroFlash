import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { ref } from 'vue'

const { useMediaQuery, medias } = vi.hoisted(() => ({ useMediaQuery: vi.fn(), medias: {} }))

vi.mock('@/platform/media-query', () => ({ useMediaQuery }))

import {
  anchoredOf,
  basePlacementOf,
  isFullBleed,
  isSheetForm,
  sheetPointOf,
  useResolvedPlacement,
  useSheetFlush,
  useSheetPoint
} from '@/overlay/placement/resolve'
import { sheetPointFlushMedia, sheetPointMedia } from '@/overlay/placement/sheet-points'

const anchored = { anchor: () => undefined }

beforeEach(() => {
  for (const key of Object.keys(medias)) delete medias[key]
  useMediaQuery.mockReset()
  useMediaQuery.mockImplementation((media) => (medias[media] ??= ref(false)))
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
})

describe('useSheetPoint', () => {
  test('is never true without a point and does not query media', () => {
    expect(useSheetPoint(undefined).value).toBe(false)
    expect(useMediaQuery).not.toHaveBeenCalled()
  })

  test('queries the media string of its point', () => {
    useSheetPoint('208')

    expect(useMediaQuery).toHaveBeenCalledWith(sheetPointMedia('208'))
  })
})

describe('useSheetFlush', () => {
  test('is never true without a point and does not query media', () => {
    expect(useSheetFlush(undefined).value).toBe(false)
    expect(useMediaQuery).not.toHaveBeenCalled()
  })

  test('queries the width-only flush media of its point', () => {
    useSheetFlush('160x208')

    expect(useMediaQuery).toHaveBeenCalledWith(sheetPointFlushMedia('160x208'))
  })

  test('follows the flush media independently of the sheet media', () => {
    const flush = useSheetFlush('160x208')

    medias[sheetPointMedia('160x208')] = ref(true)
    expect(flush.value).toBe(false)

    medias[sheetPointFlushMedia('160x208')].value = true
    expect(flush.value).toBe(true)
  })
})

describe('useResolvedPlacement', () => {
  test('centre resolves to center', () => {
    expect(useResolvedPlacement('center').value).toBe('center')
  })

  test('an anchored base resolves to anchored', () => {
    expect(useResolvedPlacement(anchored).value).toBe('anchored')
  })

  test('a sheet form resolves to its base while the viewport is above the point', () => {
    expect(useResolvedPlacement({ base: 'center', sheet_below: '208' }).value).toBe('center')
    expect(useResolvedPlacement({ base: anchored, sheet_below: '208' }).value).toBe('anchored')
  })

  test('a sheet form flips to sheet when the viewport drops below the point and back again', () => {
    const resolved = useResolvedPlacement({ base: anchored, sheet_below: '208' })

    medias[sheetPointMedia('208')].value = true
    expect(resolved.value).toBe('sheet')

    medias[sheetPointMedia('208')].value = false
    expect(resolved.value).toBe('anchored')
  })

  test('accepts a getter and follows it', () => {
    const option = ref('center')
    const resolved = useResolvedPlacement(() => option.value)

    option.value = anchored

    expect(resolved.value).toBe('anchored')
  })
})
