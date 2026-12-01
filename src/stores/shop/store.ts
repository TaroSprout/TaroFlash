import { defineStore } from 'pinia'
import { computed, onScopeDispose, shallowRef } from 'vue'
import type { ShopItemDeclaration, ShopItemKey } from '@shared/shop'
import { useOwnedItemsQuery, type ShopPurchase } from '@/api/shop'
import { usePaperclipStore } from '@/stores/paperclips'
import { sessionEvents, useSessionStore } from '@/stores/session'
import { createSessionToken, useOutbox } from '@/stores/outbox'
import { useShopSync } from './sync'

type ShopItem = ShopItemDeclaration<ShopItemKey>

function total(purchases: readonly ShopPurchase[]): number {
  return purchases.reduce((sum, { cost }) => sum + cost, 0)
}

export const useShopStore = defineStore('shop', () => {
  const session = useSessionStore()
  const paperclips = usePaperclipStore()
  const token = createSessionToken()
  const unsynced = shallowRef<ShopPurchase[]>([])
  const outbox = useOutbox({
    unsent: () => unsynced.value,
    send: (batch) => sync.send(batch),
    session: token.signal
  })
  const sync = useShopSync({
    member_id: () => session.user?.id,
    synced
  })
  const owned = useOwnedItemsQuery(() => session.user?.id, inFlight)

  const pending = computed(() => -total(unsynced.value))

  const removeContribution = paperclips.contribute({ pending, in_flight: inFlight })
  const removeResetHandler = sessionEvents.reset.on(reset)
  const removeSigningOutHandler = sessionEvents.signingOut.on(outbox.drain)

  onScopeDispose(removeContribution)
  onScopeDispose(removeResetHandler)
  onScopeDispose(removeSigningOutHandler)

  function inFlight(): boolean {
    return sync.sending.value || outbox.in_doubt.value
  }

  function ownedCountOf(key: ShopItemKey): number {
    const confirmed = owned.data.value?.[key] ?? 0
    const unconfirmed = unsynced.value.filter((entry) => entry.key === key).length

    return confirmed + unconfirmed
  }

  function canAfford(item: ShopItem): boolean {
    const balance = paperclips.balance

    return balance !== undefined && balance >= item.cost
  }

  function buy(item: ShopItem): boolean {
    if (!session.user?.id || !canAfford(item)) return false

    const entry = { key: item.key, occasion: crypto.randomUUID(), cost: item.cost }

    unsynced.value = [...unsynced.value, entry]
    void outbox.flush()

    return true
  }

  function synced(purchases: ShopPurchase[]): void {
    const sent = new Set(purchases)

    unsynced.value = unsynced.value.filter((entry) => !sent.has(entry))
  }

  function reset(): void {
    token.renew()
    unsynced.value = []
    outbox.reset()
  }

  return { ownedCountOf, canAfford, buy }
})
