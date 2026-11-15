import { hasSameValues } from '@/utils/object'
import type { WidthLines } from '@/utils/width-lines'

export type LayoutMode = 'bottom-dock' | 'side-dock' | 'desktop'
export type DockLane = 'none' | 'app' | 'os'
export type CameraCorner = 'none' | 'top-left' | 'bottom-right'

export type LayoutAnswer = {
  layout_mode: LayoutMode
  dock_lane: DockLane
  has_top_status_bar: boolean
  camera_corner: CameraCorner
}

export type Insets = { top: number; right: number; bottom: number; left: number }

export type Measurement = {
  width: number
  insets: Insets
  viewport_height?: number
}

export const OS_DOCK_LANE_MIN_INSET = 84

export const TOP_STATUS_BAR_MIN_INSET = 82

export const CAMERA_STRIP_MIN_INSET = 84

function layoutMode({ width, insets }: Measurement, width_lines: WidthLines): LayoutMode {
  if (width >= width_lines.desktop) return 'desktop'

  if (insets.right >= OS_DOCK_LANE_MIN_INSET) return 'side-dock'

  const app_width = width - insets.left - insets.right

  return app_width < width_lines.side_dock ? 'bottom-dock' : 'side-dock'
}

function dockLane(layout_mode: LayoutMode, insets: Insets): DockLane {
  if (layout_mode !== 'side-dock') return 'none'

  return insets.right >= OS_DOCK_LANE_MIN_INSET ? 'os' : 'app'
}

function cameraCorner(insets: Insets): CameraCorner {
  return insets.left >= CAMERA_STRIP_MIN_INSET ? 'top-left' : 'none'
}

export function frameRule(measurement: Measurement, width_lines: WidthLines): LayoutAnswer {
  const layout_mode = layoutMode(measurement, width_lines)
  const { insets } = measurement

  return {
    layout_mode,
    dock_lane: dockLane(layout_mode, insets),
    has_top_status_bar: insets.top >= TOP_STATUS_BAR_MIN_INSET,
    camera_corner: cameraCorner(insets)
  }
}

const ANSWER_KEYS = ['layout_mode', 'dock_lane', 'has_top_status_bar', 'camera_corner'] as const

export function isSameAnswer(previous: LayoutAnswer | null, next: LayoutAnswer): boolean {
  if (!previous) return false

  return hasSameValues(previous, next, ANSWER_KEYS)
}
