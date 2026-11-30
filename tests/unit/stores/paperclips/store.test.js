import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createApp, reactive, ref } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import { PiniaColada } from '@pinia/colada'
import { flushPromises } from '@vue/test-utils'

const { shared, fetchPaperclipBalanceMock } = vi.hoisted(() => ({
  shared: {},
  fetchPaperclipBalanceMock: vi.fn()
}))

vi.mock('@/api/rewards/db', () => ({
  fetchPaperclipBalance: fetchPaperclipBalanceMock,
  awardPaperclips: vi.fn()
}))

vi.mock('@/stores/session', () => {
  shared.session = reactive({ user: undefined })

  return { useSessionStore: () => shared.session }
})

import { usePaperclipStore } from '@/stores/paperclips'

function deferred() {
  let resolve
  const promise = new Promise((res) => {
    resolve = res
  })
  return { promise, resolve }
}

function source({ pending = 0, in_flight = false } = {}) {
  return { pending: ref(pending), in_flight: ref(in_flight) }
}

describe('usePaperclipStore', () => {
  let app
  let store

  function start() {
    const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false })
    app = createApp({ setup: () => () => null })
    app.use(pinia)
    app.use(PiniaColada)
    app.mount(document.createElement('div'))
    store = usePaperclipStore()
  }

  async function settle() {
    await flushPromises()
    await flushPromises()
  }

  beforeEach(() => {
    shared.session.user = { id: 'm1' }
    fetchPaperclipBalanceMock.mockReset().mockResolvedValue(4)
    start()
  })

  afterEach(() => {
    store.$dispose()
    app.unmount()
  })

  describe('balance', () => {
    test('is undefined until the server balance arrives', () => {
      store.$dispose()
      app.unmount()
      fetchPaperclipBalanceMock.mockReset().mockReturnValue(deferred().promise)
      start()

      expect(store.balance).toBeUndefined()
    })

    test('stays undefined while the server balance is unknown, whatever is pending', () => {
      store.$dispose()
      app.unmount()
      fetchPaperclipBalanceMock.mockReset().mockReturnValue(deferred().promise)
      start()

      store.contribute(source({ pending: 3 }))

      expect(store.balance).toBeUndefined()
    })

    test('shows the server balance once it arrives', async () => {
      await settle()

      expect(store.balance).toBe(4)
    })

    test('adds every source pending amount to the server balance', async () => {
      await settle()

      store.contribute(source({ pending: 3 }))
      store.contribute(source({ pending: -2 }))

      expect(store.balance).toBe(5)
    })

    test('follows a source pending amount as it changes', async () => {
      await settle()
      const rewards = source({ pending: 1 })
      store.contribute(rewards)

      rewards.pending.value = 6

      expect(store.balance).toBe(10)
    })

    test('drops a source pending amount once it stops contributing', async () => {
      await settle()

      const stop = store.contribute(source({ pending: 3 }))
      stop()

      expect(store.balance).toBe(4)
    })

    test('is not fetched while signed out', async () => {
      store.$dispose()
      app.unmount()
      shared.session.user = undefined
      fetchPaperclipBalanceMock.mockClear()
      start()
      await settle()

      expect(fetchPaperclipBalanceMock).not.toHaveBeenCalled()
    })
  })

  describe('refresh', () => {
    test('holds while any source is in flight', async () => {
      await settle()
      store.contribute(source())
      store.contribute(source({ in_flight: true }))

      shared.session.user = { id: 'm2' }
      await settle()

      expect(fetchPaperclipBalanceMock).toHaveBeenCalledOnce()
    })

    test('resumes once no source is in flight', async () => {
      await settle()
      const purchase = source({ in_flight: true })
      store.contribute(purchase)
      shared.session.user = { id: 'm2' }
      await settle()

      purchase.in_flight.value = false
      await settle()

      expect(fetchPaperclipBalanceMock).toHaveBeenCalledTimes(2)
    })

    test('resumes once the in-flight source stops contributing', async () => {
      await settle()
      const stop = store.contribute(source({ in_flight: true }))
      shared.session.user = { id: 'm2' }
      await settle()

      stop()
      await settle()

      expect(fetchPaperclipBalanceMock).toHaveBeenCalledTimes(2)
    })
  })
})
