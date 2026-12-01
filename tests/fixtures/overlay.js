import { ref } from 'vue'
import { vi } from 'vite-plus/test'
import { LAYER_CONTEXT_KEY } from '@/overlay/context'

export function makeOverlayContext(overrides = {}) {
  return {
    placement: ref('center'),
    placement_option: ref('center'),
    close: vi.fn(),
    dismiss: vi.fn(),
    onCloseRequest: vi.fn(),
    entered: Promise.resolve(),
    ...overrides
  }
}

export function makeLayerInit(id, overrides = {}) {
  return {
    id,
    weight: 'light',
    placement: 'center',
    closes_on: new Set(['outside', 'esc', 'close']),
    ...overrides
  }
}

export function makeModalInit(id, overrides = {}) {
  return {
    id,
    weight: 'modal',
    placement: 'center',
    closes_on: new Set(['esc', 'outside', 'close']),
    mount: { component: {}, props: {}, settle: vi.fn() },
    ...overrides
  }
}

export const OVERLAY_CONTEXT_KEY = LAYER_CONTEXT_KEY

export function registerLayer(store, init) {
  const { surface, ...rest } = init
  const layer = store.add({ ...makeLayerInit(init.id), ...rest })

  if (surface) store.setSurface(layer.id, surface())

  return layer
}

export function registerModal(store, init) {
  const { surface, ...rest } = init
  const layer = store.add({ ...makeModalInit(init.id), ...rest })

  if (surface) store.setSurface(layer.id, surface())

  return layer
}
