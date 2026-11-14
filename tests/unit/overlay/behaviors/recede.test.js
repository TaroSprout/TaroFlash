import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { nextTick } from 'vue'
import { mountComposable } from '@tests/helpers/mount-composable'
import { setActivePinia, createPinia } from 'pinia'

const { mockRecede, mockRestore } = vi.hoisted(() => ({
  mockRecede: vi.fn(),
  mockRestore: vi.fn()
}))

vi.mock('@/utils/animations/modal', () => ({
  recedeModal: mockRecede,
  restoreModal: mockRestore
}))

import { isReceded, useOverlayRecede } from '@/overlay/behaviors/recede'
import { useOverlayStore } from '@/overlay/stack'
import { registerLayer, registerModal } from '@tests/fixtures/overlay'

function makeEl() {
  const el = document.createElement('div')
  document.body.appendChild(el)
  return el
}

let app

beforeEach(() => {
  setActivePinia(createPinia())
  mockRecede.mockClear()
  mockRestore.mockClear()
})

afterEach(async () => {
  useOverlayStore().closeAll()
  await nextTick()
  app?.unmount()
  app = undefined
})

describe('useOverlayRecede', () => {
  test('a lone modal is never receded', async () => {
    app = mountComposable(useOverlayRecede)

    registerModal(useOverlayStore(), { id: 'a', surface: makeEl })
    await nextTick()

    expect(isReceded('a')).toBe(false)
    expect(mockRecede).not.toHaveBeenCalled()
  })

  test('adding a second modal recedes the one below it', async () => {
    const store = useOverlayStore()
    app = mountComposable(useOverlayRecede)
    registerModal(store, { id: 'a', surface: makeEl })
    await nextTick()

    registerModal(store, { id: 'b', surface: makeEl })
    await nextTick()

    expect(isReceded('a')).toBe(true)
    expect(isReceded('b')).toBe(false)
    expect(mockRecede).toHaveBeenCalledTimes(1)
  })

  test('removing the top modal restores the one that becomes top again', async () => {
    const store = useOverlayStore()
    app = mountComposable(useOverlayRecede)
    registerModal(store, { id: 'a', surface: makeEl })
    await nextTick()
    registerModal(store, { id: 'b', surface: makeEl })
    await nextTick()

    store.remove('b')
    await nextTick()

    expect(isReceded('a')).toBe(false)
    expect(mockRestore).toHaveBeenCalledTimes(1)
  })

  test('a light layer above a lone modal recedes nothing', async () => {
    const store = useOverlayStore()
    app = mountComposable(useOverlayRecede)

    registerModal(store, { id: 'a', surface: makeEl })
    registerLayer(store, { id: 'pop', surface: makeEl })
    await nextTick()

    expect(isReceded('a')).toBe(false)
    expect(isReceded('pop')).toBe(false)
  })

  test('a light layer is never receded even under a newer modal', async () => {
    const store = useOverlayStore()
    app = mountComposable(useOverlayRecede)
    registerLayer(store, { id: 'pop', surface: makeEl })
    registerModal(store, { id: 'a', surface: makeEl })
    await nextTick()
    registerModal(store, { id: 'b', surface: makeEl })
    await nextTick()

    expect(isReceded('pop')).toBe(false)
    expect(isReceded('a')).toBe(true)
  })

  test('several modals added in one tick recede all but the top', async () => {
    const store = useOverlayStore()
    app = mountComposable(useOverlayRecede)

    registerModal(store, { id: 'a', surface: makeEl })
    registerModal(store, { id: 'b', surface: makeEl })
    registerModal(store, { id: 'c', surface: makeEl })
    await nextTick()

    expect(isReceded('a')).toBe(true)
    expect(isReceded('b')).toBe(true)
    expect(isReceded('c')).toBe(false)
  })

  test('a receded modal that closes is forgotten', async () => {
    const store = useOverlayStore()
    app = mountComposable(useOverlayRecede)
    registerModal(store, { id: 'a', surface: makeEl })
    registerModal(store, { id: 'b', surface: makeEl })
    await nextTick()

    store.remove('a')
    await nextTick()

    expect(isReceded('a')).toBe(false)
  })

  test('a receded modal reads the downgrade marker from its surface', async () => {
    const store = useOverlayStore()
    app = mountComposable(useOverlayRecede)
    const surface = makeEl()
    surface.style.setProperty('--overlay-downgraded', '1')
    registerModal(store, { id: 'a', surface: () => surface })
    registerModal(store, { id: 'b', surface: makeEl })
    await nextTick()

    expect(mockRecede).toHaveBeenCalledWith(surface, true)
  })
})
