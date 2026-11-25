import { defineStore } from 'pinia'
import { computed, onScopeDispose, shallowRef } from 'vue'
import { bucketsFor, type Payout, type RewardEvent, type RewardKey } from '@shared/rewards'
import { useConfirmRewardEventsMutation, useRewardBucketRead } from '@/api/rewards'
import { createEventHook } from '@/utils/event-hook'
import { sessionEvents, useSessionStore } from '@/stores/session'
import { useBucketLoader } from './buckets'
import { useConfirmedRewardState } from './confirmed'
import * as ledger from './ledger'
import { useRewardOutbox } from './outbox'

const SIGNED_OUT = new Error('signed_out')

function settled(): void {}

export const useRewardStore = defineStore('rewards', () => {
  const session = useSessionStore()
  const state = useConfirmedRewardState(() => session.user?.id)
  const confirm = useConfirmRewardEventsMutation()
  const held = shallowRef<ledger.HeldRewards>(ledger.EMPTY_REWARDS)
  const fetchBucket = useRewardBucketRead()
  const loader = useBucketLoader(held, fetchBucket)
  const outbox = useRewardOutbox({ unsent: () => ledger.unsentEvents(held.value), send })
  const earned = createEventHook<Payout>()

  let epoch = 0
  let reports: Promise<void> = Promise.resolve()

  const shown = computed(() => {
    const confirmed = state.confirmed.value

    return confirmed && ledger.shownState(confirmed, held.value)
  })

  const removeResetHandler = sessionEvents.reset.on(reset)
  const removeSigningOutHandler = sessionEvents.signingOut.on(outbox.drain)

  onScopeDispose(removeResetHandler)
  onScopeDispose(removeSigningOutHandler)

  function report(event: RewardEvent): Promise<void> {
    const canonical = { ...event, id: event.id.toLowerCase() }
    const next = reports.then(() => accept(canonical, epoch))

    reports = next.catch(settled)

    return next
  }

  function preload(bucket: RewardKey): Promise<void> {
    if (!session.user?.id) return Promise.resolve()

    return loader.ensure([bucket]).then(settled)
  }

  function read(bucket: RewardKey): ledger.BucketView | undefined {
    return ledger.bucketView(held.value, bucket)
  }

  async function accept(event: RewardEvent, started: number): Promise<void> {
    if (!session.user?.id) return

    const buckets = bucketsFor([event])
    const all_held = await loader.ensure(buckets)

    if (started !== epoch || ledger.isKnown(held.value, event.id)) return

    const predicted = all_held ? ledger.predict(held.value, event) : []
    held.value = ledger.withReported(held.value, event, predicted)
    predicted.forEach(earned.emit)

    void outbox.flush()
  }

  function send(events: RewardEvent[]): Promise<void> {
    const member_id = session.user?.id

    if (!member_id) return Promise.reject(SIGNED_OUT)

    return state.holdDuring(() => confirmAndAdopt(member_id, events, epoch))
  }

  async function confirmAndAdopt(member_id: string, events: RewardEvent[], started: number) {
    const response = await confirm.mutateAsync({ member_id, events })

    if (started === epoch) held.value = ledger.withConfirmed(held.value, events, response)
  }

  function reset(): void {
    epoch++
    held.value = ledger.EMPTY_REWARDS
    state.reset()
    loader.reset()
    outbox.reset()
  }

  return { shown, earned: { on: earned.on }, report, preload, read }
})
