import { useQuery } from '@pinia/colada'
import { toValue, type MaybeRefOrGetter } from 'vue'
import { fetchOwnedItems } from '../db'

export function ownedItemsKey(member_id: string) {
  return ['owned-items', member_id]
}

export function useOwnedItemsQuery(
  member_id: MaybeRefOrGetter<string | undefined>,
  paused: MaybeRefOrGetter<boolean>
) {
  return useQuery({
    key: () => {
      const id = toValue(member_id) ?? ''

      return ownedItemsKey(id)
    },
    query: fetchOwnedItems,
    enabled: () => !!toValue(member_id) && !toValue(paused)
  })
}
