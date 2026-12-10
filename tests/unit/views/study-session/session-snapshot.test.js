import { describe, test, expect } from 'vite-plus/test'
import { restoreInputOf, snapshotOf } from '@/views/study-session/session-snapshot'
import { parseSnapshot } from '@/views/study-session/session-snapshot-parse'
import { grade } from '@/views/study-session/session-grading'
import { DEALT_CARD, scheduledGrade } from '@tests/fixtures/study-session'
import { restore, start, stop } from '@/views/study-session/session-record'
import { openOfferOf } from '@/views/study-session/session-hand-play'
import { activeId } from '@/views/study-session/session-progress'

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
    loadout: [],
    ...overrides
  }
}

describe('snapshotOf', () => {
  test('writes a v5 snapshot of the identity, the queue and every entry, dropped cards included', () => {
    const entries = [entry(1, 'saved'), entry(2, 'pending'), entry(3, 'failed'), entry(9, 'saved')]

    expect(snapshotOf(record({ entries }))).toEqual({
      version: 5,
      session_id: 's1',
      deck_ids: [1, 2],
      queue: [1, 2, 3],
      entries,
      sides: {},
      closed: false,
      completed: false,
      loadout: []
    })
  })

  test('writes the locked loadout', () => {
    expect(snapshotOf(record({ loadout: ['beginners_luck'] })).loadout).toEqual(['beginners_luck'])
  })

  const PHASES = { cover: false, studying: false, ending: true, summary: true }

  test('writes the running score', () => {
    const score = { points: 30, fortune: 1, scored: [2, 1], firings: [], history: [] }

    expect(snapshotOf(record({ score })).score).toEqual(score)
  })

  test('writes the rolled sides', () => {
    expect(snapshotOf(record({ sides: { 2: 'back' } })).sides).toEqual({ 2: 'back' })
  })

  test('writes the hand', () => {
    const hand = { charges: { draw_again: 2 }, played: ['draw_again'], offer: null }

    expect(snapshotOf(record({ hand })).hand).toEqual(hand)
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
      version: 5,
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

  const SCORE = { points: 8, fortune: 1, scored: [1], firings: [], history: [] }

  test('keeps the score', () => {
    expect(restoreInputOf(snapshot({ score: SCORE }), content, NOW).score).toEqual(SCORE)
  })

  test('a v5 snapshot restores its points and Fortune unchanged', () => {
    const score = { points: 13.86, fortune: 1.2, scored: [1], firings: [], history: [] }
    const parsed = parseSnapshot(snapshot({ score }))
    const input = restoreInputOf(parsed, content, NOW)

    const { record: restored } = restore(input)

    expect(restored.score.points).toBe(13.86)
    expect(restored.score.fortune).toBe(1.2)
  })

  test('keeps the points and foil answer of a card whose foil has since cleared', () => {
    const answer = {
      card_id: 1,
      passed: true,
      is_new: false,
      before_interval: 0,
      weight: 1,
      difficulty_factor: 1,
      target_retention: 0.9,
      foil: true,
      overdue: false,
      lapsed: false
    }
    const score = { ...SCORE, points: 30, history: [{ kind: 'answer', answer }] }
    const refetched = new Map([[1, { id: 1, review: { difficulty: 4 }, mods: [] }]])

    const input = restoreInputOf(parseSnapshot(snapshot({ score })), refetched, NOW)

    expect(input.score).toEqual(score)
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
    const { record: restored } = restore(input)

    expect(restored.session_id).toBe(live.session_id)
    expect(restored.deck_ids).toEqual(live.deck_ids)
    expect(restored.entries).toEqual(live.entries)
    expect(restored.sides).toEqual(live.sides)
  })

  test('round-trips the locked loadout through its snapshot', () => {
    const live = record({ loadout: ['steady_hand', 'beginners_luck'] })
    const input = restoreInputOf(snapshotOf(live), content, NOW)
    const { record: restored } = restore(input)

    expect(restored.loadout).toEqual(['steady_hand', 'beginners_luck'])
  })
})

describe('parseSnapshot', () => {
  function stored(overrides = {}) {
    return {
      version: 5,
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

  test('drops a v3 snapshot that scored in clips', () => {
    const score = { base: 0.2, fortune: 1, scored: [1], firings: [] }

    expect(parseSnapshot(stored({ version: 3, score }))).toBeUndefined()
  })

  test('round-trips a live record through its snapshot and storage', () => {
    const score = { points: 20, fortune: 1, scored: [1], firings: [], history: [] }
    const live = record({ entries: [entry(1, 'saved')], sides: { 2: 'back' }, score })
    const written = JSON.parse(JSON.stringify(snapshotOf(live)))

    expect(parseSnapshot(written)).toEqual(snapshotOf(live))
  })

  test.each([
    ['nothing', undefined],
    ['not an object', 'snapshot'],
    ['the v4 version', { version: 4 }],
    ['the v3 version', { version: 3 }],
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

  describe('the hand', () => {
    const OFFER = { key: 'draw_again', card_id: 1, offered: [2, 3], open: true }
    const HAND = { charges: { draw_again: 2 }, played: ['draw_again'], offer: OFFER }

    test('round-trips through storage with its open offer', () => {
      const live = record({ hand: HAND })
      const written = JSON.parse(JSON.stringify(snapshotOf(live)))

      expect(parseSnapshot(written).hand).toEqual(HAND)
    })

    test('leaves out a hand the snapshot does not carry', () => {
      expect(parseSnapshot(stored())).not.toHaveProperty('hand')
    })

    test.each([
      ['not an object', 'hand'],
      ['no played list', { ...HAND, played: undefined }],
      ['charges as a list', { ...HAND, charges: [] }]
    ])('drops a hand that is %s', (_name, hand) => {
      expect(parseSnapshot(stored({ hand }))).not.toHaveProperty('hand')
    })

    test('keeps only whole, non-negative charges of known hand keys', () => {
      const charges = { draw_again: 1, beginners_luck: 3, other: 2 }
      const parsed = parseSnapshot(stored({ hand: { ...HAND, charges } }))

      expect(parsed.hand.charges).toEqual({ draw_again: 1 })
      expect(
        parseSnapshot(stored({ hand: { ...HAND, charges: { draw_again: -1 } } })).hand.charges
      ).toEqual({})
      expect(
        parseSnapshot(stored({ hand: { ...HAND, charges: { draw_again: 1.5 } } })).hand.charges
      ).toEqual({})
    })

    test('keeps only known hand keys among the plays', () => {
      const played = ['draw_again', 'beginners_luck', 7]

      expect(parseSnapshot(stored({ hand: { ...HAND, played } })).hand.played).toEqual([
        'draw_again'
      ])
    })

    test.each([
      ['an unknown key', { ...OFFER, key: 'beginners_luck' }],
      ['no card id', { ...OFFER, card_id: undefined }],
      ['offered cards that are not ids', { ...OFFER, offered: ['2'] }],
      ['no open flag', { ...OFFER, open: undefined }]
    ])('drops an offer with %s', (_name, offer) => {
      expect(parseSnapshot(stored({ hand: { ...HAND, offer } })).hand.offer).toBeNull()
    })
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

  test('ignores a stored awards record, keeping the snapshot', () => {
    const parsed = parseSnapshot(stored({ awarded: { pass_clips: [5], close_calls: 1 } }))

    expect(parsed).toBeDefined()
    expect(parsed).not.toHaveProperty('awarded')
  })

  const SCORE = { points: 8, fortune: 1, scored: [1], firings: [], history: [] }

  test('keeps the score', () => {
    expect(parseSnapshot(stored({ score: SCORE })).score).toEqual(SCORE)
  })

  test('round-trips the round target through its snapshot and storage', () => {
    const written = JSON.parse(JSON.stringify(snapshotOf(record({ target: 12.5 }))))
    const parsed = parseSnapshot(written)

    expect(parsed.target).toBe(12.5)
    expect(restoreInputOf(parsed, new Map(), NOW).target).toBe(12.5)
  })

  test('leaves out a target the snapshot does not carry, restoring no round', () => {
    const parsed = parseSnapshot(stored({ target: 'high' }))
    const input = restoreInputOf(parsed, new Map(), NOW)

    expect(parsed).not.toHaveProperty('target')
    expect(restore(input).record.target).toBeNull()
  })

  test('round-trips the dealt pass facts through its snapshot and storage', () => {
    const dealt = { 1: DEALT_CARD, 2: { ...DEALT_CARD, weight: 2.5, is_new: true, foil: true } }
    const written = JSON.parse(JSON.stringify(snapshotOf(record({ dealt }))))
    const parsed = parseSnapshot(written)

    expect(parsed.dealt).toEqual(dealt)
    expect(restore(restoreInputOf(parsed, new Map(), NOW)).record.dealt).toEqual(dealt)
  })

  test.each([
    ['a key that is not a card id', { x: DEALT_CARD }],
    ['a measure that is not finite', { 1: { ...DEALT_CARD, weight: Infinity } }],
    ['a missing measure', { 1: { ...DEALT_CARD, target_retention: undefined } }],
    ['a new flag that is not a boolean', { 1: { ...DEALT_CARD, is_new: 'yes' } }],
    ['a foil flag that is not a boolean', { 1: { ...DEALT_CARD, foil: 1 } }],
    ['an overdue flag that is not a boolean', { 1: { ...DEALT_CARD, overdue: 'yes' } }],
    ['a lapsed flag that is not a boolean', { 1: { ...DEALT_CARD, lapsed: 1 } }]
  ])('drops a dealt card with %s, keeping the rest', (_, bad) => {
    const parsed = parseSnapshot(stored({ dealt: { ...bad, 2: DEALT_CARD } }))

    expect(parsed.dealt).toEqual({ 2: DEALT_CARD })
  })

  test('reads a dealt card stored without overdue or lapsed as neither, keeping it', () => {
    const { overdue: _overdue, lapsed: _lapsed, ...older } = DEALT_CARD
    const parsed = parseSnapshot(stored({ dealt: { 1: older } }))

    expect(parsed.dealt).toEqual({ 1: { ...DEALT_CARD, overdue: false, lapsed: false } })
  })

  test('round-trips the overdue and lapsed flags of a dealt card', () => {
    const dealt = { 1: { ...DEALT_CARD, overdue: true, lapsed: true } }
    const written = JSON.parse(JSON.stringify(snapshotOf(record({ dealt }))))

    expect(parseSnapshot(written).dealt).toEqual(dealt)
  })

  test('keeps only the pass facts of a dealt card', () => {
    const parsed = parseSnapshot(stored({ dealt: { 1: { ...DEALT_CARD, extra: true } } }))

    expect(parsed.dealt).toEqual({ 1: DEALT_CARD })
  })

  test('leaves out dealt facts the snapshot does not carry, restoring none', () => {
    const parsed = parseSnapshot(stored({ dealt: [DEALT_CARD] }))

    expect(parsed).not.toHaveProperty('dealt')
    expect(restore(restoreInputOf(parsed, new Map(), NOW)).record.dealt).toEqual({})
  })

  test('keeps the stored loadout', () => {
    expect(parseSnapshot(stored({ loadout: ['beginners_luck', 'steady_hand'] })).loadout).toEqual([
      'beginners_luck',
      'steady_hand'
    ])
  })

  test('leaves out a loadout the snapshot does not carry, restoring it as empty', () => {
    const parsed = parseSnapshot(stored())
    const input = restoreInputOf(parsed, new Map(), NOW)

    expect(parsed).not.toHaveProperty('loadout')
    expect(restore(input).record.loadout).toEqual([])
  })

  test('drops loadout keys no slotted power-up declares, listing each once', () => {
    const loadout = ['retired', 'beginners_luck', 7, 'beginners_luck', 'redemption', 'draw_again']

    expect(parseSnapshot(stored({ loadout })).loadout).toEqual(['beginners_luck', 'redemption'])
  })

  test('leaves out a loadout that is not a list', () => {
    expect(parseSnapshot(stored({ loadout: 'beginners_luck' }))).not.toHaveProperty('loadout')
  })

  describe('the history', () => {
    const ANSWER = {
      card_id: 1,
      passed: true,
      is_new: true,
      before_interval: 0,
      weight: 1,
      difficulty_factor: 1,
      target_retention: 0.9,
      foil: false,
      overdue: false,
      lapsed: false
    }
    const HISTORY = [
      { kind: 'answer', answer: ANSWER },
      { kind: 'hand-play', key: 'draw_again', card_id: 2, picked: 3 }
    ]

    test('round-trips through storage with both entry kinds', () => {
      const score = { ...SCORE, history: HISTORY }
      const live = record({ score })
      const written = JSON.parse(JSON.stringify(snapshotOf(live)))

      expect(parseSnapshot(written).score).toEqual(score)
    })

    test('reads answers stored without foil as not foil', () => {
      const { foil: _foil, ...older } = ANSWER
      const score = { ...SCORE, history: [{ kind: 'answer', answer: older }] }

      expect(parseSnapshot(stored({ score })).score.history).toEqual([
        { kind: 'answer', answer: ANSWER }
      ])
    })

    test('reads answers stored without overdue or lapsed as neither', () => {
      const { overdue: _overdue, lapsed: _lapsed, ...older } = ANSWER
      const score = { ...SCORE, history: [{ kind: 'answer', answer: older }] }

      expect(parseSnapshot(stored({ score })).score.history).toEqual([
        { kind: 'answer', answer: ANSWER }
      ])
    })

    test('an overdue and lapsed answer survives a round-trip through storage', () => {
      const flagged = { kind: 'answer', answer: { ...ANSWER, overdue: true, lapsed: true } }
      const live = record({ score: { ...SCORE, history: [flagged] } })
      const written = JSON.parse(JSON.stringify(snapshotOf(live)))

      expect(parseSnapshot(written).score.history).toEqual([flagged])
    })

    test('a foil answer survives a round-trip through storage', () => {
      const foil = { kind: 'answer', answer: { ...ANSWER, foil: true } }
      const live = record({ score: { ...SCORE, history: [foil] } })
      const written = JSON.parse(JSON.stringify(snapshotOf(live)))

      expect(parseSnapshot(written).score.history).toEqual([foil])
    })

    test('restores an older score without a history as an empty one', () => {
      const { history: _history, ...older } = SCORE

      expect(parseSnapshot(stored({ score: older })).score).toEqual(SCORE)
    })

    test.each([
      ['not a list', 'history'],
      ['an answer without a card id', [{ kind: 'answer', answer: { ...ANSWER, card_id: '1' } }]],
      [
        'an answer without a target',
        [{ kind: 'answer', answer: { ...ANSWER, target_retention: NaN } }]
      ],
      ['an answer without its payload', [{ kind: 'answer' }]],
      [
        'an answer whose foil is a string',
        [{ kind: 'answer', answer: { ...ANSWER, foil: 'yes' } }]
      ],
      ['an answer whose foil is a number', [{ kind: 'answer', answer: { ...ANSWER, foil: 1 } }]],
      [
        'an answer whose overdue is a string',
        [{ kind: 'answer', answer: { ...ANSWER, overdue: 'yes' } }]
      ],
      [
        'an answer whose lapsed is a number',
        [{ kind: 'answer', answer: { ...ANSWER, lapsed: 1 } }]
      ],
      ['a hand play of an unknown key', [{ ...HISTORY[1], key: 'beginners_luck' }]],
      ['a hand play without a picked card', [{ ...HISTORY[1], picked: undefined }]],
      ['an unknown kind', [{ kind: 'skip', card_id: 1 }]],
      ['a bad entry among good ones', [...HISTORY, null]]
    ])('drops a history holding %s whole, keeping points and Fortune', (_name, history) => {
      const score = { ...SCORE, fortune: 1.3, history }

      expect(parseSnapshot(stored({ score })).score).toEqual({ ...SCORE, fortune: 1.3 })
    })
  })

  test('restores an older score without firings as none fired', () => {
    const { firings: _firings, ...older } = SCORE

    expect(parseSnapshot(stored({ score: older })).score).toEqual(SCORE)
  })

  test('restores an older score that recorded fired keys with an empty firing record', () => {
    const { firings: _firings, ...older } = SCORE
    const score = { ...older, fortune: 1.1, fired: ['beginners_luck'] }

    expect(parseSnapshot(stored({ score })).score).toEqual({ ...SCORE, fortune: 1.1 })
  })

  test('keeps the firings', () => {
    const firings = [
      { card_id: 1, key: 'beginners_luck' },
      { card_id: 1, key: 'steady_hand' }
    ]
    const score = { ...SCORE, fortune: 1.2, firings }

    expect(parseSnapshot(stored({ score })).score).toEqual(score)
  })

  test('drops firings no power-up declares or that name no card', () => {
    const firings = [
      { card_id: 1, key: 'retired' },
      { card_id: 1, key: 'draw_again' },
      { card_id: '1', key: 'beginners_luck' },
      { key: 'beginners_luck' },
      'beginners_luck',
      null,
      { card_id: 2, key: 'beginners_luck' }
    ]
    const score = { ...SCORE, firings }

    expect(parseSnapshot(stored({ score })).score.firings).toEqual([
      { card_id: 2, key: 'beginners_luck' }
    ])
  })

  test('keeps each card and power-up firing once', () => {
    const firings = [
      { card_id: 1, key: 'beginners_luck' },
      { card_id: 2, key: 'beginners_luck' },
      { card_id: 1, key: 'beginners_luck' }
    ]
    const score = { ...SCORE, firings }

    expect(parseSnapshot(stored({ score })).score.firings).toEqual([
      { card_id: 1, key: 'beginners_luck' },
      { card_id: 2, key: 'beginners_luck' }
    ])
  })

  test('ignores stored answers from an older build, keeping the snapshot', () => {
    const parsed = parseSnapshot(stored({ answers: [{ card_id: 1, passed: true, weight: 1 }] }))

    expect(parsed).toBeDefined()
    expect(parsed).not.toHaveProperty('answers')
    expect(parsed).not.toHaveProperty('score')
  })

  test.each([
    ['absent', undefined],
    ['not an object', 'score'],
    ['a score without points', { fortune: 1, scored: [] }],
    ['a score whose points are not finite', { points: Infinity, fortune: 1, scored: [] }],
    ['a score whose fortune is not a number', { points: 0, fortune: '1', scored: [] }],
    ['a score whose fortune is not finite', { points: 0, fortune: NaN, scored: [] }],
    ['a score whose scored list is missing', { points: 0, fortune: 1 }],
    ['a score whose scored ids are not integers', { points: 0, fortune: 1, scored: [1.5] }],
    ['a score whose firings are not a list', { points: 0, fortune: 1, scored: [], firings: 'x' }]
  ])('drops a score that is %s, keeping the snapshot', (_name, score) => {
    const parsed = parseSnapshot(stored({ score }))

    expect(parsed).toBeDefined()
    expect(parsed).not.toHaveProperty('score')
  })
})

describe('a mid-session restore', () => {
  function newPass(card_id) {
    return scheduledGrade(card_id, { is_new: true })
  }

  function finished(from) {
    const started = start(from, from.loadout, {})
    const graded = grade(started.record, newPass(2), true)

    return stop(graded.record)
  }

  test('keeps Fortune and the firings, and spends each fired power-up once on finishing', () => {
    const score = {
      points: 4000,
      fortune: 1.1,
      scored: [1],
      firings: [{ card_id: 1, key: 'beginners_luck' }],
      history: []
    }
    const live = {
      session_id: 's1',
      deck_ids: [1],
      queue: [1, 2, 3],
      phase: 'studying',
      entries: [entry(1, 'saved')],
      sides: {},
      closed: false,
      score,
      loadout: ['beginners_luck'],
      dealt: { 2: { ...DEALT_CARD, is_new: true }, 3: DEALT_CARD }
    }
    const content = new Map([1, 2, 3].map((id) => [id, { id, review: null }]))

    const written = JSON.parse(JSON.stringify(snapshotOf(live)))
    const input = restoreInputOf(parseSnapshot(written), content, NOW)
    const restored = restore(input)
    const stopped = finished(restored.record)

    expect(restored.record.score).toEqual(score)
    expect(restored.record.loadout).toEqual(['beginners_luck'])
    expect(stopped.record.score.fortune).toBe(1.2)
    expect(stopped.record.score.points).toBe(4200)
    expect(stopped.facts).toEqual([
      { kind: 'bank-score', clips: 84 },
      { kind: 'spend-charges', keys: ['beginners_luck'] }
    ])
  })
})

describe('a mid-session restore of a hand', () => {
  test('keeps Fortune, the plays and an open offer through restore and start', () => {
    const score = { points: 0, fortune: 1.4, scored: [], firings: [], history: [] }
    const offer = { key: 'draw_again', card_id: 1, offered: [2, 3], open: true }
    const hand = { charges: { draw_again: 3 }, played: ['draw_again'], offer }
    const live = record({ score, hand })
    const content = new Map([1, 2, 3].map((id) => [id, { id, review: null }]))

    const written = JSON.parse(JSON.stringify(snapshotOf(live)))
    const input = restoreInputOf(parseSnapshot(written), content, NOW)
    const restored = restore(input)
    const started = start(restored.record, restored.record.loadout, { draw_again: 9 })

    expect(started.record.phase).toBe('studying')
    expect(started.record.score.fortune).toBe(1.4)
    expect(started.record.hand).toEqual(hand)
  })
  test('lapses an offer held on a card whose save failed, serving the next card', () => {
    const offer = { key: 'draw_again', card_id: 1, offered: [2, 3], open: true }
    const hand = { charges: { draw_again: 1 }, played: [], offer }
    const live = record({ entries: [entry(1, 'failed')], hand })
    const content = new Map([1, 2, 3].map((id) => [id, { id, review: null }]))

    const written = JSON.parse(JSON.stringify(snapshotOf(live)))
    const input = restoreInputOf(parseSnapshot(written), content, NOW)
    const restored = restore(input)
    const started = start(restored.record, restored.record.loadout, {})

    expect(activeId(started.record)).toBe(2)
    expect(openOfferOf(started.record)).toBeNull()
  })
})
