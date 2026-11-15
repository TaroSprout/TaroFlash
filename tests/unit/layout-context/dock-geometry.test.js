import { describe, test, expect } from 'vite-plus/test'
import { dockGeometry } from '@/layout-context/dock-geometry'

const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 }

function input(overrides = {}) {
  return {
    answer: {
      layout_mode: 'side-dock',
      dock_lane: 'os',
      has_top_status_bar: false,
      camera_corner: 'none'
    },
    insets: { ...NO_INSETS, right: 84 },
    viewport: { width: 951, height: 669 },
    status_chip: null,
    is_bottom_covered: false,
    ...overrides
  }
}

function bottomDockInput(overrides = {}) {
  return input({
    answer: {
      layout_mode: 'bottom-dock',
      dock_lane: 'none',
      has_top_status_bar: false,
      camera_corner: 'none'
    },
    insets: { ...NO_INSETS, bottom: 34 },
    viewport: { width: 390, height: 844 },
    ...overrides
  })
}

describe('dockGeometry — safe_bottom', () => {
  test('side-dock mode with a bottom inset reports safe_bottom 0', () => {
    const geometry = dockGeometry(input({ insets: { ...NO_INSETS, right: 84, bottom: 21 } }))

    expect(geometry.safe_bottom).toBe(0)
  })

  test('bottom-dock mode keeps the bottom inset', () => {
    expect(dockGeometry(bottomDockInput()).safe_bottom).toBe(34)
  })

  test('bottom-dock mode drops the inset while the bottom chrome covers it', () => {
    expect(dockGeometry(bottomDockInput({ is_bottom_covered: true })).safe_bottom).toBe(0)
  })

  test('the bottom-dock height grows with the kept inset', () => {
    const flat = dockGeometry(bottomDockInput({ insets: NO_INSETS }))
    const inset = dockGeometry(bottomDockInput())

    expect(inset.bottom_dock_height).toBeGreaterThan(flat.bottom_dock_height)
  })

  test('only bottom-dock mode reserves clearance for the dock', () => {
    expect(dockGeometry(bottomDockInput()).clearance).toBeGreaterThan(0)
    expect(dockGeometry(input()).clearance).toBe(0)
  })
})

describe('dockGeometry — status chip in side-dock mode', () => {
  test('a chip far from y 0 is ignored: default box top, axis at the lane centre', () => {
    const baseline = dockGeometry(input())

    const geometry = dockGeometry(
      input({ status_chip: { x: 777, y: 382, width: 174, height: 84 } })
    )

    expect(geometry.box_top).toBe(baseline.box_top)
    expect(geometry.box_bottom).toBe(0)
    expect(geometry.axis).toBe(951 - geometry.lane_centre - geometry.box_start)
    expect(geometry.axis).toBe(baseline.axis)
  })

  test('a chip at y near 0 overlapping the lane clears the box and sets the axis from axis_x', () => {
    const baseline = dockGeometry(input())
    const chip = { x: 777, y: 0, width: 174, height: 84, axis_x: 880 }

    const geometry = dockGeometry(input({ status_chip: chip }))

    expect(geometry.box_top).toBe(84)
    expect(geometry.box_top).toBeGreaterThan(baseline.box_top)
    expect(geometry.axis).toBe(880 - geometry.box_start)
  })

  test('a chip within the top-edge tolerance counts as at the top edge', () => {
    const geometry = dockGeometry(
      input({ status_chip: { x: 777, y: 2, width: 174, height: 84, axis_x: 880 } })
    )

    expect(geometry.axis).toBe(880 - geometry.box_start)
  })

  test('a chip just past the tolerance is ignored', () => {
    const baseline = dockGeometry(input())

    const geometry = dockGeometry(
      input({ status_chip: { x: 777, y: 3, width: 174, height: 84, axis_x: 880 } })
    )

    expect(geometry.axis).toBe(baseline.axis)
  })

  test('an axis falls back to the chip centre when the chip carries no axis_x', () => {
    const geometry = dockGeometry(input({ status_chip: { x: 777, y: 0, width: 174, height: 84 } }))

    expect(geometry.axis).toBe(777 + 174 / 2 - geometry.box_start)
  })

  test('a top-edge chip clear of the lane columns leaves the box untouched', () => {
    const baseline = dockGeometry(input())

    const geometry = dockGeometry(input({ status_chip: { x: 100, y: 0, width: 174, height: 84 } }))

    expect(geometry.box_top).toBe(baseline.box_top)
    expect(geometry.axis).toBe(baseline.axis)
  })

  test('a chip at the foot of the lane ends the box above it when there is more room above', () => {
    const geometry = dockGeometry(
      input({ status_chip: { x: 777, y: 0, width: 174, height: 669, axis_x: 880 } })
    )

    expect(geometry.box_bottom).toBe(669 - 0)
  })

  test('the app lane ignores the chip axis and centres on the app lane', () => {
    const geometry = dockGeometry(
      input({
        answer: {
          layout_mode: 'side-dock',
          dock_lane: 'app',
          has_top_status_bar: false,
          camera_corner: 'none'
        },
        insets: NO_INSETS,
        status_chip: { x: 777, y: 0, width: 174, height: 84, axis_x: 880 }
      })
    )

    expect(geometry.lane_width).toBe(107)
    expect(geometry.axis).toBe(951 - geometry.lane_centre - geometry.box_start)
  })
})

describe('dockGeometry — chip move', () => {
  test('uses the chip duration for move', () => {
    const geometry = dockGeometry(
      input({ status_chip: { x: 777, y: 382, width: 174, height: 84, duration: 0.25 } })
    )

    expect(geometry.move).toBe(0.25)
  })

  test('falls back to the default move without a chip or duration', () => {
    expect(dockGeometry(input()).move).toBe(0.5)
  })
})

describe('dockGeometry — lanes', () => {
  test('no dock lane has zero width and clearance', () => {
    const geometry = dockGeometry(bottomDockInput())

    expect(geometry.lane_width).toBe(0)
    expect(geometry.lane_clear).toBe(0)
    expect(geometry.lane_centre).toBe(0)
  })

  test('the os lane takes the right inset as its width', () => {
    const geometry = dockGeometry(input())

    expect(geometry.lane_width).toBe(84)
    expect(geometry.lane_clear).toBe(84)
    expect(geometry.lane_centre).toBe(42)
  })

  test('bottom-dock mode centres the axis between the side insets', () => {
    const geometry = dockGeometry(
      bottomDockInput({ insets: { top: 0, right: 10, bottom: 0, left: 30 } })
    )

    expect(geometry.axis).toBe((390 - 30 - 10) / 2)
  })
})
