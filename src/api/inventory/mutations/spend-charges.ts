import { useMutation, useQueryCache } from '@pinia/colada'
import { spendCharges, type ChargeSpend, type OwnedItems } from '../db'
import { loadoutKey, ownedItemsKey } from '../queries'

export type SpendChargesVars = {
  member_id: string
  spends: ChargeSpend[]
}

type Synced = (spends: ChargeSpend[]) => void

type SpendTargets = {
  owned_key: string[]
  loadout_key: string[]
}

export function useSpendChargesMutation(synced: Synced) {
  const queryCache = useQueryCache()

  function send({ spends }: SpendChargesVars): Promise<OwnedItems> {
    return spendCharges(spends)
  }

  function dropRefresh({ member_id }: SpendChargesVars): SpendTargets {
    const targets = {
      owned_key: ownedItemsKey(member_id),
      loadout_key: loadoutKey(member_id)
    }

    queryCache.cancelQueries({ key: targets.owned_key, exact: true })
    queryCache.cancelQueries({ key: targets.loadout_key, exact: true })

    return targets
  }

  function adoptResult(
    owned: OwnedItems,
    { spends }: SpendChargesVars,
    { owned_key }: SpendTargets
  ): void {
    queryCache.setQueryData(owned_key, owned)
    synced(spends)
  }

  function refresh(_result: unknown, _error: unknown, { member_id }: SpendChargesVars): void {
    const loadout_key = loadoutKey(member_id)

    queryCache.invalidateQueries({ key: loadout_key })
  }

  return useMutation({
    mutation: send,
    onMutate: dropRefresh,
    onSuccess: adoptResult,
    onSettled: refresh
  })
}
