import type { SaveReviewVars } from '@/api/reviews'
import { useReviewsStore } from '@/stores/reviews'

export type SaveOutcome = 'saved' | 'failed'

export function useReviewSaver() {
  const reviews = useReviewsStore()

  async function save(vars: SaveReviewVars): Promise<SaveOutcome> {
    try {
      await reviews.save(vars)
      return 'saved'
    } catch {
      return 'failed'
    }
  }

  return { save }
}
