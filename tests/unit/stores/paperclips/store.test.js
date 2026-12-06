import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createApp, reactive } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import { PiniaColada } from '@pinia/colada'

const { shared, sendMock, fetchBalanceMock, fetchLoadoutMock } = vi.hoisted(() => ({
  shared: {},
  sendMock: vi.fn(),
  fetchBalanceMock: vi.fn(),
  fetchLoadoutMock: vi.fn()
}))

vi.mock('@/api/ledger/db', () => ({ sendLedgerRun: sendMock }))

vi.mock('@/api/rewards/db', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchPaperclipBalance: fetchBalanceMock
}))

vi.mock('@/api/inventory/db', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchOwnedItems: vi.fn().mockResolvedValue({}),
  fetchLoadout: fetchLoadoutMock
}))

vi.mock('@/utils/logger', () => ({ default: { warn: vi.fn(), error: vi.fn() } }))

vi.mock('@/stores/session', async () => {
  const { createEventHook } = await import('@/utils/event-hook')
  shared.events = {
    signedIn: createEventHook(),
    signingOut: createEventHook(),
    reset: createEventHook(),
    newAccount: createEventHook()
  }
  shared.session = reactive({ user: undefined, ensureResolved: async () => true })

  return { sessionEvents: shared.events, useSessionStore: () => shared.session }
})

import { awardOp, buyOp, useLedgerStore } from '@/stores/ledger'
import { usePaperclipStore } from '@/stores/paperclips'
import { clearDeviceStorage, trackDeviceStorage } from '@tests/helpers/device-storage'

const award = awardOp({ key: 'study.session_score', occasion: 'session:s1', amount: 3 })
const buy = buyOp({ key: 'redemption', occasion: 'u1', cost: 2 })

describe('usePaperclipStore', () => {
  let app
  let store
  let ledger

  function start() {
    const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false })
    app = createApp({ setup: () => () => null })
    app.use(pinia)
    app.use(PiniaColada)
    app.mount(document.createElement('div'))
    store = app.runWithContext(() => usePaperclipStore())
    ledger = app.runWithContext(() => useLedgerStore())
  }

  let storage

  function settle() {
    return storage.settled()
  }

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    await clearDeviceStorage()
    storage = trackDeviceStorage()
    shared.session.user = { id: 'm1' }
    fetchBalanceMock.mockReset().mockResolvedValue(4)
    fetchLoadoutMock.mockReset().mockResolvedValue([])
    sendMock.mockReset().mockReturnValue(new Promise(() => {}))
  })

  afterEach(async () => {
    await storage.settled()
    store?.$dispose()
    ledger?.$dispose()
    app?.unmount()
    store = undefined
    ledger = undefined
    app = undefined
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  describe('balance', () => {
    test('is undefined until the server balance arrives', () => {
      fetchBalanceMock.mockReturnValue(new Promise(() => {}))
      start()

      expect(store.balance).toBeUndefined()
    })

    test('stays undefined while the server balance is unknown, whatever is queued', () => {
      fetchBalanceMock.mockReturnValue(new Promise(() => {}))
      start()

      ledger.enqueue(award)

      expect(store.balance).toBeUndefined()
    })

    test('shows the server balance once it arrives', async () => {
      start()
      await settle()

      expect(store.balance).toBe(4)
    })

    test('folds every unsynced award and purchase into the server balance', async () => {
      start()
      await settle()

      ledger.enqueue(award)
      ledger.enqueue(buy)

      expect(store.balance).toBe(5)
    })

    test('shows the balance even when the loadout read fails', async () => {
      fetchLoadoutMock.mockRejectedValue(new Error('down'))
      start()
      await settle()

      ledger.enqueue(award)

      expect(store.balance).toBe(7)
    })

    test('is not fetched while signed out', async () => {
      shared.session.user = undefined
      start()
      await settle()

      expect(fetchBalanceMock).not.toHaveBeenCalled()
      expect(store.balance).toBeUndefined()
    })
  })
})
