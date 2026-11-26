import { defineStore } from 'pinia'
import { computed, onScopeDispose, shallowRef } from 'vue'
import type { EventType, LandedPayout, PayloadOf, RewardEvent, RewardKey } from '@shared/rewards'
import { useRewardBucketFetch } from '@/api/rewards'
import { createEventHook } from '@/utils/event-hook'
import { sessionEvents, useSessionStore } from '@/stores/session'
import { useBucketLoader } from './buckets'
import { useRewardConfirm } from './confirm'
import * as ledger from './ledger'
import { useRewardOutbox } from './outbox'
import { useReportQueue } from './reports'
import { createSessionToken } from './session'

function mintEvent<Type extends EventType>(type: Type, payload: PayloadOf<Type>): RewardEvent {
  const id = crypto.randomUUID()
  const occurred_at = new Date().toISOString()

  return { id, type, occurred_at, payload } as RewardEvent
}

export const useRewardStore = defineStore('rewards', () => {
  const session = useSessionStore()
  const token = createSessionToken()
  const snapshot = shallowRef<ledger.RewardSnapshot>(ledger.EMPTY_SNAPSHOT)
  const outbox = useRewardOutbox({
    unsent: () => ledger.unsentEvents(snapshot.value),
    send: (batch) => confirm.send(batch),
    session: token.signal
  })
  const confirm = useRewardConfirm({
    snapshot,
    member_id: () => session.user?.id,
    in_doubt: outbox.in_doubt
  })
  const fetchBucket = useRewardBucketFetch()
  const loader = useBucketLoader({ snapshot, fetchBucket, session: token.signal })
  const earned = createEventHook<ledger.EarnedReward>()
  const reports = useReportQueue({
    snapshot,
    shown: () => shown.value,
    session: token.signal,
    ensure: loader.ensure,
    predicted: announce
  })

  const shown = computed(() => ledger.shownState(snapshot.value, confirm.state.value))

  const removeResetHandler = sessionEvents.reset.on(reset)
  const removeSigningOutHandler = sessionEvents.signingOut.on(sendBeforeSignOut)

  onScopeDispose(removeResetHandler)
  onScopeDispose(removeSigningOutHandler)

  function report<Type extends EventType>(type: Type, payload: PayloadOf<Type>): Promise<void> {
    if (!session.user?.id) return Promise.resolve()

    const event = mintEvent(type, payload)

    return reports.enqueue(event)
  }

  function preload(bucket: RewardKey): Promise<void> {
    if (!session.user?.id) return Promise.resolve()

    return loader.ensure([bucket])
  }

  function read(bucket: RewardKey): ledger.BucketView | undefined {
    return ledger.bucketView(snapshot.value, bucket)
  }

  function announce(event: RewardEvent, payouts: readonly LandedPayout[]): void {
    for (const reward of ledger.earnedRewards(event, payouts)) void earned.emit(reward)

    void outbox.flush()
  }

  async function sendBeforeSignOut(): Promise<void> {
    await reports.acceptPending()
    await outbox.drain()
  }

  function reset(): void {
    token.renew()
    reports.reset()
    snapshot.value = ledger.EMPTY_SNAPSHOT
    loader.reset()
    outbox.reset()
  }

  return { shown, earned: { on: earned.on }, report, preload, read }
})
