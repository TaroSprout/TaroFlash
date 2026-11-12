import { OVERLAY_LAYERS } from '@/layout-context/overlay-layers'

let mounted

export function removeOverlayLayers() {
  mounted?.remove()
  mounted = undefined
}

export function mountOverlayLayers() {
  removeOverlayLayers()

  const root = document.createElement('div')

  for (const layer of OVERLAY_LAYERS) {
    const slot = document.createElement('div')
    slot.dataset.overlayLayer = layer
    slot.dataset.testid = `overlay-layer-${layer}`
    root.appendChild(slot)
  }

  document.body.appendChild(root)
  mounted = root

  return removeOverlayLayers
}
