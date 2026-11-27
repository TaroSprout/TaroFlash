import { toValue, type MaybeRefOrGetter, type ShallowRef } from 'vue'
import type { ConfirmResponse, RewardEvent } from '@shared/rewards'
import { useConfirmRewardEventsMutation, useRewardStateQuery } from '@/api/rewards'
import type { RewardSnapshot } from './ledger'
import { confirmSend, type Announce } from './settle'

type RewardConfirmOptions = {
  snapshot: ShallowRef<RewardSnapshot>
  member_id: () => string | undefined
  in_doubt: MaybeRefOrGetter<boolean>
  announce: Announce
}

const SIGNED_OUT = new Error('signed_out')

export function useRewardConfirm({
  snapshot,
  member_id,
  in_doubt,
  announce
}: RewardConfirmOptions) {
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

  function load(): Promise<void> {
    if (state_query.data.value) return Promise.resolve()

    const refreshing = state_query.refresh()

    return refreshing.then(() => undefined)
  }

  function settle(response: ConfirmResponse, events: RewardEvent[]): void {
    confirmSend(snapshot, events, response, announce)
  }

  return { state: state_query.data, load, send }
}
