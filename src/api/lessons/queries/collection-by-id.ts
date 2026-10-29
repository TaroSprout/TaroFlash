import { useQuery } from '@pinia/colada'
import { toValue, type MaybeRefOrGetter } from 'vue'
import { fetchLessonCollection } from '../db'

export function useLessonCollectionQuery(id: MaybeRefOrGetter<number>) {
  return useQuery({
    key: () => ['lesson-collection', toValue(id)],
    query: () => fetchLessonCollection(toValue(id)),
    enabled: () => toValue(id) > 0 // An id of 0 means no collection is known yet; don't fetch.
  })
}
