import { useAwardPaperclipsMutation, type PaperclipAward } from '@/api/rewards'

type RewardSyncOptions = {
  member_id: () => string | undefined
  synced: (awards: PaperclipAward[]) => void
}

const SIGNED_OUT = new Error('signed_out')

export function useRewardSync({ member_id, synced }: RewardSyncOptions) {
  const award = useAwardPaperclipsMutation(synced)

  async function send(awards: PaperclipAward[]): Promise<void> {
    const sender = member_id()

    if (!sender) throw SIGNED_OUT

    await award.mutateAsync({ member_id: sender, awards })
  }

  return { sending: award.isLoading, send }
}
