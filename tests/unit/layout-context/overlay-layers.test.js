import { describe, test, expect, afterEach } from 'vite-plus/test'
import { OVERLAY_LAYERS, overlayTarget } from '@/layout-context/overlay-layers'

describe('OVERLAY_LAYERS', () => {
  test('lists the layers in paint order', () => {
    expect(OVERLAY_LAYERS).toEqual(['dialogs', 'popovers', 'toasts', 'notices'])
  })

  test('is frozen', () => {
    expect(Object.isFrozen(OVERLAY_LAYERS)).toBe(true)
  })
})

let slot

afterEach(() => {
  slot?.remove()
  slot = undefined
})

describe('overlayTarget', () => {
  test.each(['dialogs', 'popovers', 'toasts', 'notices'])(
    'returns the data attribute selector for %s',
    (layer) => {
      expect(overlayTarget(layer)).toBe(`[data-overlay-layer='${layer}']`)
    }
  )

  test('the selector resolves to the matching element', () => {
    slot = document.createElement('div')
    slot.dataset.overlayLayer = 'toasts'
    document.body.appendChild(slot)

    expect(document.querySelector(overlayTarget('toasts'))).toBe(slot)
    expect(document.querySelector(overlayTarget('dialogs'))).toBeNull()
  })
})
