import { defineStore } from 'pinia'
import { computed } from 'vue'
import type { Reward, RewardKey } from '@shared/rewards'
import { useAwardPaperclipsMutation, type PaperclipAward } from '@/api/rewards'
import { createEventHook } from '@/utils/event-hook'
import logger from '@/utils/logger'
import { useLedgerQueue } from '@/stores/ledger'
import { useSessionStore } from '@/stores/session'

type AwardOptions = { recover?: boolean }

function awardId({ key, occasion }: Pick<PaperclipAward, 'key' | 'occasion'>): string {
  return JSON.stringify([key, occasion])
}

function total(awards: readonly PaperclipAward[]): number {
  return awards.reduce((sum, { amount }) => sum + amount, 0)
}

function clamped(reward: Reward<RewardKey>, amount: number): number {
  const whole = Math.floor(amount)

  if (reward.cap === undefined || whole <= reward.cap) return whole

  if (import.meta.env.DEV) logger.warn(`${reward.key} award of ${whole} clamped to ${reward.cap}`)

  return reward.cap
}

export const useRewardStore = defineStore('rewards', () => {
  const session = useSessionStore()
  const earned = createEventHook<PaperclipAward>()

  let awarded = new Set<string>()
  let recovering = new WeakSet<PaperclipAward>()

  const queue = useLedgerQueue({
    mutation: useAwardPaperclipsMutation,
    vars: (member_id, awards) => ({ member_id, awards }),
    pending: shown,
    onReset: forget
  })

  const settled = computed(() => !queue.unsynced.value.some((entry) => recovering.has(entry)))

  function shown(awards: readonly PaperclipAward[]): number {
    const visible = awards.filter((entry) => !recovering.has(entry))

    return total(visible)
  }

  function forget(): void {
    awarded = new Set()
    recovering = new WeakSet()
  }

  function award(
    reward: Reward<RewardKey>,
    occasion: string,
    amount = reward.amount,
    { recover = false }: AwardOptions = {}
  ): number {
    if (!session.user?.id) return 0

    const entry = { key: reward.key, occasion, amount: clamped(reward, amount) }
    const id = awardId(entry)

    if (entry.amount <= 0 || awarded.has(id)) return 0

    awarded.add(id)
    if (recover) recovering.add(entry)
    queue.enqueue(entry)
    if (!recover) void earned.emit(entry)

    return entry.amount
  }

  return { settled, earned: { on: earned.on }, award }
})
