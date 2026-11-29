import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { Rating, type Grade, type RecordLog } from 'ts-fsrs'
import { useRatingFormat } from './fsrs'

const ALL_GRADES: Grade[] = [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy]

export type RatingTimes = {
  bare: Record<Grade, string>
  label: Record<Grade, string>
}

export function useRatingTimes(preview: MaybeRefOrGetter<RecordLog | undefined>) {
  const { getRatingTimeCompact, getRatingTimeFormat } = useRatingFormat()

  return computed<RatingTimes>(() => {
    const record = toValue(preview)
    const bare = {} as Record<Grade, string>
    const label = {} as Record<Grade, string>

    for (const grade of ALL_GRADES) {
      bare[grade] = getRatingTimeCompact(grade, record)
      label[grade] = getRatingTimeFormat(grade, record)
    }

    return { bare, label }
  })
}
