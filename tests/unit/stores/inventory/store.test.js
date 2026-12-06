import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createApp, reactive } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import { PiniaColada, useQueryCache } from '@pinia/colada'
import { hotHandItem, redemptionItem } from '@shared/items'

const { shared, fetchOwnedItemsMock, fetchLoadoutMock, setLoadoutMock, spendChargesMock } =
  vi.hoisted(() => ({
    shared: { slots: 3 },
    fetchOwnedItemsMock: vi.fn(),
    fetchLoadoutMock: vi.fn(),
    setLoadoutMock: vi.fn(),
    spendChargesMock: vi.fn()
  }))

vi.mock('@/api/ledger/db', () => ({
  sendLedgerRun: async (request) => {
    if (request.kind === 'equip') return { loadout: await setLoadoutMock(request.keys) }
    if (request.kind === 'spend') return spendChargesMock(request.spends)

    return new Promise(() => {})
  }
}))

vi.mock('@/api/rewards/db', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchPaperclipBalance: vi.fn().mockResolvedValue(0)
}))

vi.mock('@/api/inventory/db', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchOwnedItems: fetchOwnedItemsMock,
  fetchLoadout: fetchLoadoutMock
}))

vi.mock('@/utils/logger', () => ({ default: { warn: vi.fn(), error: vi.fn() } }))

vi.mock('@shared/powerups', async (importOriginal) => ({
  ...(await importOriginal()),
  get LOADOUT_SLOTS() {
    return shared.slots
  }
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

import { useInventoryStore } from '@/stores/inventory'
import { buyOp, spendOp, useLedgerStore } from '@/stores/ledger'
import { clearDeviceStorage, trackDeviceStorage } from '@tests/helpers/device-storage'

function deferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function bought(key, occasion = 'u1') {
  return buyOp({ key, occasion, cost: 0 })
}

describe('useInventoryStore', () => {
  let app
  let store
  let ledger

  function start() {
    const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false })
    app = createApp({ setup: () => () => null })
    app.use(pinia)
    app.use(PiniaColada)
    app.mount(document.createElement('div'))
    store = app.runWithContext(() => useInventoryStore())
    ledger = app.runWithContext(() => useLedgerStore())
  }

  function stop() {
    store.$dispose()
    ledger.$dispose()
    app.unmount()
  }

  let storage

  function settle() {
    return storage.settled()
  }

  async function owning(owned, loadout = []) {
    fetchOwnedItemsMock.mockResolvedValue(owned)
    fetchOwnedItemsMock.mockClear()
    shared.stored = loadout
    stop()
    start()
    await settle()
  }

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    await clearDeviceStorage()
    storage = trackDeviceStorage()
    shared.session.user = { id: 'm1' }
    shared.slots = 3
    fetchOwnedItemsMock.mockReset().mockResolvedValue({ redemption: 2 })
    shared.stored = []
    fetchLoadoutMock.mockReset().mockImplementation(async () => shared.stored)
    setLoadoutMock.mockReset().mockImplementation(async (keys) => (shared.stored = keys))
    spendChargesMock.mockReset().mockReturnValue(deferred().promise)
    start()
  })

  afterEach(async () => {
    await storage.settled()
    stop()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  describe('ownedCountOf', () => {
    test('is 0 until the owned items arrive', () => {
      stop()
      fetchOwnedItemsMock.mockReset().mockReturnValue(deferred().promise)
      start()

      expect(store.ownedCountOf('redemption')).toBe(0)
    })

    test('shows the server count once it arrives', async () => {
      await settle()

      expect(store.ownedCountOf('redemption')).toBe(2)
    })

    test('is 0 for an item the server does not list', async () => {
      await settle()

      expect(store.ownedCountOf('hot_hand')).toBe(0)
    })

    test('adds unsynced purchases to the server count', async () => {
      await settle()

      ledger.enqueue(bought('redemption', 'u1'))
      ledger.enqueue(bought('redemption', 'u2'))

      expect(store.ownedCountOf('redemption')).toBe(4)
    })

    test('nets unsynced purchases against unsynced spends', async () => {
      await owning({ new_card: 1 })

      ledger.enqueue(bought('new_card'))
      ledger.enqueue(spendOp({ key: 'new_card', occasion: 'session:s1:spend' }))

      expect(store.ownedCountOf('new_card')).toBe(1)
    })

    test('leaves the count of an item no op touches alone', async () => {
      await settle()

      ledger.enqueue(bought('hot_hand'))

      expect(store.ownedCountOf('redemption')).toBe(2)
    })

    test('is not fetched while signed out', async () => {
      stop()
      shared.session.user = undefined
      fetchOwnedItemsMock.mockClear()
      start()
      await settle()

      expect(fetchOwnedItemsMock).not.toHaveBeenCalled()
    })
  })

  describe('roomFor', () => {
    test('is 0 until the owned items arrive', () => {
      stop()
      fetchOwnedItemsMock.mockReset().mockReturnValue(deferred().promise)
      start()

      expect(store.roomFor(redemptionItem)).toBe(0)
      expect(store.isFull(redemptionItem)).toBe(true)
    })

    test('is the whole cap while nothing is owned', async () => {
      fetchOwnedItemsMock.mockResolvedValue({})
      stop()
      start()
      await settle()

      expect(store.roomFor(redemptionItem)).toBe(redemptionItem.max)
      expect(store.isFull(redemptionItem)).toBe(false)
    })

    test('is what is left under the cap once some are owned', async () => {
      await settle()

      expect(store.roomFor(redemptionItem)).toBe(redemptionItem.max - 2)
      expect(store.isFull(redemptionItem)).toBe(false)
    })

    test('is 0 once the cap is reached', async () => {
      fetchOwnedItemsMock.mockResolvedValue({ redemption: redemptionItem.max })
      stop()
      start()
      await settle()

      expect(store.roomFor(redemptionItem)).toBe(0)
      expect(store.isFull(redemptionItem)).toBe(true)
    })

    test('counts unsynced purchases toward the cap', async () => {
      await settle()

      for (let index = 2; index < redemptionItem.max; index++)
        ledger.enqueue(bought('redemption', `u${index}`))

      expect(store.roomFor(redemptionItem)).toBe(0)
      expect(store.isFull(redemptionItem)).toBe(true)
    })

    test('is 0 for hot hand above its cap of ten and keeps the count', async () => {
      fetchOwnedItemsMock.mockResolvedValue({ hot_hand: 12 })
      stop()
      start()
      await settle()

      expect(store.roomFor(hotHandItem)).toBe(0)
      expect(store.ownedCountOf('hot_hand')).toBe(12)
    })

    test('never drops below 0 past the cap', async () => {
      await settle()

      for (let index = 0; index < redemptionItem.max; index++)
        ledger.enqueue(bought('redemption', `u${index}`))

      expect(store.roomFor(redemptionItem)).toBe(0)
      expect(store.isFull(redemptionItem)).toBe(true)
    })
  })

  describe('refresh', () => {
    test('holds while a ledger send is in flight', async () => {
      await owning({ new_card: 1 })
      const send = deferred()
      setLoadoutMock.mockReturnValueOnce(send.promise)
      store.equip('new_card')

      shared.session.user = { id: 'm2' }
      await settle()

      expect(fetchOwnedItemsMock).toHaveBeenCalledOnce()
    })

    test('resumes once the send settles', async () => {
      await owning({ new_card: 1 })
      const send = deferred()
      setLoadoutMock.mockReturnValueOnce(send.promise)
      store.equip('new_card')
      shared.session.user = { id: 'm2' }
      await settle()

      send.resolve(['new_card'])
      await settle()

      expect(fetchOwnedItemsMock).toHaveBeenCalledTimes(2)
    })
  })
  describe('loadout', () => {
    test('equipping both power-ups shows both in the loadout', async () => {
      await owning({ new_card: 1, long_held: 1 })

      expect(store.equip('new_card')).toBe(true)
      expect(store.equip('long_held')).toBe(true)
      await settle()

      expect(store.effectiveLoadout).toEqual(['new_card', 'long_held'])
      expect(store.equipped).toEqual(['new_card', 'long_held'])
    })

    test('refuses a power-up once every slot is filled', async () => {
      shared.slots = 1
      await owning({ new_card: 1, long_held: 1 }, ['new_card'])

      expect(store.canEquip('long_held')).toBe(false)
      expect(store.equip('long_held')).toBe(false)
      expect(setLoadoutMock).not.toHaveBeenCalled()
    })

    test('refuses a power-up that is already equipped', async () => {
      await owning({ new_card: 1 }, ['new_card'])

      expect(store.equip('new_card')).toBe(false)
      expect(setLoadoutMock).not.toHaveBeenCalled()
    })

    test('refuses an owned hand power-up', async () => {
      await owning({ reshuffle: 1 })

      expect(store.canEquip('reshuffle')).toBe(false)
      expect(store.equip('reshuffle')).toBe(false)
      expect(setLoadoutMock).not.toHaveBeenCalled()
    })

    test('refuses a power-up with no charge', async () => {
      await owning({ new_card: 1 })

      expect(store.canEquip('long_held')).toBe(false)
      expect(store.equip('long_held')).toBe(false)
      expect(setLoadoutMock).not.toHaveBeenCalled()
    })

    test('an equipped key with no charge holds no slot and is pruned from the next write', async () => {
      shared.slots = 1
      await owning({ new_card: 1 }, ['long_held'])

      expect(store.effectiveLoadout).toEqual([])
      expect(store.equip('new_card')).toBe(true)
      await settle()

      expect(setLoadoutMock).toHaveBeenCalledWith(['new_card'])
    })

    test('unequipping sends the loadout without the key', async () => {
      await owning({ new_card: 1, long_held: 1 }, ['new_card', 'long_held'])

      expect(store.unequip('new_card')).toBe(true)
      await settle()

      expect(setLoadoutMock).toHaveBeenCalledWith(['long_held'])
      expect(store.equipped).toEqual(['long_held'])
    })

    test('refuses to unequip a key that is not equipped', async () => {
      await owning({ new_card: 1 })

      expect(store.unequip('new_card')).toBe(false)
      expect(setLoadoutMock).not.toHaveBeenCalled()
    })

    test('an equip made offline shows at once and sends on reconnect', async () => {
      await owning({ new_card: 1 })
      setLoadoutMock.mockRejectedValueOnce(new Error('offline'))

      store.equip('new_card')
      await settle()

      expect(store.equipped).toEqual(['new_card'])
      expect(setLoadoutMock).toHaveBeenCalledOnce()

      window.dispatchEvent(new Event('online'))
      await settle()

      expect(setLoadoutMock).toHaveBeenCalledTimes(2)
      expect(setLoadoutMock).toHaveBeenLastCalledWith(['new_card'])
      expect(store.equipped).toEqual(['new_card'])
    })

    test('adopts the loadout the server returns', async () => {
      await owning({ new_card: 1, long_held: 1 })
      setLoadoutMock.mockImplementationOnce(async () => (shared.stored = ['long_held']))

      store.equip('new_card')
      await settle()

      expect(store.equipped).toEqual(['long_held'])
    })

    test("a refetch with another device's loadout updates what is equipped", async () => {
      await owning({ new_card: 1, long_held: 1 }, ['new_card'])
      fetchLoadoutMock.mockResolvedValue(['long_held'])

      await app.runWithContext(() =>
        useQueryCache().invalidateQueries({ key: ['loadout', 'm1'], exact: true })
      )
      await settle()

      expect(store.equipped).toEqual(['long_held'])
    })

    test('sends only the newest of two queued writes', async () => {
      await owning({ new_card: 1, long_held: 1 })
      const first = deferred()
      setLoadoutMock.mockReturnValueOnce(first.promise)

      store.equip('new_card')
      await settle()
      store.equip('long_held')
      store.unequip('new_card')
      first.resolve(['new_card'])
      await settle()

      expect(setLoadoutMock).toHaveBeenCalledTimes(2)
      expect(setLoadoutMock).toHaveBeenLastCalledWith(['long_held'])
      expect(store.equipped).toEqual(['long_held'])
    })
  })

  describe('spendCharges', () => {
    test('spending the last charge shows at once and drops the key from the loadout', async () => {
      await owning({ new_card: 1, long_held: 1 }, ['new_card', 'long_held'])

      store.spendCharges(['new_card'], 'session:s1:spend')

      expect(store.ownedCountOf('new_card')).toBe(0)
      expect(store.effectiveLoadout).toEqual(['long_held'])
      expect(store.startingLoadout).toEqual(['long_held'])
      expect(store.equip('new_card')).toBe(false)

      await settle()

      expect(spendChargesMock).toHaveBeenCalledExactlyOnceWith([
        { key: 'new_card', occasion: 'session:s1:spend' }
      ])
      expect(setLoadoutMock).not.toHaveBeenCalled()
    })

    test('spending one of two charges keeps the key equipped', async () => {
      await owning({ new_card: 2 }, ['new_card'])

      store.spendCharges(['new_card'], 'session:s1:spend')

      expect(store.ownedCountOf('new_card')).toBe(1)
      expect(store.effectiveLoadout).toEqual(['new_card'])
      expect(store.startingLoadout).toEqual(['new_card'])
    })

    test('the same occasion spends once', async () => {
      await owning({ new_card: 2 })

      store.spendCharges(['new_card'], 'session:s1:spend')
      store.spendCharges(['new_card'], 'session:s1:spend')
      await settle()

      expect(store.ownedCountOf('new_card')).toBe(1)
      expect(spendChargesMock).toHaveBeenCalledOnce()
    })

    test('spending the last charge unequips it, so a charge bought offline is not re-equipped', async () => {
      await owning({ new_card: 1, long_held: 1 }, ['new_card', 'long_held'])

      store.spendCharges(['new_card'], 'session:s1:spend')
      ledger.enqueue(bought('new_card'))

      expect(store.equipped).toEqual(['long_held'])
      expect(store.effectiveLoadout).toEqual(['long_held'])

      await settle()

      expect(setLoadoutMock).not.toHaveBeenCalled()
    })

    test('spending one of two charges leaves the equipped list alone', async () => {
      await owning({ new_card: 2 }, ['new_card'])

      store.spendCharges(['new_card'], 'session:s1:spend')
      await settle()

      expect(store.equipped).toEqual(['new_card'])
      expect(setLoadoutMock).not.toHaveBeenCalled()
    })

    test('a key with no charge left is not sent', async () => {
      await owning({ long_held: 1 })

      store.spendCharges(['new_card'], 'session:s1:spend')
      await settle()

      expect(spendChargesMock).not.toHaveBeenCalled()
    })

    test('a spend made before the owned items arrive is still sent', async () => {
      stop()
      fetchOwnedItemsMock.mockReset().mockReturnValue(deferred().promise)
      start()

      store.spendCharges(['new_card'], 'session:s1:play:0:0')
      await settle()

      expect(spendChargesMock).toHaveBeenCalledExactlyOnceWith([
        { key: 'new_card', occasion: 'session:s1:play:0:0' }
      ])
    })

    test('no keys sends nothing', async () => {
      await owning({ new_card: 1 })

      store.spendCharges([], 'session:s1:spend')
      await settle()

      expect(spendChargesMock).not.toHaveBeenCalled()
    })

    test('sends nothing while signed out', async () => {
      await owning({ new_card: 1 })
      shared.session.user = undefined

      store.spendCharges(['new_card'], 'session:s1:spend')
      await settle()

      expect(spendChargesMock).not.toHaveBeenCalled()
    })

    test('a synced spend clears its pending count and adopts the server count', async () => {
      await owning({ new_card: 2 })
      spendChargesMock.mockResolvedValueOnce({ owned: { new_card: 1 }, loadout: [] })

      store.spendCharges(['new_card'], 'session:s1:spend')
      await settle()

      expect(store.ownedCountOf('new_card')).toBe(1)
    })
  })

  describe('loadoutSettled', () => {
    function restart() {
      stop()
      start()
    }

    test('is false, with no starting loadout, while the owned items load', async () => {
      fetchOwnedItemsMock.mockReset().mockReturnValue(deferred().promise)
      restart()
      await settle()

      expect(store.loadoutSettled).toBe(false)
      expect(store.startingLoadout).toBeNull()
    })

    test('is false, with no starting loadout, while the loadout loads', async () => {
      fetchLoadoutMock.mockReset().mockReturnValue(deferred().promise)
      restart()
      await settle()

      expect(store.loadoutSettled).toBe(false)
      expect(store.startingLoadout).toBeNull()
    })

    test('turns true with the equipped loadout once both reads land', async () => {
      fetchOwnedItemsMock.mockResolvedValue({ new_card: 1 })
      shared.stored = ['new_card']
      restart()

      expect(store.loadoutSettled).toBe(false)

      await settle()

      expect(store.loadoutSettled).toBe(true)
      expect(store.startingLoadout).toEqual(['new_card'])
    })

    test.each([
      ['owned items', fetchOwnedItemsMock],
      ['loadout', fetchLoadoutMock]
    ])('settles with an empty starting loadout when the %s read fails', async (_, fetch) => {
      fetchOwnedItemsMock.mockResolvedValue({ new_card: 1 })
      shared.stored = ['new_card']
      fetch.mockReset().mockRejectedValue(new Error('offline'))
      restart()
      await settle()

      expect(store.loadoutSettled).toBe(true)
      expect(store.startingLoadout).toEqual([])
    })
  })

  describe('loadoutReady', () => {
    function restart() {
      stop()
      start()
    }

    test('waits for both reads in flight, then leaves the loadout settled', async () => {
      const owned = deferred()
      const loadout = deferred()
      fetchOwnedItemsMock.mockReset().mockReturnValue(owned.promise)
      fetchLoadoutMock.mockReset().mockReturnValue(loadout.promise)
      restart()
      const resolved = vi.fn()
      store.loadoutReady().then(resolved)

      owned.resolve({ new_card: 1 })
      await settle()

      expect(resolved).not.toHaveBeenCalled()

      loadout.resolve(['new_card'])
      await settle()

      expect(resolved).toHaveBeenCalledOnce()
      expect(store.loadoutSettled).toBe(true)
      expect(store.startingLoadout).toEqual(['new_card'])
    })

    test('joins the reads in flight rather than fetching again', async () => {
      fetchOwnedItemsMock.mockClear()
      fetchLoadoutMock.mockClear()
      restart()
      await store.loadoutReady()

      expect(fetchOwnedItemsMock).toHaveBeenCalledOnce()
      expect(fetchLoadoutMock).toHaveBeenCalledOnce()
    })

    test('resolves, with an empty starting loadout, when a read fails', async () => {
      fetchLoadoutMock.mockReset().mockRejectedValue(new Error('offline'))
      restart()

      await expect(store.loadoutReady()).resolves.toBeUndefined()
      expect(store.loadoutSettled).toBe(true)
      expect(store.startingLoadout).toEqual([])
    })
  })
})
