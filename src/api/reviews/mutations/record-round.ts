import { useMutation, useQueryCache } from '@pinia/colada'
import { recordRound } from '../db'
import { runKey } from '../queries'

export function useRecordRoundMutation() {
  const queryCache = useQueryCache()
  const run_key = runKey()

  return useMutation({
    mutation: recordRound,
    onSettled: () => queryCache.invalidateQueries({ key: run_key })
  })
}
