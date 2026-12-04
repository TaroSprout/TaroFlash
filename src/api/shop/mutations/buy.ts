import { ownedItemsKey } from '@/api/inventory'
import { paperclipBalanceKey } from '@/api/rewards'
import { useSyncedMutation, type SyncedWrite } from '@/api/synced-mutation'
import { buyItems, type PurchaseResult, type ShopPurchase } from '../db'

export type BuyItemsVars = {
  member_id: string
  purchases: ShopPurchase[]
}

type PurchaseTargets = {
  balance_key: string[]
  owned_key: string[]
}

const BUY_ITEMS: SyncedWrite<BuyItemsVars, PurchaseResult, ShopPurchase, PurchaseTargets> = {
  send: ({ purchases }) => buyItems(purchases),
  targets: (member_id) => ({
    balance_key: paperclipBalanceKey(member_id),
    owned_key: ownedItemsKey(member_id)
  }),
  adopt: ({ balance, owned }, { balance_key, owned_key }) => [
    [balance_key, balance],
    [owned_key, owned]
  ],
  batch: ({ purchases }) => purchases
}

export function useBuyItemsMutation(synced: (purchases: ShopPurchase[]) => void) {
  return useSyncedMutation(BUY_ITEMS, synced)
}
