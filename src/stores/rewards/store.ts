import { defineStore } from 'pinia'
import { computed, onScopeDispose, shallowRef } from 'vue'
import {
  bucketsFor,
  canonicalEvent,
  type Payout,
  type RewardEvent,
  type RewardKey
} from '@shared/rewards'
import { useRewardBucketFetch } from '@/api/rewards'
import { createEventHook, settled } from '@/utils/event-hook'
import { sessionEvents, useSessionStore } from '@/stores/session'
import { useBucketLoader } from './buckets'
import { useRewardConfirm } from './confirm'
import * as ledger from './ledger'
import { useRewardOutbox } from './outbox'
import { createSessionToken } from './session'

type QueuedReport = {
  event: RewardEvent
  signal: AbortSignal
}

export const useRewardStore = defineStore('rewards', () => {
  const session = useSessionStore()
  const token = createSessionToken()
  const snapshot = shallowRef<ledger.RewardSnapshot>(ledger.EMPTY_SNAPSHOT)
  const confirm = useRewardConfirm({
    snapshot,
    member_id: () => session.user?.id
  })
  const loader = useBucketLoader({
    snapshot,
    fetchBucket: useRewardBucketFetch(),
    session: token.signal
  })
  const outbox = useRewardOutbox({
    unsent: () => ledger.unsentEvents(snapshot.value),
    send: confirm.send,
    session: token.signal
  })
  const earned = createEventHook<Payout>()

  let reports: Promise<void> = Promise.resolve()

  const shown = computed(() => ledger.shownState(snapshot.value, confirm.state.value))

  const removeResetHandler = sessionEvents.reset.on(reset)
  const removeSigningOutHandler = sessionEvents.signingOut.on(outbox.drain)

  onScopeDispose(removeResetHandler)
  onScopeDispose(removeSigningOutHandler)

  function report(event: RewardEvent): Promise<void> {
    if (!session.user?.id) return Promise.resolve()

    const canonical = canonicalEvent(event)
    const queued = { event: canonical, signal: token.signal() }
    const next = reports.then(() => accept(queued))

    reports = next.catch(settled)

    return next
  }

  function preload(bucket: RewardKey): Promise<void> {
    if (!session.user?.id) return Promise.resolve()

    return loader.ensure([bucket])
  }

  function read(bucket: RewardKey): ledger.BucketView | undefined {
    return ledger.bucketView(snapshot.value, bucket)
  }

  async function accept({ event, signal }: QueuedReport): Promise<void> {
    if (signal.aborted) return

    const buckets = bucketsFor([event])

    await loader.ensure(buckets)

    const predicted = ledger.predict(snapshot.value, event)

    if (signal.aborted || !predicted) return

    snapshot.value = ledger.withReported(snapshot.value, event, predicted)

    predicted.forEach(earned.emit)

    void outbox.flush()
  }

  function reset(): void {
    token.renew()
    reports = Promise.resolve()
    snapshot.value = ledger.EMPTY_SNAPSHOT
    loader.reset()
    outbox.reset()
  }

  return { shown, earned: { on: earned.on }, report, preload, read }
})
