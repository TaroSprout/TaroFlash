import { describe, test, expect } from 'vite-plus/test'
import { parseSnapshot, restoreInputOf, snapshotOf } from '@/views/study-session/session-snapshot'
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
  test('writes a v3 snapshot of the identity, the queue and every entry, dropped cards included', () => {
    const entries = [entry(1, 'saved'), entry(2, 'pending'), entry(3, 'failed'), entry(9, 'saved')]

    expect(snapshotOf(record({ entries }))).toEqual({
      version: 3,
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
      { card_id: 1, passed: false, weight: 1 },
      { card_id: 2, passed: true, weight: 0.5 },
      { card_id: 1, passed: true, weight: 0.25 }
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
      version: 3,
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

  const ANSWERS = [
    { card_id: 1, passed: false, weight: 1 },
    { card_id: 1, passed: true, weight: 0.4 }
  ]

  test('keeps the answers in order', () => {
    expect(restoreInputOf(snapshot({ answers: ANSWERS }), content, NOW).answers).toEqual(ANSWERS)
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

  test('round-trips the retrievability through the snapshot', () => {
    const graded = { ...entry(3, 'failed'), retrievability: 0.5 }
    const live = record({ entries: [graded] })
    const input = restoreInputOf(snapshotOf(live), content, NOW)

    expect(input.entries).toEqual([graded])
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

describe('parseSnapshot', () => {
  function stored(overrides = {}) {
    return {
      version: 3,
      session_id: 's1',
      deck_ids: [1],
      queue: [1, 2],
      entries: [entry(1, 'saved')],
      sides: {},
      closed: false,
      completed: false,
      ...overrides
    }
  }

  test('accepts a current-shape snapshot as written', () => {
    expect(parseSnapshot(stored())).toEqual(stored())
  })

  test('round-trips a live record through its snapshot and storage', () => {
    const live = record({ entries: [entry(1, 'saved')], sides: { 2: 'back' }, answers: [] })
    const written = JSON.parse(JSON.stringify(snapshotOf(live)))

    expect(parseSnapshot(written)).toEqual(snapshotOf(live))
  })

  test.each([
    ['nothing', undefined],
    ['not an object', 'snapshot'],
    ['the v2 version', { version: 2 }],
    ['no version (v1)', { version: undefined }],
    ['no session id', { session_id: undefined }],
    ['no deck ids', { deck_ids: undefined }],
    ['deck ids that are not ids', { deck_ids: ['1'] }],
    ['no queue', { queue: undefined }],
    ['a queue that is not ids', { queue: [1, null] }],
    ['no entries', { entries: undefined }],
    ['no sides', { sides: undefined }],
    ['sides as a list', { sides: [] }],
    ['closed that is not a flag', { closed: 'no' }],
    ['completed that is not a flag', { completed: 'studying' }]
  ])('rejects a snapshot with %s', (_name, overrides) => {
    const value =
      overrides === undefined || typeof overrides === 'string' ? overrides : stored(overrides)

    expect(parseSnapshot(value)).toBeUndefined()
  })

  test.each([
    ['not an object', 'entry'],
    ['no card id', { ...entry(1, 'saved'), card_id: undefined }],
    ['no result', { ...entry(1, 'saved'), result: undefined }],
    ['a result without a pass flag', { ...entry(1, 'saved'), result: { card_id: 1 } }],
    ['no review', { ...entry(1, 'saved'), review: null }],
    ['no prior', { ...entry(1, 'saved'), prior: undefined }],
    ['an unknown save status', { ...entry(1, 'saved'), save: 'lost' }]
  ])('rejects a snapshot whose entry has %s', (_name, bad) => {
    expect(parseSnapshot(stored({ entries: [entry(2, 'saved'), bad] }))).toBeUndefined()
  })

  test('keeps the retrievability an entry was graded at', () => {
    const entries = [{ ...entry(1, 'pending'), retrievability: 0.6 }]

    expect(parseSnapshot(stored({ entries })).entries[0].retrievability).toBe(0.6)
  })

  test.each([
    ['a string', '0.5'],
    ['a boolean', true],
    ['an object', { 0: 1 }],
    ['null', null]
  ])('drops a retrievability stored as %s instead of trusting it', (_, retrievability) => {
    const entries = [{ ...entry(1, 'pending'), retrievability }]

    expect(parseSnapshot(stored({ entries })).entries[0]).not.toHaveProperty('retrievability')
  })

  test('keeps the rolled sides by card id, dropping anything that is not a side', () => {
    const sides = { 1: 'back', 2: 'front', 3: 'sideways', x: 'back' }

    expect(parseSnapshot(stored({ sides })).sides).toEqual({ 1: 'back', 2: 'front' })
  })

  const AWARDED = { pass_clips: [5, 11], close_calls: 1, hot_streak: true }

  test('keeps the awards already paid', () => {
    expect(parseSnapshot(stored({ awarded: AWARDED })).awarded).toEqual(AWARDED)
  })

  test.each([
    ['absent', undefined],
    ['not an object', 'paid'],
    ['clips that are not counts', { ...AWARDED, pass_clips: ['5'] }],
    ['a close-call count that is not a number', { ...AWARDED, close_calls: '1' }],
    ['a hot streak that is not a flag', { ...AWARDED, hot_streak: 1 }]
  ])('drops paid awards that are %s, keeping the snapshot', (_name, awarded) => {
    const parsed = parseSnapshot(stored({ awarded }))

    expect(parsed).toBeDefined()
    expect(parsed).not.toHaveProperty('awarded')
  })

  const ANSWERS = [
    { card_id: 1, passed: false, weight: 1 },
    { card_id: 1, passed: true, weight: 0.4 }
  ]

  test('keeps the answers in order', () => {
    expect(parseSnapshot(stored({ answers: ANSWERS })).answers).toEqual(ANSWERS)
  })

  test.each([
    ['absent', undefined],
    ['not a list', 'answers'],
    ['an answer without a card id', [{ passed: true }]],
    ['an answer that is not a flag', [{ card_id: 1, passed: 'yes', weight: 1 }]],
    ['an answer without a weight', [{ card_id: 1, passed: true }]],
    ['an answer whose weight is not a number', [{ card_id: 1, passed: true, weight: '1' }]],
    ['an answer whose weight is not finite', [{ card_id: 1, passed: true, weight: null }]]
  ])('drops answers that are %s, keeping the snapshot', (_name, answers) => {
    const parsed = parseSnapshot(stored({ answers }))

    expect(parsed).toBeDefined()
    expect(parsed).not.toHaveProperty('answers')
  })
})
