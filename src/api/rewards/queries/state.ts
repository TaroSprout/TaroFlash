import { useQuery } from '@pinia/colada'
import { toValue, type MaybeRefOrGetter } from 'vue'
import { fetchRewardState } from '../db'

export function useRewardStateQuery(member_id: MaybeRefOrGetter<string | undefined>) {
  return useQuery({
    key: () => ['reward-state', toValue(member_id) ?? ''],
    query: fetchRewardState,
    enabled: () => !!toValue(member_id),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false
  })
}
