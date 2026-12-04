import { useMutation, useQueryCache } from '@pinia/colada'

type Targets = Record<string, string[]>

type SyncedVars = { member_id: string }

type CacheWrite = readonly [key: string[], data: unknown]

export type SyncedWrite<Vars extends SyncedVars, Result, Entry, Keys extends Targets> = {
  send: (vars: Vars) => Promise<Result>
  targets: (member_id: string) => Keys
  adopt: (result: Result, targets: Keys) => readonly CacheWrite[]
  batch: (vars: Vars) => Entry[]
  refresh?: (targets: Keys) => readonly string[][]
}

export function useSyncedMutation<Vars extends SyncedVars, Result, Entry, Keys extends Targets>(
  options: SyncedWrite<Vars, Result, Entry, Keys>,
  synced: (batch: Entry[]) => void
) {
  const queryCache = useQueryCache()

  function dropRefresh({ member_id }: Vars): Keys {
    const targets = options.targets(member_id)

    for (const key of Object.values(targets)) queryCache.cancelQueries({ key, exact: true })

    return targets
  }

  function adoptResult(result: Result, vars: Vars): void {
    const targets = options.targets(vars.member_id)

    for (const [key, data] of options.adopt(result, targets)) queryCache.setQueryData(key, data)

    const batch = options.batch(vars)

    synced(batch)
  }

  function refresh(_result: unknown, _error: unknown, { member_id }: Vars): void {
    const targets = options.targets(member_id)
    const stale = options.refresh?.(targets) ?? []

    for (const key of stale) queryCache.invalidateQueries({ key })
  }

  return useMutation({
    mutation: options.send,
    onMutate: dropRefresh,
    onSuccess: adoptResult,
    onSettled: refresh
  })
}
