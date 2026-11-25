import { defineStore } from 'pinia'
import { computed, onScopeDispose, shallowRef } from 'vue'
import { bucketsFor, type Payout, type RewardEvent, type RewardKey } from '@shared/rewards'
import { fetchRewardBucket } from '@/api/rewards'
import { createEventHook } from '@/utils/event-hook'
import { sessionEvents, useSessionStore } from '@/stores/session'
import { useBucketLoader } from './buckets'
import { useRewardConfirm } from './confirm'
import * as ledger from './ledger'
import { useRewardOutbox } from './outbox'
import { createSessionToken } from './session'

function settled(): void {}

export const useRewardStore = defineStore('rewards', () => {
  const session = useSessionStore()
  const token = createSessionToken()
  const snapshot = shallowRef<ledger.RewardSnapshot>(ledger.EMPTY_SNAPSHOT)
  const confirm = useRewardConfirm({
    snapshot,
    member_id: () => session.user?.id,
    session: token.signal
  })
  const loader = useBucketLoader({
    snapshot,
    fetchBucket: fetchRewardBucket,
    session: token.signal
  })
  const outbox = useRewardOutbox({
    unsent: () => ledger.unsentEvents(snapshot.value),
    send: confirm.send,
    session: token.signal
  })
  const earned = createEventHook<Payout>()

  let reports: Promise<void> = Promise.resolve()

  const shown = computed(() => ledger.shownState(snapshot.value, confirm.loaded.value))

  const removeResetHandler = sessionEvents.reset.on(reset)
  const removeSigningOutHandler = sessionEvents.signingOut.on(outbox.drain)

  onScopeDispose(removeResetHandler)
  onScopeDispose(removeSigningOutHandler)

  function report(event: RewardEvent): Promise<void> {
    const canonical = { ...event, id: event.id.toLowerCase() }
    const next = reports.then(() => accept(canonical))

    reports = next.catch(settled)

    return next
  }

  function preload(bucket: RewardKey): Promise<void> {
    if (!session.user?.id) return Promise.resolve()

    return loader.ensure([bucket]).then(settled)
  }

  function read(bucket: RewardKey): ledger.BucketView | undefined {
    return ledger.bucketView(snapshot.value, bucket)
  }

  async function accept(event: RewardEvent): Promise<void> {
    if (!session.user?.id) return

    const signal = token.signal()
    const buckets = bucketsFor([event])
    const all_loaded = await loader.ensure(buckets)
    const predicted = ledger.predict(snapshot.value, event, all_loaded)

    if (signal.aborted || !predicted) return

    snapshot.value = ledger.withReported(snapshot.value, event, predicted)
    predicted.forEach(earned.emit)

    void outbox.flush()
  }

  function reset(): void {
    token.renew()
    snapshot.value = ledger.EMPTY_SNAPSHOT
    loader.reset()
    outbox.reset()
  }

  return { shown, earned: { on: earned.on }, report, preload, read }
})
