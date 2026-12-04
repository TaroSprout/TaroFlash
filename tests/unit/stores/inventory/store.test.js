import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { createApp, reactive, ref } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import { PiniaColada, useQueryCache } from '@pinia/colada'
import { flushPromises } from '@vue/test-utils'
import { reprieve } from '@shared/items'

const { shared, fetchOwnedItemsMock, fetchLoadoutMock, setLoadoutMock, spendChargesMock } =
  vi.hoisted(() => ({
    shared: { slots: 3 },
    fetchOwnedItemsMock: vi.fn(),
    fetchLoadoutMock: vi.fn(),
    setLoadoutMock: vi.fn(),
    spendChargesMock: vi.fn()
  }))

vi.mock('@/api/inventory/db', () => ({
  fetchOwnedItems: fetchOwnedItemsMock,
  fetchLoadout: fetchLoadoutMock,
  setLoadout: setLoadoutMock,
  spendCharges: spendChargesMock,
  parseOwned: vi.fn(),
  parseLoadout: vi.fn()
}))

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
  shared.session = reactive({ user: undefined })

  return { sessionEvents: shared.events, useSessionStore: () => shared.session }
})

import { useInventoryStore } from '@/stores/inventory'

function deferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function source({ pending = {}, in_flight = false } = {}) {
  return { pending: ref(pending), in_flight: ref(in_flight) }
}

describe('useInventoryStore', () => {
  let app
  let store

  function start() {
    const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false })
    app = createApp({ setup: () => () => null })
    app.use(pinia)
    app.use(PiniaColada)
    app.mount(document.createElement('div'))
    store = useInventoryStore()
  }

  async function settle() {
    await flushPromises()
    await flushPromises()
  }

  beforeEach(() => {
    shared.session.user = { id: 'm1' }
    shared.slots = 3
    fetchOwnedItemsMock.mockReset().mockResolvedValue({ reprieve: 2 })
    shared.stored = []
    fetchLoadoutMock.mockReset().mockImplementation(async () => shared.stored)
    setLoadoutMock.mockReset().mockImplementation(async (keys) => (shared.stored = keys))
    spendChargesMock.mockReset().mockReturnValue(deferred().promise)
    start()
  })

  afterEach(() => {
    store.$dispose()
    app.unmount()
  })

  describe('ownedCountOf', () => {
    test('is 0 until the owned items arrive', () => {
      store.$dispose()
      app.unmount()
      fetchOwnedItemsMock.mockReset().mockReturnValue(deferred().promise)
      start()

      expect(store.ownedCountOf('reprieve')).toBe(0)
    })

    test('shows the server count once it arrives', async () => {
      await settle()

      expect(store.ownedCountOf('reprieve')).toBe(2)
    })

    test('is 0 for an item the server does not list', async () => {
      await settle()

      expect(store.ownedCountOf('ascendant')).toBe(0)
    })

    test('adds a source pending count to the server count', async () => {
      await settle()

      store.contribute(source({ pending: { reprieve: 3 } }))

      expect(store.ownedCountOf('reprieve')).toBe(5)
    })

    test('sums opposite-signed pending counts from every source', async () => {
      await settle()

      store.contribute(source({ pending: { reprieve: 3 } }))
      store.contribute(source({ pending: { reprieve: -1 } }))

      expect(store.ownedCountOf('reprieve')).toBe(4)
    })

    test('counts a source that does not list the item as 0', async () => {
      await settle()

      store.contribute(source({ pending: { ascendant: 4 } }))

      expect(store.ownedCountOf('reprieve')).toBe(2)
    })

    test('follows a source pending count as it changes', async () => {
      await settle()
      const purchases = source({ pending: { reprieve: 1 } })
      store.contribute(purchases)

      purchases.pending.value = { reprieve: 6 }

      expect(store.ownedCountOf('reprieve')).toBe(8)
    })

    test('drops a source pending count once it stops contributing', async () => {
      await settle()

      const stop = store.contribute(source({ pending: { reprieve: 3 } }))
      stop()

      expect(store.ownedCountOf('reprieve')).toBe(2)
    })

    test('is not fetched while signed out', async () => {
      store.$dispose()
      app.unmount()
      shared.session.user = undefined
      fetchOwnedItemsMock.mockClear()
      start()
      await settle()

      expect(fetchOwnedItemsMock).not.toHaveBeenCalled()
    })
  })

  describe('roomFor', () => {
    test('is 0 until the owned items arrive', () => {
      store.$dispose()
      app.unmount()
      fetchOwnedItemsMock.mockReset().mockReturnValue(deferred().promise)
      start()

      expect(store.roomFor(reprieve)).toBe(0)
      expect(store.isFull(reprieve)).toBe(true)
    })

    test('is the whole cap while nothing is owned', async () => {
      fetchOwnedItemsMock.mockResolvedValue({})
      store.$dispose()
      app.unmount()
      start()
      await settle()

      expect(store.roomFor(reprieve)).toBe(reprieve.max)
      expect(store.isFull(reprieve)).toBe(false)
    })

    test('is what is left under the cap once some are owned', async () => {
      await settle()

      expect(store.roomFor(reprieve)).toBe(reprieve.max - 2)
      expect(store.isFull(reprieve)).toBe(false)
    })

    test('is 0 once the cap is reached', async () => {
      fetchOwnedItemsMock.mockResolvedValue({ reprieve: reprieve.max })
      store.$dispose()
      app.unmount()
      start()
      await settle()

      expect(store.roomFor(reprieve)).toBe(0)
      expect(store.isFull(reprieve)).toBe(true)
    })

    test('counts pending contributions toward the cap', async () => {
      await settle()

      store.contribute(source({ pending: { reprieve: reprieve.max - 2 } }))

      expect(store.roomFor(reprieve)).toBe(0)
      expect(store.isFull(reprieve)).toBe(true)
    })

    test('never drops below 0 past the cap', async () => {
      await settle()

      store.contribute(source({ pending: { reprieve: reprieve.max } }))

      expect(store.roomFor(reprieve)).toBe(0)
      expect(store.isFull(reprieve)).toBe(true)
    })
  })

  describe('refresh', () => {
    test('holds while any source is in flight', async () => {
      await settle()
      store.contribute(source())
      store.contribute(source({ in_flight: true }))

      shared.session.user = { id: 'm2' }
      await settle()

      expect(fetchOwnedItemsMock).toHaveBeenCalledOnce()
    })

    test('resumes once no source is in flight', async () => {
      await settle()
      const purchase = source({ in_flight: true })
      store.contribute(purchase)
      shared.session.user = { id: 'm2' }
      await settle()

      purchase.in_flight.value = false
      await settle()

      expect(fetchOwnedItemsMock).toHaveBeenCalledTimes(2)
    })

    test('resumes once the in-flight source stops contributing', async () => {
      await settle()
      const stop = store.contribute(source({ in_flight: true }))
      shared.session.user = { id: 'm2' }
      await settle()

      stop()
      await settle()

      expect(fetchOwnedItemsMock).toHaveBeenCalledTimes(2)
    })
  })
  describe('loadout', () => {
    async function owning(owned, loadout = []) {
      fetchOwnedItemsMock.mockResolvedValue(owned)
      shared.stored = loadout
      store.$dispose()
      app.unmount()
      start()
      await settle()
    }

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
    async function owning(owned, loadout = []) {
      fetchOwnedItemsMock.mockResolvedValue(owned)
      shared.stored = loadout
      store.$dispose()
      app.unmount()
      start()
      await settle()
    }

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

    test('a recovered spend is sent but not counted down again', async () => {
      await owning({ new_card: 1 })

      store.spendCharges(['new_card'], 'session:s1:spend', { recover: true })
      await settle()

      expect(spendChargesMock).toHaveBeenCalledOnce()
      expect(store.ownedCountOf('new_card')).toBe(1)
    })

    test('a recovered spend is sent before the owned items have loaded', async () => {
      store.$dispose()
      app.unmount()
      fetchOwnedItemsMock.mockReset().mockReturnValue(deferred().promise)
      start()

      store.spendCharges(['new_card'], 'session:s1:spend', { recover: true })
      await settle()

      expect(spendChargesMock).toHaveBeenCalledExactlyOnceWith([
        { key: 'new_card', occasion: 'session:s1:spend' }
      ])
    })

    test('spending the last charge unequips it, so a charge bought offline is not re-equipped', async () => {
      await owning({ new_card: 1, long_held: 1 }, ['new_card', 'long_held'])

      store.spendCharges(['new_card'], 'session:s1:spend')
      store.contribute(source({ pending: { new_card: 1 } }))

      expect(store.equipped).toEqual(['long_held'])
      expect(store.effectiveLoadout).toEqual(['long_held'])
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
      spendChargesMock.mockResolvedValueOnce({ new_card: 1 })

      store.spendCharges(['new_card'], 'session:s1:spend')
      await settle()

      expect(store.ownedCountOf('new_card')).toBe(1)
    })
  })

  describe('loadoutSettled', () => {
    function restart() {
      store.$dispose()
      app.unmount()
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
      store.$dispose()
      app.unmount()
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
