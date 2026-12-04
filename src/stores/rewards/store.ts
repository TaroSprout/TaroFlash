import { defineStore } from 'pinia'
import type { Reward, RewardKey } from '@shared/rewards'
import { awardOp, useLedgerStore } from '@/stores/ledger'
import { useSessionStore } from '@/stores/session'

export const useRewardStore = defineStore('rewards', () => {
  const session = useSessionStore()
  const ledger = useLedgerStore()

  function award(reward: Reward<RewardKey>, occasion: string, amount: number): void {
    const clips = Math.floor(amount)
    const op = awardOp({ key: reward.key, occasion, amount: clips })

    if (!session.user?.id || op.amount <= 0) return

    ledger.enqueue(op)
  }

  return { award }
})
