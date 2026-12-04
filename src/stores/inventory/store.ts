import { defineStore } from 'pinia'
import { shallowRef, toValue, type MaybeRefOrGetter } from 'vue'
import { useOwnedItemsQuery, type OwnedItems } from '@/api/inventory'
import { useSessionStore } from '@/stores/session'
import { useCharges } from './charges'
import { useLoadout } from './loadout'
import type { ItemDeclaration, ItemKey } from '@shared/items'

export type InventorySource = {
  pending: MaybeRefOrGetter<OwnedItems>
  in_flight: MaybeRefOrGetter<boolean>
}

export const useInventoryStore = defineStore('inventory', () => {
  const session = useSessionStore()
  const sources = shallowRef<readonly InventorySource[]>([])
  const confirmed = useOwnedItemsQuery(() => session.user?.id, paused)
  const loadout = useLoadout(ownedCountOf, {
    status: () => confirmed.status.value,
    refresh: () => confirmed.refresh()
  })
  const charges = useCharges(ownedCountOf, loadout.unequip)

  contribute(charges.source)

  function ownedCountOf(key: ItemKey): number {
    const settled = confirmed.data.value?.[key] ?? 0

    return sources.value.reduce((sum, source) => sum + pendingOf(source, key), settled)
  }

  function pendingOf(source: InventorySource, key: ItemKey): number {
    const pending = toValue(source.pending)

    return pending[key] ?? 0
  }

  function roomFor(item: ItemDeclaration<ItemKey>): number {
    if (confirmed.data.value === undefined) return 0

    return Math.max(0, item.max - ownedCountOf(item.key))
  }

  function isFull(item: ItemDeclaration<ItemKey>): boolean {
    return roomFor(item) === 0
  }

  function paused(): boolean {
    return sources.value.some((source) => toValue(source.in_flight))
  }

  function contribute(source: InventorySource): () => void {
    sources.value = [...sources.value, source]

    return () => {
      sources.value = sources.value.filter((entry) => entry !== source)
    }
  }

  return {
    ownedCountOf,
    roomFor,
    isFull,
    contribute,
    spendCharges: charges.spendCharges,
    ...loadout
  }
})
