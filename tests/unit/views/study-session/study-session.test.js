import { describe, test, expect } from 'vite-plus/test'
import { seed, start } from '@/views/study-session/session-record'
import { contentOf, liveSession, reduce, stepSession } from '@/views/study-session/study-session'

const AT = new Date('2026-03-01T12:00:00Z')

const SESSION = { session_id: 's1', deck_ids: [1], sides: {} }

function card(id, overrides = {}) {
  return { id, deck_id: 1, front_text: `front ${id}`, review: { difficulty: id }, ...overrides }
}

function live(queue, cards = queue.map((id) => card(id)), phase = 'studying') {
  const record = { ...SESSION, queue, phase, entries: [], answers: [], closed: false }
  const content = new Map(cards.map((c) => [c.id, c]))

  return { status: 'live', record, cards: content }
}

describe('contentOf', () => {
  test('keys the cards by id in the order given', () => {
    const content = contentOf([card(2), card(1)], AT)

    expect([...content.keys()]).toEqual([2, 1])
  })

  test('keeps a review the card already has', () => {
    const content = contentOf([card(1)], AT)

    expect(content.get(1).review).toEqual({ difficulty: 1 })
  })

  test('gives a never-reviewed card an empty review dated at the given time', () => {
    const content = contentOf([card(1, { review: null })], AT)

    expect(content.get(1).review.due).toEqual(AT)
  })
})

describe('liveSession', () => {
  test('wraps a record transition with its cards, passing the effects through', () => {
    const cards = new Map([[1, card(1)]])
    const transition = seed({ ...SESSION, queue: [] })

    const { state, effects } = liveSession(transition, cards)

    expect(state).toEqual({ status: 'live', record: transition.record, cards })
    expect(effects).toBe(transition.effects)
  })
})

describe('stepSession', () => {
  test('lifts a record step onto the session, keeping its cards', () => {
    const before = live([1], undefined, 'cover')

    const { state, effects } = stepSession(before, start)

    expect(state.record.phase).toBe('studying')
    expect(state.cards).toBe(before.cards)
    expect(effects).toEqual([])
  })

  test('a step that leaves the record alone leaves the session alone', () => {
    const before = live([1])

    const { state } = stepSession(before, start)

    expect(state).toBe(before)
  })
})

describe('card-edited', () => {
  test('patches the edited card and leaves the record alone', () => {
    const before = live([1, 2])

    const { state, effects } = reduce(before, {
      type: 'card-edited',
      card_id: 1,
      values: { front_text: 'Edited' }
    })

    expect(state.cards.get(1).front_text).toBe('Edited')
    expect(state.cards.get(2)).toBe(before.cards.get(2))
    expect(state.record).toBe(before.record)
    expect(effects).toEqual([])
  })

  test('never mutates the previous cards', () => {
    const before = live([1])

    reduce(before, { type: 'card-edited', card_id: 1, values: { front_text: 'Edited' } })

    expect(before.cards.get(1).front_text).toBe('front 1')
  })

  test('an edit to a card outside the session changes nothing', () => {
    const before = live([1])

    const { state } = reduce(before, {
      type: 'card-edited',
      card_id: 9,
      values: { front_text: 'Edited' }
    })

    expect(state).toBe(before)
  })
})

describe('card-removed', () => {
  test('drops the card from the queue, serving the next one', () => {
    const before = live([1, 2])

    const { state, effects } = reduce(before, { type: 'card-removed', card_id: 1 })

    expect(state.record.queue).toEqual([2])
    expect(state.cards).toBe(before.cards)
    expect(effects).toEqual([])
  })

  test('removing the last card ends the session with its flush and close', () => {
    const before = live([1])

    const { state, effects } = reduce(before, { type: 'card-removed', card_id: 1 })

    expect(state.record.phase).toBe('summary')
    expect(effects).toEqual([{ kind: 'flush' }, { kind: 'close' }])
  })

  test('removing a card outside the queue changes nothing', () => {
    const before = live([1])

    const { state } = reduce(before, { type: 'card-removed', card_id: 9 })

    expect(state).toBe(before)
  })
})
