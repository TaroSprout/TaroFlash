import { describe, expect, test } from 'vite-plus/test'
import { firstPer } from '@shared/rewards/events/first-per.ts'
import { E1, E2, E3, E4, ev, finished, rated } from '../fixtures.js'

const byCard = (event) => event.payload.card_id
const passed = (event) => event.payload.rating >= 3

describe('firstPer', () => {
  test('returns the first matching event per key in input order', () => {
    const events = [
      ev(rated(E1, 'b', 's1', 4)),
      ev(rated(E2, 'a', 's1', 3)),
      ev(rated(E3, 'b', 's1', 3))
    ]

    expect(firstPer(events, 'card.rated', byCard, passed).map(({ id }) => id)).toEqual([E1, E2])
  })

  test('an earlier non-matching event does not block a later match', () => {
    const events = [ev(rated(E1, 'a', 's1', 1)), ev(rated(E2, 'a', 's1', 4))]

    expect(firstPer(events, 'card.rated', byCard, passed).map(({ id }) => id)).toEqual([E2])
  })

  test('ignores other event types', () => {
    const events = [ev(finished(E4))]

    expect(firstPer(events, 'card.rated', byCard, () => true)).toEqual([])
  })

  test('is empty for no events', () => {
    expect(firstPer([], 'card.rated', byCard, () => true)).toEqual([])
  })
})
