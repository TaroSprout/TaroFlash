import { RULES } from '@shared/rewards/rules/index.ts'
import { createEngine } from './create.ts'

export type { BatchResult } from './batch-result.ts'
export { parseBucket, type BucketRows } from './bucket-rows.ts'
export type { HeldRows, MergedContents, MergedPayout } from './merged.ts'
export { bucketTotals, type BucketTotals, type RuleTotal } from './totals.ts'

export const { applyBatch, bucketsFor, readBucket, readMerged, reconcile } = createEngine(RULES)
