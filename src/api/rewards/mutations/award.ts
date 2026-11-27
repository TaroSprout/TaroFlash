import { useMutation, useQueryCache } from '@pinia/colada'
import { awardPaperclips, type PaperclipAward } from '../db'
import { paperclipBalanceKey } from '../queries/balance'

export type AwardPaperclipsVars = {
  member_id: string
  awards: PaperclipAward[]
}

type Synced = (awards: PaperclipAward[]) => void

type BalanceTarget = { key: string[] }

export function useAwardPaperclipsMutation(synced: Synced) {
  const queryCache = useQueryCache()

  function send({ awards }: AwardPaperclipsVars): Promise<number> {
    return awardPaperclips(awards)
  }

  function dropRefresh({ member_id }: AwardPaperclipsVars): BalanceTarget {
    const target = { key: paperclipBalanceKey(member_id) }

    queryCache.cancelQueries({ ...target, exact: true })

    return target
  }

  function adoptBalance(
    balance: number,
    { awards }: AwardPaperclipsVars,
    { key }: BalanceTarget
  ): void {
    synced(awards)
    queryCache.setQueryData(key, balance)
  }

  return useMutation({
    mutation: send,
    onMutate: dropRefresh,
    onSuccess: adoptBalance
  })
}
