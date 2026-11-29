import { describe, test, expect } from 'vite-plus/test'
import { restoreInputOf, snapshotOf } from '@/views/study-session/session-snapshot'
import { restore } from '@/views/study-session/session-record'

const NOW = new Date('2026-01-01T00:00:00Z')

function entry(card_id, save, review = { difficulty: 1 }) {
  return { card_id, result: { card_id, passed: true }, review, prior: { reps: 0 }, save }
}

function record(overrides = {}) {
  return {
    session_id: 's1',
    deck_ids: [1, 2],
    queue: [1, 2, 3],
    phase: 'studying',
    entries: [],
    sides: {},
    closed: false,
    ...overrides
  }
}

describe('snapshotOf', () => {
  test('writes a v2 snapshot of the identity, the queue and every entry, dropped cards included', () => {
    const entries = [entry(1, 'saved'), entry(2, 'pending'), entry(3, 'failed'), entry(9, 'saved')]

    expect(snapshotOf(record({ entries }))).toEqual({
      version: 2,
      session_id: 's1',
      deck_ids: [1, 2],
      queue: [1, 2, 3],
      entries,
      sides: {},
      closed: false,
      completed: false
    })
  })

  const PHASES = { cover: false, studying: false, ending: true, summary: true }

  test('writes the awards already paid', () => {
    const awarded = { pass_clips: [5], close_calls: 0, hot_streak: false }

    expect(snapshotOf(record({ awarded })).awarded).toEqual(awarded)
  })

  test('writes every answer in the order it was given', () => {
    const answers = [
      { card_id: 1, passed: false },
      { card_id: 2, passed: true },
      { card_id: 1, passed: true }
    ]

    expect(snapshotOf(record({ answers })).answers).toEqual(answers)
  })

  test('writes the rolled sides', () => {
    expect(snapshotOf(record({ sides: { 2: 'back' } })).sides).toEqual({ 2: 'back' })
  })

  test.each([true, false])('writes closed as %s', (closed) => {
    expect(snapshotOf(record({ closed })).closed).toBe(closed)
  })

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
      version: 2,
      session_id: 's1',
      deck_ids: [2, 1],
      queue: [1, 2, 3],
      entries: [entry(1, 'saved', { difficulty: 9 })],
      sides: {},
      closed: false,
      completed: true,
      ...overrides
    }
  }

  const AWARDED = { pass_clips: [5, 11], close_calls: 1, hot_streak: true }

  test('keeps the awards already paid', () => {
    expect(restoreInputOf(snapshot({ awarded: AWARDED }), content, NOW).awarded).toEqual(AWARDED)
  })

  test.each([
    ['absent', undefined],
    ['not an object', 'paid'],
    ['clips that are not counts', { ...AWARDED, pass_clips: ['5'] }],
    ['a close-call count that is not a number', { ...AWARDED, close_calls: '1' }],
    ['a hot streak that is not a flag', { ...AWARDED, hot_streak: 1 }]
  ])('drops paid awards that are %s', (_name, awarded) => {
    expect(restoreInputOf(snapshot({ awarded }), content, NOW).awarded).toBeUndefined()
  })

  const ANSWERS = [
    { card_id: 1, passed: false },
    { card_id: 1, passed: true }
  ]

  test('keeps the answers in order', () => {
    expect(restoreInputOf(snapshot({ answers: ANSWERS }), content, NOW).answers).toEqual(ANSWERS)
  })

  test.each([
    ['absent', undefined],
    ['not a list', 'answers'],
    ['an answer without a card id', [{ passed: true }]],
    ['an answer that is not a flag', [{ card_id: 1, passed: 'yes' }]]
  ])('drops answers that are %s', (_name, answers) => {
    expect(restoreInputOf(snapshot({ answers }), content, NOW).answers).toBeUndefined()
  })

  test('keeps the identity, closed and completed flags, and queues only fetched cards', () => {
    const input = restoreInputOf(snapshot({ closed: true }), content, NOW)

    expect(input).toMatchObject({
      session_id: 's1',
      deck_ids: [2, 1],
      queue: [1, 2],
      closed: true,
      completed: true
    })
  })

  test('restores each entry with its save status and prior, carrying the fetched review', () => {
    const [restored] = restoreInputOf(snapshot(), content, NOW).entries

    expect(restored).toEqual({
      card_id: 1,
      result: { card_id: 1, passed: true },
      review: { difficulty: 4 },
      prior: { reps: 0 },
      save: 'saved'
    })
  })

  test.each(['pending', 'failed'])(
    'keeps the graded review of a %s entry, since the fetch still holds the prior',
    (save) => {
      const entries = [entry(1, save, { difficulty: 9 })]
      const [restored] = restoreInputOf(snapshot({ entries }), content, NOW).entries

      expect(restored).toEqual(entry(1, save, { difficulty: 9 }))
    }
  )

  test('falls back to an empty review for an entry whose card has none', () => {
    const entries = [entry(2, 'saved')]
    const [restored] = restoreInputOf(snapshot({ entries }), content, NOW).entries

    expect(restored.review.reps).toBe(0)
  })

  test.each(['saved', 'pending', 'failed'])(
    'keeps a %s entry whose card was not fetched, with its own review',
    (save) => {
      const entries = [entry(3, save, { difficulty: 6 })]
      const input = restoreInputOf(snapshot({ entries }), content, NOW)

      expect(input.queue).not.toContain(3)
      expect(input.entries).toEqual([entry(3, save, { difficulty: 6 })])
    }
  )

  test.each(['saved', 'pending'])(
    'keeps the retrievability a %s entry was graded at, so its close call survives',
    (save) => {
      const entries = [{ ...entry(1, save), retrievability: 0.6 }]
      const [restored] = restoreInputOf(snapshot({ entries }), content, NOW).entries

      expect(restored.retrievability).toBe(0.6)
    }
  )

  test.each([
    ['a string', '0.5'],
    ['a boolean', true],
    ['an object', { 0: 1 }],
    ['null', null]
  ])('drops a retrievability stored as %s instead of trusting it', (_, retrievability) => {
    const entries = [{ ...entry(1, 'pending'), retrievability }]
    const [restored] = restoreInputOf(snapshot({ entries }), content, NOW).entries

    expect(restored).not.toHaveProperty('retrievability')
  })

  test('round-trips the retrievability through the snapshot', () => {
    const graded = { ...entry(3, 'failed'), retrievability: 0.5 }
    const live = record({ entries: [graded] })
    const input = restoreInputOf(snapshotOf(live), content, NOW)

    expect(input.entries).toEqual([graded])
  })

  test('restores the rolled sides by card id, dropping anything that is not a side', () => {
    const sides = { 1: 'back', 2: 'front', 3: 'sideways', x: 'back' }
    const input = restoreInputOf(snapshot({ sides }), content, NOW)

    expect(input.sides).toEqual({ 1: 'back', 2: 'front' })
    expect(input.sides[1]).toBe('back')
  })

  test('round-trips a live record through its snapshot', () => {
    const live = record({ entries: [entry(1, 'saved', { difficulty: 4 })], sides: { 2: 'back' } })
    const input = restoreInputOf(snapshotOf(live), content, NOW)
    const { record: restored } = restore({ ...input, rolls: [] })

    expect(restored.session_id).toBe(live.session_id)
    expect(restored.deck_ids).toEqual(live.deck_ids)
    expect(restored.entries).toEqual(live.entries)
    expect(restored.sides).toEqual(live.sides)
  })
})
