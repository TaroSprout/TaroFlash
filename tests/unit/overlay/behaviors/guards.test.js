import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { nextTick } from 'vue'
import { mountComposable } from '@tests/helpers/mount-composable'
import { setActivePinia, createPinia } from 'pinia'

const { mockLock, mockUnlock, mockRegister, mockClearScope, mockDispose, containers } = vi.hoisted(
  () => ({
    mockLock: vi.fn(),
    mockUnlock: vi.fn(),
    mockRegister: vi.fn(),
    mockClearScope: vi.fn(),
    mockDispose: vi.fn(),
    containers: []
  })
)

vi.mock('@/composables/ui/scroll-lock', () => ({
  useScrollLock: (container) => {
    containers.push(container)
    return { lock: mockLock, unlock: mockUnlock }
  }
}))

vi.mock('@/composables/shortcuts', () => ({
  useShortcuts: () => ({
    register: mockRegister,
    clearScope: mockClearScope,
    dispose: mockDispose
  })
}))

import { useOverlayGuards } from '@/overlay/behaviors/guards'
import { useOverlayStore } from '@/overlay/stack'
import { registerLayer, registerModal } from '@tests/fixtures/overlay'

let app

beforeEach(() => {
  setActivePinia(createPinia())
  containers.length = 0
  for (const mock of [mockLock, mockUnlock, mockRegister, mockClearScope, mockDispose]) {
    mock.mockClear()
  }
})

afterEach(() => {
  app?.unmount()
  app = undefined
})

describe('useOverlayGuards', () => {
  test('a modal layer locks scroll and arms esc', async () => {
    app = mountComposable(useOverlayGuards)

    registerModal(useOverlayStore(), { id: 'a' })
    await nextTick()

    expect(mockLock).toHaveBeenCalled()
    expect(mockRegister).toHaveBeenCalledTimes(1)
    expect(mockRegister).toHaveBeenCalledWith({ combo: 'esc', handler: expect.any(Function) })
  })

  test('esc asks only the top layer to close, with reason esc', async () => {
    const store = useOverlayStore()
    app = mountComposable(useOverlayGuards)
    const onCloseModal = vi.fn()
    const onClosePop = vi.fn()

    registerModal(store, { id: 'modal', onClose: onCloseModal })
    registerLayer(store, { id: 'pop', onClose: onClosePop })
    await nextTick()
    mockRegister.mock.calls[0][0].handler()
    await nextTick()

    expect(onClosePop).toHaveBeenCalledWith('esc')
    expect(onCloseModal).not.toHaveBeenCalled()
  })

  test('esc is armed once however many layers stack', async () => {
    const store = useOverlayStore()
    app = mountComposable(useOverlayGuards)

    registerModal(store, { id: 'a' })
    registerLayer(store, { id: 'b' })
    await nextTick()

    expect(mockRegister).toHaveBeenCalledTimes(1)
  })

  test('a light layer alone does not lock page scroll', async () => {
    app = mountComposable(useOverlayGuards)

    registerLayer(useOverlayStore(), { id: 'pop' })
    await nextTick()

    expect(mockLock).not.toHaveBeenCalled()
    expect(mockRegister).toHaveBeenCalledTimes(1)
  })

  test('closing the last layer unlocks scroll and disarms esc', async () => {
    const store = useOverlayStore()
    app = mountComposable(useOverlayGuards)
    registerModal(store, { id: 'a' })
    await nextTick()
    mockUnlock.mockClear()
    mockClearScope.mockClear()

    store.remove('a')
    await nextTick()

    expect(mockUnlock).toHaveBeenCalled()
    expect(mockClearScope).toHaveBeenCalledTimes(1)
  })

  test('esc re-arms after the stack emptied and refilled', async () => {
    const store = useOverlayStore()
    app = mountComposable(useOverlayGuards)
    registerLayer(store, { id: 'a' })
    await nextTick()
    store.remove('a')
    await nextTick()

    registerLayer(store, { id: 'b' })
    await nextTick()

    expect(mockRegister).toHaveBeenCalledTimes(2)
  })

  test('scroll stays live inside the top modal surface', async () => {
    const store = useOverlayStore()
    app = mountComposable(useOverlayGuards)
    const surface = document.createElement('div')

    registerModal(store, { id: 'modal', surface: () => surface })
    registerLayer(store, { id: 'pop' })
    await nextTick()

    expect(containers[0]()).toBe(surface)
  })

  test('unmounting disposes the shortcut scope', () => {
    app = mountComposable(useOverlayGuards)

    app.unmount()
    app = undefined

    expect(mockDispose).toHaveBeenCalledTimes(1)
  })
})
