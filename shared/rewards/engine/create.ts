import type { Batch, RewardEvent } from '@shared/rewards/events/index.ts'
import type { RewardKey } from '@shared/rewards/keys/index.ts'
import { ruleSet, type EngineRule } from '@shared/rewards/rules/index.ts'
import { addDuplicate, addNewEvent, isDuplicate, type BatchResult } from './batch-result.ts'
import { parseBucketRows, type BucketRows } from './bucket-rows.ts'
import {
  addEventToHistory,
  addUnpaidPayouts,
  bucketContents,
  EMPTY_HISTORY,
  type BucketContents,
  type LandedHistory
} from './history.ts'
import { mergedContents, unheldRows, type HeldRows, type MergedContents } from './merged.ts'

export function createEngine(engineRules: readonly EngineRule[]) {
  const rules = ruleSet(engineRules)

  function applyEvent(result: BatchResult, event: RewardEvent): BatchResult {
    if (isDuplicate(result, event)) return addDuplicate(result, event)

    const withBuckets = rules.assignBuckets(event)
    const history = addEventToHistory(result.history, withBuckets)
    const earned = rules.payoutsFor({ history, event })
    const paid = addUnpaidPayouts(history, earned)

    return addNewEvent(result, { ...withBuckets, ...paid })
  }

  function buildHistory(rows: BucketRows): LandedHistory {
    const { events, payouts } = parseBucketRows(rows)
    const eventsWithBuckets = events.map(rules.assignBuckets)
    const history = eventsWithBuckets.reduce(addEventToHistory, EMPTY_HISTORY)

    return { ...history, payouts }
  }

  function applyBatch(rows: BucketRows, { events, skipped }: Batch): BatchResult {
    const history = buildHistory(rows)

    return events.reduce(applyEvent, {
      history,
      newPayouts: [],
      newEvents: [],
      bucketsByEvent: {},
      duplicates: [],
      skipped
    })
  }

  function readBucket(rows: BucketRows, bucket: RewardKey): BucketContents {
    const history = buildHistory(rows)

    return bucketContents(history, bucket)
  }

  function readMerged(
    confirmed: BucketRows,
    predicted: BucketRows,
    bucket: RewardKey
  ): MergedContents {
    const held = readBucket(confirmed, bucket)
    const pending = readBucket(predicted, bucket)

    return mergedContents(held, pending)
  }

  function reconcile(confirmed: BucketRows, predicted: HeldRows): BucketContents {
    const history = buildHistory(confirmed)

    return unheldRows(history, predicted)
  }

  return { bucketsFor: rules.bucketsFor, applyBatch, readBucket, readMerged, reconcile }
}
