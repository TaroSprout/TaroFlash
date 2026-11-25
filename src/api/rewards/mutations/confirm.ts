import { useMutation, useQueryCache } from '@pinia/colada'
import type { ConfirmResponse, RewardEvent } from '@shared/rewards'
import { confirmRewardEvents } from '../db'
import { rewardStateKey } from '../queries/state'

export type ConfirmRewardEventsVars = {
  member_id: string
  events: RewardEvent[]
}

export function useConfirmRewardEventsMutation() {
  const queryCache = useQueryCache()

  function send({ events }: ConfirmRewardEventsVars): Promise<ConfirmResponse> {
    return confirmRewardEvents(events)
  }

  function adoptState(response: ConfirmResponse, { member_id }: ConfirmRewardEventsVars): void {
    const key = rewardStateKey(member_id)

    queryCache.setQueryData(key, response.state)
  }

  return useMutation({
    mutation: send,
    onSuccess: adoptState
  })
}
