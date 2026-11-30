import { defineStore } from 'pinia'
import { computed, onScopeDispose, shallowRef } from 'vue'
import type { Reward, RewardKey } from '@shared/rewards'
import type { PaperclipAward } from '@/api/rewards'
import { createEventHook } from '@/utils/event-hook'
import logger from '@/utils/logger'
import { usePaperclipStore } from '@/stores/paperclips'
import { sessionEvents, useSessionStore } from '@/stores/session'
import { useRewardOutbox } from './outbox'
import { createSessionToken } from './session'
import { useRewardSync } from './sync'

type AwardOptions = { recover?: boolean }

function awardId({ key, occasion }: Pick<PaperclipAward, 'key' | 'occasion'>): string {
  return JSON.stringify([key, occasion])
}

function total(awards: readonly PaperclipAward[]): number {
  return awards.reduce((sum, { amount }) => sum + amount, 0)
}

function clamped(reward: Reward<RewardKey>, amount: number): number {
  const whole = Math.floor(amount)

  if (whole <= reward.cap) return whole

  if (import.meta.env.DEV) logger.warn(`${reward.key} award of ${whole} clamped to ${reward.cap}`)

  return reward.cap
}

export const useRewardStore = defineStore('rewards', () => {
  const session = useSessionStore()
  const token = createSessionToken()
  const unsynced = shallowRef<PaperclipAward[]>([])
  const outbox = useRewardOutbox({
    unsent: () => unsynced.value,
    send: (batch) => sync.send(batch),
    session: token.signal
  })
  const sync = useRewardSync({
    member_id: () => session.user?.id,
    synced
  })
  const earned = createEventHook<PaperclipAward>()

  let awarded = new Set<string>()
  let recovering = new WeakSet<PaperclipAward>()

  const pending = computed(() => {
    const shown = unsynced.value.filter((entry) => !recovering.has(entry))

    return total(shown)
  })

  const settled = computed(() => !unsynced.value.some((entry) => recovering.has(entry)))

  const removeContribution = usePaperclipStore().contribute({
    pending,
    in_flight: () => sync.sending.value || outbox.in_doubt.value
  })
  const removeResetHandler = sessionEvents.reset.on(reset)
  const removeSigningOutHandler = sessionEvents.signingOut.on(outbox.drain)

  onScopeDispose(removeContribution)
  onScopeDispose(removeResetHandler)
  onScopeDispose(removeSigningOutHandler)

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
    unsynced.value = [...unsynced.value, entry]
    if (!recover) void earned.emit(entry)
    void outbox.flush()

    return entry.amount
  }

  function synced(awards: PaperclipAward[]): void {
    const sent = new Set(awards)

    unsynced.value = unsynced.value.filter((entry) => !sent.has(entry))
  }

  function reset(): void {
    token.renew()
    unsynced.value = []
    awarded = new Set()
    recovering = new WeakSet()
    outbox.reset()
  }

  return { settled, earned: { on: earned.on }, award }
})
