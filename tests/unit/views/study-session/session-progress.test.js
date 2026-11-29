import { describe, test, expect } from 'vite-plus/test'
import {
  activeCardOf,
  activeId,
  cardsOf,
  currentIndex,
  decksOf,
  hasPendingSaves,
  isEnding,
  lifecycleOf,
  nextId,
  recordOf,
  passesOf,
  resultsOf,
  reviewedCount
} from '@/views/study-session/session-progress'

function entry(card_id, save, { passed = true, difficulty = 1, prior = { difficulty: 0 } } = {}) {
  return { card_id, result: { card_id, passed }, review: { difficulty }, prior, save }
}

function live(record, cards = new Map(), decks = []) {
  return { status: 'live', record, cards, decks }
}

function booting(status) {
  return { status, deck_ids: [1], attempt: 1, decks: [{ id: 1 }] }
}

function record(queue, entries = [], phase = 'studying') {
  return { session_id: 's1', deck_ids: [1], queue, phase, entries }
}

describe('lifecycleOf / isEnding', () => {
  const EXPECTED = {
    loading: [booting('loading'), 'loading', false],
    'load-failed': [booting('load-failed'), 'loading', false],
    released: [{ status: 'released' }, 'loading', false],
    cover: [live(record([1], [], 'cover')), 'cover', false],
    studying: [live(record([1])), 'studying', false],
    ending: [live(record([1], [], 'ending')), 'studying', true],
    summary: [live(record([1], [], 'summary')), 'summary', false]
  }

  test.each(Object.keys(EXPECTED))('%s', (name) => {
    const [from, lifecycle, ending] = EXPECTED[name]

    expect(lifecycleOf(from)).toBe(lifecycle)
    expect(isEnding(from)).toBe(ending)
  })
})

describe('recordOf / decksOf', () => {
  test('read the record and decks of a live session', () => {
    const session = live(record([1]), new Map(), [{ id: 2 }])

    expect(recordOf(session)).toBe(session.record)
    expect(decksOf(session)).toBe(session.decks)
  })

  test('a booting session has decks but no record', () => {
    const session = booting('load-failed')

    expect(recordOf(session)).toBeNull()
    expect(decksOf(session)).toBe(session.decks)
  })

  test('a released session has neither', () => {
    expect(recordOf({ status: 'released' })).toBeNull()
    expect(decksOf({ status: 'released' })).toEqual([])
  })
})

describe('queue position', () => {
  const CASES = {
    'nothing reviewed': [record([1, 2, 3]), 1, 0, 2, 0],
    'first reviewed': [record([1, 2, 3], [entry(1, 'saved')]), 2, 1, 3, 1],
    'a pending entry counts as reviewed': [record([1, 2, 3], [entry(1, 'pending')]), 2, 1, 3, 1],
    'a failed entry is served again but not counted': [
      record([1, 2, 3], [entry(1, 'failed')]),
      1,
      0,
      2,
      0
    ],
    'a failed entry is not served once the session is ending': [
      record([1, 2, 3], [entry(1, 'failed')], 'ending'),
      2,
      1,
      3,
      0
    ],
    'next skips reviewed cards': [record([1, 2, 3], [entry(2, 'saved')]), 1, 0, 3, 1],
    'all reviewed': [record([1, 2], [entry(1, 'saved'), entry(2, 'saved')]), null, 2, null, 2],
    'a dropped reviewed card is not counted': [record([2, 3], [entry(1, 'saved')]), 2, 0, 3, 0]
  }

  test.each(Object.keys(CASES))('%s', (name) => {
    const [from, active, index, next, reviewed] = CASES[name]

    expect(activeId(from)).toBe(active)
    expect(currentIndex(from)).toBe(index)
    expect(nextId(from)).toBe(next)
    expect(reviewedCount(from)).toBe(reviewed)
  })
})

describe('results', () => {
  const ENTRIES = [
    entry(1, 'saved'),
    entry(2, 'pending'),
    entry(3, 'failed'),
    entry(4, 'saved', { passed: false })
  ]

  test('resultsOf keeps every entry, failed and dropped cards included', () => {
    const results = resultsOf(record([2, 3, 4], ENTRIES))

    expect(results.map((r) => r.card_id)).toEqual([1, 2, 3, 4])
  })

  test('hasPendingSaves sees a pending entry for a dropped card', () => {
    expect(hasPendingSaves(record([1], ENTRIES))).toBe(true)
    expect(hasPendingSaves(record([1], [entry(1, 'saved')]))).toBe(false)
  })
})

describe('rewards', () => {
  test('passesOf counts passed entries whatever their save, including dropped cards', () => {
    const entries = [
      entry(1, 'saved'),
      entry(2, 'pending'),
      entry(3, 'failed'),
      entry(4, 'saved', { passed: false })
    ]

    const passes = passesOf(record([], entries))

    expect(passes.map((e) => e.card_id)).toEqual([1, 2, 3])
  })
})

describe('cardsOf', () => {
  test('projects the queue onto the session cards, stamping state and the graded review', () => {
    const content = new Map([
      [1, { id: 1, front_text: 'a', review: { difficulty: 5 } }],
      [2, { id: 2, front_text: 'b', review: { difficulty: 6 } }]
    ])

    const session = live(record([1, 2, 3], [entry(1, 'pending', { difficulty: 2 })]), content)

    const cards = cardsOf(session)

    expect(cards).toEqual([
      { id: 1, front_text: 'a', review: { difficulty: 2 }, state: 'pending' },
      { id: 2, front_text: 'b', review: { difficulty: 6 }, state: 'unreviewed' }
    ])
  })

  test('a failed card carries the review it was graded from, ready to grade again', () => {
    const content = new Map([[1, { id: 1, front_text: 'a', review: { difficulty: 5 } }]])
    const failed = entry(1, 'failed', { difficulty: 2, prior: { difficulty: 4 } })

    const cards = cardsOf(live(record([1], [failed]), content))

    expect(cards).toEqual([{ id: 1, front_text: 'a', review: { difficulty: 4 }, state: 'failed' }])
  })

  test('a session that is not live has no cards', () => {
    expect(cardsOf(booting('loading'))).toEqual([])
  })
})

describe('activeCardOf', () => {
  test('is the first unserved queue card, projected with its state', () => {
    const content = new Map([
      [1, { id: 1, review: { difficulty: 5 } }],
      [2, { id: 2, review: { difficulty: 6 } }]
    ])

    const active = activeCardOf(live(record([1, 2], [entry(1, 'saved')]), content))

    expect(active).toEqual({ id: 2, review: { difficulty: 6 }, state: 'unreviewed' })
  })

  test('is undefined once every card is served', () => {
    const content = new Map([[1, { id: 1, review: {} }]])

    expect(activeCardOf(live(record([1], [entry(1, 'saved')]), content))).toBeUndefined()
  })

  test('is undefined outside a live session', () => {
    expect(activeCardOf(booting('loading'))).toBeUndefined()
  })
})
