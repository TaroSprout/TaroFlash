import { useSyncedMutation, type SyncedWrite } from '@/api/synced-mutation'
import type { PowerUpKey } from '@shared/powerups'
import { setLoadout, type LoadoutKeys } from '../db'
import { loadoutKey } from '../queries'

export type LoadoutEntry = { keys: PowerUpKey[] }

export type SetLoadoutVars = {
  member_id: string
  keys: LoadoutKeys
  batch: LoadoutEntry[]
}

type LoadoutTarget = { loadout_key: string[] }

const SET_LOADOUT: SyncedWrite<SetLoadoutVars, LoadoutKeys, LoadoutEntry, LoadoutTarget> = {
  send: ({ keys }) => setLoadout(keys),
  targets: (member_id) => ({ loadout_key: loadoutKey(member_id) }),
  adopt: (result, { loadout_key }) => [[loadout_key, result]],
  batch: ({ batch }) => batch,
  refresh: ({ loadout_key }) => [loadout_key]
}

export function useSetLoadoutMutation(synced: (batch: LoadoutEntry[]) => void) {
  return useSyncedMutation(SET_LOADOUT, synced)
}
