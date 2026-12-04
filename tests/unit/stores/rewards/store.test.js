import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createApp, reactive } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import { PiniaColada } from '@pinia/colada'
import { flushPromises } from '@vue/test-utils'
import { defineReward } from '@shared/rewards'

const passClip = defineReward({ key: 'test.pass_clip' })
const multiClip = defineReward({ key: 'test.multi_clip' })

const { shared, sendMock } = vi.hoisted(() => ({ shared: {}, sendMock: vi.fn() }))

vi.mock('@/api/ledger/db', () => ({ sendLedgerRun: sendMock }))

vi.mock('@/api/rewards/db', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchPaperclipBalance: vi.fn().mockResolvedValue(4)
}))

vi.mock('@/api/inventory/db', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchOwnedItems: vi.fn().mockResolvedValue({}),
  fetchLoadout: vi.fn().mockResolvedValue([])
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

import { awardOp, useLedgerStore } from '@/stores/ledger'
import { useRewardStore } from '@/stores/rewards'
import { clearDeviceStorage, trackDeviceStorage } from '@tests/helpers/device-storage'

const PASS = 'session:s1:passes:5'

describe('useRewardStore', () => {
  let app
  let store
  let ledger
  let storage

  function start() {
    const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false })
    app = createApp({ setup: () => () => null })
    app.use(pinia)
    app.use(PiniaColada)
    app.mount(document.createElement('div'))
    store = app.runWithContext(() => useRewardStore())
    ledger = app.runWithContext(() => useLedgerStore())
  }

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    await clearDeviceStorage()
    storage = trackDeviceStorage()
    shared.session.user = { id: 'm1' }
    sendMock.mockReset().mockReturnValue(new Promise(() => {}))
    start()
  })

  afterEach(async () => {
    await storage.settled()
    store.$dispose()
    ledger.$dispose()
    app.unmount()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  describe('award', () => {
    test('enqueues an award op on the ledger', () => {
      store.award(passClip, PASS, 1)

      expect(ledger.ops).toEqual([awardOp({ key: 'test.pass_clip', occasion: PASS, amount: 1 })])
    })

    test('does nothing when signed out', () => {
      shared.session.user = undefined

      store.award(passClip, PASS, 1)

      expect(ledger.ops).toEqual([])
    })

    test('passes a large amount through in full', () => {
      store.award(multiClip, 'session:s1', 250)

      expect(ledger.ops.map(({ amount }) => amount)).toEqual([250])
    })

    test('floors a fractional amount to whole clips', () => {
      store.award(multiClip, 'session:s1', 2.9)

      expect(ledger.ops.map(({ amount }) => amount)).toEqual([2])
    })

    test.each([0, -3, 0.4])('ignores an amount of %s', async (amount) => {
      store.award(multiClip, 'session:s1', amount)
      await flushPromises()

      expect(ledger.ops).toEqual([])
      expect(sendMock).not.toHaveBeenCalled()
    })

    test('enqueues a repeat of the same reward and occasion only once', () => {
      store.award(passClip, PASS, 1)
      store.award(passClip, PASS, 1)

      expect(ledger.ops).toHaveLength(1)
    })

    test('accepts the same reward on a different occasion', () => {
      store.award(passClip, 'session:s1:passes:5', 1)
      store.award(passClip, 'session:s1:passes:10', 1)

      expect(ledger.ops).toHaveLength(2)
    })
  })
})
