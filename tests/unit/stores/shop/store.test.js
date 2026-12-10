import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createApp, reactive } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import { PiniaColada } from '@pinia/colada'
import { hotHandListing, redemptionListing } from '@shared/shop'

const { shared, fetchPaperclipBalanceMock, fetchOwnedItemsMock, buyItemsMock, emitSfxMock } =
  vi.hoisted(() => ({
    shared: {},
    emitSfxMock: vi.fn(),
    fetchPaperclipBalanceMock: vi.fn(),
    fetchOwnedItemsMock: vi.fn(),
    buyItemsMock: vi.fn()
  }))

vi.mock('@/api/ledger/db', () => ({
  sendLedgerRun: (request) => buyItemsMock(request.purchases)
}))

vi.mock('@/api/rewards/db', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchPaperclipBalance: fetchPaperclipBalanceMock
}))

vi.mock('@/sfx/bus', () => ({ emitSfx: emitSfxMock }))

vi.mock('@/api/inventory/db', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchOwnedItems: fetchOwnedItemsMock,
  fetchLoadout: vi.fn(async () => [])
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

import { useInventoryStore } from '@/stores/inventory'
import { useLedgerStore } from '@/stores/ledger'
import { usePaperclipStore } from '@/stores/paperclips'
import { shopEvents, useShopStore } from '@/stores/shop'
import { clearDeviceStorage, trackDeviceStorage } from '@tests/helpers/device-storage'

function priced({ item, cost }) {
  return { ...item, cost }
}

const REDEMPTION = priced(redemptionListing)
const HOT_HAND = priced(hotHandListing)

const START_BALANCE = REDEMPTION.cost + HOT_HAND.cost

function deferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe('useShopStore', () => {
  let app
  let store
  let paperclips
  let inventory
  let ledger

  function start({ balance = START_BALANCE } = {}) {
    fetchPaperclipBalanceMock.mockResolvedValue(balance)
    const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false })
    app = createApp({ setup: () => () => null })
    app.use(pinia)
    app.use(PiniaColada)
    app.mount(document.createElement('div'))
    store = app.runWithContext(() => useShopStore())
    paperclips = app.runWithContext(() => usePaperclipStore())
    inventory = app.runWithContext(() => useInventoryStore())
    ledger = app.runWithContext(() => useLedgerStore())
  }

  let storage

  function settle() {
    return storage.settled()
  }

  async function open(options) {
    start(options)
    await settle()
  }

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    await clearDeviceStorage()
    storage = trackDeviceStorage()
    shared.session.user = { id: 'm1' }
    fetchPaperclipBalanceMock.mockReset()
    fetchOwnedItemsMock.mockReset().mockResolvedValue({ redemption: 1 })
    buyItemsMock.mockReset().mockResolvedValue({ balance: HOT_HAND.cost, owned: { redemption: 2 } })
  })

  afterEach(async () => {
    await storage.settled()
    store?.$dispose()
    paperclips?.$dispose()
    inventory?.$dispose()
    ledger?.$dispose()
    app?.unmount()
    store = undefined
    paperclips = undefined
    inventory = undefined
    ledger = undefined
    app = undefined
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  describe('buy', () => {
    test('announces the purchase once it is queued, with its cost already spent', async () => {
      await open()
      buyItemsMock.mockReturnValue(deferred().promise)
      const handler = vi.fn()
      const off = shopEvents.purchased.on(handler)

      store.buy(REDEMPTION)
      off()

      expect(handler).toHaveBeenCalledExactlyOnceWith({
        item: REDEMPTION,
        balance: { from: START_BALANCE, to: START_BALANCE - REDEMPTION.cost },
        owned: { from: 1, to: 2 }
      })
    })

    test('announces nothing when the purchase is refused', async () => {
      await open({ balance: 0 })
      const handler = vi.fn()
      const off = shopEvents.purchased.on(handler)

      store.buy(REDEMPTION)
      off()

      expect(handler).not.toHaveBeenCalled()
    })

    test('plays the purchase sound once the purchase is queued', async () => {
      await open()
      buyItemsMock.mockReturnValue(deferred().promise)
      emitSfxMock.mockClear()

      store.buy(REDEMPTION)

      expect(emitSfxMock).toHaveBeenCalledOnce()
      expect(emitSfxMock).toHaveBeenCalledWith('shop.purchase')
    })

    test('plays no purchase sound when the purchase is refused', async () => {
      await open({ balance: 0 })
      emitSfxMock.mockClear()

      store.buy(REDEMPTION)

      expect(emitSfxMock).not.toHaveBeenCalled()
    })

    test('sends the purchase with the item cost and a fresh occasion', async () => {
      await open()

      expect(store.buy(REDEMPTION)).toBe(true)
      await settle()

      expect(buyItemsMock).toHaveBeenCalledExactlyOnceWith([
        { key: 'redemption', occasion: expect.any(String), cost: REDEMPTION.cost }
      ])
    })

    test('gives every purchase of the same item its own occasion', async () => {
      await open({ balance: HOT_HAND.cost * 2 })
      const first = deferred()
      buyItemsMock.mockReturnValueOnce(first.promise)

      store.buy(HOT_HAND)
      store.buy(HOT_HAND)
      first.resolve({ balance: 0, owned: {} })
      await settle()

      const occasions = buyItemsMock.mock.calls.flatMap(([batch]) => batch.map((p) => p.occasion))
      expect(new Set(occasions).size).toBe(2)
    })

    test('does nothing when signed out', async () => {
      await open()
      shared.session.user = undefined

      expect(store.buy(REDEMPTION)).toBe(false)
      await settle()

      expect(buyItemsMock).not.toHaveBeenCalled()
    })

    test('refuses an item the balance cannot cover', async () => {
      await open({ balance: REDEMPTION.cost - 1 })

      expect(store.buy(REDEMPTION)).toBe(false)
      await settle()

      expect(buyItemsMock).not.toHaveBeenCalled()
    })

    test('refuses while the balance has not loaded', () => {
      fetchPaperclipBalanceMock.mockReturnValue(deferred().promise)
      start()

      expect(store.buy(REDEMPTION)).toBe(false)
    })
  })

  describe('the owned cap', () => {
    test('refuses a purchase when the balance loads before the owned counts', async () => {
      fetchOwnedItemsMock.mockReturnValue(deferred().promise)
      await open()

      expect(paperclips.balance).toBe(START_BALANCE)
      expect(store.canBuy(REDEMPTION)).toBe(false)
      expect(store.buy(REDEMPTION)).toBe(false)
      await settle()

      expect(buyItemsMock).not.toHaveBeenCalled()
    })

    test('refuses an item already owned up to its max', async () => {
      fetchOwnedItemsMock.mockResolvedValue({ redemption: REDEMPTION.max })
      await open()
      emitSfxMock.mockClear()

      expect(store.canBuy(REDEMPTION)).toBe(false)
      expect(store.buy(REDEMPTION)).toBe(false)
      await settle()

      expect(buyItemsMock).not.toHaveBeenCalled()
      expect(emitSfxMock).not.toHaveBeenCalled()
    })

    test('counts purchases not yet synced toward the max', async () => {
      fetchOwnedItemsMock.mockResolvedValue({ redemption: REDEMPTION.max - 1 })
      await open({ balance: REDEMPTION.cost * 2 })
      buyItemsMock.mockReturnValue(deferred().promise)

      expect(store.buy(REDEMPTION)).toBe(true)

      expect(store.canBuy(REDEMPTION)).toBe(false)
      expect(store.buy(REDEMPTION)).toBe(false)
    })

    test('allows an item still under its max', async () => {
      fetchOwnedItemsMock.mockResolvedValue({ redemption: REDEMPTION.max - 1 })
      await open()

      expect(store.canBuy(REDEMPTION)).toBe(true)
    })

    test('leaves other items buyable when one is maxed', async () => {
      fetchOwnedItemsMock.mockResolvedValue({ redemption: REDEMPTION.max })
      await open()

      expect(store.canBuy(HOT_HAND)).toBe(true)
    })
  })

  describe('canAfford', () => {
    test('is false until the balance loads', () => {
      fetchPaperclipBalanceMock.mockReturnValue(deferred().promise)
      start()

      expect(store.canAfford(REDEMPTION)).toBe(false)
    })

    test('is true when the balance covers the cost exactly', async () => {
      await open({ balance: REDEMPTION.cost })

      expect(store.canAfford(REDEMPTION)).toBe(true)
    })

    test('is false when the balance falls short', async () => {
      await open({ balance: REDEMPTION.cost - 1 })

      expect(store.canAfford(REDEMPTION)).toBe(false)
    })

    test('counts purchases not yet synced against the balance', async () => {
      await open()
      buyItemsMock.mockReturnValue(deferred().promise)

      store.buy(REDEMPTION)

      expect(store.canAfford(HOT_HAND)).toBe(true)

      store.buy(HOT_HAND)

      expect(store.canAfford(HOT_HAND)).toBe(false)
      expect(store.canAfford(REDEMPTION)).toBe(false)
    })
  })

  describe('balance', () => {
    test('takes purchases not yet synced off the shown balance', async () => {
      await open()
      buyItemsMock.mockReturnValue(deferred().promise)

      store.buy(REDEMPTION)

      expect(paperclips.balance).toBe(START_BALANCE - REDEMPTION.cost)
    })

    test('adopts the server balance once the purchase syncs', async () => {
      await open()
      buyItemsMock.mockResolvedValue({ balance: 7, owned: { redemption: 2 } })

      store.buy(REDEMPTION)
      await settle()

      expect(paperclips.balance).toBe(7)
    })
  })

  describe('the inventory owned count', () => {
    test('reports the server count', async () => {
      await open()

      expect(inventory.ownedCountOf('redemption')).toBe(1)
      expect(inventory.ownedCountOf('hot_hand')).toBe(0)
    })

    test('reports zero before the owned items load', () => {
      fetchOwnedItemsMock.mockReturnValue(deferred().promise)
      start()

      expect(inventory.ownedCountOf('redemption')).toBe(0)
    })

    test('adds purchases not yet synced', async () => {
      await open()
      buyItemsMock.mockReturnValue(deferred().promise)

      store.buy(REDEMPTION)

      expect(inventory.ownedCountOf('redemption')).toBe(2)
    })

    test('adopts the server count once the purchase syncs', async () => {
      await open()
      buyItemsMock.mockResolvedValue({ balance: HOT_HAND.cost, owned: { redemption: 5 } })

      store.buy(REDEMPTION)
      await settle()

      expect(inventory.ownedCountOf('redemption')).toBe(5)
    })

    test('holds the owned refresh while a purchase is sending', async () => {
      await open()
      const send = deferred()
      buyItemsMock.mockReturnValueOnce(send.promise)
      store.buy(REDEMPTION)

      shared.session.user = { id: 'm2' }
      await settle()
      expect(fetchOwnedItemsMock).toHaveBeenCalledOnce()

      send.resolve({ balance: 0, owned: {} })
      await settle()

      expect(fetchOwnedItemsMock).toHaveBeenCalledTimes(2)
    })
  })
})
