import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createApp, reactive } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import { PiniaColada, useQueryCache } from '@pinia/colada'
import { hotHandItem, redemptionItem } from '@shared/items'

const {
  shared,
  fetchOwnedItemsMock,
  fetchLoadoutMock,
  setLoadoutMock,
  spendChargesMock,
  grantItemsMock
} = vi.hoisted(() => ({
  shared: { slots: 3 },
  fetchOwnedItemsMock: vi.fn(),
  fetchLoadoutMock: vi.fn(),
  setLoadoutMock: vi.fn(),
  spendChargesMock: vi.fn(),
  grantItemsMock: vi.fn()
}))

vi.mock('@/api/ledger/db', () => ({
  sendLedgerRun: async (request) => {
    if (request.kind === 'equip') return { loadout: await setLoadoutMock(request.keys) }
    if (request.kind === 'spend') return spendChargesMock(request.spends)
    if (request.kind === 'grant') return grantItemsMock(request.grants)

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
    grantItemsMock.mockReset().mockReturnValue(deferred().promise)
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
      await owning({ beginners_luck: 1 })

      ledger.enqueue(bought('beginners_luck'))
      ledger.enqueue(spendOp({ key: 'beginners_luck', occasion: 'session:s1:spend' }))

      expect(store.ownedCountOf('beginners_luck')).toBe(1)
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
      await owning({ beginners_luck: 1 })
      const send = deferred()
      setLoadoutMock.mockReturnValueOnce(send.promise)
      store.equip('beginners_luck')

      shared.session.user = { id: 'm2' }
      await settle()

      expect(fetchOwnedItemsMock).toHaveBeenCalledOnce()
    })

    test('resumes once the send settles', async () => {
      await owning({ beginners_luck: 1 })
      const send = deferred()
      setLoadoutMock.mockReturnValueOnce(send.promise)
      store.equip('beginners_luck')
      shared.session.user = { id: 'm2' }
      await settle()

      send.resolve(['beginners_luck'])
      await settle()

      expect(fetchOwnedItemsMock).toHaveBeenCalledTimes(2)
    })
  })
  describe('loadout', () => {
    test('equipping both power-ups shows both in the loadout', async () => {
      await owning({ beginners_luck: 1, steady_hand: 1 })

      expect(store.equip('beginners_luck')).toBe(true)
      expect(store.equip('steady_hand')).toBe(true)
      await settle()

      expect(store.effectiveLoadout).toEqual(['beginners_luck', 'steady_hand'])
      expect(store.equipped).toEqual(['beginners_luck', 'steady_hand'])
    })

    test('refuses a power-up once every slot is filled', async () => {
      shared.slots = 1
      await owning({ beginners_luck: 1, steady_hand: 1 }, ['beginners_luck'])

      expect(store.canEquip('steady_hand')).toBe(false)
      expect(store.equip('steady_hand')).toBe(false)
      expect(setLoadoutMock).not.toHaveBeenCalled()
    })

    test('refuses a power-up that is already equipped', async () => {
      await owning({ beginners_luck: 1 }, ['beginners_luck'])

      expect(store.equip('beginners_luck')).toBe(false)
      expect(setLoadoutMock).not.toHaveBeenCalled()
    })

    test('refuses an owned hand power-up', async () => {
      await owning({ draw_again: 1 })

      expect(store.canEquip('draw_again')).toBe(false)
      expect(store.equip('draw_again')).toBe(false)
      expect(setLoadoutMock).not.toHaveBeenCalled()
    })

    test('refuses a power-up with no charge', async () => {
      await owning({ beginners_luck: 1 })

      expect(store.canEquip('steady_hand')).toBe(false)
      expect(store.equip('steady_hand')).toBe(false)
      expect(setLoadoutMock).not.toHaveBeenCalled()
    })

    test('an equipped key with no charge holds no slot and is pruned from the next write', async () => {
      shared.slots = 1
      await owning({ beginners_luck: 1 }, ['steady_hand'])

      expect(store.effectiveLoadout).toEqual([])
      expect(store.equip('beginners_luck')).toBe(true)
      await settle()

      expect(setLoadoutMock).toHaveBeenCalledWith(['beginners_luck'])
    })

    test('unequipping sends the loadout without the key', async () => {
      await owning({ beginners_luck: 1, steady_hand: 1 }, ['beginners_luck', 'steady_hand'])

      expect(store.unequip('beginners_luck')).toBe(true)
      await settle()

      expect(setLoadoutMock).toHaveBeenCalledWith(['steady_hand'])
      expect(store.equipped).toEqual(['steady_hand'])
    })

    test('the pouch holds owned slotted power-ups not in the loadout, in power-up order', async () => {
      await owning({ hot_hand: 1, beginners_luck: 2, steady_hand: 1, draw_again: 1 }, [
        'steady_hand'
      ])

      expect(store.pouched).toEqual(['beginners_luck', 'hot_hand'])
    })

    test('the pouch leaves out power-ups with no charge', async () => {
      await owning({ beginners_luck: 1, steady_hand: 0 })

      expect(store.pouched).toEqual(['beginners_luck'])
    })

    test('equipping moves a power-up out of the pouch at once', async () => {
      await owning({ beginners_luck: 1, steady_hand: 1 })

      store.equip('beginners_luck')

      expect(store.pouched).toEqual(['steady_hand'])
    })

    test('the loadout is full once every slot holds a power-up', async () => {
      shared.slots = 2
      await owning({ beginners_luck: 1, steady_hand: 1, hot_hand: 1 }, ['beginners_luck'])

      expect(store.loadoutFull).toBe(false)

      store.equip('steady_hand')

      expect(store.loadoutFull).toBe(true)
    })

    test('refuses to unequip a key that is not equipped', async () => {
      await owning({ beginners_luck: 1 })

      expect(store.unequip('beginners_luck')).toBe(false)
      expect(setLoadoutMock).not.toHaveBeenCalled()
    })

    test('an equip made offline shows at once and sends on reconnect', async () => {
      await owning({ beginners_luck: 1 })
      setLoadoutMock.mockRejectedValueOnce(new Error('offline'))

      store.equip('beginners_luck')
      await settle()

      expect(store.equipped).toEqual(['beginners_luck'])
      expect(setLoadoutMock).toHaveBeenCalledOnce()

      window.dispatchEvent(new Event('online'))
      await settle()

      expect(setLoadoutMock).toHaveBeenCalledTimes(2)
      expect(setLoadoutMock).toHaveBeenLastCalledWith(['beginners_luck'])
      expect(store.equipped).toEqual(['beginners_luck'])
    })

    test('adopts the loadout the server returns', async () => {
      await owning({ beginners_luck: 1, steady_hand: 1 })
      setLoadoutMock.mockImplementationOnce(async () => (shared.stored = ['steady_hand']))

      store.equip('beginners_luck')
      await settle()

      expect(store.equipped).toEqual(['steady_hand'])
    })

    test("a refetch with another device's loadout updates what is equipped", async () => {
      await owning({ beginners_luck: 1, steady_hand: 1 }, ['beginners_luck'])
      fetchLoadoutMock.mockResolvedValue(['steady_hand'])

      await app.runWithContext(() =>
        useQueryCache().invalidateQueries({ key: ['loadout', 'm1'], exact: true })
      )
      await settle()

      expect(store.equipped).toEqual(['steady_hand'])
    })

    test('sends only the newest of two queued writes', async () => {
      await owning({ beginners_luck: 1, steady_hand: 1 })
      const first = deferred()
      setLoadoutMock.mockReturnValueOnce(first.promise)

      store.equip('beginners_luck')
      await settle()
      store.equip('steady_hand')
      store.unequip('beginners_luck')
      first.resolve(['beginners_luck'])
      await settle()

      expect(setLoadoutMock).toHaveBeenCalledTimes(2)
      expect(setLoadoutMock).toHaveBeenLastCalledWith(['steady_hand'])
      expect(store.equipped).toEqual(['steady_hand'])
    })
  })

  describe('spendCharges', () => {
    test('spending the last charge shows at once and drops the key from the loadout', async () => {
      await owning({ beginners_luck: 1, steady_hand: 1 }, ['beginners_luck', 'steady_hand'])

      store.spendCharges(['beginners_luck'], 'session:s1:spend')

      expect(store.ownedCountOf('beginners_luck')).toBe(0)
      expect(store.effectiveLoadout).toEqual(['steady_hand'])
      expect(store.startingLoadout).toEqual(['steady_hand'])
      expect(store.equip('beginners_luck')).toBe(false)

      await settle()

      expect(spendChargesMock).toHaveBeenCalledExactlyOnceWith([
        { key: 'beginners_luck', occasion: 'session:s1:spend' }
      ])
      expect(setLoadoutMock).not.toHaveBeenCalled()
    })

    test('spending one of two charges keeps the key equipped', async () => {
      await owning({ beginners_luck: 2 }, ['beginners_luck'])

      store.spendCharges(['beginners_luck'], 'session:s1:spend')

      expect(store.ownedCountOf('beginners_luck')).toBe(1)
      expect(store.effectiveLoadout).toEqual(['beginners_luck'])
      expect(store.startingLoadout).toEqual(['beginners_luck'])
    })

    test('several keys under one occasion queue one spend per key', async () => {
      await owning({ beginners_luck: 1, steady_hand: 1 })

      store.spendCharges(['beginners_luck', 'steady_hand'], 'session:s1:spend')

      expect(ledger.ops.map(({ id }) => id)).toEqual([
        'spend:["beginners_luck","session:s1:spend"]',
        'spend:["steady_hand","session:s1:spend"]'
      ])
    })

    test('a spend of several keys and a spend per key share their ledger ops', async () => {
      await owning({ beginners_luck: 2, steady_hand: 2 })

      store.spendCharges(['beginners_luck', 'steady_hand'], 'session:s1:spend')
      store.spendCharges(['beginners_luck'], 'session:s1:spend')
      store.spendCharges(['steady_hand'], 'session:s1:spend')

      expect(ledger.ops).toHaveLength(2)
      expect(store.ownedCountOf('beginners_luck')).toBe(1)
      expect(store.ownedCountOf('steady_hand')).toBe(1)
    })

    test('the same occasion spends once', async () => {
      await owning({ beginners_luck: 2 })

      store.spendCharges(['beginners_luck'], 'session:s1:spend')
      store.spendCharges(['beginners_luck'], 'session:s1:spend')
      await settle()

      expect(store.ownedCountOf('beginners_luck')).toBe(1)
      expect(spendChargesMock).toHaveBeenCalledOnce()
    })

    test('spending the last charge unequips it, so a charge bought offline is not re-equipped', async () => {
      await owning({ beginners_luck: 1, steady_hand: 1 }, ['beginners_luck', 'steady_hand'])

      store.spendCharges(['beginners_luck'], 'session:s1:spend')
      ledger.enqueue(bought('beginners_luck'))

      expect(store.equipped).toEqual(['steady_hand'])
      expect(store.effectiveLoadout).toEqual(['steady_hand'])

      await settle()

      expect(setLoadoutMock).not.toHaveBeenCalled()
    })

    test('spending one of two charges leaves the equipped list alone', async () => {
      await owning({ beginners_luck: 2 }, ['beginners_luck'])

      store.spendCharges(['beginners_luck'], 'session:s1:spend')
      await settle()

      expect(store.equipped).toEqual(['beginners_luck'])
      expect(setLoadoutMock).not.toHaveBeenCalled()
    })

    test('a key with no charge left is not sent', async () => {
      await owning({ steady_hand: 1 })

      store.spendCharges(['beginners_luck'], 'session:s1:spend')
      await settle()

      expect(spendChargesMock).not.toHaveBeenCalled()
    })

    test('a spend made before the owned items arrive is still sent', async () => {
      stop()
      fetchOwnedItemsMock.mockReset().mockReturnValue(deferred().promise)
      start()

      store.spendCharges(['beginners_luck'], 'session:s1:play:0:0')
      await settle()

      expect(spendChargesMock).toHaveBeenCalledExactlyOnceWith([
        { key: 'beginners_luck', occasion: 'session:s1:play:0:0' }
      ])
    })

    test('no keys sends nothing', async () => {
      await owning({ beginners_luck: 1 })

      store.spendCharges([], 'session:s1:spend')
      await settle()

      expect(spendChargesMock).not.toHaveBeenCalled()
    })

    test('sends nothing while signed out', async () => {
      await owning({ beginners_luck: 1 })
      shared.session.user = undefined

      store.spendCharges(['beginners_luck'], 'session:s1:spend')
      await settle()

      expect(spendChargesMock).not.toHaveBeenCalled()
    })

    test('a synced spend clears its pending count and adopts the server count', async () => {
      await owning({ beginners_luck: 2 })
      spendChargesMock.mockResolvedValueOnce({ owned: { beginners_luck: 1 }, loadout: [] })

      store.spendCharges(['beginners_luck'], 'session:s1:spend')
      await settle()

      expect(store.ownedCountOf('beginners_luck')).toBe(1)
    })
  })

  describe('grantItem', () => {
    test('a grant shows at once and is sent', async () => {
      await owning({ grit: 1 })

      store.grantItem('grit', 'session:s1:loot:0')

      expect(store.ownedCountOf('grit')).toBe(2)

      await settle()

      expect(grantItemsMock).toHaveBeenCalledExactlyOnceWith([
        { key: 'grit', occasion: 'session:s1:loot:0' }
      ])
    })

    test('the same occasion grants once', async () => {
      await owning({})

      store.grantItem('grit', 'session:s1:loot:0')
      store.grantItem('grit', 'session:s1:loot:0')

      expect(ledger.ops).toHaveLength(1)
      expect(store.ownedCountOf('grit')).toBe(1)
    })

    test('an item that looks capped is still sent, for the server to cap', async () => {
      await owning({ grit: 10 })

      store.grantItem('grit', 'session:s1:loot:0')
      await settle()

      expect(grantItemsMock).toHaveBeenCalledExactlyOnceWith([
        { key: 'grit', occasion: 'session:s1:loot:0' }
      ])
    })

    test('sends nothing while signed out', async () => {
      await owning({})
      shared.session.user = undefined

      store.grantItem('grit', 'session:s1:loot:0')
      await settle()

      expect(grantItemsMock).not.toHaveBeenCalled()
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
      fetchOwnedItemsMock.mockResolvedValue({ beginners_luck: 1 })
      shared.stored = ['beginners_luck']
      restart()

      expect(store.loadoutSettled).toBe(false)

      await settle()

      expect(store.loadoutSettled).toBe(true)
      expect(store.startingLoadout).toEqual(['beginners_luck'])
    })

    test.each([
      ['owned items', fetchOwnedItemsMock],
      ['loadout', fetchLoadoutMock]
    ])('settles with an empty starting loadout when the %s read fails', async (_, fetch) => {
      fetchOwnedItemsMock.mockResolvedValue({ beginners_luck: 1 })
      shared.stored = ['beginners_luck']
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

      owned.resolve({ beginners_luck: 1 })
      await settle()

      expect(resolved).not.toHaveBeenCalled()

      loadout.resolve(['beginners_luck'])
      await settle()

      expect(resolved).toHaveBeenCalledOnce()
      expect(store.loadoutSettled).toBe(true)
      expect(store.startingLoadout).toEqual(['beginners_luck'])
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
