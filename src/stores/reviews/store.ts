import { defineStore } from 'pinia'
import { useFlushDeckReviews, type SaveReviewVars } from '@/api/reviews'
import { useSyncEngine } from '@/stores/sync'
import { reviewsDomain } from './domain'
import { reviewOp, type ReviewOp } from './ops'

export const useReviewsStore = defineStore('reviews', () => {
  const engine = useSyncEngine()
  const flushDeckReviews = useFlushDeckReviews()
  const domain = reviewsDomain(adopt)
  const lane = engine.register(domain)
  const delivered_deck_ids = new Set<number>()

  function save(vars: SaveReviewVars): Promise<void> {
    const op = reviewOp(vars)

    return lane.save(op)
  }

  function adopt(_member_id: string, sent: ReviewOp): void {
    delivered_deck_ids.add(sent.deck_id)

    const drained = lane.ops.value.every(({ id }) => id === sent.id)

    if (drained) refreshDelivered()
  }

  function refreshDelivered(): void {
    const deck_ids = [...delivered_deck_ids]

    delivered_deck_ids.clear()
    flushDeckReviews(deck_ids)
  }

  return { save }
})
