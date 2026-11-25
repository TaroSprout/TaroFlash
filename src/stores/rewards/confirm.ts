import type { ShallowRef } from 'vue'
import type { RewardEvent } from '@shared/rewards'
import { useConfirmRewardEventsMutation, useRewardStateQuery } from '@/api/rewards'
import { withConfirmed, type RewardSnapshot } from './ledger'

type RewardConfirmOptions = {
  snapshot: ShallowRef<RewardSnapshot>
  member_id: () => string | undefined
  session: () => AbortSignal
}

const SIGNED_OUT = new Error('signed_out')

export function useRewardConfirm({ snapshot, member_id, session }: RewardConfirmOptions) {
  const state_query = useRewardStateQuery(member_id)
  const confirm = useConfirmRewardEventsMutation()

  async function send(events: RewardEvent[]): Promise<void> {
    if (!member_id()) throw SIGNED_OUT

    const signal = session()
    const response = await confirm.mutateAsync(events)

    if (!signal.aborted) snapshot.value = withConfirmed(snapshot.value, events, response)
  }

  return { loaded: state_query.data, send }
}
