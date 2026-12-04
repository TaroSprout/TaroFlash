import { defineStore } from 'pinia'
import { emitSfx } from '@/sfx/bus'
import { useInventoryStore } from '@/stores/inventory'
import { buyOp, useLedgerStore } from '@/stores/ledger'
import { usePaperclipStore } from '@/stores/paperclips'
import { useSessionStore } from '@/stores/session'
import { shopEvents, type PricedItem } from './events'

export const useShopStore = defineStore('shop', () => {
  const session = useSessionStore()
  const paperclips = usePaperclipStore()
  const inventory = useInventoryStore()
  const ledger = useLedgerStore()

  function canAfford(item: PricedItem): boolean {
    const balance = paperclips.balance

    return balance !== undefined && balance >= item.cost
  }

  function canBuy(item: PricedItem): boolean {
    return canAfford(item) && !inventory.isFull(item)
  }

  function buy(item: PricedItem): boolean {
    const balance = paperclips.balance

    if (!session.user?.id || balance === undefined || !canBuy(item)) return false

    const owned = inventory.ownedCountOf(item.key)
    const occasion = crypto.randomUUID()
    const op = buyOp({ key: item.key, occasion, cost: item.cost })

    ledger.enqueue(op)
    emitSfx('shop.purchase')

    const now_owned = inventory.ownedCountOf(item.key)

    void shopEvents.purchased.emit({
      item,
      balance: { from: balance, to: balance - item.cost },
      owned: { from: owned, to: now_owned }
    })

    return true
  }

  return { canAfford, canBuy, buy }
})
