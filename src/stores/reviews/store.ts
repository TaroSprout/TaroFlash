import { defineStore } from 'pinia'
import type { SaveReviewVars } from '@/api/reviews'
import { useSyncEngine } from '@/stores/sync'
import { reviewsDomain } from './domain'
import { reviewOp } from './ops'

export const useReviewsStore = defineStore('reviews', () => {
  const engine = useSyncEngine()
  const domain = reviewsDomain()
  const lane = engine.register(domain)

  function save(vars: SaveReviewVars): Promise<void> {
    const op = reviewOp(vars)

    return lane.save(op)
  }

  return { save }
})
