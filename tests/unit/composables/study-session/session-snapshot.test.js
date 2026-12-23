import { describe, test, expect } from 'vite-plus/test'
import { startPowerUps } from '@shared/powerups'
import { restoreInputOf, snapshotOf } from '@/composables/study-session/session-snapshot'
import { parseSnapshot } from '@/composables/study-session/session-snapshot-parse'
import { grade } from '@/composables/study-session/session-grading'
import { DEALT_CARD, scheduledGrade, testRound } from '@tests/fixtures/study-session'
import { restore, start, stop } from '@/composables/study-session/session-record'
import { pendingChoiceOf, playPowerUp } from '@/composables/study-session/session-powerups'
import { activeId } from '@/composables/study-session/session-progress'

const NOW = new Date('2026-01-01T00:00:00Z')

function entry(card_id, save, review = { difficulty: 1 }) {
  return { card_id, result: { card_id, passed: true }, review, prior: { reps: 0 }, save }
}

const DRAWN = { key: 'draw_again', card_id: '1', picked: '2' }

const asNumber = (_, v) => (typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : v)

function record({ score, answers, powerups, dealt, target, ...overrides } = {}) {
  return {
    session_id: 's1',
    deck_ids: ['1', '2'],
    queue: ['1', '2', '3'],
    phase: 'studying',
    entries: [],
    sides: {},
    closed: false,
    round: testRound({ score, answers, powerups, dealt, target }),
    ...overrides
  }
}

function written(live, revive) {
  return JSON.parse(JSON.stringify(snapshotOf(live)), revive)
}

describe('snapshotOf', () => {
  test('writes a v7 snapshot of the identity, the queue, every entry and the round', () => {
    const entries = [entry(1, 'saved'), entry(2, 'pending'), entry(3, 'failed'), entry(9, 'saved')]
    const live = record({ entries })

    expect(snapshotOf(live)).toEqual({
      version: 11,
      session_id: 's1',
      deck_ids: ['1', '2'],
      queue: ['1', '2', '3'],
      entries,
      sides: {},
      closed: false,
      completed: false,
      round: live.round
    })
  })

  test('writes the round as the record holds it', () => {
    const powerups = { ...startPowerUps(['beginners_luck'], { draw_again: 2 }), played: [DRAWN] }
    const score = { points: 30, fortune: 1.1 }
    const answers = [{ card_id: 2, passed: true }]
    const live = record({ score, answers, powerups, target: 9 })

    expect(snapshotOf(live).round).toBe(live.round)
  })

  const PHASES = { cover: false, studying: false, ending: true, summary: true }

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

  function snapshot({ score, answers, powerups, dealt, target, ...overrides } = {}) {
    return {
      version: 11,
      round: testRound({ score, answers, powerups, dealt, target }),
      session_id: 's1',
      deck_ids: ['2', '1'],
      queue: [1, 2, 3],
      entries: [entry(1, 'saved', { difficulty: 9 })],
      sides: {},
      closed: false,
      completed: true,
      ...overrides
    }
  }

  const SCORE = { points: 8, fortune: 1 }

  test('keeps the round', () => {
    const stored = snapshot({ score: SCORE, answers: [{ card_id: 1, passed: true }] })

    expect(restoreInputOf(stored, content, NOW).round).toBe(stored.round)
  })

  test('a stored snapshot restores its points and Fortune unchanged', () => {
    const score = { points: 13.86, fortune: 1.2 }
    const parsed = parseSnapshot(snapshot({ score }))
    const input = restoreInputOf(parsed, content, NOW)

    const { record: restored } = restore(input)

    expect(restored.round.score.points).toBe(13.86)
    expect(restored.round.score.fortune).toBe(1.2)
  })

  test('keeps the points and foil answer of a card whose foil has since cleared', () => {
    const score = { ...SCORE, points: 30 }
    const answers = [{ card_id: '1', passed: true }]
    const dealt = { 1: { ...DEALT_CARD, foil: true } }
    const refetched = new Map([[1, { id: 1, review: { difficulty: 4 }, mods: [] }]])

    const parsed = parseSnapshot(snapshot({ score, answers, dealt }))
    const input = restoreInputOf(parsed, refetched, NOW)

    expect(input.round.score).toEqual(score)
    expect(input.round.answers).toEqual(answers)
    expect(input.round.dealt).toEqual(dealt)
  })

  test('keeps the identity, closed and completed flags, and queues only fetched cards', () => {
    const input = restoreInputOf(snapshot({ closed: true }), content, NOW)

    expect(input).toMatchObject({
      session_id: 's1',
      deck_ids: ['2', '1'],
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
    const live = record({ powerups: startPowerUps(['steady_hand', 'beginners_luck'], {}) })
    const input = restoreInputOf(snapshotOf(live), content, NOW)
    const { record: restored } = restore(input)

    expect(restored.round.powerups.equipped).toEqual(['steady_hand', 'beginners_luck'])
  })
})

describe('parseSnapshot', () => {
  function stored({ score, answers, powerups, dealt, target, ...overrides } = {}) {
    return {
      version: 11,
      round: testRound({ score, answers, powerups, dealt, target }),
      session_id: 's1',
      deck_ids: ['1'],
      queue: ['1', '2'],
      entries: [entry('1', 'saved')],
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
    const score = { points: 20, fortune: 1 }
    const answers = [{ card_id: '1', passed: true }]
    const live = record({ entries: [entry('1', 'saved')], sides: { 2: 'back' }, score, answers })

    expect(parseSnapshot(written(live))).toEqual(snapshotOf(live))
  })

  test.each([
    ['nothing', undefined],
    ['not an object', 'snapshot'],
    ['the v6 version', { version: 6 }],
    ['the v5 version', { version: 5 }],
    ['the v4 version', { version: 4 }],
    ['the v3 version', { version: 3 }],
    ['the v2 version', { version: 2 }],
    ['no version (v1)', { version: undefined }],
    ['no session id', { session_id: undefined }],
    ['no deck ids', { deck_ids: undefined }],
    ['deck ids that are not ids', { deck_ids: [null] }],
    ['no queue', { queue: undefined }],
    ['a queue that is not ids', { queue: [1, null] }],
    ['no entries', { entries: undefined }],
    ['no sides', { sides: undefined }],
    ['sides as a list', { sides: [] }],
    ['closed that is not a flag', { closed: 'no' }],
    ['completed that is not a flag', { completed: 'studying' }],
    ['no round', { round: undefined }],
    ['a round that is not an object', { round: 'round' }]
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

  test.each([
    ['no score', { score: undefined }],
    ['a score without points', { score: { fortune: 1 } }],
    ['a score whose points are not finite', { score: { points: Infinity, fortune: 1 } }],
    ['a score whose fortune is not a number', { score: { points: 0, fortune: '1' } }],
    ['a score whose fortune is not finite', { score: { points: 0, fortune: NaN } }],
    ['no answers', { answers: undefined }],
    ['an answer without a pass flag', { answers: [{ card_id: 1 }] }],
    ['an answer whose card id is not an id', { answers: [{ card_id: 1.5, passed: true }] }],
    ['no target', { target: undefined }],
    ['a target that is not finite', { target: 'high' }],
    ['dealt facts that are not an object', { dealt: undefined }],
    ['dealt facts as a list', { dealt: [DEALT_CARD] }]
  ])('rejects a snapshot whose round has %s', (_name, overrides) => {
    const round = { ...testRound(), ...overrides }

    expect(parseSnapshot(stored({ round }))).toBeUndefined()
  })

  test('resumes a version 11 snapshot saved without moons with none', () => {
    const { moons: _, ...round } = testRound()

    expect(parseSnapshot(stored({ round })).round.moons).toEqual([])
  })

  test('round-trips the answers in the order they were given', () => {
    const answers = [
      { card_id: '2', passed: false },
      { card_id: '1', passed: true }
    ]

    expect(parseSnapshot(written(record({ answers }))).round.answers).toEqual(answers)
  })

  test('keeps only the card id and pass flag of an answer', () => {
    const answers = [{ card_id: 1, passed: true, weight: 1 }]
    const { round } = parseSnapshot(stored({ answers }))

    expect(round.answers).toEqual([{ card_id: '1', passed: true }])
  })

  describe('the power-ups', () => {
    const PENDING = {
      key: 'draw_again',
      kind: 'trade-card',
      card_id: '1',
      options: ['2', '3'],
      open: true
    }
    const POWERUPS = {
      ...startPowerUps(['beginners_luck'], { draw_again: 2 }),
      played: [DRAWN],
      pending: PENDING
    }

    test('round-trips through storage with its open choice', () => {
      const live = record({ powerups: POWERUPS })

      expect(parseSnapshot(written(live)).round.powerups).toEqual(POWERUPS)
    })

    test('loads number deck and card ids as text, with queue, ratings, score and plays intact', () => {
      const saved = entry('1', 'saved')
      const entries = [{ ...saved, result: { ...saved.result, deck_id: '1' } }]
      const powerups = { ...POWERUPS, firings: [{ card_id: '1', key: 'beginners_luck' }] }
      const answered = { answers: [{ card_id: '1', passed: true }], crossed_on: '1' }
      const round = testRound({ ...answered, score: SCORE, powerups, dealt: { 1: DEALT_CARD } })
      const live = record({ entries, sides: { 2: 'back' }, round })

      expect(parseSnapshot(written(live, asNumber))).toEqual(snapshotOf(live))
    })

    test('restores a round without power-ups as none started', () => {
      const parsed = parseSnapshot(stored())
      const input = restoreInputOf(parsed, new Map(), NOW)

      expect(parsed.round.powerups).toBeNull()
      expect(restore(input).record.round.powerups).toBeNull()
    })

    test.each([
      ['not an object', 'powerups'],
      ['no played list', { ...POWERUPS, played: undefined }],
      ['charges as a list', { ...POWERUPS, charges: [] }]
    ])('drops power-ups that are %s', (_name, powerups) => {
      expect(parseSnapshot(stored({ powerups })).round.powerups).toBeNull()
    })

    test('keeps only whole, non-negative charges of known hand keys', () => {
      const charges = { draw_again: 1, beginners_luck: 3, other: 2 }
      const parsedOf = (stored_charges) =>
        parseSnapshot(stored({ powerups: { ...POWERUPS, charges: stored_charges } })).round.powerups

      expect(parsedOf(charges).charges).toEqual({ draw_again: 1 })
      expect(parsedOf({ draw_again: -1 }).charges).toEqual({})
      expect(parsedOf({ draw_again: 1.5 }).charges).toEqual({})
    })

    test('keeps only whole hand plays of known hand keys', () => {
      const played = [
        { ...DRAWN, extra: true },
        { ...DRAWN, key: 'beginners_luck' },
        { ...DRAWN, picked: undefined },
        'draw_again',
        7
      ]
      const powerups = { ...POWERUPS, played }

      expect(parseSnapshot(stored({ powerups })).round.powerups.played).toEqual([DRAWN])
    })

    test.each([
      ['an unknown key', { ...PENDING, key: 'beginners_luck' }],
      ['an unknown change kind', { ...PENDING, kind: 'raise-fortune' }],
      ['no card id', { ...PENDING, card_id: undefined }],
      ['options that are not ids', { ...PENDING, options: ['2', ''] }],
      ['no open flag', { ...PENDING, open: undefined }]
    ])('drops a pending choice with %s', (_name, pending) => {
      const powerups = { ...POWERUPS, pending }

      expect(parseSnapshot(stored({ powerups })).round.powerups.pending).toBeNull()
    })

    test('keeps the equipped keys', () => {
      const powerups = { ...POWERUPS, equipped: ['beginners_luck', 'steady_hand'] }

      expect(parseSnapshot(stored({ powerups })).round.powerups.equipped).toEqual([
        'beginners_luck',
        'steady_hand'
      ])
    })

    test('drops equipped keys no slotted power-up declares, listing each once', () => {
      const equipped = [
        'retired',
        'beginners_luck',
        7,
        'beginners_luck',
        'redemption',
        'draw_again'
      ]
      const powerups = { ...POWERUPS, equipped }

      expect(parseSnapshot(stored({ powerups })).round.powerups.equipped).toEqual([
        'beginners_luck',
        'redemption'
      ])
    })

    test('restores equipped keys that are not a list as none equipped', () => {
      const powerups = { ...POWERUPS, equipped: 'beginners_luck' }

      expect(parseSnapshot(stored({ powerups })).round.powerups.equipped).toEqual([])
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
    const sides = { 1: 'back', 2: 'front', 3: 'sideways', '': 'back' }

    expect(parseSnapshot(stored({ sides })).sides).toEqual({ 1: 'back', 2: 'front' })
  })

  test('ignores a stored awards record, keeping the snapshot', () => {
    const parsed = parseSnapshot(stored({ awarded: { pass_clips: [5], close_calls: 1 } }))

    expect(parsed).toBeDefined()
    expect(parsed).not.toHaveProperty('awarded')
  })

  const SCORE = { points: 8, fortune: 1 }

  test('keeps the score', () => {
    expect(parseSnapshot(stored({ score: SCORE })).round.score).toEqual(SCORE)
  })

  test('round-trips the round target through its snapshot and storage', () => {
    const parsed = parseSnapshot(written(record({ target: 12.5 })))

    expect(parsed.round.target).toBe(12.5)
    expect(restoreInputOf(parsed, new Map(), NOW).round.target).toBe(12.5)
  })

  test('round-trips the dealt pass facts through its snapshot and storage', () => {
    const dealt = { 1: DEALT_CARD, 2: { ...DEALT_CARD, risk: 0.8, before_interval: 0, foil: true } }
    const parsed = parseSnapshot(written(record({ dealt })))

    expect(parsed.round.dealt).toEqual(dealt)
    expect(restore(restoreInputOf(parsed, new Map(), NOW)).record.round.dealt).toEqual(dealt)
  })

  test.each([
    ['a key that is not a card id', { '': DEALT_CARD }],
    ['a measure that is not finite', { 1: { ...DEALT_CARD, risk: Infinity } }],
    ['a missing measure', { 1: { ...DEALT_CARD, target_retention: undefined } }],
    ['a foil flag that is not a boolean', { 1: { ...DEALT_CARD, foil: 1 } }],
    ['a learning flag that is not a boolean', { 1: { ...DEALT_CARD, learning: 1 } }],
    ['an overdue flag that is not a boolean', { 1: { ...DEALT_CARD, overdue: 'yes' } }],
    ['a lapsed flag that is not a boolean', { 1: { ...DEALT_CARD, lapsed: 1 } }],
    ['a hard flag that is not a boolean', { 1: { ...DEALT_CARD, hard: 'yes' } }]
  ])('drops a dealt card with %s, keeping the rest', (_, bad) => {
    const parsed = parseSnapshot(stored({ dealt: { ...bad, 2: DEALT_CARD } }))

    expect(parsed.round.dealt).toEqual({ 2: DEALT_CARD })
  })

  test('reads a dealt card stored without overdue or lapsed as neither, keeping it', () => {
    const { overdue: _overdue, lapsed: _lapsed, ...older } = DEALT_CARD
    const parsed = parseSnapshot(stored({ dealt: { 1: older } }))

    expect(parsed.round.dealt).toEqual({ 1: { ...DEALT_CARD, overdue: false, lapsed: false } })
  })

  test('keeps a dealt card stored with the retired new flag, dropping the flag', () => {
    const parsed = parseSnapshot(stored({ dealt: { 1: { ...DEALT_CARD, is_new: true } } }))

    expect(parsed.round.dealt).toEqual({ 1: DEALT_CARD })
  })

  test('reads a dealt card stored without hard as not hard, keeping it', () => {
    const { hard: _hard, ...older } = DEALT_CARD
    const parsed = parseSnapshot(stored({ dealt: { 1: older } }))

    expect(parsed.round.dealt).toEqual({ 1: { ...DEALT_CARD, hard: false } })
  })

  test('reads a dealt card stored without learning as not learning, keeping it', () => {
    const { learning: _learning, ...older } = { ...DEALT_CARD, before_interval: 0 }
    const parsed = parseSnapshot(stored({ dealt: { 1: older } }))

    expect(parsed.round.dealt).toEqual({ 1: { ...older, learning: false } })
  })

  test('round-trips the learning flag of a dealt card', () => {
    const dealt = { 1: { ...DEALT_CARD, learning: true } }
    expect(parseSnapshot(written(record({ dealt }))).round.dealt).toEqual(dealt)
  })

  test('round-trips the hard flag of a dealt card', () => {
    const dealt = { 1: { ...DEALT_CARD, hard: true } }
    expect(parseSnapshot(written(record({ dealt }))).round.dealt).toEqual(dealt)
  })

  test('round-trips the overdue and lapsed flags of a dealt card', () => {
    const dealt = { 1: { ...DEALT_CARD, overdue: true, lapsed: true } }
    expect(parseSnapshot(written(record({ dealt }))).round.dealt).toEqual(dealt)
  })

  test('keeps only the pass facts of a dealt card', () => {
    const parsed = parseSnapshot(stored({ dealt: { 1: { ...DEALT_CARD, extra: true } } }))

    expect(parsed.round.dealt).toEqual({ 1: DEALT_CARD })
  })

  const withFirings = (firings) => ({ ...startPowerUps([], {}), firings })
  const firingsOf = (powerups) => parseSnapshot(stored({ powerups })).round.powerups.firings

  test('restores power-ups without firings as none fired', () => {
    const { firings: _firings, ...older } = withFirings([])

    expect(firingsOf(older)).toEqual([])
  })

  test('restores firings that are not a list as none fired', () => {
    expect(firingsOf(withFirings('x'))).toEqual([])
  })

  test('keeps the firings', () => {
    const firings = [
      { card_id: '1', key: 'beginners_luck' },
      { card_id: '1', key: 'steady_hand' }
    ]

    expect(firingsOf(withFirings(firings))).toEqual(firings)
  })

  test('drops firings no power-up declares or that name no card', () => {
    const firings = [
      { card_id: 1, key: 'retired' },
      { card_id: 1, key: 'draw_again' },
      { card_id: '', key: 'beginners_luck' },
      { key: 'beginners_luck' },
      'beginners_luck',
      null,
      { card_id: 2, key: 'beginners_luck' }
    ]

    expect(firingsOf(withFirings(firings))).toEqual([{ card_id: '2', key: 'beginners_luck' }])
  })

  test('keeps each card and power-up firing once', () => {
    const firings = [
      { card_id: 1, key: 'beginners_luck' },
      { card_id: 2, key: 'beginners_luck' },
      { card_id: 1, key: 'beginners_luck' }
    ]

    expect(firingsOf(withFirings(firings))).toEqual([
      { card_id: '1', key: 'beginners_luck' },
      { card_id: '2', key: 'beginners_luck' }
    ])
  })

  test('ignores stored answers from an older build, keeping the snapshot', () => {
    const parsed = parseSnapshot(stored({ answers: [{ card_id: 1, passed: true, weight: 1 }] }))

    expect(parsed).toBeDefined()
    expect(parsed).not.toHaveProperty('answers')
    expect(parsed).not.toHaveProperty('score')
  })
})

describe('a mid-session restore', () => {
  function newPass(card_id) {
    return scheduledGrade(card_id, { is_new: true })
  }

  function finished(from) {
    const started = start(from, { equipped: [], charges: {} })
    const graded = grade(started.record, newPass('2'), true)

    return stop(graded.record)
  }

  test('keeps Fortune and the firings, and spends each fired power-up once on finishing', () => {
    const score = { points: 4000, fortune: 1.1 }
    const answers = [{ card_id: 1, passed: true }]
    const powerups = {
      ...startPowerUps(['beginners_luck'], {}),
      firings: [{ card_id: '1', key: 'beginners_luck' }]
    }
    const live = {
      session_id: 's1',
      deck_ids: ['1'],
      queue: [1, 2, 3],
      phase: 'studying',
      entries: [entry(1, 'saved')],
      sides: {},
      closed: false,
      round: testRound({
        score,
        answers,
        powerups,
        dealt: { 2: { ...DEALT_CARD, learning: true }, 3: DEALT_CARD }
      })
    }
    const content = new Map(['1', '2', '3'].map((id) => [id, { id, review: null }]))

    const input = restoreInputOf(parseSnapshot(written(live)), content, NOW)
    const restored = restore(input)
    const stopped = finished(restored.record)

    expect(restored.record.round.score).toEqual(score)
    expect(restored.record.round.powerups).toEqual(powerups)
    expect(stopped.record.round.score.fortune).toBe(1.2)
    expect(stopped.record.round.score.points).toBe(4050)
    expect(stopped.facts).toEqual([
      { kind: 'bank-score', key: 'study.round_cleared', clips: 10 },
      { kind: 'bank-score', key: 'study.score_ladder', clips: 10 },
      { kind: 'spend', key: 'beginners_luck', at: { kind: 'finish' } },
      { kind: 'grant-loot', key: expect.any(String), index: 0 }
    ])
  })
})

describe('a mid-session restore of a hand', () => {
  test.each([['text'], ['number', asNumber]])('restores an open offer from %s ids', (_, revive) => {
    const score = { points: 0, fortune: 1.4 }
    const pending = {
      key: 'draw_again',
      kind: 'trade-card',
      card_id: '1',
      options: ['2', '3'],
      open: true
    }
    const powerups = { ...startPowerUps([], { draw_again: 3 }), played: [DRAWN], pending }
    const live = record({ score, powerups })
    const content = new Map(['1', '2', '3'].map((id) => [id, { id, review: null }]))

    const input = restoreInputOf(parseSnapshot(written(live, revive)), content, NOW)
    const restored = restore(input)
    const started = start(restored.record, { equipped: [], charges: { draw_again: 9 } })
    const chosen = playPowerUp(started.record, { kind: 'choose', option: '3' })

    expect(started.record.phase).toBe('studying')
    expect(started.record.round.score.fortune).toBe(1.4)
    expect(started.record.round.powerups).toEqual(powerups)
    expect(activeId(chosen.record)).toBe('3')
  })
  test('lapses an offer held on a card whose save failed, serving the next card', () => {
    const pending = {
      key: 'draw_again',
      kind: 'trade-card',
      card_id: 1,
      options: [2, 3],
      open: true
    }
    const powerups = { ...startPowerUps([], { draw_again: 1 }), pending }
    const live = record({ entries: [entry(1, 'failed')], powerups })
    const content = new Map(['1', '2', '3'].map((id) => [id, { id, review: null }]))

    const input = restoreInputOf(parseSnapshot(written(live)), content, NOW)
    const restored = restore(input)
    const started = start(restored.record, { equipped: [], charges: {} })

    expect(activeId(started.record)).toBe('2')
    expect(pendingChoiceOf(started.record)).toBeNull()
  })
})
