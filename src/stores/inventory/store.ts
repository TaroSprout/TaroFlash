import { defineStore } from 'pinia'
import { useLedgerStore } from '@/stores/ledger'
import { useCharges } from './charges'
import { useLoadout } from './loadout'
import type { ItemDeclaration, ItemKey } from '@shared/items'

export const useInventoryStore = defineStore('inventory', () => {
  const ledger = useLedgerStore()
  const loadout = useLoadout(ownedCountOf)
  const charges = useCharges(ownedCountOf, roomFor)

  function ownedCountOf(key: ItemKey): number {
    return ledger.visible.owned?.[key] ?? 0
  }

  function roomFor(item: ItemDeclaration<ItemKey>): number {
    if (ledger.visible.owned === undefined) return 0

    return Math.max(0, item.max - ownedCountOf(item.key))
  }

  function isFull(item: ItemDeclaration<ItemKey>): boolean {
    return roomFor(item) === 0
  }

  return {
    ownedCountOf,
    roomFor,
    isFull,
    spendCharges: charges.spendCharges,
    grantItem: charges.grantItem,
    ...loadout
  }
})
