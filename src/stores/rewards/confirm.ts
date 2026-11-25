import { watch, type ShallowRef } from 'vue'
import type { RewardEvent, RewardState } from '@shared/rewards'
import { useConfirmRewardEventsMutation, useRewardStateQuery } from '@/api/rewards'
import { withConfirmed, withState, type RewardSnapshot } from './ledger'

type RewardConfirmOptions = {
  snapshot: ShallowRef<RewardSnapshot>
  member_id: () => string | undefined
  session: () => AbortSignal
}

const SIGNED_OUT = new Error('signed_out')

export function useRewardConfirm({ snapshot, member_id, session }: RewardConfirmOptions) {
  const state_query = useRewardStateQuery(member_id)
  const confirm = useConfirmRewardEventsMutation()

  let sending = false
  let deferred_state: RewardState | undefined

  async function send(events: RewardEvent[]): Promise<void> {
    if (!member_id()) throw SIGNED_OUT

    const signal = session()
    sending = true

    try {
      await confirmAndAdopt(events, signal)
    } catch (error) {
      endSend(signal, false)
      throw error
    }

    endSend(signal, true)
  }

  async function confirmAndAdopt(events: RewardEvent[], signal: AbortSignal): Promise<void> {
    const response = await confirm.mutateAsync(events)

    if (!signal.aborted) snapshot.value = withConfirmed(snapshot.value, events, response)
  }

  function endSend(signal: AbortSignal, confirmed: boolean): void {
    if (signal.aborted) return

    const missed = deferred_state
    sending = false
    deferred_state = undefined

    if (!confirmed) adoptState(missed)
  }

  function adoptState(state: RewardState | undefined): void {
    if (!state) return

    if (sending) {
      deferred_state = state
      return
    }

    snapshot.value = withState(snapshot.value, state)
  }

  function reset(): void {
    sending = false
    deferred_state = undefined
  }

  watch(() => state_query.data.value, adoptState, { immediate: true })

  return { send, reset }
}
