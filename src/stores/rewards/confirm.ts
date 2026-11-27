import { toValue, type MaybeRefOrGetter, type ShallowRef } from 'vue'
import type { ConfirmResponse, LandedPayout, RewardEvent } from '@shared/rewards'
import { useConfirmRewardEventsMutation, useRewardStateQuery } from '@/api/rewards'
import { confirmedUnshown, withConfirmed, type RewardSnapshot } from './ledger'

type RewardConfirmOptions = {
  snapshot: ShallowRef<RewardSnapshot>
  member_id: () => string | undefined
  in_doubt: MaybeRefOrGetter<boolean>
  announce: (event: RewardEvent, payouts: readonly LandedPayout[]) => void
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
    const unshown = confirmedUnshown(snapshot.value, events, response)

    snapshot.value = withConfirmed(snapshot.value, events, response)

    for (const { event, payouts } of unshown) announce(event, payouts)
  }

  return { state: state_query.data, load, send }
}
