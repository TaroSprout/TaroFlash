import type { CardReviewResult } from '@type/study-session'
import type { ReviewEntry, SaveStatus, SessionRecord } from './session-record-types'
import type { StudySession } from './session-types'

export type StudyCard = Card & { state: ReviewState }

type ReviewState = 'unreviewed' | SaveStatus

export type SessionState = 'loading' | 'cover' | 'studying' | 'summary'

const NO_DECKS: readonly SessionDeck[] = []

export function lifecycleOf(session: StudySession): SessionState {
  if (session.status !== 'live') return 'loading'
  if (session.record.phase === 'ending') return 'studying'

  return session.record.phase
}

export function isEnding(session: StudySession): boolean {
  return recordOf(session)?.phase === 'ending'
}

export function recordOf(session: StudySession): SessionRecord | null {
  return session.status === 'live' ? session.record : null
}

export function decksOf(session: StudySession): readonly SessionDeck[] {
  return session.status === 'released' ? NO_DECKS : session.decks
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

export function passesOf(record: SessionRecord): ReviewEntry[] {
  return record.entries.filter((entry) => entry.result.passed)
}

export function cardsOf(session: StudySession): StudyCard[] {
  if (session.status !== 'live') return []

  const { record, cards } = session

  return record.queue.flatMap((id): StudyCard[] => {
    const card = cards.get(id)

    if (!card) return []

    const entry = entryOf(record, id)

    return [studyCardOf(card, entry)]
  })
}

export function activeCardOf(session: StudySession): StudyCard | undefined {
  const record = recordOf(session)
  const id = record ? activeId(record) : null

  return cardsOf(session).find((card) => card.id === id)
}

export function studyCardOf(card: Card, entry: ReviewEntry | undefined): StudyCard {
  if (!entry) return { ...card, state: 'unreviewed' }

  return { ...card, review: gradedReviewOf(entry), state: entry.save }
}

function gradedReviewOf(entry: ReviewEntry): Review {
  return entry.save === 'failed' ? entry.prior : entry.review
}
