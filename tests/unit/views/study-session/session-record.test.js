import { describe, test, expect } from 'vite-plus/test'
import {
  closeConfirmed,
  drop,
  holdExpired,
  restore,
  seed,
  start,
  stop,
  SUMMARY_HOLD_MS
} from '@/views/study-session/session-record'
import { startPowerUps } from '@shared/powerups'
import { emptySessionScore, scoreAnswer } from '@/views/study-session/session-powerups'
import { liveSession } from '@tests/fixtures/study-session'

const SESSION = { session_id: 's1', deck_ids: [1], sides: {}, closed: false, target: null }

const FLUSH = { kind: 'flush', deck_ids: [1] }
const CLOSE = { kind: 'close', session_id: 's1' }
const HOLD = { kind: 'hold', ms: SUMMARY_HOLD_MS }

function entry(card_id, save = 'saved', { passed = true, difficulty = 1 } = {}) {
  return { card_id, result: { card_id, passed }, review: { difficulty }, save }
}

function scoreFrom(entries) {
  const unscored = { score: emptySessionScore(), powerups: null }
  const { score } = entries.reduce(
    (running, { card_id, result }) =>
      scoreAnswer(running, { card_id, passed: result.passed, weight: 0.1, difficulty_factor: 1 }),
    unscored
  )

  return score
}

function record(phase, queue, entries = []) {
  return { ...SESSION, queue, phase, entries, score: scoreFrom(entries), powerups: null }
}

const NO_POWER_UPS = { equipped: [], charges: {} }

function passingEntries(count) {
  return Array.from({ length: count }, (_, index) => entry(index + 1))
}

const bank = (clips) => ({ kind: 'bank-score', clips })
const served = (card_id) => ({ kind: 'card-served', card_id })
const spend = (key) => ({ kind: 'spend', key, at: { kind: 'finish' } })

const BEGINNERS_LUCK_ON_1 = { card_id: 1, key: 'beginners_luck' }

function firedRecord(phase, firings, points = 0) {
  const score = { ...emptySessionScore(), points }
  const powerups = { ...startPowerUps(['beginners_luck', 'steady_hand'], {}), firings }

  return { ...record(phase, [1, 2], [entry(1)]), score, powerups }
}

describe('seed', () => {
  test('a queue with cards lands on the cover with no effects, serving the first card', () => {
    expect(seed({ ...SESSION, queue: [1, 2] })).toEqual({
      record: record('cover', [1, 2]),
      effects: [],
      facts: [served(1)]
    })
  })

  test('carries the rolled sides it is given', () => {
    const seeded = seed({ ...SESSION, queue: [1, 2], sides: { 2: 'back' } })

    expect(seeded.record.sides).toEqual({ 2: 'back' })
  })

  test('an empty queue lands on the summary and ends the session live', () => {
    expect(seed({ ...SESSION, queue: [] })).toEqual({
      record: record('summary', []),
      effects: [FLUSH, CLOSE],
      facts: []
    })
  })
})

describe('restore', () => {
  const CASES = {
    'mid-session lands on the cover and banks nothing yet': {
      input: { queue: [1, 2, 3, 4, 5, 6], entries: passingEntries(5), completed: false },
      phase: 'cover',
      effects: [],
      facts: [served(6)]
    },
    'completed lands on the summary without re-banking the score, then flushes and closes': {
      input: {
        queue: [1, 2, 3, 4, 5, 6],
        entries: passingEntries(5),
        score: scoreFrom(passingEntries(5)),
        completed: true
      },
      phase: 'summary',
      effects: [FLUSH, CLOSE],
      facts: []
    },
    'completed and confirmed closed banks nothing and flushes without closing again': {
      input: {
        queue: [1],
        entries: passingEntries(5),
        score: scoreFrom(passingEntries(5)),
        completed: true,
        closed: true
      },
      phase: 'summary',
      effects: [FLUSH],
      facts: []
    },
    'completed below one whole clip banks nothing': {
      input: {
        queue: [1],
        entries: passingEntries(4),
        score: scoreFrom(passingEntries(4)),
        completed: true
      },
      phase: 'summary',
      effects: [FLUSH, CLOSE],
      facts: []
    },
    'nothing left but not completed ends the session live': {
      input: { queue: [1], entries: [entry(1)], completed: false },
      phase: 'summary',
      effects: [FLUSH, CLOSE],
      facts: []
    },
    'completed with no passes banks nothing': {
      input: { queue: [1], entries: [], completed: true },
      phase: 'summary',
      effects: [FLUSH, CLOSE],
      facts: []
    }
  }

  test.each(Object.keys(CASES))('%s', (name) => {
    const { input, phase, effects, facts } = CASES[name]
    const restored = restore({ ...SESSION, ...input })

    expect(restored.record.phase).toBe(phase)
    expect(restored.effects).toEqual(effects)
    expect(restored.facts).toEqual(facts)
  })

  test('fails entries that never confirmed and never serves them again', () => {
    const entries = [entry(1, 'pending'), entry(2, 'failed'), entry(3, 'saved')]
    const input = { ...SESSION, queue: [1, 2, 3, 4, 5], entries, completed: false }

    const restored = restore(input)

    expect(restored.record.entries.map((e) => e.save)).toEqual(['failed', 'failed', 'saved'])
    expect(restored.record.queue).toEqual([1, 2, 3, 4, 5])
    expect(restored.record.phase).toBe('cover')
    expect(restored.facts).toEqual([served(4)])
  })

  test('with every card graded, ends the session rather than serve an unconfirmed one', () => {
    const entries = [entry(1, 'pending'), entry(2, 'saved')]

    const restored = restore({ ...SESSION, queue: [1, 2], entries, completed: false })

    expect(restored.record.queue).toEqual([1, 2])
    expect(restored.record.phase).toBe('summary')
    expect(restored.facts).toEqual([])
  })

  test('a completed restore keeps unconfirmed entries in place', () => {
    const entries = [...passingEntries(4), entry(5, 'pending')]
    const score = scoreFrom(entries)
    const input = { ...SESSION, queue: [1, 2, 3, 4, 5], entries, score, completed: true }

    const restored = restore(input)

    expect(restored.record.queue).toEqual([1, 2, 3, 4, 5])
    expect(restored.record.entries.at(-1).save).toBe('failed')
    expect(restored.effects).toEqual([FLUSH, CLOSE])
    expect(restored.facts).toEqual([])
  })

  test('keeps the score it is given', () => {
    const score = { points: 10, fortune: 1, scored: [1], firings: [] }
    const input = { ...SESSION, queue: [1, 2], entries: [entry(1)], completed: false }

    expect(restore({ ...input, score }).record.score).toEqual(score)
  })

  test('keeps the power-ups it is given', () => {
    const input = { ...SESSION, queue: [1, 2], entries: [], completed: false }
    const powerups = startPowerUps(['steady_hand'], {})

    expect(restore({ ...input, powerups }).record.powerups).toBe(powerups)
  })

  test('without power-ups, restores none started', () => {
    const input = { ...SESSION, queue: [1, 2], entries: [], completed: false }

    expect(restore(input).record.powerups).toBeNull()
  })

  test('without a score, starts at the empty score and banks nothing', () => {
    const entries = passingEntries(5)
    const input = { ...SESSION, queue: [1, 2, 3, 4, 5], entries, completed: true }

    const restored = restore(input)

    expect(restored.record.score).toEqual(emptySessionScore())
    expect(restored.facts).toEqual([])
  })

  test('keeps reviewed cards no longer in the queue', () => {
    const entries = [...passingEntries(4), entry(5, 'saved')]
    const score = scoreFrom(entries)
    const input = { ...SESSION, queue: [1, 2], entries, score, completed: true }

    const restored = restore(input)

    expect(restored.record.entries).toHaveLength(5)
    expect(restored.effects).toEqual([FLUSH, CLOSE])
    expect(restored.facts).toEqual([])
  })
})

describe('closeConfirmed', () => {
  test('marks the session closed', () => {
    const closed = closeConfirmed(record('summary', [1]))

    expect(closed).toEqual({
      record: { ...record('summary', [1]), closed: true },
      effects: [],
      facts: []
    })
  })

  test('is a no-op once closed', () => {
    const from = { ...record('summary', [1]), closed: true }

    expect(closeConfirmed(from)).toEqual({ record: from, effects: [], facts: [] })
  })
})

describe('start', () => {
  const EXPECTED = { cover: 'studying', studying: 'studying', ending: 'ending', summary: 'summary' }

  test.each(Object.keys(EXPECTED))('from %s', (phase) => {
    const started = start(record(phase, [1]), NO_POWER_UPS)

    expect(started.record.phase).toBe(EXPECTED[phase])
    expect(started.effects).toEqual([])
    expect(started.facts).toEqual(phase === 'cover' ? [{ kind: 'study-started', card_id: 1 }] : [])
  })

  test('locks the loadout it is given onto the record', () => {
    const equipped = ['beginners_luck', 'steady_hand']
    const started = start(record('cover', [1]), { equipped, charges: {} })

    expect(started.record.powerups.equipped).toEqual(['beginners_luck', 'steady_hand'])
  })

  test('a second start keeps the loadout locked by the first', () => {
    const first = start(record('cover', [1]), { equipped: ['beginners_luck'], charges: {} })
    const second = start(first.record, { equipped: ['steady_hand'], charges: {} })

    expect(second.record).toBe(first.record)
    expect(second.record.powerups.equipped).toEqual(['beginners_luck'])
  })
})

describe('stop', () => {
  test('with nothing pending goes straight to the summary', () => {
    const stopped = stop(record('studying', [1, 2], [entry(1)]))

    expect(stopped.record.phase).toBe('summary')
    expect(stopped.effects).toEqual([FLUSH, CLOSE])
  })

  test('banks the session score once on reaching the summary', () => {
    const stopped = stop(record('studying', [1, 2, 3, 4, 5, 6], passingEntries(5)))

    expect(stopped.facts).toEqual([bank(1)])
  })

  test('banks a clip per 6 points on reaching the summary', () => {
    const stopped = stop(record('studying', [1, 2, 3, 4, 5, 6, 7], passingEntries(6)))

    expect(stopped.facts).toEqual([bank(2)])
  })

  test('banks nothing below one whole clip', () => {
    const stopped = stop(record('studying', [1, 2, 3], passingEntries(2)))

    expect(stopped.facts).toEqual([])
  })

  test('holding for a pending save banks the score on entering the hold', () => {
    const entries = [...passingEntries(4), entry(5, 'pending')]

    expect(stop(record('studying', [1, 2, 3, 4, 5, 6], entries)).facts).toEqual([bank(1)])
  })

  test('with a save pending holds in the ending phase', () => {
    const stopped = stop(record('studying', [1, 2], [entry(1, 'pending')]))

    expect(stopped.record.phase).toBe('ending')
    expect(stopped.effects).toEqual([HOLD])
  })

  test.each(['cover', 'ending', 'summary'])('is a no-op from %s', (phase) => {
    const from = record(phase, [1, 2], [entry(1, 'pending')])

    expect(stop(from)).toEqual({ record: from, effects: [], facts: [] })
  })
})

describe('spending charges on reaching the summary', () => {
  test('spends the fired power-ups even with no whole clip banked', () => {
    expect(stop(firedRecord('studying', [BEGINNERS_LUCK_ON_1])).facts).toEqual([
      spend('beginners_luck')
    ])
  })

  test('spends a power-up that fired on several cards once', () => {
    const firings = [BEGINNERS_LUCK_ON_1, { card_id: 2, key: 'beginners_luck' }]

    expect(stop(firedRecord('studying', firings)).facts).toEqual([spend('beginners_luck')])
  })

  test('spends nothing when the only new card was failed', () => {
    const from = { ...record('studying', [1, 2]), powerups: startPowerUps(['beginners_luck'], {}) }
    const graded = scoreAnswer(from, {
      card_id: 1,
      passed: false,
      weight: 1,
      difficulty_factor: 1,
      is_new: true,
      before_interval: 0
    })

    expect(stop({ ...from, ...graded }).facts).toEqual([])
  })

  test('banks the score and spends the fired power-ups side by side', () => {
    expect(stop(firedRecord('studying', [BEGINNERS_LUCK_ON_1], 100)).facts).toEqual([
      bank(1),
      spend('beginners_luck')
    ])
  })

  test('spends nothing when no power-up fired', () => {
    expect(stop(firedRecord('studying', [], 100)).facts).toEqual([bank(1)])
  })

  test('with both equipped, spends only the one that fired', () => {
    const facts = stop(firedRecord('studying', [BEGINNERS_LUCK_ON_1])).facts

    expect(facts.filter((fact) => fact.kind === 'spend')).toEqual([spend('beginners_luck')])
  })

  test('with both fired, spends both in the order they first fired', () => {
    const firings = [{ card_id: 1, key: 'steady_hand' }, BEGINNERS_LUCK_ON_1]

    expect(stop(firedRecord('studying', firings)).facts).toEqual([
      spend('steady_hand'),
      spend('beginners_luck')
    ])
  })

  test('a restored summary emits no bank or spend facts', () => {
    const { score, powerups } = firedRecord('summary', [BEGINNERS_LUCK_ON_1], 100)
    const input = { ...SESSION, queue: [1], entries: [], score, powerups, completed: true }

    expect(restore({ ...input }).facts).toEqual([])
  })

  test('a mid-session restore spends once, live, when it finishes', () => {
    const { score, powerups } = firedRecord('cover', [BEGINNERS_LUCK_ON_1])
    const input = { ...SESSION, queue: [1, 2], entries: [entry(1)], score, powerups }

    const restored = restore({ ...input, completed: false })
    const started = start(restored.record, NO_POWER_UPS)
    const stopped = stop(started.record)

    expect(restored.facts).toEqual([served(2)])
    expect(stopped.facts).toEqual([spend('beginners_luck')])
  })
})

describe('holdExpired', () => {
  test('fails every pending save, notifying each, then ends the session', () => {
    const entries = [entry(1, 'pending'), entry(2, 'saved'), entry(3, 'pending')]

    const expired = holdExpired(record('ending', [1, 2, 3], entries))

    expect(expired.record.phase).toBe('summary')
    expect(expired.record.entries.map((e) => e.save)).toEqual(['failed', 'saved', 'failed'])
    expect(expired.effects).toEqual([
      { kind: 'notify-save-failed', card_id: 1 },
      { kind: 'notify-save-failed', card_id: 3 },
      FLUSH,
      CLOSE
    ])
  })

  test('banks nothing again, the hold having banked on entry', () => {
    const entries = [...passingEntries(4), entry(5, 'pending')]

    expect(holdExpired(record('ending', [1, 2, 3, 4, 5], entries)).facts).toEqual([])
  })

  test.each(['cover', 'studying', 'summary'])('is a no-op from %s', (phase) => {
    const from = record(phase, [1], [entry(1, 'pending')])

    expect(holdExpired(from)).toEqual({ record: from, effects: [], facts: [] })
  })
})

describe('drop', () => {
  test('removes the card from the queue but keeps its entry', () => {
    const next = drop(record('studying', [1, 2, 3], [entry(1)]), 1)

    expect(next.record.queue).toEqual([2, 3])
    expect(next.record.entries).toEqual([entry(1)])
    expect(next.effects).toEqual([])
    expect(next.facts).toEqual([])
  })

  test('dropping the active card serves the next one', () => {
    const next = drop(record('studying', [1, 2]), 1)

    expect(next).toEqual({
      record: record('studying', [2]),
      effects: [],
      facts: [served(2)]
    })
  })

  test('dropping the last unreviewed active card finishes the session', () => {
    const next = drop(record('studying', [1, 2], [entry(1)]), 2)

    expect(next.record.phase).toBe('summary')
    expect(next.effects).toEqual([FLUSH, CLOSE])
    expect(next.facts).toEqual([])
  })

  test('dropping the only card on the cover finishes the session', () => {
    const next = drop(record('cover', [1]), 1)

    expect(next.record.phase).toBe('summary')
    expect(next.effects).toEqual([FLUSH, CLOSE])
  })

  test('dropping the active card while ending does not finish again', () => {
    const next = drop(record('ending', [1, 2], [entry(1, 'pending')]), 2)

    expect(next).toEqual({
      record: record('ending', [1], [entry(1, 'pending')]),
      effects: [],
      facts: []
    })
  })

  test('dropping the stopped-on card from the summary does not end it twice', () => {
    const next = drop(record('summary', [1, 2], [entry(1)]), 2)

    expect(next).toEqual({
      record: record('summary', [1], [entry(1)]),
      effects: [],
      facts: []
    })
  })

  test('a card outside the queue is a no-op', () => {
    const from = record('studying', [1])

    expect(drop(from, 9)).toEqual({ record: from, effects: [], facts: [] })
  })
})

describe('round', () => {
  const roundOf = (transition) =>
    transition.effects.find((effect) => effect.kind === 'record-round')

  test('finishing records the round alongside banking the score', () => {
    const from = { ...record('studying', [1, 2, 3, 4], passingEntries(3)), target: 30 }

    const stopped = stop(from)

    expect(stopped.facts).toEqual([bank(1)])
    expect(roundOf(stopped)).toMatchObject({
      session_id: 's1',
      round: { target: 30, cleared: true }
    })
    expect(roundOf(stopped).round.score).toBeCloseTo(60)
  })

  test('a finish with nothing passed still records the round, failed', () => {
    const entries = [entry(1, 'saved', { passed: false })]

    const stopped = stop({ ...record('studying', [1, 2], entries), target: 3 })

    expect(roundOf(stopped).round).toEqual({
      target: 3,
      score: 0,
      cleared: false
    })
  })

  test('holding for a pending save records the round once, on entering the hold', () => {
    const from = { ...record('studying', [1, 2], [entry(1, 'pending')]), target: 3 }

    const stopped = stop(from)
    const expired = holdExpired(stopped.record)

    expect(stopped.effects.filter((effect) => effect.kind === 'record-round')).toHaveLength(1)
    expect(roundOf(expired)).toBeUndefined()
  })

  test('stopping before any answer records no round', () => {
    expect(roundOf(stop({ ...record('studying', [1, 2]), target: 3 }))).toBeUndefined()
  })

  test('dropping the last card before any answer records no round', () => {
    expect(roundOf(drop({ ...record('studying', [1]), target: 3 }, 1))).toBeUndefined()
  })

  test('a session without a target records no round', () => {
    expect(roundOf(stop(record('studying', [1, 2], [entry(1)])))).toBeUndefined()
  })

  test('restore carries the target it is given', () => {
    const input = { ...SESSION, queue: [1, 2], entries: [], completed: false }

    expect(restore({ ...input, target: 7 }).record.target).toBe(7)
  })

  test('restore without a target restores none', () => {
    const { target: _target, ...input } = {
      ...SESSION,
      queue: [1, 2],
      entries: [],
      completed: false
    }

    expect(restore(input).record.target).toBeNull()
  })
})

describe('start with power-ups', () => {
  test('keeps the power-ups already on the record', () => {
    const { record } = liveSession({ phase: 'cover' })
    const powerups = { ...startPowerUps([], { draw_again: 2 }), played: ['draw_again'] }
    const cover = { ...record, powerups }
    const charges = { draw_again: 5 }

    expect(start(cover, { equipped: [], charges }).record.powerups).toBe(cover.powerups)
  })

  test('opens fresh power-ups from the charges owned at start', () => {
    const { record } = liveSession({ phase: 'cover' })
    const charges = { draw_again: 2 }

    expect(start(record, { equipped: [], charges }).record.powerups).toEqual(
      startPowerUps([], { draw_again: 2 })
    )
  })
})
