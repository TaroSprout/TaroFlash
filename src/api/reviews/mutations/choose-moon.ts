import { useMutation, useQueryCache } from '@pinia/colada'
import { chooseMoon } from '../db'
import { runKey } from '../queries'

export function useChooseMoonMutation() {
  const queryCache = useQueryCache()
  const run_key = runKey()

  return useMutation({
    mutation: chooseMoon,
    onSettled: () => queryCache.invalidateQueries({ key: run_key })
  })
}
