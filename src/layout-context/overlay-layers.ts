export type OverlayLayer = 'dialogs' | 'popovers' | 'toasts' | 'notices'

export const OVERLAY_LAYERS: readonly OverlayLayer[] = Object.freeze([
  'dialogs',
  'popovers',
  'toasts',
  'notices'
])

export function overlayTarget(layer: OverlayLayer): string {
  return `[data-overlay-layer='${layer}']`
}
