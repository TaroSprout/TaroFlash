import { useQuery } from '@pinia/colada'
import { toValue, type MaybeRefOrGetter } from 'vue'
import { fetchPaperclipBalance } from '../db'

export function paperclipBalanceKey(member_id: string) {
  return ['paperclip-balance', member_id]
}

export function usePaperclipBalanceQuery(
  member_id: MaybeRefOrGetter<string | undefined>,
  paused: MaybeRefOrGetter<boolean>
) {
  return useQuery({
    key: () => {
      const id = toValue(member_id) ?? ''

      return paperclipBalanceKey(id)
    },
    query: fetchPaperclipBalance,
    enabled: () => !!toValue(member_id) && !toValue(paused)
  })
}
