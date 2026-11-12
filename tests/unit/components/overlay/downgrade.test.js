import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { ref } from 'vue'

const { useMediaQuery } = vi.hoisted(() => ({ useMediaQuery: vi.fn() }))

vi.mock('@/composables/ui/media-query', () => ({ useMediaQuery }))

import {
  useOverlayDowngrade,
  useSurfacePoint
} from '@/components/overlay/overlay-surface/downgrade'

const POINT_LENGTHS = {
  '--full-bleed-dialog-md-w': '640px',
  '--full-bleed-dialog-md-h': '640px',
  '--full-bleed-dialog-lg-w': '640px',
  '--full-bleed-dialog-lg-h': '832px',
  '--sheet-login-w': '832px',
  '--sheet-feedback-board-w': '704px',
  '--sheet-feedback-board-h': '832px'
}

beforeEach(() => {
  useMediaQuery.mockReset()
  useMediaQuery.mockImplementation(() => ref(false))
  vi.spyOn(window, 'getComputedStyle').mockImplementation(() => ({
    getPropertyValue: (name) => ` ${POINT_LENGTHS[name] ?? ''} `
  }))
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('useSurfacePoint', () => {
  test('a dialog point reads its full-bleed lengths into a width and height query', () => {
    useSurfacePoint('dialog-lg')

    expect(useMediaQuery).toHaveBeenCalledWith(
      'not all and (min-width: 640px), not all and (min-height: 832px)'
    )
  })

  test('a window point reads its sheet lengths into a width and height query', () => {
    useSurfacePoint('feedback-board')

    expect(useMediaQuery).toHaveBeenCalledWith(
      'not all and (min-width: 704px), not all and (min-height: 832px)'
    )
  })

  test('the login point builds no height query', () => {
    useSurfacePoint('login')

    expect(useMediaQuery).toHaveBeenCalledWith('not all and (min-width: 832px)')
  })

  test('returns the ref the media query produced', () => {
    const matched = ref(true)
    useMediaQuery.mockReturnValue(matched)

    expect(useSurfacePoint('dialog-md')).toBe(matched)
  })
})

describe('useOverlayDowngrade', () => {
  test('without a point it stamps nothing and is never downgraded', () => {
    const { data_sheet_at, is_downgraded } = useOverlayDowngrade()

    expect(data_sheet_at).toBeUndefined()
    expect(is_downgraded.value).toBe(false)
    expect(useMediaQuery).not.toHaveBeenCalled()
  })

  test('with a point it stamps the point name', () => {
    const { data_sheet_at } = useOverlayDowngrade('feedback-board')

    expect(data_sheet_at).toBe('feedback-board')
  })

  test('with a point its downgrade flag follows the surface point query', () => {
    const matched = ref(true)
    useMediaQuery.mockReturnValue(matched)

    const { is_downgraded } = useOverlayDowngrade('dialog-md')

    expect(is_downgraded.value).toBe(true)
    matched.value = false
    expect(is_downgraded.value).toBe(false)
  })
})
