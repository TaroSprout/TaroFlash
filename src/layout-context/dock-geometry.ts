import type { Insets, LayoutAnswer } from './frame-rule'
import type { StatusChip } from './context'

export type Viewport = { width: number; height: number }

export type DockGeometryInput = {
  answer: LayoutAnswer
  insets: Insets
  viewport: Viewport
  status_chip: StatusChip | null
  is_bottom_covered: boolean
}

export type DockBox = {
  box_top: number
  box_bottom: number
  box_start: number
  box_end: number
}

export type DockGeometry = DockBox & {
  lane_width: number
  lane_clear: number
  lane_centre: number
  axis: number
  safe_bottom: number
  move: number
  bottom_dock_edge: number
  bottom_dock_pad: number
  bottom_dock_key_height: number
  bottom_dock_indicator_gap: number
  side_dock_pad: number
  popover_gap_above: number
  popover_gap_beside: number
  bottom_dock_height: number
  clearance: number
}

type Lane = { width: number; clear: number; centre: number }

type Placement = { box: DockBox; chip: StatusChip | null }

const HEADER_BASE_HEIGHT = 76
const APP_LANE_WIDTH = 107
const CHIP_MOVE_FALLBACK_S = 0.5
const BOTTOM_DOCK_EDGE = 4
const BOTTOM_DOCK_PAD = 10
const BOTTOM_DOCK_KEY_HEIGHT = 45
const BOTTOM_DOCK_INDICATOR_GAP = 6
const SIDE_DOCK_PAD = 8
const POPOVER_GAP_ABOVE = 8
const POPOVER_GAP_BESIDE = 4
const CHIP_TOP_EDGE_TOLERANCE = 2

const DOCK_METRICS = {
  bottom_dock_edge: BOTTOM_DOCK_EDGE,
  bottom_dock_pad: BOTTOM_DOCK_PAD,
  bottom_dock_key_height: BOTTOM_DOCK_KEY_HEIGHT,
  bottom_dock_indicator_gap: BOTTOM_DOCK_INDICATOR_GAP,
  side_dock_pad: SIDE_DOCK_PAD,
  popover_gap_above: POPOVER_GAP_ABOVE,
  popover_gap_beside: POPOVER_GAP_BESIDE
}

function chipMove(input: DockGeometryInput): number {
  return input.status_chip?.duration ?? CHIP_MOVE_FALLBACK_S
}

function dockLaneSize({ answer, insets }: DockGeometryInput): Lane {
  if (answer.dock_lane === 'app') {
    return {
      width: APP_LANE_WIDTH,
      clear: insets.right + APP_LANE_WIDTH,
      centre: insets.right + APP_LANE_WIDTH / 2
    }
  }

  if (answer.dock_lane === 'os') {
    return { width: insets.right, clear: insets.right, centre: insets.right / 2 }
  }

  return { width: 0, clear: 0, centre: 0 }
}

function overlapsLane(chip: StatusChip, box: DockBox, viewport: Viewport): boolean {
  const lane_top = box.box_top
  const lane_foot = viewport.height - box.box_bottom
  const lane_start = box.box_start
  const lane_end = viewport.width - box.box_end

  const crosses_rows = chip.y < lane_foot && chip.y + chip.height > lane_top
  const crosses_columns = chip.x < lane_end && chip.x + chip.width > lane_start

  return crosses_rows && crosses_columns
}

function clearOfChip(box: DockBox, chip: StatusChip | null, viewport: Viewport): DockBox {
  if (!chip) return box

  const chip_bottom = chip.y + chip.height
  const above = Math.max(0, chip.y - box.box_top)
  const below = Math.max(0, viewport.height - box.box_bottom - chip_bottom)

  if (above >= below) return { ...box, box_bottom: viewport.height - chip.y }

  return { ...box, box_top: chip_bottom }
}

function sideLaneBox({ insets, viewport }: DockGeometryInput, lane: Lane): DockBox {
  return {
    box_top: HEADER_BASE_HEIGHT + insets.top,
    box_bottom: 0,
    box_start: viewport.width - lane.clear,
    box_end: lane.clear - lane.width
  }
}

function isAtTopEdge(chip: StatusChip): boolean {
  return Math.abs(chip.y) <= CHIP_TOP_EDGE_TOLERANCE
}

function laneChip(
  { status_chip, viewport }: DockGeometryInput,
  lane_box: DockBox
): StatusChip | null {
  if (!status_chip || !isAtTopEdge(status_chip)) return null
  if (!overlapsLane(status_chip, lane_box, viewport)) return null

  return status_chip
}

function chipAxisX(chip: StatusChip): number {
  return chip.axis_x ?? chip.x + chip.width / 2
}

function bottomDockBox({ insets }: DockGeometryInput): DockBox {
  return { box_top: 0, box_bottom: 0, box_start: insets.left, box_end: insets.right }
}

function dockAxis(
  input: DockGeometryInput,
  box: DockBox,
  lane: Lane,
  chip: StatusChip | null
): number {
  const { answer, viewport } = input

  if (answer.layout_mode !== 'side-dock') {
    return (viewport.width - box.box_start - box.box_end) / 2
  }

  if (answer.dock_lane === 'os' && chip) return chipAxisX(chip) - box.box_start

  return viewport.width - lane.centre - box.box_start
}

function bottomDockHeight(safe_bottom: number): number {
  const foot = Math.max(BOTTOM_DOCK_PAD, safe_bottom - BOTTOM_DOCK_EDGE + BOTTOM_DOCK_INDICATOR_GAP)

  return BOTTOM_DOCK_PAD + BOTTOM_DOCK_KEY_HEIGHT + foot
}

function dockClearance({ answer, insets }: DockGeometryInput): number {
  if (answer.layout_mode !== 'bottom-dock') return 0

  return BOTTOM_DOCK_EDGE + bottomDockHeight(insets.bottom)
}

function dockPlacement(input: DockGeometryInput, lane: Lane): Placement {
  if (input.answer.layout_mode !== 'side-dock') return { box: bottomDockBox(input), chip: null }

  const lane_box = sideLaneBox(input, lane)
  const chip = laneChip(input, lane_box)
  const box = clearOfChip(lane_box, chip, input.viewport)

  return { box, chip }
}

function safeBottom(input: DockGeometryInput, box: DockBox): number {
  if (input.answer.layout_mode === 'side-dock') return 0
  if (box.box_bottom !== 0 || input.is_bottom_covered) return 0

  return input.insets.bottom
}

export function dockGeometry(input: DockGeometryInput): DockGeometry {
  const lane = dockLaneSize(input)
  const { box, chip } = dockPlacement(input, lane)
  const safe_bottom = safeBottom(input, box)

  return {
    ...box,
    lane_width: lane.width,
    lane_clear: lane.clear,
    lane_centre: lane.centre,
    axis: dockAxis(input, box, lane, chip),
    safe_bottom,
    move: chipMove(input),
    ...DOCK_METRICS,
    bottom_dock_height: bottomDockHeight(safe_bottom),
    clearance: dockClearance(input)
  }
}
