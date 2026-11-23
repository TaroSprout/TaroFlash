import { describe, test, expect } from 'vite-plus/test'
import { dockGeometry, dockPopoverClearance } from '@/layout-context/dock-geometry'
import { overridable } from '@tests/helpers/overridable'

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
    duration: 0,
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

    expect(flat.bottom_dock_height).toBe(65)
    expect(inset.bottom_dock_height).toBe(91)
  })

  test('only bottom-dock mode reserves clearance for the dock', () => {
    expect(dockGeometry(bottomDockInput()).clearance).toBe(95)
    expect(dockGeometry(input()).clearance).toBe(0)
  })
})

const LANE_X = 951 - 84
const LANE_W = 84

const laneChip = overridable({ x: LANE_X, y: 0, width: LANE_W, height: 84 })

describe('dockGeometry — status chip in side-dock mode', () => {
  test('a chip at the top of the lane clears the box below it', () => {
    const baseline = dockGeometry(input())

    const geometry = dockGeometry(input({ status_chip: laneChip() }))

    expect(geometry.box_top).toBe(84)
    expect(geometry.box_top).toBeGreaterThan(baseline.box_top)
    expect(geometry.box_bottom).toBe(0)
  })

  test('a chip partway down with the longer stretch above ends the box above it', () => {
    const geometry = dockGeometry(input({ status_chip: laneChip({ y: 382 }) }))

    expect(geometry.box_bottom).toBe(669 - 382)
    expect(geometry.box_top).toBe(dockGeometry(input()).box_top)
  })

  test('a chip partway down with the longer stretch below starts the box under it', () => {
    const geometry = dockGeometry(input({ status_chip: laneChip({ y: 150 }) }))

    expect(geometry.box_top).toBe(150 + 84)
    expect(geometry.box_bottom).toBe(0)
  })

  test('a chip with equal stretches above and below sends the box to the upper piece', () => {
    const geometry = dockGeometry(input({ status_chip: laneChip({ y: 330, height: 85 }) }))

    expect(geometry.box_bottom).toBe(669 - 330)
    expect(geometry.box_top).toBe(dockGeometry(input()).box_top)
  })

  test('a chip at the foot of the lane ends the box above it', () => {
    const geometry = dockGeometry(input({ status_chip: laneChip({ y: 669 - 84 }) }))

    expect(geometry.box_bottom).toBe(84)
    expect(geometry.box_top).toBe(dockGeometry(input()).box_top)
  })

  test('the turned closed Duo bottom-right camera chip ends the box above it', () => {
    const geometry = dockGeometry(input({ status_chip: laneChip({ y: 669 - 174, height: 174 }) }))

    expect(geometry.box_bottom).toBe(174)
    expect(geometry.box_top).toBe(dockGeometry(input()).box_top)
  })

  test('the stale rotated chip outside the lane column is rejected', () => {
    const baseline = dockGeometry(input())

    const geometry = dockGeometry(
      input({ status_chip: { x: 777, y: 382, width: 174, height: 84, axis_x: 864 } })
    )

    expect(geometry.box_top).toBe(baseline.box_top)
    expect(geometry.box_bottom).toBe(0)
    expect(geometry.axis).toBe(baseline.axis)
  })

  test('a chip 2pt left of the lane column still counts', () => {
    const geometry = dockGeometry(input({ status_chip: laneChip({ x: LANE_X - 2 }) }))

    expect(geometry.box_top).toBe(84)
  })

  test('a chip more than 2pt left of the lane column is rejected', () => {
    const geometry = dockGeometry(input({ status_chip: laneChip({ x: LANE_X - 3 }) }))

    expect(geometry.box_top).toBe(dockGeometry(input()).box_top)
  })

  test('a chip ending 2pt past the viewport edge still counts', () => {
    const geometry = dockGeometry(input({ status_chip: laneChip({ x: 951 + 2 - LANE_W }) }))

    expect(geometry.box_top).toBe(84)
  })

  test('a chip ending more than 2pt past the viewport edge is rejected', () => {
    const geometry = dockGeometry(input({ status_chip: laneChip({ x: 951 + 3 - LANE_W }) }))

    expect(geometry.box_top).toBe(dockGeometry(input()).box_top)
  })

  test('a chip that ends at the header edge does not overlap the lane and is rejected', () => {
    const baseline = dockGeometry(input())
    const geometry = dockGeometry(input({ status_chip: laneChip({ height: baseline.box_top }) }))

    expect(geometry.box_top).toBe(baseline.box_top)
  })

  test('a chip that reaches one point into the lane counts', () => {
    const baseline = dockGeometry(input())
    const geometry = dockGeometry(
      input({ status_chip: laneChip({ height: baseline.box_top + 1 }) })
    )

    expect(geometry.box_top).toBe(baseline.box_top + 1)
  })

  test('in the os lane the axis follows axis_x, not the chip or lane centre', () => {
    const baseline = dockGeometry(input())
    const geometry = dockGeometry(
      input({ status_chip: laneChip({ x: 880, width: 40, axis_x: 890 }) })
    )

    expect(baseline.axis).toBe(42)
    expect(geometry.axis).toBe(890 - geometry.box_start)
    expect(geometry.axis).toBe(23)
  })

  test('in the os lane a chip without axis_x centres the axis on the chip, not the lane', () => {
    const baseline = dockGeometry(input())
    const geometry = dockGeometry(input({ status_chip: laneChip({ x: 880, width: 40 }) }))

    expect(baseline.axis).toBe(42)
    expect(geometry.axis).toBe(880 + 40 / 2 - geometry.box_start)
    expect(geometry.axis).toBe(33)
  })

  test('in the app lane the axis stays at the lane centre, whatever the chip centre or axis_x', () => {
    const geometry = dockGeometry(
      input({
        answer: {
          layout_mode: 'side-dock',
          dock_lane: 'app',
          has_top_status_bar: false,
          camera_corner: 'none'
        },
        insets: NO_INSETS,
        status_chip: { x: 860, y: 0, width: 40, height: 84, axis_x: 870 }
      })
    )

    expect(geometry.lane_width).toBe(107)
    expect(geometry.box_top).toBe(84)
    expect(geometry.axis).toBe(951 - geometry.lane_centre - geometry.box_start)
    expect(geometry.axis).toBe(53.5)
  })
})

describe('dockGeometry — chip move', () => {
  test('uses a positive duration for move', () => {
    const geometry = dockGeometry(
      input({ status_chip: { x: 777, y: 382, width: 174, height: 84 }, duration: 0.25 })
    )

    expect(geometry.move).toBe(0.25)
  })

  test('falls back to 0.5s for a zero duration', () => {
    expect(dockGeometry(input({ duration: 0 })).move).toBe(0.5)
  })

  test('falls back to 0.5s for a negative duration', () => {
    expect(dockGeometry(input({ duration: -1 })).move).toBe(0.5)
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

describe('dockPopoverClearance', () => {
  test('beside is the side-dock pad plus the beside gap', () => {
    const geometry = dockGeometry(input())

    expect(dockPopoverClearance(geometry).beside).toBe(
      geometry.side_dock_pad + geometry.popover_gap_beside
    )
  })

  test('above is the bottom-dock edge, height and above gap', () => {
    const geometry = dockGeometry(bottomDockInput())

    expect(dockPopoverClearance(geometry).above).toBe(
      geometry.bottom_dock_edge + geometry.bottom_dock_height + geometry.popover_gap_above
    )
  })

  test('reads its figures from the geometry it is handed', () => {
    const geometry = {
      side_dock_pad: 3,
      popover_gap_beside: 5,
      bottom_dock_edge: 7,
      bottom_dock_height: 11,
      popover_gap_above: 13
    }

    expect(dockPopoverClearance(geometry)).toEqual({ beside: 8, above: 31 })
  })
})
