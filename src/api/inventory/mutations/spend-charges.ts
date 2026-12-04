import { useSyncedMutation, type SyncedWrite } from '@/api/synced-mutation'
import { spendCharges, type ChargeSpend, type OwnedItems } from '../db'
import { loadoutKey, ownedItemsKey } from '../queries'

export type SpendChargesVars = {
  member_id: string
  spends: ChargeSpend[]
}

type SpendTargets = {
  owned_key: string[]
  loadout_key: string[]
}

const SPEND_CHARGES: SyncedWrite<SpendChargesVars, OwnedItems, ChargeSpend, SpendTargets> = {
  send: ({ spends }) => spendCharges(spends),
  targets: (member_id) => ({
    owned_key: ownedItemsKey(member_id),
    loadout_key: loadoutKey(member_id)
  }),
  adopt: (owned, { owned_key }) => [[owned_key, owned]],
  batch: ({ spends }) => spends,
  refresh: ({ loadout_key }) => [loadout_key]
}

export function useSpendChargesMutation(synced: (spends: ChargeSpend[]) => void) {
  return useSyncedMutation(SPEND_CHARGES, synced)
}
