import type { ShallowRef } from 'vue'
import {
  bucketsFor,
  canonicalEvent,
  type Payout,
  type RewardEvent,
  type RewardKey
} from '@shared/rewards'
import { settled } from '@/utils/event-hook'
import * as ledger from './ledger'

type QueuedReport = {
  event: RewardEvent
  signal: AbortSignal
}

type ReportQueueOptions = {
  snapshot: ShallowRef<ledger.RewardSnapshot>
  session: () => AbortSignal
  ensure: (buckets: readonly RewardKey[]) => Promise<void>
  predicted: (payouts: readonly Payout[]) => void
}

const PREDICT_BEFORE_SIGN_OUT_MS = 1_000

function settledWithin(work: Promise<void>, wait_ms: number): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const cap = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, wait_ms)
  })

  return Promise.race([work, cap]).finally(() => clearTimeout(timer))
}

export function useReportQueue({ snapshot, session, ensure, predicted }: ReportQueueOptions) {
  let reports: Promise<void> = Promise.resolve()
  let queue = new Set<QueuedReport>()

  function enqueue(event: RewardEvent): Promise<void> {
    const canonical = canonicalEvent(event)
    const queued = { event: canonical, signal: session() }
    const next = reports.then(() => accept(queued))

    queue.add(queued)
    reports = next.catch(settled)

    return next
  }

  async function accept(queued: QueuedReport): Promise<void> {
    const { event, signal } = queued

    if (signal.aborted) return

    const buckets = bucketsFor([event])

    await ensure(buckets)

    if (signal.aborted || !queue.delete(queued)) return

    const payouts = ledger.predict(snapshot.value, event)

    if (!payouts) return

    snapshot.value = ledger.withReported(snapshot.value, event, payouts)

    predicted(payouts)
  }

  async function acceptPending(): Promise<void> {
    await settledWithin(reports, PREDICT_BEFORE_SIGN_OUT_MS)

    acceptUnpredicted()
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
    reports = Promise.resolve()
    queue = new Set()
  }

  return { enqueue, acceptPending, reset }
}
