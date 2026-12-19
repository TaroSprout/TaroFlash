import type { Write } from '@/sync'
import { resetDeckReviews } from './reset'
import { rateCard } from './writes'

export { reviews } from './table'
export { rateCard, rateCardChange, type RateCardArgs, type RateCardInput } from './writes'
export { resetDeckReviews, resetDeckReviewsChange, type ResetDeckReviewsArgs } from './reset'
export const reviewWrites = [rateCard, resetDeckReviews] as readonly Write<unknown>[]
