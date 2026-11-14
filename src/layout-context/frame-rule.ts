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
}

function layoutMode({ width, insets }: Measurement, width_lines: WidthLines): LayoutMode {
  if (width >= width_lines.desktop) return 'desktop'

  const app_width = width - insets.left - insets.right

  return app_width < width_lines.side_dock ? 'bottom-dock' : 'side-dock'
}

export function frameRule(measurement: Measurement, width_lines: WidthLines): LayoutAnswer {
  const layout_mode = layoutMode(measurement, width_lines)

  return {
    layout_mode,
    dock_lane: layout_mode === 'side-dock' ? 'app' : 'none',
    has_top_status_bar: false,
    camera_corner: 'none'
  }
}

const ANSWER_KEYS = ['layout_mode', 'dock_lane', 'has_top_status_bar', 'camera_corner'] as const

export function isSameAnswer(previous: LayoutAnswer | null, next: LayoutAnswer): boolean {
  if (!previous) return false

  return hasSameValues(previous, next, ANSWER_KEYS)
}
