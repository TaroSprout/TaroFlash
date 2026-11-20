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

let placement

function layout(sidebar_above = '240') {
  return useWindowLayout({ placement, sidebar_above })
}

beforeEach(() => {
  resetViewport()
  pointer.fine = ref(true)
  placement = ref('center')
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

  test('is "tablet" while no viewport has been measured', () => {
    viewport.value = null

    expect(layout().layout_mode.value).toBe('tablet')
  })

  test('is "phone" whenever the resolved placement is a sheet', () => {
    placement.value = 'sheet'

    expect(layout().layout_mode.value).toBe('phone')
  })

  test('a sheet placement wins over a wide viewport with a fine pointer', () => {
    placement.value = 'sheet'
    setViewport({ width: 1400, height: 1000 })

    expect(layout().layout_mode.value).toBe('phone')
  })

  test('a non-sheet placement is never phone, even on a narrow viewport', () => {
    setViewport({ width: 300, height: 1000 })

    expect(layout().layout_mode.value).toBe('tablet')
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

  test('follows the placement as it resolves to and from a sheet', () => {
    const { layout_mode } = layout()

    placement.value = 'sheet'
    expect(layout_mode.value).toBe('phone')

    placement.value = 'center'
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
    placement.value = 'sheet'

    expect(layout().window_px.value).toBe('2rem')
  })

  test('is "2rem" on desktop', () => {
    expect(layout().window_px.value).toBe('2rem')
  })

  test('switches from 4.5rem to 2rem when the placement becomes a sheet', () => {
    pointer.fine.value = false
    const { window_px } = layout()
    expect(window_px.value).toBe('4.5rem')

    placement.value = 'sheet'
    expect(window_px.value).toBe('2rem')
  })
})
