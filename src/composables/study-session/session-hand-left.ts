import { entryOf } from './session-progress'
import type { SessionRecord } from './session-record-types'

export type HandLeft = { left: number; size: number }

export function handLeftOf(record: SessionRecord): HandLeft {
  const unserved = record.queue.filter((id) => entryOf(record, id) === undefined)

  return { left: unserved.length, size: record.queue.length }
}
