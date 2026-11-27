import { toValue, type MaybeRefOrGetter } from 'vue'
import {
  useAwardPaperclipsMutation,
  usePaperclipBalanceQuery,
  type PaperclipAward
} from '@/api/rewards'

type RewardSyncOptions = {
  member_id: () => string | undefined
  in_doubt: MaybeRefOrGetter<boolean>
  synced: (awards: PaperclipAward[]) => void
}

const SIGNED_OUT = new Error('signed_out')

export function useRewardSync({ member_id, in_doubt, synced }: RewardSyncOptions) {
  const award = useAwardPaperclipsMutation(synced)
  const balance_query = usePaperclipBalanceQuery(member_id, paused)

  function paused(): boolean {
    return award.isLoading.value || toValue(in_doubt)
  }

  async function send(awards: PaperclipAward[]): Promise<void> {
    const sender = member_id()

    if (!sender) throw SIGNED_OUT

    await award.mutateAsync({ member_id: sender, awards })
  }

  return { balance: balance_query.data, send }
}
