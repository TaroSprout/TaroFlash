import type { ShallowRef } from 'vue'
import type { ConfirmResponse, RewardEvent } from '@shared/rewards'
import { useConfirmRewardEventsMutation, useRewardStateQuery } from '@/api/rewards'
import { withConfirmed, type RewardSnapshot } from './ledger'

type RewardConfirmOptions = {
  snapshot: ShallowRef<RewardSnapshot>
  member_id: () => string | undefined
}

const SIGNED_OUT = new Error('signed_out')

export function useRewardConfirm({ snapshot, member_id }: RewardConfirmOptions) {
  const confirm = useConfirmRewardEventsMutation(settle)
  const state_query = useRewardStateQuery(member_id, confirm.isLoading)

  async function send(events: RewardEvent[]): Promise<void> {
    const sender = member_id()

    if (!sender) throw SIGNED_OUT

    await confirm.mutateAsync({ member_id: sender, events })
  }

  function settle(response: ConfirmResponse, events: RewardEvent[]): void {
    snapshot.value = withConfirmed(snapshot.value, events, response)
  }

  return { state: state_query.data, send }
}
