import { describe, test, expect } from 'vite-plus/test'
import {
  closeConfirmed,
  drop,
  holdExpired,
  restore,
  seed,
  start,
  stop
} from '@/views/study-session/session-record'

const SESSION = { session_id: 's1', deck_ids: [1], sides: {}, closed: false }

const FLUSH = { kind: 'flush' }
const CLOSE = { kind: 'close' }
const HOLD = { kind: 'hold' }

function entry(card_id, save = 'saved', { passed = true, difficulty = 1 } = {}) {
  return { card_id, result: { card_id, passed }, review: { difficulty }, save }
}

function record(phase, queue, entries = []) {
  const answers = entries.map(({ card_id, result }) => ({ card_id, passed: result.passed }))

  return { ...SESSION, queue, phase, entries, answers }
}

function passingEntries(count) {
  return Array.from({ length: count }, (_, index) => entry(index + 1))
}

const clip = (count, recover) => ({ kind: 'award-pass-clip', count, recover })
const served = (card_id) => ({ kind: 'card-served', card_id })
const dropped = (card_id) => ({ kind: 'card-dropped', card_id })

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
    'mid-session lands on the cover, recovering clips only': {
      input: { queue: [1, 2, 3, 4, 5, 6], entries: passingEntries(5), completed: false },
      phase: 'cover',
      effects: [],
      facts: [clip(5, true), served(6)]
    },
    'completed lands on the summary, recovering clips, then flushes and closes': {
      input: { queue: [1, 2, 3, 4, 5, 6], entries: passingEntries(5), completed: true },
      phase: 'summary',
      effects: [FLUSH, CLOSE],
      facts: [clip(5, true)]
    },
    'completed and confirmed closed recovers and flushes without closing again': {
      input: { queue: [1], entries: passingEntries(5), completed: true, closed: true },
      phase: 'summary',
      effects: [FLUSH],
      facts: [clip(5, true)]
    },
    'nothing left but not completed ends the session live': {
      input: { queue: [1], entries: [entry(1)], completed: false },
      phase: 'summary',
      effects: [FLUSH, CLOSE],
      facts: []
    },
    'completed with no passes recovers no awards': {
      input: { queue: [1], entries: [], completed: true },
      phase: 'summary',
      effects: [FLUSH, CLOSE],
      facts: []
    }
  }

  test.each(Object.keys(CASES))('%s', (name) => {
    const { input, phase, effects, facts } = CASES[name]
    const restored = restore({ ...SESSION, rolls: [], ...input })

    expect(restored.record.phase).toBe(phase)
    expect(restored.effects).toEqual(effects)
    expect(restored.facts).toEqual(facts)
  })

  test('fails entries that never confirmed and re-serves them after the active card', () => {
    const entries = [entry(1, 'pending'), entry(2, 'failed'), entry(3, 'saved')]
    const input = { ...SESSION, queue: [1, 2, 3, 4, 5], entries, completed: false }

    const restored = restore({ ...input, rolls: [0, 0.99] })

    expect(restored.record.entries.map((e) => e.save)).toEqual(['failed', 'failed', 'saved'])
    expect(restored.record.queue).toEqual([3, 4, 1, 5, 2])
    expect(restored.record.phase).toBe('cover')
    expect(restored.facts).toEqual([served(4)])
  })

  test('with every card graded, appends the unconfirmed ones to serve them again', () => {
    const entries = [entry(1, 'pending'), entry(2, 'saved')]

    const restored = restore({ ...SESSION, queue: [1, 2], entries, completed: false, rolls: [0] })

    expect(restored.record.queue).toEqual([2, 1])
    expect(restored.record.phase).toBe('cover')
    expect(restored.facts).toEqual([served(1)])
  })

  test('a completed restore keeps unconfirmed entries in place and counts their passes', () => {
    const entries = [...passingEntries(4), entry(5, 'pending')]
    const input = { ...SESSION, queue: [1, 2, 3, 4, 5], entries, completed: true, rolls: [] }

    const restored = restore(input)

    expect(restored.record.queue).toEqual([1, 2, 3, 4, 5])
    expect(restored.record.entries.at(-1).save).toBe('failed')
    expect(restored.effects).toEqual([FLUSH, CLOSE])
    expect(restored.facts).toEqual([clip(5, true)])
  })

  test('a mid-session restore recovers clips for unconfirmed passes', () => {
    const entries = [...passingEntries(4), entry(5, 'pending')]
    const input = { ...SESSION, queue: [1, 2, 3, 4, 5, 6], entries, completed: false, rolls: [0] }

    expect(restore(input).facts).toEqual([clip(5, true), served(6)])
  })

  test('keeps the answers it is given', () => {
    const answers = [
      { card_id: 1, passed: false },
      { card_id: 1, passed: true }
    ]
    const input = { ...SESSION, queue: [1, 2], entries: [entry(1)], completed: false, rolls: [] }

    expect(restore({ ...input, answers }).record.answers).toEqual(answers)
  })

  test('without answers, replays one per entry from its latest grade', () => {
    const entries = [entry(1, 'saved', { passed: false }), entry(2)]
    const input = { ...SESSION, queue: [1, 2, 3], entries, completed: false, rolls: [] }

    expect(restore(input).record.answers).toEqual([
      { card_id: 1, passed: false },
      { card_id: 2, passed: true }
    ])
  })

  test('counts the passes of reviewed cards no longer in the queue', () => {
    const entries = [...passingEntries(4), entry(5, 'saved')]
    const input = { ...SESSION, queue: [1, 2], entries, completed: true, rolls: [] }

    const restored = restore(input)

    expect(restored.record.entries).toHaveLength(5)
    expect(restored.effects).toEqual([FLUSH, CLOSE])
    expect(restored.facts).toEqual([clip(5, true)])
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
    const started = start(record(phase, [1]))

    expect(started.record.phase).toBe(EXPECTED[phase])
    expect(started.effects).toEqual([])
    expect(started.facts).toEqual([])
  })
})

describe('stop', () => {
  test('with nothing pending goes straight to the summary', () => {
    const stopped = stop(record('studying', [1, 2], [entry(1)]))

    expect(stopped.record.phase).toBe('summary')
    expect(stopped.effects).toEqual([FLUSH, CLOSE])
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
    expect(next.facts).toEqual([dropped(1)])
  })

  test('dropping the active card serves the next one', () => {
    const next = drop(record('studying', [1, 2]), 1)

    expect(next).toEqual({
      record: record('studying', [2]),
      effects: [],
      facts: [dropped(1), served(2)]
    })
  })

  test('dropping the last unreviewed active card finishes the session', () => {
    const next = drop(record('studying', [1, 2], [entry(1)]), 2)

    expect(next.record.phase).toBe('summary')
    expect(next.effects).toEqual([FLUSH, CLOSE])
    expect(next.facts).toEqual([dropped(2)])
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
      facts: [dropped(2)]
    })
  })

  test('dropping the stopped-on card from the summary does not end it twice', () => {
    const next = drop(record('summary', [1, 2], [entry(1)]), 2)

    expect(next).toEqual({
      record: record('summary', [1], [entry(1)]),
      effects: [],
      facts: [dropped(2)]
    })
  })

  test('a card outside the queue is a no-op', () => {
    const from = record('studying', [1])

    expect(drop(from, 9)).toEqual({ record: from, effects: [], facts: [] })
  })
})
