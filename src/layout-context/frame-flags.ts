import type { DockLane, LayoutAnswer, LayoutMode } from './frame-rule'

export type FrameFlags = {
  'data-layout-mode'?: LayoutMode
  'data-dock-lane'?: DockLane
  'data-top-status-bar'?: 'true'
  'data-camera-corner'?: 'top-left' | 'bottom-right'
}

export function frameFlags(answer: LayoutAnswer | null): FrameFlags {
  if (!answer) return {}

  return {
    'data-layout-mode': answer.layout_mode,
    'data-dock-lane': answer.dock_lane,
    'data-top-status-bar': answer.has_top_status_bar ? 'true' : undefined,
    'data-camera-corner': answer.camera_corner === 'none' ? undefined : answer.camera_corner
  }
}
