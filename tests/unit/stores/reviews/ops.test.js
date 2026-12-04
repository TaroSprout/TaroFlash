import { describe, test, expect } from 'vite-plus/test'
import { parseOp, reviewOp } from '@/stores/reviews/ops'

function rating({ card_id = 7, session_id = 's1', review = '2026-01-01T10:00:00.000Z' } = {}) {
  return {
    card_id,
    deck_id: 3,
    session_id,
    card: {
      due: new Date('2026-01-02T10:00:00.000Z'),
      stability: 2.5,
      difficulty: 5,
      elapsed_days: 0,
      scheduled_days: 1,
      learning_steps: 0,
      reps: 1,
      lapses: 0,
      state: 1,
      last_review: new Date(review)
    },
    log: {
      rating: 3,
      state: 0,
      due: new Date('2026-01-01T09:00:00.000Z'),
      stability: 2.5,
      difficulty: 5,
      elapsed_days: 0,
      last_elapsed_days: 0,
      scheduled_days: 1,
      learning_steps: 0,
      review: new Date(review)
    }
  }
}

function stored(op) {
  return JSON.parse(JSON.stringify(op))
}

describe('reviewOp', () => {
  test('ids a rating by its session, card and review time', () => {
    expect(reviewOp(rating()).id).toBe('review:["s1",7,"2026-01-01T10:00:00.000Z"]')
  })

  test('the same rating saved twice gets the same id', () => {
    expect(reviewOp(rating()).id).toBe(reviewOp(rating()).id)
  })

  test('a re-grade of the same card gets its own id', () => {
    const regrade = rating({ review: '2026-01-01T10:05:00.000Z' })

    expect(reviewOp(regrade).id).not.toBe(reviewOp(rating()).id)
  })
})

describe('parseOp', () => {
  test('round-trips a stored rating with its dates revived', () => {
    const op = reviewOp(rating())

    const parsed = parseOp(stored(op))

    expect(parsed).toEqual(op)
    expect(parsed.card.due).toBeInstanceOf(Date)
    expect(parsed.card.last_review).toBeInstanceOf(Date)
    expect(parsed.log.due).toBeInstanceOf(Date)
    expect(parsed.log.review).toBeInstanceOf(Date)
  })

  test('keeps a card that has never been reviewed', () => {
    const op = reviewOp(rating())
    const never_reviewed = { ...op, card: { ...op.card, last_review: null } }

    expect(parseOp(stored(never_reviewed)).card.last_review).toBeNull()
  })

  test.each([
    ['not an object', 'review'],
    ['a missing card id', { ...stored(reviewOp(rating())), card_id: undefined }],
    ['a missing session id', { ...stored(reviewOp(rating())), session_id: 4 }],
    ['a card that is not an object', { ...stored(reviewOp(rating())), card: 'x' }],
    [
      'a card missing a count',
      { ...stored(reviewOp(rating())), card: { ...stored(rating().card), reps: 'x' } }
    ],
    [
      'a card with an unreadable due date',
      { ...stored(reviewOp(rating())), card: { ...stored(rating().card), due: 'soon' } }
    ],
    [
      'a card with an unreadable last review',
      { ...stored(reviewOp(rating())), card: { ...stored(rating().card), last_review: 'x' } }
    ],
    [
      'a log missing its rating',
      { ...stored(reviewOp(rating())), log: { ...stored(rating().log), rating: undefined } }
    ],
    [
      'a log with no review time',
      { ...stored(reviewOp(rating())), log: { ...stored(rating().log), review: null } }
    ]
  ])('rejects %s', (_, entry) => {
    expect(parseOp(entry)).toBeUndefined()
  })
})
