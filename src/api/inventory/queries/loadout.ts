import { useQuery } from '@pinia/colada'
import { toValue, type MaybeRefOrGetter } from 'vue'
import { fetchLoadout } from '../db'

export function loadoutKey(member_id: string) {
  return ['loadout', member_id]
}

export function useLoadoutQuery(
  member_id: MaybeRefOrGetter<string | undefined>,
  paused: MaybeRefOrGetter<boolean>
) {
  return useQuery({
    key: () => {
      const id = toValue(member_id) ?? ''

      return loadoutKey(id)
    },
    query: fetchLoadout,
    enabled: () => !!toValue(member_id) && !toValue(paused)
  })
}
