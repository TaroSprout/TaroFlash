import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { ref } from 'vue'
import { setActivePinia, createPinia } from 'pinia'
import { useTaroPhoneStore } from '@/stores/taro-phone'
import { sessionEvents } from '@/stores/session'

const { mockEmitSfx } = vi.hoisted(() => ({ mockEmitSfx: vi.fn() }))
vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx }))

function makeDeferredResult() {
  let resolve
  let reject
  const result = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { result, resolve, reject }
}

function boundStore(is_desktop = true) {
  const store = useTaroPhoneStore()
  const is_open = ref(false)
  const popover = {
    is_open,
    open: vi.fn(() => {
      is_open.value = true
    }),
    close: vi.fn(() => {
      is_open.value = false
    })
  }
  store.bind({ popover, is_desktop: () => is_desktop })
  return { store, popover }
}

beforeEach(() => {
  setActivePinia(createPinia())
  mockEmitSfx.mockClear()
})

afterEach(() => {
  useTaroPhoneStore().$dispose()
})

describe('useTaroPhoneStore — unbound', () => {
  test('is closed and ignores open and close', () => {
    const store = useTaroPhoneStore()

    store.open()
    store.close()

    expect(store.is_open).toBe(false)
  })

  test('openApp on an unbound store reopens nothing', async () => {
    const store = useTaroPhoneStore()
    const deferred = makeDeferredResult()

    store.openApp(deferred.result)
    deferred.resolve(undefined)
    await flushPromises()

    expect(store.is_open).toBe(false)
  })
})

describe('useTaroPhoneStore — bind', () => {
  test('open and close drive the bound popover', () => {
    const { store, popover } = boundStore()

    store.open()
    expect(popover.open).toHaveBeenCalledOnce()
    expect(store.is_open).toBe(true)

    store.close()
    expect(popover.close).toHaveBeenCalledOnce()
    expect(store.is_open).toBe(false)
  })

  test('is_open follows the bound popover', () => {
    const { store, popover } = boundStore()

    popover.is_open.value = true

    expect(store.is_open).toBe(true)
  })

  test('binding null detaches the popover', () => {
    const { store, popover } = boundStore()
    store.open()

    store.bind(null)
    store.close()

    expect(store.is_open).toBe(false)
    expect(popover.close).not.toHaveBeenCalled()
  })
})

describe('useTaroPhoneStore — openApp', () => {
  test('closes the phone synchronously', () => {
    const { store } = boundStore()
    store.open()

    store.openApp(makeDeferredResult().result)

    expect(store.is_open).toBe(false)
  })

  test('reopens the phone once the app settles on desktop', async () => {
    const { store } = boundStore(true)
    store.open()
    const deferred = makeDeferredResult()

    store.openApp(deferred.result)
    deferred.resolve(undefined)
    await flushPromises()

    expect(store.is_open).toBe(true)
  })

  test('does not reopen the phone off desktop', async () => {
    const { store, popover } = boundStore(false)
    store.open()
    const deferred = makeDeferredResult()

    store.openApp(deferred.result)
    deferred.resolve(undefined)
    await flushPromises()

    expect(store.is_open).toBe(false)
    expect(popover.open).toHaveBeenCalledOnce()
  })

  test('a stale second app settling does not reopen a phone the user closed', async () => {
    const { store, popover } = boundStore()
    store.open()
    const first = makeDeferredResult()
    const second = makeDeferredResult()

    store.openApp(first.result)
    store.openApp(second.result)
    first.resolve(undefined)
    await flushPromises()
    expect(store.is_open).toBe(true)

    store.close()
    second.resolve(undefined)
    await flushPromises()

    expect(store.is_open).toBe(false)
    expect(popover.open).toHaveBeenCalledTimes(2)
  })
})

describe('useTaroPhoneStore — reset', () => {
  test('closes the phone', () => {
    const { store } = boundStore()
    store.open()

    store.reset()

    expect(store.is_open).toBe(false)
  })

  test('cancels a pending reopen', async () => {
    const { store } = boundStore()
    store.open()
    const deferred = makeDeferredResult()
    store.openApp(deferred.result)

    store.reset()
    deferred.resolve(undefined)
    await flushPromises()

    expect(store.is_open).toBe(false)
  })
})

describe('useTaroPhoneStore — session reset event', () => {
  test('closes the phone quietly and cancels a pending reopen', async () => {
    const { store } = boundStore()
    store.open()
    const deferred = makeDeferredResult()
    store.openApp(deferred.result)
    mockEmitSfx.mockClear()

    sessionEvents.reset.emit()
    deferred.resolve(undefined)
    await flushPromises()

    expect(store.is_open).toBe(false)
    expect(mockEmitSfx).not.toHaveBeenCalled()
  })

  test('closes an open phone', () => {
    const { store } = boundStore()
    store.open()

    sessionEvents.reset.emit()

    expect(store.is_open).toBe(false)
  })

  test('stops reacting once the store is disposed', () => {
    const { store } = boundStore()
    store.open()

    store.$dispose()
    sessionEvents.reset.emit()

    expect(store.is_open).toBe(true)
  })
})

describe('useTaroPhoneStore — sounds', () => {
  test('opening plays the phone open sound', () => {
    const { store } = boundStore()

    store.open()

    expect(mockEmitSfx).toHaveBeenCalledExactlyOnceWith('phone.open')
  })

  test('closing plays the phone close sound', () => {
    const { store } = boundStore()
    store.open()
    mockEmitSfx.mockClear()

    store.close()

    expect(mockEmitSfx).toHaveBeenCalledExactlyOnceWith('phone.close')
  })

  test('a popover dismissed from outside the store still plays the close sound', () => {
    const { store, popover } = boundStore()
    store.open()
    mockEmitSfx.mockClear()

    popover.is_open.value = false

    expect(mockEmitSfx).toHaveBeenCalledExactlyOnceWith('phone.close')
  })

  test('hiding the phone for an app is silent', () => {
    const { store } = boundStore()
    store.open()
    mockEmitSfx.mockClear()

    store.openApp(makeDeferredResult().result)

    expect(mockEmitSfx).not.toHaveBeenCalled()
  })

  test('the reopen after an app is silent', async () => {
    const { store } = boundStore()
    store.open()
    const deferred = makeDeferredResult()
    store.openApp(deferred.result)
    mockEmitSfx.mockClear()

    deferred.resolve(undefined)
    await flushPromises()

    expect(store.is_open).toBe(true)
    expect(mockEmitSfx).not.toHaveBeenCalled()
  })

  test('reset is silent', () => {
    const { store } = boundStore()
    store.open()
    mockEmitSfx.mockClear()

    store.reset()

    expect(mockEmitSfx).not.toHaveBeenCalled()
  })
})
