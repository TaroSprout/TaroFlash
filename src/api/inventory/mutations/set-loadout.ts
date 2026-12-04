import { useMutation, useQueryCache } from '@pinia/colada'
import type { PowerUpKey } from '@shared/powerups'
import { setLoadout, type LoadoutKeys } from '../db'
import { loadoutKey } from '../queries'

export type LoadoutEntry = { keys: PowerUpKey[] }

export type SetLoadoutVars = {
  member_id: string
  keys: LoadoutKeys
  batch: LoadoutEntry[]
}

type Synced = (batch: LoadoutEntry[]) => void

type LoadoutTarget = { loadout_key: string[] }

export function useSetLoadoutMutation(synced: Synced) {
  const queryCache = useQueryCache()

  function send({ keys }: SetLoadoutVars): Promise<LoadoutKeys> {
    return setLoadout(keys)
  }

  function dropRefresh({ member_id }: SetLoadoutVars): LoadoutTarget {
    const loadout_key = loadoutKey(member_id)

    queryCache.cancelQueries({ key: loadout_key, exact: true })

    return { loadout_key }
  }

  function adoptResult(
    result: LoadoutKeys,
    { batch }: SetLoadoutVars,
    { loadout_key }: LoadoutTarget
  ): void {
    queryCache.setQueryData(loadout_key, result)
    synced(batch)
  }

  function refresh(_result: unknown, _error: unknown, { member_id }: SetLoadoutVars): void {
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
