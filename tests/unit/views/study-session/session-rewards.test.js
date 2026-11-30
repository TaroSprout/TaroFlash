import { describe, test, expect, vi } from 'vite-plus/test'
import { FSRS, Rating, State, createEmptyCard, generatorParameters } from 'ts-fsrs'
import { seedOf, seededRandom } from '@/utils/study-rewards/targets'
import {
  awardsOf,
  isAwardEffect,
  reviewRetrievability
} from '@/views/study-session/session-rewards'
import { restore, seed } from '@/views/study-session/session-record'
import { isAwardFact } from '@/views/study-session/session-facts'
import {
  grade,
  saveConfirmed,
  saveFailed,
  scheduleGrade
} from '@/views/study-session/session-grading'
import { restoreInputOf, snapshotOf } from '@/views/study-session/session-snapshot'

const S1_THRESHOLDS = [5, 11, 17, 24]
const S1_STREAK_TARGET = 10
const NOW = new Date('2026-01-01T00:00:00Z')

const AWARD_KINDS = ['award-pass-clip', 'award-close-call', 'award-hot-streak']

const clip = (count, recover = false) => ({ kind: 'award-pass-clip', count, recover })
const closeCall = (ordinal, recover = false) => ({ kind: 'award-close-call', ordinal, recover })
const hotStreak = (recover = false) => ({ kind: 'award-hot-streak', recover })

function ids(count, from = 1) {
  return Array.from({ length: count }, (_, index) => index + from)
}

function entry(card_id, { passed = true, save = 'saved', retrievability } = {}) {
  const graded = { card_id, result: { card_id, passed }, review: {}, prior: {}, save }

  return retrievability === undefined ? graded : { ...graded, retrievability }
}

function passEntries(card_ids, options) {
  return card_ids.map((card_id) => entry(card_id, options))
}

function emptyRecord(session_id = 's1') {
  return {
    session_id,
    deck_ids: [1],
    queue: [],
    phase: 'studying',
    entries: [],
    answers: [],
    sides: {},
    closed: false
  }
}

function scheduled(card_id, rating, retrievability) {
  return {
    result: { card_id, deck_id: 1, passed: rating !== Rating.Again, rating },
    review: {},
    prior: {},
    log: {},
    retrievability
  }
}

function study(from = emptyRecord()) {
  let record = from
  const awards = []

  function serving(card_id) {
    const entries = record.entries.map((existing) =>
      existing.card_id === card_id ? { ...existing, save: 'failed' } : existing
    )
    const graded = entries.map((existing) => existing.card_id).filter((id) => id !== card_id)

    return { ...record, phase: 'studying', entries, queue: [...graded, card_id, 0] }
  }

  function rate(card_id, rating = Rating.Good, retrievability) {
    const graded = grade(serving(card_id), scheduled(card_id, rating, retrievability))
    const earned = graded.facts.filter(isAwardFact)

    record = graded.record
    awards.push(...earned)

    return earned
  }

  function passAll(card_ids, rating = Rating.Good) {
    for (const card_id of card_ids) rate(card_id, rating)
  }

  function closeCallPass(card_id, retrievability = 0.6) {
    return rate(card_id, Rating.Good, retrievability)
  }

  return {
    rate,
    passAll,
    closeCallPass,
    awards,
    get record() {
      return record
    },
    clear: () => awards.splice(0)
  }
}

function kindOf(kind) {
  return (effect) => effect.kind === kind
}

function restored(entries, { session_id = 's1', completed = false } = {}) {
  const queue = [...entries.map((existing) => existing.card_id), 0]
  const rolls = entries.map(() => 0)

  const seeded = { ...emptyRecord(session_id), answers: undefined }

  return restore({ ...seeded, queue, entries, completed, rolls })
}

describe('pass clips', () => {
  test("the session's first hidden threshold awards one clip for that count", () => {
    const session = study()

    session.passAll(ids(S1_THRESHOLDS[0]))

    expect(session.awards.filter(kindOf('award-pass-clip'))).toEqual([clip(5)])
  })

  test('awards nothing before the first threshold', () => {
    const session = study()

    session.passAll(ids(S1_THRESHOLDS[0] - 1))

    expect(session.awards).toEqual([])
  })

  test('re-rolls the gap after each clip, each under its own count', () => {
    const session = study()

    session.passAll(ids(24))

    expect(session.awards.filter(kindOf('award-pass-clip'))).toEqual(
      S1_THRESHOLDS.map((n) => clip(n))
    )
  })

  test('another session rolls its own thresholds', () => {
    const session = study(emptyRecord('s2'))

    session.passAll(ids(13))

    expect(session.awards.filter(kindOf('award-pass-clip'))).toEqual([clip(7), clip(13)])
  })

  test('an Again rating does not count toward a clip', () => {
    const session = study()

    session.passAll(ids(4))
    session.rate(5, Rating.Again)

    expect(session.awards).toEqual([])

    session.rate(6)

    expect(session.awards).toEqual([clip(5)])
  })

  test('the same card passing again does not count', () => {
    const session = study()

    session.passAll(ids(4))
    session.rate(1, Rating.Easy)

    expect(session.awards).toEqual([])
  })

  test('a pass re-graded Again stops counting, following the latest grade', () => {
    const session = study()

    session.passAll(ids(4))
    session.rate(1, Rating.Again)
    session.rate(5)

    expect(session.awards).toEqual([])
    expect(awardsOf(session.record).pass_clips).toEqual([])
  })

  test.each([Rating.Hard, Rating.Good, Rating.Easy])('a %s rating counts', (rating) => {
    const session = study()

    session.passAll(ids(5), rating)

    expect(session.awards).toEqual([clip(5)])
  })

  test('counts a pass whatever its save, and a pass of a card no longer queued', () => {
    const entries = [
      ...passEntries(ids(2), { save: 'pending' }),
      ...passEntries(ids(2, 3), { save: 'failed' }),
      entry(99)
    ]

    expect(awardsOf({ ...emptyRecord(), entries }).pass_clips).toEqual([5])
  })
})

describe('close call', () => {
  test('passing a card graded below 0.7 retrievability awards a close call', () => {
    const session = study()

    expect(session.closeCallPass(1, 0.69)).toEqual([closeCall(1)])
  })

  test.each([0.7, 0.9])('a retrievability of %s is no close call', (value) => {
    const session = study()

    expect(session.closeCallPass(1, value)).toEqual([])
  })

  test('an unknown retrievability is no close call', () => {
    const session = study()

    expect(session.rate(1, Rating.Good, undefined)).toEqual([])
  })

  test('an Again rating earns no close call', () => {
    const session = study()

    expect(session.rate(1, Rating.Again, 0.6)).toEqual([])
  })

  test('stops at two close calls a session', () => {
    const session = study()

    session.closeCallPass(1)
    session.closeCallPass(2)
    session.closeCallPass(3)

    expect(session.awards).toEqual([closeCall(1), closeCall(2)])
    expect(awardsOf(session.record).close_calls).toBe(2)
  })

  test('a repeat pass of a card already passed this session earns no close call', () => {
    const session = study()

    session.closeCallPass(1)
    session.closeCallPass(1)

    expect(session.awards).toEqual([closeCall(1)])
  })
})

describe('reviewRetrievability', () => {
  const get_retrievability = vi.fn(() => 0.42)
  const scheduler = { get_retrievability }

  function cardIn(state) {
    return { id: 1, review: { ...createEmptyCard(NOW), state } }
  }

  test("reads a review card's retrievability from the scheduler at the given time", () => {
    const card = cardIn(State.Review)

    expect(reviewRetrievability(card, scheduler, NOW)).toBe(0.42)
    expect(get_retrievability).toHaveBeenCalledWith(card.review, NOW, false)
  })

  test('reads the state whether it is stored as a number or a name', () => {
    expect(reviewRetrievability(cardIn('Review'), scheduler, NOW)).toBe(0.42)
  })

  test.each([
    ['new', State.New],
    ['learning', State.Learning],
    ['relearning', State.Relearning]
  ])('a %s card has no retrievability for a close call', (_, state) => {
    expect(reviewRetrievability(cardIn(state), scheduler, NOW)).toBeUndefined()
  })

  test('a card with no review has none', () => {
    expect(reviewRetrievability({ id: 1 }, scheduler, NOW)).toBeUndefined()
  })
})

describe('hot streak', () => {
  test("the session's hidden run of passes awards a hot streak", () => {
    const session = study()

    session.passAll(ids(S1_STREAK_TARGET - 1))

    expect(session.awards.filter(kindOf('award-hot-streak'))).toEqual([])

    session.rate(S1_STREAK_TARGET)

    expect(session.awards.filter(kindOf('award-hot-streak'))).toEqual([hotStreak()])
  })

  test('another session rolls its own target', () => {
    const session = study(emptyRecord('s2'))

    session.passAll(ids(6))

    expect(session.awards.filter(kindOf('award-hot-streak'))).toEqual([hotStreak()])
  })

  test('an Again rating restarts the run from zero', () => {
    const session = study()

    session.passAll(ids(S1_STREAK_TARGET - 1))
    session.rate(99, Rating.Again)
    session.passAll(ids(S1_STREAK_TARGET - 1, 20))

    expect(session.awards.filter(kindOf('award-hot-streak'))).toEqual([])

    session.rate(50)

    expect(session.awards.filter(kindOf('award-hot-streak'))).toEqual([hotStreak()])
  })

  test('an Again rating on a card already passed restarts the run too', () => {
    const session = study()

    session.passAll(ids(S1_STREAK_TARGET - 1))
    session.rate(1, Rating.Again)
    session.rate(50)

    expect(session.awards.filter(kindOf('award-hot-streak'))).toEqual([])
  })

  test('a repeat pass neither counts toward the run nor breaks it', () => {
    const session = study()

    session.passAll(ids(5))
    session.passAll(ids(4))

    expect(session.awards.filter(kindOf('award-hot-streak'))).toEqual([])

    session.passAll(ids(S1_STREAK_TARGET - 5, 6))

    expect(session.awards.filter(kindOf('award-hot-streak'))).toEqual([hotStreak()])
  })

  test('pays once per session however long the run', () => {
    const session = study()

    session.passAll(ids(40))

    expect(session.awards.filter(kindOf('award-hot-streak'))).toHaveLength(1)
  })

  test('pays once even when a second run reaches the target', () => {
    const session = study()

    session.passAll(ids(S1_STREAK_TARGET))
    session.rate(99, Rating.Again)
    session.passAll(ids(S1_STREAK_TARGET, 20))

    expect(session.awards.filter(kindOf('award-hot-streak'))).toHaveLength(1)
    expect(awardsOf(session.record).hot_streak).toBe(true)
  })
})

describe('hot streak across a failed save', () => {
  const scheduler = new FSRS(generatorParameters({ enable_fuzz: false }))
  const cards = ids(S1_STREAK_TARGET).map((id) => ({ id, deck_id: 1, review: null }))
  const content = new Map(cards.map((card) => [card.id, card]))
  const FAILED_ID = 5

  function gradeAndSettle(record, card, rating, saved) {
    const graded = grade(record, scheduleGrade(card, scheduler, rating, NOW))
    const settled = saved
      ? saveConfirmed(graded.record, card.id)
      : saveFailed(graded.record, card.id, 1)

    return { record: settled.record, facts: [...graded.facts, ...settled.facts] }
  }

  function brokenRunThenRetry() {
    const queue = cards.map((card) => card.id)
    let record = seed({ session_id: 's1', deck_ids: [1], queue, sides: {} }).record
    const awards = []
    const answers = [
      ...ids(4).map((id) => [id, Rating.Good, true]),
      [FAILED_ID, Rating.Again, false],
      ...ids(5, 6).map((id) => [id, Rating.Good, true]),
      [FAILED_ID, Rating.Good, true]
    ]

    for (const [id, rating, saved] of answers) {
      const step = gradeAndSettle(record, content.get(id), rating, saved)

      record = step.record
      awards.push(...step.facts.filter(isAwardFact))
    }

    return { record, awards }
  }

  test('an Again whose save failed still breaks the run once the card is re-graded', () => {
    const { record, awards } = brokenRunThenRetry()

    expect(record.entries.every((existing) => existing.result.passed)).toBe(true)
    expect(awards.filter(kindOf('award-hot-streak'))).toEqual([])
    expect(awardsOf(record).hot_streak).toBe(false)
  })

  test('a refresh rebuilds the broken run from the persisted answers', () => {
    const { record } = brokenRunThenRetry()
    const input = restoreInputOf(snapshotOf(record), content, NOW)
    const back = restore({ ...input, rolls: [] })

    expect(back.facts.filter(kindOf('award-hot-streak'))).toEqual([])
    expect(awardsOf(back.record).hot_streak).toBe(false)
  })
})

describe('one grade earning several awards', () => {
  test('awards each one in the same transition, none deferred to a later card', () => {
    const session = study()

    session.rate(1)
    session.rate(2, Rating.Again)
    session.passAll(ids(S1_STREAK_TARGET - 1, 3))
    session.clear()

    expect(session.closeCallPass(50)).toEqual([clip(11), closeCall(1), hotStreak()])
  })

  test('awards nothing but pass clips, close calls and hot streaks over a whole session', () => {
    const session = study()

    session.passAll(ids(30))
    session.closeCallPass(40)

    const kinds = new Set(session.awards.map((effect) => effect.kind))

    expect(kinds).toEqual(new Set(AWARD_KINDS))
  })
})

describe('restore', () => {
  test('re-awards every pass clip earned so far with recover', () => {
    const awards = restored(passEntries(ids(12))).facts.filter(kindOf('award-pass-clip'))

    expect(awards).toEqual([clip(5, true), clip(11, true)])
  })

  test('counts only cards that passed', () => {
    const entries = ids(6).map((card_id) => entry(card_id, { passed: card_id <= 4 }))

    expect(restored(entries).facts.filter(kindOf('award-pass-clip'))).toEqual([])
  })

  test('counts the passes of reviewed cards no longer in the queue', () => {
    const input = {
      ...emptyRecord(),
      queue: [1],
      entries: passEntries(ids(5)),
      completed: false,
      rolls: []
    }

    const back = restore(input)

    expect(back.facts).toEqual([clip(5, true)])
    expect(back.effects).toEqual([{ kind: 'flush' }, { kind: 'close' }])
  })

  test('the pass count continues from the restored one', () => {
    const session = study(restored(passEntries(ids(4))).record)

    expect(session.rate(50)).toEqual([clip(5)])
  })

  test('a restored pass does not count again when re-rated', () => {
    const session = study(restored(passEntries(ids(4))).record)

    session.rate(1)

    expect(session.awards).toEqual([])
  })

  test('rebuilds an earned hot streak by replaying the entries, with recover', () => {
    const facts = restored(passEntries(ids(S1_STREAK_TARGET))).facts

    expect(facts.filter(kindOf('award-hot-streak'))).toEqual([hotStreak(true)])
  })

  test('a failed grade in the replay restarts the run', () => {
    const entries = ids(S1_STREAK_TARGET + 1).map((card_id) =>
      entry(card_id, { passed: card_id !== 2 })
    )

    expect(restored(entries).facts.filter(kindOf('award-hot-streak'))).toEqual([])
  })

  test('the live run continues from the restored one', () => {
    const session = study(restored(passEntries(ids(5))).record)

    session.passAll(ids(S1_STREAK_TARGET - 5, 20))

    expect(session.awards.filter(kindOf('award-hot-streak'))).toEqual([hotStreak()])
  })

  test('a streak paid on passes whose saves never confirmed is still recovered', () => {
    const entries = [
      ...passEntries(ids(S1_STREAK_TARGET - 2)),
      ...passEntries(ids(2, S1_STREAK_TARGET - 1), { save: 'pending' })
    ]

    expect(restored(entries).facts.filter(kindOf('award-hot-streak'))).toEqual([hotStreak(true)])
  })

  test('a restored paid streak does not pay again live', () => {
    const session = study(restored(passEntries(ids(S1_STREAK_TARGET))).record)

    session.passAll(ids(S1_STREAK_TARGET, 20))

    expect(session.awards.filter(kindOf('award-hot-streak'))).toEqual([])
  })

  test('a pending pass re-served after a refresh is no new pass and keeps the run', () => {
    const live = study(emptyRecord('s2'))
    live.passAll(ids(5))
    const pending = live.record.entries.map((existing, index) => ({
      ...existing,
      save: index === 4 ? 'pending' : 'saved'
    }))
    const session = study(restored(pending, { session_id: 's2' }).record)

    expect(session.rate(5)).toEqual([])
    expect(session.rate(6)).toEqual([hotStreak()])
    expect(session.rate(7)).toEqual([clip(7)])
  })

  test('re-awards the restored close calls with recover', () => {
    const entries = [entry(1, { retrievability: 0.5 }), entry(2, { retrievability: 0.6 })]

    expect(restored(entries).facts.filter(kindOf('award-close-call'))).toEqual([
      closeCall(1, true),
      closeCall(2, true)
    ])
  })

  test('restored close calls count toward the session cap', () => {
    const entries = [entry(1, { retrievability: 0.5 }), entry(2, { retrievability: 0.6 })]
    const session = study(restored(entries).record)

    expect(session.closeCallPass(3)).toEqual([])
  })

  test('a restored close-call card re-rated after restore earns no second close call', () => {
    const session = study(restored([entry(3, { retrievability: 0.5 })]).record)

    expect(session.closeCallPass(3)).toEqual([])
    expect(awardsOf(session.record).close_calls).toBe(1)
  })

  test('entries without a retrievability restore no close calls', () => {
    const facts = restored(passEntries(ids(2))).facts

    expect(facts.filter(kindOf('award-close-call'))).toEqual([])
  })

  test('restoring twice re-rolls nothing', () => {
    const entries = [...passEntries(ids(24)), entry(30, { retrievability: 0.5 })]

    expect(restored(entries).facts).toEqual(restored(entries).facts)
  })
})

describe('isAwardEffect', () => {
  test.each(['award-pass-clip', 'award-close-call', 'award-hot-streak'])(
    '%s is an award',
    (kind) => {
      expect(isAwardEffect({ kind })).toBe(true)
    }
  )

  test.each(['save', 'flush', 'close', 'hold'])('%s is not an award', (kind) => {
    expect(isAwardEffect({ kind })).toBe(false)
  })
})

describe('isAwardFact', () => {
  test.each(AWARD_KINDS)('%s is an award', (kind) => {
    expect(isAwardFact({ kind })).toBe(true)
  })

  test.each(['card-served', 'card-dropped'])('%s is not an award', (kind) => {
    expect(isAwardFact({ kind, card_id: 1 })).toBe(false)
  })
})

describe('awardsOf', () => {
  test('starts with no clips, close calls or streak', () => {
    expect(awardsOf(emptyRecord())).toEqual({ pass_clips: [], close_calls: 0, hot_streak: false })
  })

  test('counts each award type earned this session', () => {
    const session = study()

    session.passAll(ids(16))
    session.closeCallPass(40)

    expect(awardsOf(session.record)).toEqual({
      pass_clips: [5, 11, 17],
      close_calls: 1,
      hot_streak: true
    })
  })

  test('a refresh-restored session rebuilds the same awards as the live one', () => {
    const scheduler = new FSRS(generatorParameters({ enable_fuzz: false }))
    const cards = ids(12).map((id) => ({ id, deck_id: 1, review: null }))
    const queue = cards.map((card) => card.id)
    let live = seed({ session_id: 's1', deck_ids: [1], queue, sides: {} }).record

    for (const card of cards) {
      const graded = scheduleGrade(card, scheduler, Rating.Good, NOW)

      live = grade(live, graded).record
      live = saveConfirmed(live, card.id).record
    }

    const content = new Map(cards.map((card) => [card.id, card]))
    const input = restoreInputOf(snapshotOf(live), content, NOW)
    const back = restore({ ...input, rolls: [] }).record

    expect(live.phase).toBe('summary')
    expect(awardsOf(live)).toMatchObject({ pass_clips: [5, 11], hot_streak: true })
    expect(awardsOf(back)).toEqual(awardsOf(live))
  })
})

describe('a typical 20-card session', () => {
  const SESSIONS = 1000
  const CARDS = 20
  const PASS_RATE = 0.85
  const OVERDUE_SHARE = 0.05
  const OVERDUE_RETRIEVABILITY = 0.6

  function simulate(session_id) {
    const random = seededRandom(seedOf(`outcomes:${session_id}`))
    const session = study(emptyRecord(session_id))

    for (let index = 1; index <= CARDS; index++) {
      const overdue = random() < OVERDUE_SHARE
      const pass_chance = overdue ? OVERDUE_RETRIEVABILITY : PASS_RATE
      const rating = random() < pass_chance ? Rating.Good : Rating.Again

      session.rate(index, rating, overdue ? OVERDUE_RETRIEVABILITY : 0.9)
    }

    const { pass_clips, close_calls, hot_streak } = awardsOf(session.record)

    return pass_clips.length + close_calls + (hot_streak ? 1 : 0)
  }

  test('earns 3 to 3.5 clips on average at an 85% pass rate with 5% overdue cards', () => {
    const session_ids = Array.from({ length: SESSIONS }, (_, index) => `simulated-${index}`)
    const total = session_ids.reduce((sum, session_id) => sum + simulate(session_id), 0)
    const average = total / SESSIONS

    expect(average).toBeGreaterThanOrEqual(3)
    expect(average).toBeLessThanOrEqual(3.5)
  })
})
