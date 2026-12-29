import { describe, test, expect, vi } from 'vite-plus/test'
import { shallowRef } from 'vue'

const layout = vi.hoisted(() => ({}))

vi.mock('@/layout-context', () => ({
  useViewport: () => layout.viewport,
  useSafeInsets: () => layout.insets,
  useDockLane: () => layout.dock_lane
}))

import { useTableSpace } from '@/game/stage/table-space'

function spaceFor({ viewport, right = 0, dock_lane = 'none' }) {
  layout.viewport = shallowRef(viewport)
  layout.insets = shallowRef({ top: 0, right, bottom: 0, left: 0 })
  layout.dock_lane = shallowRef(dock_lane)

  return useTableSpace().value
}

describe('useTableSpace', () => {
  test('is empty until the screen has been measured', () => {
    expect(spaceFor({ viewport: null })).toBeNull()
  })

  test('takes the sidebar from the measured inset when iOS holds the lane', () => {
    const viewport = { width: 466, height: 678 }

    expect(spaceFor({ viewport, right: 84, dock_lane: 'os' })).toEqual({ ...viewport, sidebar: 84 })
  })

  test.each(['none', 'app'])('has no sidebar when the lane is %s', (dock_lane) => {
    const viewport = { width: 1440, height: 900 }

    expect(spaceFor({ viewport, right: 20, dock_lane })).toEqual({ ...viewport, sidebar: 0 })
  })
})
