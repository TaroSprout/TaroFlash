import { reviewWrites } from '@/data/reviews'
import { memberWrites } from './write-hook'

export const useReviewWrites = memberWrites(reviewWrites)
