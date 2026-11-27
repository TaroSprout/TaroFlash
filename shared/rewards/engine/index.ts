import { RULES } from '@shared/rewards/rules/index.ts'
import { createEngine } from './create.ts'

export type { BatchResult } from './batch-result.ts'
export { parseBucket, uniqueBy, type BucketRows } from './bucket-rows.ts'
export { bucketTotals, type BucketTotals, type RuleTotal } from './totals.ts'

export const { applyBatch, bucketsFor, readBucket } = createEngine(RULES)
