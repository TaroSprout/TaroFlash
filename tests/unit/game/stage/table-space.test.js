import { describe, test, expect, vi } from 'vite-plus/test'
import { shallowRef } from 'vue'

const layout = vi.hoisted(() => ({}))

vi.mock('@/layout-context', () => ({
  useViewport: () => layout.viewport,
  useSafeInsets: () => layout.insets,
  useDockLane: () => layout.dock_lane,
  useLayoutContext: () => ({ answer: layout.answer })
}))

import { useTableSpace } from '@/game/stage/table-space'

function spaceFor({
  viewport,
  top = 0,
  right = 0,
  dock_lane = 'none',
  has_top_status_bar = false
}) {
  layout.viewport = shallowRef(viewport)
  layout.insets = shallowRef({ top, right, bottom: 0, left: 0 })
  layout.dock_lane = shallowRef(dock_lane)
  layout.answer = shallowRef({ has_top_status_bar })

  return useTableSpace().value
}

describe('useTableSpace', () => {
  test('is empty until the screen has been measured', () => {
    expect(spaceFor({ viewport: null })).toBeNull()
  })

  test('takes the sidebar from the measured inset when iOS holds the lane', () => {
    const viewport = { width: 466, height: 678 }

    expect(spaceFor({ viewport, right: 84, dock_lane: 'os' })).toMatchObject({
      ...viewport,
      sidebar: 84
    })
  })

  test.each(['none', 'app'])('has no sidebar when the lane is %s', (dock_lane) => {
    const viewport = { width: 1440, height: 900 }

    expect(spaceFor({ viewport, right: 20, dock_lane })).toMatchObject({ ...viewport, sidebar: 0 })
  })

  test('reaches down to the camera cutout, just above the measured inset', () => {
    const viewport = { width: 390, height: 844 }

    expect(spaceFor({ viewport, top: 59 }).cutout).toBe(48)
  })

  test.each([
    ['the screen has no top inset', { top: 0 }],
    ['the inset is only a small status bar', { top: 24 }],
    ['a sidebar holds the camera', { top: 59, right: 84, dock_lane: 'os' }],
    ['the open Duo is upright with its status bar', { top: 82, has_top_status_bar: true }]
  ])('has no cutout when %s', (_, screen) => {
    const viewport = { width: 669, height: 951 }

    expect(spaceFor({ viewport, ...screen }).cutout).toBe(0)
  })
})
