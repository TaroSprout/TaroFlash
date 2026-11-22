import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { ref } from 'vue'
import { resetViewport, setViewport, viewport } from '@tests/helpers/viewport'

vi.mock('@/layout-context', async () => {
  const { viewport } = await import('@tests/helpers/viewport')
  return { useViewport: () => viewport }
})

const { pointer } = vi.hoisted(() => ({ pointer: { fine: null } }))

vi.mock('@/platform/media-query', () => ({
  useMatchMedia: vi.fn(() => pointer.fine)
}))

import { useMatchMedia } from '@/platform/media-query'
import { useWindowLayout } from '@/components/layout-kit/paged-window/layout'

function layout(sidebar_above = '240', phone_below = '208') {
  return useWindowLayout({ phone_below, sidebar_above })
}

beforeEach(() => {
  resetViewport()
  pointer.fine = ref(true)
  vi.mocked(useMatchMedia).mockClear()
})

describe('useWindowLayout — layout_mode', () => {
  test('is "desktop" when the viewport fits the sidebar point and the pointer is fine', () => {
    expect(layout().layout_mode.value).toBe('desktop')
  })

  test('is "tablet" when the viewport fits the sidebar point but the pointer is coarse', () => {
    pointer.fine.value = false

    expect(layout().layout_mode.value).toBe('tablet')
  })

  test('is "tablet" when the pointer is fine but the viewport is narrower than the sidebar point', () => {
    setViewport({ width: 959, height: 1000 })

    expect(layout('240').layout_mode.value).toBe('tablet')
  })

  test('is "phone" while no viewport has been measured, since nothing fits', () => {
    viewport.value = null

    expect(layout().layout_mode.value).toBe('phone')
  })

  test('is "phone" when the viewport is narrower than the phone_below point', () => {
    setViewport({ width: 831, height: 1000 })

    expect(layout().layout_mode.value).toBe('phone')
  })

  test('is not "phone" at exactly the phone_below width', () => {
    setViewport({ width: 832, height: 1000 })

    expect(layout().layout_mode.value).toBe('tablet')
  })

  test('is "desktop" at the phone_below width when the sidebar point also fits and the pointer is fine', () => {
    setViewport({ width: 832, height: 1000 })

    expect(layout('208').layout_mode.value).toBe('desktop')
  })

  test('is "tablet" above phone_below when the sidebar point does not fit', () => {
    setViewport({ width: 900, height: 1000 })

    expect(layout('240').layout_mode.value).toBe('tablet')
  })

  test('is "tablet" above phone_below when the pointer is coarse', () => {
    pointer.fine.value = false
    setViewport({ width: 1400, height: 1000 })

    expect(layout().layout_mode.value).toBe('tablet')
  })

  test('phone wins over a fitting sidebar point when phone_below does not fit', () => {
    setViewport({ width: 700, height: 1000 })

    expect(layout('160', '224').layout_mode.value).toBe('phone')
  })

  test('a short viewport above phone_below is not forced to phone', () => {
    setViewport({ width: 1400, height: 200 })

    expect(layout().layout_mode.value).toBe('desktop')
  })

  test.each([
    ['208', 831, 'phone'],
    ['208', 832, 'tablet'],
    ['224', 895, 'phone'],
    ['224', 896, 'tablet']
  ])('phone_below %s at width %i resolves to %s', (point, width, expected) => {
    setViewport({ width, height: 1000 })

    expect(layout('240', point).layout_mode.value).toBe(expected)
  })

  test.each([
    ['240', 959, 'tablet'],
    ['240', 960, 'desktop'],
    ['256', 1023, 'tablet'],
    ['256', 1024, 'desktop'],
    ['272', 1087, 'tablet'],
    ['272', 1088, 'desktop']
  ])('sidebar_above %s at width %i resolves to %s', (point, width, expected) => {
    setViewport({ width, height: 1000 })

    expect(layout(point).layout_mode.value).toBe(expected)
  })

  test('follows the viewport as it crosses the sidebar point', () => {
    const { layout_mode } = layout('256')

    setViewport({ width: 1000, height: 1000 })
    expect(layout_mode.value).toBe('tablet')

    setViewport({ width: 1024, height: 1000 })
    expect(layout_mode.value).toBe('desktop')
  })

  test('follows the pointer media ref', () => {
    const { layout_mode } = layout()
    expect(layout_mode.value).toBe('desktop')

    pointer.fine.value = false
    expect(layout_mode.value).toBe('tablet')
  })

  test('follows the viewport as it crosses the phone_below point', () => {
    const { layout_mode } = layout()

    setViewport({ width: 800, height: 1000 })
    expect(layout_mode.value).toBe('phone')

    setViewport({ width: 1400, height: 1000 })
    expect(layout_mode.value).toBe('desktop')
  })

  test('reads the fine-pointer query', () => {
    layout()

    expect(useMatchMedia).toHaveBeenCalledWith('fine')
  })
})

describe('useWindowLayout — window_px', () => {
  test('is "4.5rem" on tablet', () => {
    pointer.fine.value = false

    expect(layout().window_px.value).toBe('4.5rem')
  })

  test('is "2rem" on phone', () => {
    setViewport({ width: 700, height: 1000 })

    expect(layout().window_px.value).toBe('2rem')
  })

  test('is "2rem" on desktop', () => {
    expect(layout().window_px.value).toBe('2rem')
  })

  test('switches from 4.5rem to 2rem when the viewport drops below phone_below', () => {
    pointer.fine.value = false
    const { window_px } = layout()
    expect(window_px.value).toBe('4.5rem')

    setViewport({ width: 700, height: 1000 })
    expect(window_px.value).toBe('2rem')
  })
})
