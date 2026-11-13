export type OverlayLayer = 'stack' | 'toasts'

export const OVERLAY_LAYERS: readonly OverlayLayer[] = Object.freeze(['stack', 'toasts'])

export const PASSIVE_LAYER: OverlayLayer = 'toasts'

export function overlayTarget(layer: OverlayLayer): string {
  return `[data-overlay-layer='${layer}']`
}
