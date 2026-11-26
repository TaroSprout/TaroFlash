import { useQuery } from '@pinia/colada'
import { toValue, type MaybeRefOrGetter } from 'vue'
import { fetchRewardState } from '../db'

export function rewardStateKey(member_id: string) {
  return ['reward-state', member_id]
}

export function useRewardStateQuery(
  member_id: MaybeRefOrGetter<string | undefined>,
  paused: MaybeRefOrGetter<boolean>
) {
  return useQuery({
    key: () => {
      const id = toValue(member_id) ?? ''

      return rewardStateKey(id)
    },
    query: fetchRewardState,
    enabled: () => !!toValue(member_id) && !toValue(paused)
  })
}
