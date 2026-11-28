import { describe, test, expect } from 'vite-plus/test'
import { restoreInputOf, snapshotOf } from '@/views/study-session/session-snapshot'
import { restore } from '@/views/study-session/session-record'

const NOW = new Date('2026-01-01T00:00:00Z')

function entry(card_id, save, review = { difficulty: 1 }) {
  return { card_id, result: { card_id, passed: true }, review, save }
}

function record(overrides = {}) {
  return {
    session_id: 's1',
    deck_ids: [1, 2],
    queue: [1, 2, 3],
    phase: 'studying',
    entries: [],
    ...overrides
  }
}

describe('snapshotOf', () => {
  test('carries the identity, the queue and only durable in-queue results', () => {
    const entries = [entry(1, 'saved'), entry(2, 'pending'), entry(3, 'failed'), entry(9, 'saved')]

    expect(snapshotOf(record({ entries }))).toEqual({
      session_id: 's1',
      deck_ids: [1, 2],
      card_ids: [1, 2, 3],
      results: [{ card_id: 1, passed: true }],
      completed: false
    })
  })

  const PHASES = { cover: false, studying: false, ending: false, summary: true }

  test.each(Object.keys(PHASES))('completed in %s', (phase) => {
    expect(snapshotOf(record({ phase })).completed).toBe(PHASES[phase])
  })
})

describe('restoreInputOf', () => {
  const content = new Map([
    [1, { id: 1, review: { difficulty: 4 } }],
    [2, { id: 2, review: null }]
  ])

  function snapshot(overrides = {}) {
    return {
      session_id: 's1',
      deck_ids: [2, 1],
      card_ids: [1, 2, 3],
      results: [{ card_id: 1, passed: true }],
      completed: true,
      ...overrides
    }
  }

  test('keeps the identity and completed flag, and queues only fetched cards', () => {
    const input = restoreInputOf(snapshot(), content, NOW)

    expect(input).toMatchObject({
      session_id: 's1',
      deck_ids: [2, 1],
      queue: [1, 2],
      completed: true
    })
  })

  test('restores each result as a saved entry carrying the fetched review', () => {
    const [restored] = restoreInputOf(snapshot(), content, NOW).entries

    expect(restored).toEqual({
      card_id: 1,
      result: { card_id: 1, passed: true },
      review: { difficulty: 4 },
      save: 'saved'
    })
  })

  test('falls back to an empty review for a result whose card has none', () => {
    const results = [{ card_id: 2, passed: true }]
    const [restored] = restoreInputOf(snapshot({ results }), content, NOW).entries

    expect(restored.review.reps).toBe(0)
  })

  test('round-trips a live record through its snapshot', () => {
    const live = record({ entries: [entry(1, 'saved', { difficulty: 4 })] })
    const input = restoreInputOf(snapshotOf(live), content, NOW)
    const { record: restored } = restore(input)

    expect(restored.session_id).toBe(live.session_id)
    expect(restored.deck_ids).toEqual(live.deck_ids)
    expect(restored.entries).toEqual(live.entries)
  })
})
