import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { createApp, nextTick, ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import { useControlledLayer } from '@/composables/overlay/use-controlled-layer'
import { useOverlayStore } from '@/stores/overlay-stack'

let app
let pinia

function mountControlled({ open_initial = true, with_reopens_on = false } = {}) {
  const open = ref(open_initial)
  const reopens_on = ref(0)
  const onClose = vi.fn()
  let layer
  app = createApp({
    setup() {
      layer = useControlledLayer({
        open,
        reopens_on: with_reopens_on ? reopens_on : undefined,
        surface: ref(null),
        opener: () => undefined,
        closes_on: ['outside', 'esc', 'close'],
        onClose
      })
      return () => null
    }
  })
  app.use(pinia)
  app.mount(document.createElement('div'))
  return { layer, open, reopens_on, onClose }
}

beforeEach(() => {
  pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false })
})

afterEach(() => {
  app?.unmount()
  app = undefined
})

describe('useControlledLayer', () => {
  test('registers a layer while open is true and none while it is false', async () => {
    const store = useOverlayStore()
    const { open } = mountControlled({ open_initial: false })
    expect(store.layers).toHaveLength(0)

    open.value = true
    await nextTick()
    expect(store.layers).toHaveLength(1)

    open.value = false
    await nextTick()
    expect(store.layers).toHaveLength(0)
  })

  test('a stack close while open is true calls onClose with the reason', async () => {
    const store = useOverlayStore()
    const { onClose } = mountControlled()

    await store.layers[0].requestClose('esc')
    await flushPromises()

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledWith('esc')
  })

  test('a stack close while open stays true does not re-register the layer', async () => {
    const store = useOverlayStore()
    mountControlled()

    await store.layers[0].requestClose('esc')
    await flushPromises()

    expect(store.layers).toHaveLength(0)
  })

  test('open going false to true after a stack close re-registers the layer', async () => {
    const store = useOverlayStore()
    const { open, onClose } = mountControlled()
    await store.layers[0].requestClose('esc')
    await flushPromises()

    open.value = false
    await nextTick()
    open.value = true
    await nextTick()

    expect(store.layers).toHaveLength(1)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  test('dropping the layer by setting open to false does not call onClose', async () => {
    const { open, onClose } = mountControlled()

    open.value = false
    await flushPromises()

    expect(onClose).not.toHaveBeenCalled()
  })

  test('open going false then true in one tick keeps one layer and does not call onClose', async () => {
    const store = useOverlayStore()
    const { open, onClose } = mountControlled()

    open.value = false
    open.value = true
    await flushPromises()

    expect(store.layers).toHaveLength(1)
    expect(onClose).not.toHaveBeenCalled()
  })

  test('a reopens_on change while open drops and re-registers the layer without calling onClose', async () => {
    const store = useOverlayStore()
    const { reopens_on, onClose } = mountControlled({ with_reopens_on: true })
    const first_id = store.layers[0].id

    reopens_on.value = 1
    await flushPromises()

    expect(store.layers).toHaveLength(1)
    expect(store.layers[0].id).not.toBe(first_id)
    expect(onClose).not.toHaveBeenCalled()
  })

  test('a reopens_on change while closed registers nothing', async () => {
    const store = useOverlayStore()
    const { reopens_on } = mountControlled({ open_initial: false, with_reopens_on: true })

    reopens_on.value = 1
    await flushPromises()

    expect(store.layers).toHaveLength(0)
  })

  test('close routes through the stack and calls onClose with the reason', async () => {
    const store = useOverlayStore()
    const { layer, onClose } = mountControlled()

    layer.close('close')
    await flushPromises()

    expect(store.layers).toHaveLength(0)
    expect(onClose).toHaveBeenCalledWith('close')
  })

  test('unmounting while open removes the layer', () => {
    const store = useOverlayStore()
    mountControlled()

    app.unmount()
    app = undefined

    expect(store.layers).toHaveLength(0)
  })
})
