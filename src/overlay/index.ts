export { useLayerContext } from './context'
export { default as OverlayHost } from './host.vue'
export { default as OverlayLayer } from './layer.vue'
export { installModals, openModal, preloadModal, preloadModals } from './modals'
export type {
  ModalEntry,
  ModalKey,
  ModalProps,
  ModalRegistry,
  ModalResult,
  ModalTable
} from './modals'
export { useOverlay } from './open'
export type { OpenOverlayResult } from './open'
export { useAnchoredFrame } from './placement/anchored'
export type { AnchoredLook } from './placement/anchored'
export { dialogCardPlacement, dialogCardSizeSpec } from './placement/dialog-card'
export { useViewportFits } from './placement/resolve'
export type {
  DialogCardPlacement,
  DialogCardSize,
  DialogCardSizeSpec
} from './placement/dialog-card'
export { useOverlayStore } from './stack'
export { DEFAULT_CLOSES_ON } from './types'
export type {
  DockedPlacement,
  DockedSide,
  Layer,
  LayerMotion,
  PlacementOption,
  ResolvedPlacement,
  SpacingPoint
} from './types'
