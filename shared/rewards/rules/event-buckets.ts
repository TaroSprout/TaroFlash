import type { EventType, PayloadOf } from '@shared/rewards/events/index.ts'
import type { RewardKey } from '@shared/rewards/keys/index.ts'
import { STUDY_EVENT_BUCKETS } from '@shared/rewards/rules/catalog/study/parts.ts'

type BucketFrom<Fields> = (fields: Fields) => RewardKey

const EVENT_BUCKETS = { ...STUDY_EVENT_BUCKETS } satisfies {
  [Type in EventType]: BucketFrom<PayloadOf<Type>>
}

export type BucketFields<Type extends EventType> = Parameters<(typeof EVENT_BUCKETS)[Type]>[0]

const BUCKETS: { [Type in EventType]: BucketFrom<BucketFields<Type>> } = EVENT_BUCKETS

export function bucketOf<Type extends EventType>(
  type: Type,
  fields: BucketFields<Type>
): RewardKey {
  const bucket: BucketFrom<BucketFields<Type>> = BUCKETS[type]

  return bucket(fields)
}
