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

describe('seed', () => {
  test('a queue with cards lands on the cover with no effects', () => {
    expect(seed({ ...SESSION, queue: [1, 2] })).toEqual({
      record: record('cover', [1, 2]),
      effects: []
    })
  })

  test('carries the rolled sides it is given', () => {
    const seeded = seed({ ...SESSION, queue: [1, 2], sides: { 2: 'back' } })

    expect(seeded.record.sides).toEqual({ 2: 'back' })
  })

  test('an empty queue lands on the summary and ends the session live', () => {
    expect(seed({ ...SESSION, queue: [] })).toEqual({
      record: record('summary', []),
      effects: [FLUSH, CLOSE]
    })
  })
})

describe('restore', () => {
  const CASES = {
    'mid-session lands on the cover, recovering clips only': {
      input: { queue: [1, 2, 3, 4, 5, 6], entries: passingEntries(5), completed: false },
      phase: 'cover',
      effects: [clip(5, true)]
    },
    'completed lands on the summary, recovering clips, then flushes and closes': {
      input: { queue: [1, 2, 3, 4, 5, 6], entries: passingEntries(5), completed: true },
      phase: 'summary',
      effects: [clip(5, true), FLUSH, CLOSE]
    },
    'completed and confirmed closed recovers and flushes without closing again': {
      input: { queue: [1], entries: passingEntries(5), completed: true, closed: true },
      phase: 'summary',
      effects: [clip(5, true), FLUSH]
    },
    'nothing left but not completed ends the session live': {
      input: { queue: [1], entries: [entry(1)], completed: false },
      phase: 'summary',
      effects: [FLUSH, CLOSE]
    },
    'completed with no passes recovers no awards': {
      input: { queue: [1], entries: [], completed: true },
      phase: 'summary',
      effects: [FLUSH, CLOSE]
    }
  }

  test.each(Object.keys(CASES))('%s', (name) => {
    const { input, phase, effects } = CASES[name]
    const restored = restore({ ...SESSION, rolls: [], ...input })

    expect(restored.record.phase).toBe(phase)
    expect(restored.effects).toEqual(effects)
  })

  test('fails entries that never confirmed and re-serves them after the active card', () => {
    const entries = [entry(1, 'pending'), entry(2, 'failed'), entry(3, 'saved')]
    const input = { ...SESSION, queue: [1, 2, 3, 4, 5], entries, completed: false }

    const restored = restore({ ...input, rolls: [0, 0.99] })

    expect(restored.record.entries.map((e) => e.save)).toEqual(['failed', 'failed', 'saved'])
    expect(restored.record.queue).toEqual([3, 4, 1, 5, 2])
    expect(restored.record.phase).toBe('cover')
  })

  test('with every card graded, appends the unconfirmed ones to serve them again', () => {
    const entries = [entry(1, 'pending'), entry(2, 'saved')]

    const restored = restore({ ...SESSION, queue: [1, 2], entries, completed: false, rolls: [0] })

    expect(restored.record.queue).toEqual([2, 1])
    expect(restored.record.phase).toBe('cover')
  })

  test('a completed restore keeps unconfirmed entries in place and counts their passes', () => {
    const entries = [...passingEntries(4), entry(5, 'pending')]
    const input = { ...SESSION, queue: [1, 2, 3, 4, 5], entries, completed: true, rolls: [] }

    const restored = restore(input)

    expect(restored.record.queue).toEqual([1, 2, 3, 4, 5])
    expect(restored.record.entries.at(-1).save).toBe('failed')
    expect(restored.effects).toEqual([clip(5, true), FLUSH, CLOSE])
  })

  test('a mid-session restore recovers clips for unconfirmed passes', () => {
    const entries = [...passingEntries(4), entry(5, 'pending')]
    const input = { ...SESSION, queue: [1, 2, 3, 4, 5, 6], entries, completed: false, rolls: [0] }

    expect(restore(input).effects).toEqual([clip(5, true)])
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
    expect(restored.effects).toEqual([clip(5, true), FLUSH, CLOSE])
  })
})

describe('closeConfirmed', () => {
  test('marks the session closed', () => {
    const closed = closeConfirmed(record('summary', [1]))

    expect(closed).toEqual({ record: { ...record('summary', [1]), closed: true }, effects: [] })
  })

  test('is a no-op once closed', () => {
    const from = { ...record('summary', [1]), closed: true }

    expect(closeConfirmed(from)).toEqual({ record: from, effects: [] })
  })
})

describe('start', () => {
  const EXPECTED = { cover: 'studying', studying: 'studying', ending: 'ending', summary: 'summary' }

  test.each(Object.keys(EXPECTED))('from %s', (phase) => {
    const started = start(record(phase, [1]))

    expect(started.record.phase).toBe(EXPECTED[phase])
    expect(started.effects).toEqual([])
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

    expect(stop(from)).toEqual({ record: from, effects: [] })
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

    expect(holdExpired(from)).toEqual({ record: from, effects: [] })
  })
})

describe('drop', () => {
  test('removes the card from the queue but keeps its entry', () => {
    const dropped = drop(record('studying', [1, 2, 3], [entry(1)]), 1)

    expect(dropped.record.queue).toEqual([2, 3])
    expect(dropped.record.entries).toEqual([entry(1)])
    expect(dropped.effects).toEqual([])
  })

  test('dropping the active card serves the next one', () => {
    const dropped = drop(record('studying', [1, 2]), 1)

    expect(dropped).toEqual({ record: record('studying', [2]), effects: [] })
  })

  test('dropping the last unreviewed active card finishes the session', () => {
    const dropped = drop(record('studying', [1, 2], [entry(1)]), 2)

    expect(dropped.record.phase).toBe('summary')
    expect(dropped.effects).toEqual([FLUSH, CLOSE])
  })

  test('dropping the only card on the cover finishes the session', () => {
    const dropped = drop(record('cover', [1]), 1)

    expect(dropped.record.phase).toBe('summary')
    expect(dropped.effects).toEqual([FLUSH, CLOSE])
  })

  test('dropping the active card while ending does not finish again', () => {
    const dropped = drop(record('ending', [1, 2], [entry(1, 'pending')]), 2)

    expect(dropped).toEqual({ record: record('ending', [1], [entry(1, 'pending')]), effects: [] })
  })

  test('dropping the stopped-on card from the summary does not end it twice', () => {
    const dropped = drop(record('summary', [1, 2], [entry(1)]), 2)

    expect(dropped).toEqual({ record: record('summary', [1], [entry(1)]), effects: [] })
  })

  test('a card outside the queue is a no-op', () => {
    const from = record('studying', [1])

    expect(drop(from, 9)).toEqual({ record: from, effects: [] })
  })
})
