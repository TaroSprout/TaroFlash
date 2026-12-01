import { useMutation, useQueryCache } from '@pinia/colada'
import { paperclipBalanceKey } from '@/api/rewards'
import { buyItems, type PurchaseResult, type ShopPurchase } from '../db'
import { ownedItemsKey } from '../queries/owned'

export type BuyItemsVars = {
  member_id: string
  purchases: ShopPurchase[]
}

type Synced = (purchases: ShopPurchase[]) => void

type PurchaseTargets = {
  balance_key: string[]
  owned_key: string[]
}

export function useBuyItemsMutation(synced: Synced) {
  const queryCache = useQueryCache()

  function send({ purchases }: BuyItemsVars): Promise<PurchaseResult> {
    return buyItems(purchases)
  }

  function dropRefresh({ member_id }: BuyItemsVars): PurchaseTargets {
    const targets = {
      balance_key: paperclipBalanceKey(member_id),
      owned_key: ownedItemsKey(member_id)
    }

    queryCache.cancelQueries({ key: targets.balance_key, exact: true })
    queryCache.cancelQueries({ key: targets.owned_key, exact: true })

    return targets
  }

  function adoptResult(
    { balance, owned }: PurchaseResult,
    { purchases }: BuyItemsVars,
    { balance_key, owned_key }: PurchaseTargets
  ): void {
    queryCache.setQueryData(balance_key, balance)
    queryCache.setQueryData(owned_key, owned)
    synced(purchases)
  }

  return useMutation({
    mutation: send,
    onMutate: dropRefresh,
    onSuccess: adoptResult
  })
}
