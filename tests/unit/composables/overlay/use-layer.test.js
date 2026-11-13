import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { createApp, ref } from 'vue'
import { setActivePinia, createPinia } from 'pinia'
import { useLayer } from '@/composables/overlay/use-layer'
import { useOverlayStore } from '@/stores/overlay-stack'

let app

function mountLayer(overrides = {}) {
  const surface = ref(null)
  const opener = document.createElement('button')
  const options = {
    surface,
    opener: () => opener,
    closes_on: ['outside', 'esc', 'close'],
    ...overrides
  }
  let layer
  app = createApp({
    setup() {
      layer = useLayer(options)
      return () => null
    }
  })
  app.mount(document.createElement('div'))
  return { layer, options, surface, opener }
}

beforeEach(() => {
  setActivePinia(createPinia())
})

afterEach(() => {
  app?.unmount()
  app = undefined
})

describe('useLayer', () => {
  test('open registers a light layer on the store with the listed close reasons', () => {
    const store = useOverlayStore()
    const { layer, opener } = mountLayer()

    layer.open()

    expect(layer.is_open.value).toBe(true)
    expect(store.layers).toHaveLength(1)
    expect(store.layers[0].kind).toBe('light')
    expect([...store.layers[0].closes_on].sort((a, b) => a.localeCompare(b))).toEqual([
      'close',
      'esc',
      'outside'
    ])
    expect(store.layers[0].opener()).toBe(opener)
    expect(store.entries).toHaveLength(0)
  })

  test('the registered surface follows the surface ref and is undefined while it is null', () => {
    const store = useOverlayStore()
    const { layer, surface } = mountLayer()
    layer.open()

    expect(store.layers[0].surface()).toBeUndefined()

    const el = document.createElement('div')
    surface.value = el

    expect(store.layers[0].surface()).toBe(el)
  })

  test('opening twice registers a single layer', () => {
    const store = useOverlayStore()
    const { layer } = mountLayer()

    layer.open()
    layer.open()

    expect(store.layers).toHaveLength(1)
  })

  test('close with no argument closes for the reason close', async () => {
    const store = useOverlayStore()
    const onClose = vi.fn()
    const { layer } = mountLayer({ onClose })
    layer.open()

    layer.close()
    await Promise.resolve()

    expect(layer.is_open.value).toBe(false)
    expect(store.layers).toHaveLength(0)
    expect(onClose).toHaveBeenCalledWith('close')
  })

  test('close with a reason hands that reason to onClose', async () => {
    const onClose = vi.fn()
    const { layer } = mountLayer({ onClose, closes_on: ['pick'] })
    layer.open()

    layer.close('pick')
    await Promise.resolve()

    expect(onClose).toHaveBeenCalledWith('pick')
  })

  test('close is a no-op while closed', () => {
    const onClose = vi.fn()
    const { layer } = mountLayer({ onClose })

    layer.close()

    expect(onClose).not.toHaveBeenCalled()
  })

  test('a close reason the layer does not list leaves it open', async () => {
    const onClose = vi.fn()
    const { layer } = mountLayer({ onClose, closes_on: ['esc'] })
    layer.open()

    layer.close('outside')
    await Promise.resolve()

    expect(layer.is_open.value).toBe(true)
    expect(onClose).not.toHaveBeenCalled()
  })

  test('a store-side close such as displacement flips is_open and reports displaced', async () => {
    const store = useOverlayStore()
    const onClose = vi.fn()
    const { layer } = mountLayer({ onClose })
    layer.open()

    store.push({
      id: 'modal',
      kind: 'modal',
      surface: () => undefined,
      closes_on: new Set(['close']),
      component: {},
      props: {},
      presentation: 'dialog',
      settle: () => {},
      markEntered: () => {}
    })
    await Promise.resolve()
    await Promise.resolve()

    expect(layer.is_open.value).toBe(false)
    expect(onClose).toHaveBeenCalledWith('displaced')
  })

  test('the veto receives the reason and a false answer keeps the layer open', async () => {
    const veto = vi.fn(() => Promise.resolve(false))
    const { layer } = mountLayer({ veto })
    layer.open()

    layer.close('esc')
    await Promise.resolve()
    await Promise.resolve()

    expect(veto).toHaveBeenCalledWith('esc')
    expect(layer.is_open.value).toBe(true)
  })

  test('the layer can reopen after closing', async () => {
    const store = useOverlayStore()
    const { layer } = mountLayer()
    layer.open()
    layer.close()
    await Promise.resolve()

    layer.open()

    expect(layer.is_open.value).toBe(true)
    expect(store.layers).toHaveLength(1)
  })

  test('unmounting while open runs onClose with close and skips the veto', () => {
    const store = useOverlayStore()
    const onClose = vi.fn()
    const veto = vi.fn(() => false)
    const { layer } = mountLayer({ onClose, veto })
    layer.open()

    app.unmount()
    app = undefined

    expect(veto).not.toHaveBeenCalled()
    expect(onClose).toHaveBeenCalledWith('close')
    expect(store.layers).toHaveLength(0)
  })

  test('unmounting while closed does not call onClose', () => {
    const onClose = vi.fn()
    mountLayer({ onClose })

    app.unmount()
    app = undefined

    expect(onClose).not.toHaveBeenCalled()
  })

  test('the handle exposes only is_open, open and close', () => {
    const { layer } = mountLayer()

    expect(Object.keys(layer).sort((a, b) => a.localeCompare(b))).toEqual([
      'close',
      'is_open',
      'open'
    ])
  })
})
