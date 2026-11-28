import type { CardReviewResult } from '@type/study-session'
import type { ReviewEntry, SaveStatus, SessionRecord } from './session-record'
import { bonusLevel } from './session-rewards'

export type StudyCard = Card & { state: ReviewState }

type ReviewState = 'unreviewed' | SaveStatus

export type SessionState = 'loading' | 'cover' | 'studying' | 'summary'

export function lifecycleOf(record: SessionRecord | null): SessionState {
  if (record === null) return 'loading'
  if (record.phase === 'ending') return 'studying'

  return record.phase
}

export function isEnding(record: SessionRecord | null): boolean {
  return record?.phase === 'ending'
}

export function entryOf(record: SessionRecord, card_id: number): ReviewEntry | undefined {
  return record.entries.find((entry) => entry.card_id === card_id)
}

export function isServing(record: SessionRecord): boolean {
  return record.phase === 'cover' || record.phase === 'studying'
}

export function activeId(record: SessionRecord): number | null {
  return record.queue.find((id) => isUnserved(record, id)) ?? null
}

export function currentIndex(record: SessionRecord): number {
  const active = activeId(record)

  if (active === null) return record.queue.length

  return record.queue.indexOf(active)
}

export function nextId(record: SessionRecord): number | null {
  const start = currentIndex(record) + 1
  const after = record.queue.slice(start)

  return after.find((id) => isUnserved(record, id)) ?? null
}

function isUnserved(record: SessionRecord, card_id: number): boolean {
  const save = entryOf(record, card_id)?.save

  if (save === undefined) return true

  return save === 'failed' && isServing(record)
}

export function reviewedCount(record: SessionRecord): number {
  const counted = record.queue.filter((id) => {
    const save = entryOf(record, id)?.save

    return save === 'pending' || save === 'saved'
  })

  return counted.length
}

export function hasPendingSaves(record: SessionRecord): boolean {
  return record.entries.some((entry) => entry.save === 'pending')
}

export function resultsOf(record: SessionRecord): CardReviewResult[] {
  return record.entries.map((entry) => entry.result)
}

export function durableEntries(record: SessionRecord): ReviewEntry[] {
  return record.entries.filter(
    (entry) => entry.save === 'saved' && record.queue.includes(entry.card_id)
  )
}

export function passesOf(record: SessionRecord): ReviewEntry[] {
  return record.entries.filter((entry) => entry.result.passed)
}

export function bonusLevelOf(record: SessionRecord): number {
  const difficulties = passesOf(record).map((entry) => entry.review.difficulty)

  return bonusLevel(difficulties)
}

export function cardsOf(record: SessionRecord, content: ReadonlyMap<number, Card>): StudyCard[] {
  return record.queue.flatMap((id): StudyCard[] => {
    const card = content.get(id)

    if (!card) return []

    const entry = entryOf(record, id)

    if (!entry) return [{ ...card, state: 'unreviewed' }]

    return [{ ...card, review: gradedReviewOf(entry), state: entry.save }]
  })
}

function gradedReviewOf(entry: ReviewEntry): Review {
  return entry.save === 'failed' ? entry.prior : entry.review
}
