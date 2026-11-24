import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { useTaroPhoneStore } from '@/stores/taro-phone'
import { sessionEvents } from '@/stores/session'

const { mockEmitSfx } = vi.hoisted(() => ({ mockEmitSfx: vi.fn() }))
vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx }))

function boundStore() {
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
  store.bind({ popover })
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

  test('openApp on an unbound store stays closed', () => {
    const store = useTaroPhoneStore()

    store.openApp()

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
    const { store, popover } = boundStore()
    store.open()

    store.openApp()

    expect(popover.close).toHaveBeenCalledOnce()
    expect(popover.open).toHaveBeenCalledOnce()
    expect(store.is_open).toBe(false)
  })
})

describe('useTaroPhoneStore — reset', () => {
  test('closes the phone', () => {
    const { store } = boundStore()
    store.open()

    store.reset()

    expect(store.is_open).toBe(false)
  })
})

describe('useTaroPhoneStore — session reset event', () => {
  test('closes the phone quietly', () => {
    const { store } = boundStore()
    store.open()
    mockEmitSfx.mockClear()

    sessionEvents.reset.emit()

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

    store.openApp()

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
