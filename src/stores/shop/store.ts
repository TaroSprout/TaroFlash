import { defineStore } from 'pinia'
import { computed, onScopeDispose } from 'vue'
import type { ShopItemDeclaration, ShopItemKey } from '@shared/shop'
import { emitSfx } from '@/sfx/bus'
import type { OwnedItems } from '@/api/inventory'
import { useBuyItemsMutation, type ShopPurchase } from '@/api/shop'
import { useInventoryStore } from '@/stores/inventory'
import { useLedgerQueue } from '@/stores/ledger'
import { usePaperclipStore } from '@/stores/paperclips'
import { useSessionStore } from '@/stores/session'
import { shopEvents } from './events'

type ShopItem = ShopItemDeclaration<ShopItemKey>

function total(purchases: readonly ShopPurchase[]): number {
  return purchases.reduce((sum, { cost }) => sum + cost, 0)
}

function tally(purchases: readonly ShopPurchase[]): OwnedItems {
  return purchases.reduce<OwnedItems>(
    (counts, { key }) => ({ ...counts, [key]: (counts[key] ?? 0) + 1 }),
    {}
  )
}

export const useShopStore = defineStore('shop', () => {
  const session = useSessionStore()
  const paperclips = usePaperclipStore()
  const inventory = useInventoryStore()
  const queue = useLedgerQueue({
    mutation: useBuyItemsMutation,
    vars: (member_id, purchases) => ({ member_id, purchases }),
    pending: (purchases) => -total(purchases)
  })
  const bought = computed(() => tally(queue.unsynced.value))

  const removeContribution = inventory.contribute({ pending: bought, in_flight: queue.in_flight })

  onScopeDispose(removeContribution)

  function canAfford(item: ShopItem): boolean {
    const balance = paperclips.balance

    return balance !== undefined && balance >= item.cost
  }

  function isMaxed(item: ShopItem): boolean {
    return inventory.ownedCountOf(item.key) >= item.max
  }

  function canBuy(item: ShopItem): boolean {
    return canAfford(item) && !isMaxed(item)
  }

  function buy(item: ShopItem): boolean {
    const balance = paperclips.balance

    if (!session.user?.id || balance === undefined || !canBuy(item)) return false

    const owned = inventory.ownedCountOf(item.key)
    const entry = { key: item.key, occasion: crypto.randomUUID(), cost: item.cost }

    queue.enqueue(entry)
    emitSfx('shop.purchase')

    const now_owned = inventory.ownedCountOf(item.key)

    void shopEvents.purchased.emit({
      item,
      balance: { from: balance, to: balance - item.cost },
      owned: { from: owned, to: now_owned }
    })

    return true
  }

  return { canAfford, isMaxed, canBuy, buy }
})
