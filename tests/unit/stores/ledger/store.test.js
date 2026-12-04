import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createApp, reactive, watch } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import { PiniaColada } from '@pinia/colada'
import { flushPromises } from '@vue/test-utils'

const { shared, sendMock, fetchBalanceMock, fetchOwnedMock, fetchLoadoutMock } = vi.hoisted(() => ({
  shared: {},
  sendMock: vi.fn(),
  fetchBalanceMock: vi.fn(),
  fetchOwnedMock: vi.fn(),
  fetchLoadoutMock: vi.fn()
}))

vi.mock('@/api/ledger/db', () => ({ sendLedgerRun: sendMock }))

vi.mock('@/api/rewards/db', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchPaperclipBalance: fetchBalanceMock
}))

vi.mock('@/api/inventory/db', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchOwnedItems: fetchOwnedMock,
  fetchLoadout: fetchLoadoutMock
}))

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

import { awardOp, buyOp, equipOp, spendOp, useLedgerStore } from '@/stores/ledger'
import { parseOp } from '@/stores/ledger/ops'
import { useSyncEngine } from '@/stores/sync'
import { webStorage } from '@/stores/sync/device-storage'
import { createOutbox } from '@/stores/sync/outbox'

const award = awardOp({ key: 'study.session_score', occasion: 'session:s1', amount: 5 })
const buy = buyOp({ key: 'reprieve', occasion: 'u1', cost: 4 })
const spend = spendOp({ key: 'new_card', occasion: 'session:s1:spend' })

function memberKeys(member_id) {
  return Object.keys(localStorage).filter((key) => key.startsWith(`ledger-outbox:${member_id}:`))
}

function persist(member_id, ops) {
  memberKeys(member_id).forEach((key) => localStorage.removeItem(key))
  ops.forEach((op, seq) =>
    localStorage.setItem(
      `ledger-outbox:${member_id}:${op.id}`,
      JSON.stringify({ version: 1, seq, op })
    )
  )
}

function persisted(member_id) {
  return createOutbox('ledger', parseOp, webStorage).read(member_id)
}

describe('useLedgerStore', () => {
  let app
  let ledger
  let engine

  function start() {
    const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false })
    app = createApp({ setup: () => () => null })
    app.use(pinia)
    app.use(PiniaColada)
    app.mount(document.createElement('div'))
    ledger = app.runWithContext(() => useLedgerStore())
    engine = app.runWithContext(() => useSyncEngine())
  }

  async function settle() {
    await flushPromises()
    await flushPromises()
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    localStorage.clear()
    shared.session.user = { id: 'm1' }
    shared.session.ensureResolved = async () => true
    fetchBalanceMock.mockReset().mockResolvedValue(10)
    fetchOwnedMock.mockReset().mockResolvedValue({ new_card: 1 })
    fetchLoadoutMock.mockReset().mockResolvedValue(['new_card'])
    sendMock.mockReset().mockResolvedValue({})
  })

  afterEach(() => {
    ledger?.$dispose()
    engine?.$dispose()
    app?.unmount()
    app = undefined
    ledger = undefined
    engine = undefined
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  test('visible leaves each field undefined until its read loads, then folds the outbox over it', async () => {
    sendMock.mockReturnValue(Promise.withResolvers().promise)
    start()

    expect(ledger.visible).toEqual({ balance: undefined, owned: undefined, loadout: undefined })

    ledger.enqueue(award)
    await settle()

    expect(ledger.visible).toEqual({ balance: 15, owned: { new_card: 1 }, loadout: ['new_card'] })
  })

  test('a failed loadout read still shows the balance with the outbox folded in', async () => {
    sendMock.mockReturnValue(Promise.withResolvers().promise)
    fetchLoadoutMock.mockRejectedValue(new Error('down'))
    start()

    ledger.enqueue(award)
    await settle()

    expect(ledger.statuses.loadout).toBe('error')
    expect(ledger.visible).toEqual({ balance: 15, owned: { new_card: 1 }, loadout: undefined })
  })

  test('hydrates the persisted outbox for the member and ships it at boot', async () => {
    persist('m1', [award])
    start()
    await settle()

    expect(sendMock).toHaveBeenCalledWith({
      kind: 'award',
      awards: [{ key: 'study.session_score', occasion: 'session:s1', amount: 5 }]
    })
  })

  test('enqueue persists the op before sending it', async () => {
    sendMock.mockReturnValue(Promise.withResolvers().promise)
    start()

    ledger.enqueue(buy)
    await settle()

    expect(await persisted('m1')).toEqual([buy])
    expect(ledger.ops).toEqual([buy])
  })

  test('enqueue skips an op already in the outbox', async () => {
    sendMock.mockReturnValue(Promise.withResolvers().promise)
    start()

    ledger.enqueue(award)
    ledger.enqueue({ ...award })
    await settle()

    expect(ledger.ops).toEqual([award])
    expect(sendMock).toHaveBeenCalledOnce()
  })

  test('enqueue does nothing without a member', async () => {
    shared.session.user = undefined
    start()

    ledger.enqueue(award)

    expect(ledger.ops).toEqual([])
    expect(await persisted('m1')).toEqual([])
  })

  test('sends one kind-run per request, in enqueue order', async () => {
    start()

    ledger.enqueue(award)
    ledger.enqueue(spend)
    await settle()

    expect(sendMock.mock.calls.map(([request]) => request.kind)).toEqual(['award', 'spend'])
  })

  test('a run of equips sends only the newest loadout', async () => {
    const send = Promise.withResolvers()
    sendMock.mockReturnValueOnce(send.promise)
    start()

    ledger.enqueue(award)
    ledger.enqueue(equipOp(['new_card']))
    ledger.enqueue(equipOp(['long_held']))
    send.resolve({ balance: 15 })
    await settle()

    expect(sendMock).toHaveBeenLastCalledWith({ kind: 'equip', keys: ['long_held'] })
  })

  test('adopt drops the run from the outbox and storage as the snapshot lands', async () => {
    start()
    await settle()

    sendMock.mockResolvedValueOnce({ balance: 15 })
    ledger.enqueue(award)
    await settle()

    expect(ledger.ops).toEqual([])
    expect(await persisted('m1')).toEqual([])
    expect(ledger.visible.balance).toBe(15)
  })

  test('the balance never double-counts between the cache write and the drop', async () => {
    start()
    await settle()
    const send = Promise.withResolvers()
    sendMock.mockReturnValueOnce(send.promise)
    ledger.enqueue(award)
    await settle()
    const seen = []
    const stop = watch(
      () => ledger.visible.balance,
      (balance) => seen.push(balance)
    )

    send.resolve({ balance: 15 })
    await settle()
    stop()

    expect(ledger.ops).toEqual([])
    expect(ledger.visible.balance).toBe(15)
    expect(seen).toEqual([])
  })

  test('a failed send keeps the op queued and in flight', async () => {
    start()
    await settle()
    sendMock.mockRejectedValueOnce(new Error('down'))

    ledger.enqueue(buy)
    await settle()

    expect(ledger.ops).toEqual([buy])
    expect(await persisted('m1')).toEqual([buy])
    expect(ledger.in_flight()).toBe(true)
  })

  test('a retry skips an op another tab already sent, so a stale equip never resends', async () => {
    const stale = equipOp(['new_card'])
    start()
    await settle()
    sendMock.mockRejectedValueOnce(new Error('down'))
    ledger.enqueue(stale)
    await settle()
    sendMock.mockClear()

    persist('m1', [])
    window.dispatchEvent(new StorageEvent('storage', { key: `ledger-outbox:m1:${stale.id}` }))
    window.dispatchEvent(new Event('focus'))
    await settle()

    expect(sendMock).not.toHaveBeenCalled()
    expect(ledger.in_flight()).toBe(false)
  })

  test('adopts a newer list another tab wrote and refreshes once its ops are gone', async () => {
    start()
    await settle()
    fetchBalanceMock.mockClear()

    persist('m1', [award, spend])
    window.dispatchEvent(new StorageEvent('storage', { key: `ledger-outbox:m1:${award.id}` }))
    await settle()

    expect(ledger.ops).toEqual([award, spend])
    expect(fetchBalanceMock).not.toHaveBeenCalled()

    persist('m1', [spend])
    window.dispatchEvent(new StorageEvent('storage', { key: `ledger-outbox:m1:${award.id}` }))
    await settle()

    expect(ledger.ops).toEqual([spend])
    expect(fetchBalanceMock).toHaveBeenCalledOnce()
  })

  test('reset clears memory but keeps the member outbox in storage', async () => {
    sendMock.mockReturnValue(Promise.withResolvers().promise)
    start()
    ledger.enqueue(award)
    await settle()

    shared.session.user = undefined
    shared.events.reset.emit()

    expect(ledger.ops).toEqual([])
    expect(await persisted('m1')).toEqual([award])
  })

  test('signing in hydrates the new member outbox and flushes it', async () => {
    shared.session.user = undefined
    persist('m2', [buy])
    start()
    await settle()
    expect(sendMock).not.toHaveBeenCalled()

    shared.session.user = { id: 'm2' }
    shared.events.signedIn.emit()
    await settle()

    expect(sendMock).toHaveBeenCalledWith({
      kind: 'buy',
      purchases: [{ key: 'reprieve', occasion: 'u1', cost: 4 }]
    })
  })

  test('signing in flushes the outbox once the member resolves after the sign-in event', async () => {
    shared.session.user = undefined
    persist('m2', [buy])
    start()
    await settle()
    shared.session.ensureResolved = async () => {
      shared.session.user = { id: 'm2' }
      return true
    }

    shared.events.signedIn.emit()
    await settle()

    expect(sendMock).toHaveBeenCalledWith({
      kind: 'buy',
      purchases: [{ key: 'reprieve', occasion: 'u1', cost: 4 }]
    })
  })

  test('works in memory when storage is blocked', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    sendMock.mockReturnValueOnce(Promise.withResolvers().promise)
    start()

    ledger.enqueue(award)
    await settle()

    expect(ledger.ops).toEqual([award])
    expect(sendMock).toHaveBeenCalledOnce()
  })
})
