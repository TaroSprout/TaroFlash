export { default as AppFrame } from './app-frame.vue'
export { focusContentArea } from './content-focus'
export {
  createLayoutContext,
  openPaintGate,
  openPaintGateAfterFirstRender,
  pickMeasurer,
  useDockGeometry,
  useDockLane,
  useLayoutContext,
  useSafeInsets,
  useViewport
} from './context'
export type { StatusChip } from './context'
export { dockPopoverClearance } from './dock-geometry'
export type { DockPopoverClearance, Viewport } from './dock-geometry'
export type { DockLane, LayoutMode } from './frame-rule'
export { default as LayoutFrame } from './frame.vue'
export { default as OverlayFrame } from './overlay-frame.vue'
export { PASSIVE_LAYER, overlayTarget } from './overlay-layers'
export { provideColumn, useColumnWidth } from './column-width'
export { measureColumn } from './measurers/column'
export { observeElementSize, readElementSize } from './measurers/element-size'
export type { ElementSize } from './measurers/element-size'
export { readInlineWidth } from './measurers/inline-width'
export { clearanceFrom, inSight, observeSight } from './measurers/sight'
export type { Clearance, Sighting, SightWatch } from './measurers/sight'
export { measureLaneKeyOffset } from './measurers/lane-key'
export type { LaneKeyOffset } from './measurers/lane-key'
export { localPoint } from './measurers/surface'
export type { SurfacePoint } from './measurers/surface'
export type { ColumnWidth } from './column-width'
