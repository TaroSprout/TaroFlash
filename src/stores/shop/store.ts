import { defineStore } from 'pinia'
import type { ShopItemDeclaration, ShopItemKey } from '@shared/shop'
import { emitSfx } from '@/sfx/bus'
import { useOwnedItemsQuery } from '@/api/inventory'
import { useBuyItemsMutation, type ShopPurchase } from '@/api/shop'
import { useLedgerQueue } from '@/stores/ledger'
import { usePaperclipStore } from '@/stores/paperclips'
import { useSessionStore } from '@/stores/session'
import { shopEvents } from './events'

type ShopItem = ShopItemDeclaration<ShopItemKey>

function total(purchases: readonly ShopPurchase[]): number {
  return purchases.reduce((sum, { cost }) => sum + cost, 0)
}

export const useShopStore = defineStore('shop', () => {
  const session = useSessionStore()
  const paperclips = usePaperclipStore()
  const queue = useLedgerQueue({
    mutation: useBuyItemsMutation,
    vars: (member_id, purchases) => ({ member_id, purchases }),
    pending: (purchases) => -total(purchases)
  })
  const owned = useOwnedItemsQuery(() => session.user?.id, queue.in_flight)

  function ownedCountOf(key: ShopItemKey): number {
    const confirmed = owned.data.value?.[key] ?? 0
    const unconfirmed = queue.unsynced.value.filter((entry) => entry.key === key).length

    return confirmed + unconfirmed
  }

  function canAfford(item: ShopItem): boolean {
    const balance = paperclips.balance

    return balance !== undefined && balance >= item.cost
  }

  function isMaxed(item: ShopItem): boolean {
    return ownedCountOf(item.key) >= item.max
  }

  function canBuy(item: ShopItem): boolean {
    return canAfford(item) && !isMaxed(item)
  }

  function buy(item: ShopItem): boolean {
    const balance = paperclips.balance

    if (!session.user?.id || balance === undefined || !canBuy(item)) return false

    const owned = ownedCountOf(item.key)
    const entry = { key: item.key, occasion: crypto.randomUUID(), cost: item.cost }

    queue.enqueue(entry)
    emitSfx('shop.purchase')
    void shopEvents.purchased.emit({
      item,
      balance: { from: balance, to: balance - item.cost },
      owned: { from: owned, to: ownedCountOf(item.key) }
    })

    return true
  }

  return { ownedCountOf, canAfford, isMaxed, canBuy, buy }
})
