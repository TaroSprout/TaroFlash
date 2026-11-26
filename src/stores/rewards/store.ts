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

const PREDICT_BEFORE_SIGN_OUT_MS = 1_000

function settledWithin(work: Promise<void>, wait_ms: number): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const cap = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, wait_ms)
  })

  return Promise.race([work, cap]).finally(() => clearTimeout(timer))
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
  const loader = useBucketLoader({
    snapshot,
    fetchBucket: useRewardBucketFetch(),
    session: token.signal
  })
  const earned = createEventHook<Payout>()

  let reports: Promise<void> = Promise.resolve()
  let queue = new Set<QueuedReport>()

  const shown = computed(() => ledger.shownState(snapshot.value, confirm.state.value))

  const removeResetHandler = sessionEvents.reset.on(reset)
  const removeSigningOutHandler = sessionEvents.signingOut.on(sendBeforeSignOut)

  onScopeDispose(removeResetHandler)
  onScopeDispose(removeSigningOutHandler)

  function report(event: RewardEvent): Promise<void> {
    if (!session.user?.id) return Promise.resolve()

    const canonical = canonicalEvent(event)
    const queued = { event: canonical, signal: token.signal() }
    const next = reports.then(() => accept(queued))

    queue.add(queued)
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

  async function accept(queued: QueuedReport): Promise<void> {
    const { event, signal } = queued

    if (signal.aborted) return

    const buckets = bucketsFor([event])

    await loader.ensure(buckets)

    if (signal.aborted || !queue.delete(queued)) return

    const predicted = ledger.predict(snapshot.value, event)

    if (!predicted) return

    snapshot.value = ledger.withReported(snapshot.value, event, predicted)

    predicted.forEach(earned.emit)

    void outbox.flush()
  }

  async function sendBeforeSignOut(): Promise<void> {
    await settledWithin(reports, PREDICT_BEFORE_SIGN_OUT_MS)

    acceptUnpredicted()

    await outbox.drain()
  }

  function acceptUnpredicted(): void {
    const waiting = [...queue]

    queue.clear()
    snapshot.value = waiting.reduce(
      (next, { event }) => ledger.withUnpredicted(next, event),
      snapshot.value
    )
  }

  function reset(): void {
    token.renew()
    reports = Promise.resolve()
    queue = new Set()
    snapshot.value = ledger.EMPTY_SNAPSHOT
    loader.reset()
    outbox.reset()
  }

  return { shown, earned: { on: earned.on }, report, preload, read }
})
