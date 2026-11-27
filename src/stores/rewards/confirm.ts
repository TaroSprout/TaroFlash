import { toValue, type MaybeRefOrGetter, type ShallowRef } from 'vue'
import type { ConfirmResponse, RewardEvent } from '@shared/rewards'
import { useConfirmRewardEventsMutation, useRewardStateQuery } from '@/api/rewards'
import { withConfirmed, type RewardSnapshot } from './ledger'

type RewardConfirmOptions = {
  snapshot: ShallowRef<RewardSnapshot>
  member_id: () => string | undefined
  in_doubt: MaybeRefOrGetter<boolean>
}

const SIGNED_OUT = new Error('signed_out')

export function useRewardConfirm({ snapshot, member_id, in_doubt }: RewardConfirmOptions) {
  const confirm = useConfirmRewardEventsMutation(settle)
  const state_query = useRewardStateQuery(member_id, paused)

  function paused(): boolean {
    return confirm.isLoading.value || toValue(in_doubt)
  }

  async function send(events: RewardEvent[]): Promise<void> {
    const sender = member_id()

    if (!sender) throw SIGNED_OUT

    await confirm.mutateAsync({ member_id: sender, events })
  }

  async function load(): Promise<void> {
    if (state_query.data.value) return

    await state_query.refresh()
  }

  function settle(response: ConfirmResponse, events: RewardEvent[]): void {
    snapshot.value = withConfirmed(snapshot.value, events, response)
  }

  return { state: state_query.data, load, send }
}
