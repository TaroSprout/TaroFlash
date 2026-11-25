import { useMutation, useQueryCache } from '@pinia/colada'
import type { ConfirmResponse, RewardEvent } from '@shared/rewards'
import { confirmRewardEvents } from '../db'
import { rewardStateKey } from '../queries/state'

export type ConfirmRewardEventsVars = {
  member_id: string
  events: RewardEvent[]
}

type Settle = (response: ConfirmResponse, events: RewardEvent[]) => void

type StateTarget = { key: string[] }

export function useConfirmRewardEventsMutation(settle: Settle) {
  const queryCache = useQueryCache()

  function send({ events }: ConfirmRewardEventsVars): Promise<ConfirmResponse> {
    return confirmRewardEvents(events)
  }

  function dropRefresh({ member_id }: ConfirmRewardEventsVars): StateTarget {
    const target = { key: rewardStateKey(member_id) }

    queryCache.cancelQueries({ ...target, exact: true })

    return target
  }

  function adoptState(
    response: ConfirmResponse,
    { events }: ConfirmRewardEventsVars,
    { key }: StateTarget
  ): void {
    settle(response, events)
    queryCache.setQueryData(key, response.state)
  }

  return useMutation({
    mutation: send,
    onMutate: dropRefresh,
    onSuccess: adoptState
  })
}
