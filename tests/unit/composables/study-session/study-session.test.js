import { describe, test, expect } from 'vite-plus/test'
import { Rating, State } from 'ts-fsrs'
import { snapshotOf } from '@/composables/study-session/session-snapshot'
import { UNOPENED } from '@/composables/study-session/session-boot'
import { reduce } from '@/composables/study-session/study-session'
import { SUMMARY_HOLD_MS } from '@/composables/study-session/session-record'
import { startPowerUps } from '@shared/powerups'
import { passPoints } from '@shared/rewards'
import { roundTarget } from '@/composables/study-session/round-target'
import { startScore } from '@/composables/study-session/round-score'
import { DEALT_CARD, bankingScore, dealtFor, testRound } from '@tests/fixtures/study-session'

const AT = new Date('2026-03-01T12:00:00Z')

const SESSION = { session_id: 's1', deck_ids: ['1'], sides: {} }

const NEW_CARD_POINTS = passPoints({ risk: 0.2 / 0.65, hardness: 0.25 })

function card(id, overrides = {}) {
  return {
    id,
    deck_id: 1,
    front_text: `front ${id}`,
    review: { difficulty: id, state: State.Review },
    ...overrides
  }
}

function live(
  queue,
  cards = queue.map((id) => card(id)),
  phase = 'studying',
  score = startScore()
) {
  const record = {
    ...SESSION,
    queue,
    phase,
    entries: [],
    closed: false,
    round: testRound({ score, dealt: dealtFor(queue) })
  }
  const content = new Map(cards.map((c) => [c.id, c]))

  return { status: 'live', record, cards: content, decks: DECKS, saving: false }
}

const DECKS = [{ id: 1 }]

const RELEASED = {
  state: { status: 'released' },
  effects: [{ kind: 'clear-snapshot' }, { kind: 'exit' }],
  facts: []
}

function answered(before, card_id = 1) {
  return { ...before, record: { ...before.record, entries: [entry(card_id)] } }
}

const served = (card_id) => ({ kind: 'card-served', card_id })
const scored = (card_id) => expect.objectContaining({ kind: 'scored', card_id, passed: true })
const RECORD_ROUND = expect.objectContaining({ kind: 'record-round' })

const NO_COVERS = { kind: 'warm-covers', paths: [] }

function coveredDeck(id, image_path) {
  return { id, cover_config: { image_path } }
}

function entry(card_id, save = 'saved') {
  return { card_id, result: { card_id, passed: true }, review: {}, prior: {}, save }
}

function snapshot({ score, target, dealt, powerups, moons, ...overrides } = {}) {
  return {
    version: 11,
    round: testRound({ score, target, dealt, powerups, moons }),
    session_id: 'restored',
    deck_ids: ['1'],
    queue: ['1', '2'],
    entries: [entry('1')],
    sides: {},
    closed: false,
    completed: false,
    ...overrides
  }
}

function opened(stored, deck_ids = ['1']) {
  return reduce(UNOPENED, { type: 'opened', deck_ids, stored })
}

const CLIMB = { stage: 2, rounds: [{ stage: 1, score: 120, target: 100 }] }

function bootstrapped(state, cards = [card(1), card(2)], overrides = {}) {
  const draft = { session_id: 'fresh', cards, sides: {}, tier: 0, moons: [] }

  return reduce(state, {
    type: 'bootstrap-loaded',
    attempt: state.attempt,
    decks: DECKS,
    climb: CLIMB,
    draft,
    at: AT,
    ...overrides
  })
}

function restored(state, cards = [card(1), card(2)]) {
  const fetched = cards.map((row) => ({ ...row, id: String(row.id) }))

  return reduce(state, { type: 'restore-loaded', attempt: state.attempt, cards: fetched, at: AT })
}

function fetchBootstrapOf(state) {
  return { kind: 'fetch-bootstrap', attempt: state.attempt, deck_ids: state.deck_ids }
}

function scheduledFor(card_id) {
  const result = { card_id, deck_id: 1, passed: true, rating: Rating.Good }

  return { result, review: { difficulty: 9 }, prior: {}, log: {} }
}

function persistOf(state) {
  return { kind: 'persist', snapshot: snapshotOf(state.record) }
}

function ended(state) {
  return [
    { kind: 'flush', deck_ids: state.record.deck_ids },
    { kind: 'close', session_id: state.record.session_id },
    persistOf(state)
  ]
}

describe('started', () => {
  test('lifts the start onto the session, keeping its cards', () => {
    const before = live([1], undefined, 'cover')

    const { state, effects } = reduce(before, {
      type: 'started',
      powerups: { equipped: [], charges: {} }
    })

    expect(state.record.phase).toBe('studying')
    expect(state.cards).toBe(before.cards)
    expect(effects).toEqual([persistOf(state)])
  })

  test('a start that leaves the record alone leaves the session alone', () => {
    const before = live([1])

    const { state } = reduce(before, { type: 'started', powerups: { equipped: [], charges: {} } })

    expect(state).toBe(before)
  })

  test('a start before the session is live changes nothing', () => {
    const loading = opened(undefined).state

    const { state, effects } = reduce(loading, {
      type: 'started',
      powerups: { equipped: [], charges: {} }
    })

    expect(state).toBe(loading)
    expect(effects).toEqual([])
  })
})

describe('graded', () => {
  test('records the scheduled grade as a pending save', () => {
    const before = live([1, 2])

    const { state, effects } = reduce(before, { type: 'graded', scheduled: scheduledFor(1) })

    expect(state.record.entries).toEqual([expect.objectContaining({ card_id: 1, save: 'pending' })])
    expect(effects.map((effect) => effect.kind)).toContain('save')
    expect(effects.at(-1)).toEqual(persistOf(state))
  })

  test('publishes the card it serves next', () => {
    const { facts } = reduce(live([1, 2]), { type: 'graded', scheduled: scheduledFor(1) })

    expect(facts).toEqual([scored(1), served(2)])
  })

  test('a grade banks nothing mid-session', () => {
    const passed = [1, 2, 3, 4]
    const before = live([1, 2, 3, 4, 5, 6])
    const record = {
      ...before.record,
      entries: passed.map((card_id) => entry(card_id)),
      round: { ...before.record.round, score: { points: 80, fortune: 1 } }
    }

    const { effects, facts } = reduce(
      { ...before, record },
      { type: 'graded', scheduled: scheduledFor(5) }
    )

    expect(effects[0].kind).toBe('save')
    expect(facts).toEqual([scored(5), served(6)])
  })
})

describe('left', () => {
  function graded(phase, score = bankingScore()) {
    const before = live([1, 2], undefined, phase, score)

    return { ...before, record: { ...before.record, entries: [entry(1)] } }
  }

  test('stops a studying session with a review counted', () => {
    const { state, effects } = reduce(graded('studying'), { type: 'left' })

    expect(state.record.phase).toBe('summary')
    expect(effects).toEqual([RECORD_ROUND, ...ended(state)])
  })

  test('stops a studying session whose reviews bank no clips, showing its payout', () => {
    const before = graded('studying', startScore())

    const { state, effects } = reduce(before, { type: 'left' })

    expect(state.record.phase).toBe('summary')
    expect(effects).toEqual([RECORD_ROUND, ...ended(state)])
  })

  test('stops a studying session whose only review failed to save', () => {
    const before = live([1, 2], undefined, 'studying', bankingScore())
    const record = { ...before.record, entries: [entry(1, 'failed')] }

    const { state } = reduce({ ...before, record }, { type: 'left' })

    expect(state.record.phase).toBe('summary')
  })

  test('stops a studying session whose only answered card was since removed', () => {
    const before = live([2], undefined, 'studying', bankingScore())
    const record = { ...before.record, entries: [entry(1)] }

    const { state } = reduce({ ...before, record }, { type: 'left' })

    expect(state.record.phase).toBe('summary')
  })

  test('banks the session score only as a fact when it ends', () => {
    const passed = [1, 2, 3, 4, 5]
    const before = live([1, 2, 3, 4, 5, 6])
    const record = {
      ...before.record,
      entries: passed.map((card_id) => entry(card_id)),
      round: { ...before.record.round, score: { points: 100, fortune: 1 } }
    }

    const { effects, facts } = reduce({ ...before, record }, { type: 'left' })

    expect(effects.some((effect) => effect.kind === 'bank-score')).toBe(false)
    expect(facts).toEqual([
      { kind: 'bank-score', key: 'study.round_cleared', clips: 10 },
      { kind: 'bank-score', key: 'study.score_ladder', clips: 10 },
      { kind: 'grant-loot', key: expect.any(String), index: 0 }
    ])
  })

  test('releases a studying session with nothing reviewed', () => {
    const { state, effects } = reduce(live([1, 2]), { type: 'left' })

    expect(state).toEqual({ status: 'released' })
    expect(effects).toEqual([{ kind: 'clear-snapshot' }, { kind: 'exit' }])
  })

  test('releases a session on its cover, even with a review counted', () => {
    const { state, effects } = reduce(graded('cover'), { type: 'left' })

    expect(state).toEqual({ status: 'released' })
    expect(effects).toEqual([{ kind: 'clear-snapshot' }, { kind: 'exit' }])
  })

  test('changes nothing while the session is ending', () => {
    const before = graded('ending')

    const { state, effects } = reduce(before, { type: 'left' })

    expect(state).toBe(before)
    expect(effects).toEqual([])
  })

  test('releases a session on its summary', () => {
    const { state, effects } = reduce(graded('summary'), { type: 'left' })

    expect(state).toEqual({ status: 'released' })
    expect(effects).toEqual([{ kind: 'clear-snapshot' }, { kind: 'exit' }])
  })
})

describe('card-save-requested', () => {
  test('marks the session saving and saves the card with the values', () => {
    const before = live([1, 2])
    const values = { front_text: 'Edited' }

    const { state, effects } = reduce(before, { type: 'card-save-requested', card_id: 1, values })

    expect(state.saving).toBe(true)
    expect(state.record).toBe(before.record)
    expect(state.cards).toBe(before.cards)
    expect(effects).toEqual([{ kind: 'save-card', card: before.cards.get(1), values }])
  })

  test('a save for a card outside the session changes nothing', () => {
    const before = live([1])

    const { state, effects } = reduce(before, {
      type: 'card-save-requested',
      card_id: 9,
      values: { front_text: 'Edited' }
    })

    expect(state).toBe(before)
    expect(effects).toEqual([])
  })
})

describe('card-save-settled', () => {
  function saving(queue) {
    return { ...live(queue), saving: true }
  }

  test('a saved edit patches the card, clears saving, and leaves the record alone', () => {
    const before = saving([1, 2])

    const { state, effects } = reduce(before, {
      type: 'card-save-settled',
      card_id: 1,
      values: { front_text: 'Edited' },
      ok: true
    })

    expect(state.saving).toBe(false)
    expect(state.cards.get(1).front_text).toBe('Edited')
    expect(state.cards.get(2)).toBe(before.cards.get(2))
    expect(state.record).toBe(before.record)
    expect(effects).toEqual([])
  })

  test('never mutates the previous cards', () => {
    const before = saving([1])

    reduce(before, {
      type: 'card-save-settled',
      card_id: 1,
      values: { front_text: 'Edited' },
      ok: true
    })

    expect(before.cards.get(1).front_text).toBe('front 1')
  })

  test('a failed save clears saving and keeps the card', () => {
    const before = saving([1])

    const { state, effects } = reduce(before, {
      type: 'card-save-settled',
      card_id: 1,
      values: { front_text: 'Edited' },
      ok: false
    })

    expect(state.saving).toBe(false)
    expect(state.cards).toBe(before.cards)
    expect(effects).toEqual([])
  })
})

describe('delete-requested', () => {
  test('deletes the session cards it names, changing nothing yet', () => {
    const before = live([1, 2, 3])

    const { state, effects } = reduce(before, { type: 'delete-requested', card_ids: [1, 9, 3] })

    expect(state).toBe(before)
    expect(effects).toEqual([
      { kind: 'delete-cards', cards: [before.cards.get(1), before.cards.get(3)] }
    ])
  })

  test('a delete naming no session card changes nothing', () => {
    const before = live([1])

    const { state, effects } = reduce(before, { type: 'delete-requested', card_ids: [9] })

    expect(state).toBe(before)
    expect(effects).toEqual([])
  })
})

describe('delete-settled', () => {
  test('a confirmed delete drops every deleted card from the queue', () => {
    const before = live([1, 2, 3])

    const { state, effects, facts } = reduce(before, {
      type: 'delete-settled',
      card_ids: [1, 3],
      ok: true
    })

    expect(state.record.queue).toEqual([2])
    expect(effects).toEqual([persistOf(state)])
    expect(facts).toEqual([served(2)])
  })

  test('deleting every card after an answer finishes the session once', () => {
    const before = answered(live([1, 2, 3], undefined, 'studying', bankingScore()))

    const { state, effects } = reduce(before, {
      type: 'delete-settled',
      card_ids: [1, 2, 3],
      ok: true
    })

    expect(state.record.phase).toBe('summary')
    expect(effects).toEqual([RECORD_ROUND, ...ended(state)])
  })

  test('deleting every card before any answer releases the session, ignoring later ids', () => {
    const before = live([1, 2])

    const { state, effects, facts } = reduce(before, {
      type: 'delete-settled',
      card_ids: [1, 2, 9, 1],
      ok: true
    })

    expect(state).toEqual(RELEASED.state)
    expect(effects).toEqual(RELEASED.effects)
    expect(facts).toEqual([served(2)])
  })

  test('a failed delete keeps the cards', () => {
    const before = live([1, 2])

    const { state, effects } = reduce(before, {
      type: 'delete-settled',
      card_ids: [1],
      ok: false
    })

    expect(state).toBe(before)
    expect(effects).toEqual([])
  })
})

describe('card-removed', () => {
  test('drops the card from the queue, serving the next one', () => {
    const before = live([1, 2])

    const { state, effects, facts } = reduce(before, { type: 'card-removed', card_id: 1 })

    expect(state.record.queue).toEqual([2])
    expect(state.cards).toBe(before.cards)
    expect(effects).toEqual([persistOf(state)])
    expect(facts).toEqual([served(2)])
  })

  test('removing the last card left to answer ends the session with its flush and close', () => {
    const before = answered(live([1, 2], undefined, 'studying', bankingScore()))

    const { state, effects } = reduce(before, { type: 'card-removed', card_id: 2 })

    expect(state.record.phase).toBe('summary')
    expect(effects).toEqual([RECORD_ROUND, ...ended(state)])
  })

  test('removing the last card of an answered session that banks no clips shows its payout', () => {
    const before = answered(live([1, 2]))

    const { state, effects } = reduce(before, { type: 'card-removed', card_id: 2 })

    expect(state.record.phase).toBe('summary')
    expect(effects).toEqual([RECORD_ROUND, ...ended(state)])
  })

  test.each(['cover', 'studying'])(
    'removing the last card before any answer releases the session from %s',
    (phase) => {
      const before = live([1], undefined, phase, bankingScore())

      expect(reduce(before, { type: 'card-removed', card_id: 1 })).toEqual(RELEASED)
    }
  )

  test('removing the last card of an unanswered session on its payout keeps the payout', () => {
    const before = live([1], undefined, 'summary')

    const { state, effects } = reduce(before, { type: 'card-removed', card_id: 1 })

    expect(state.record.phase).toBe('summary')
    expect(effects).toEqual([persistOf(state)])
  })

  test('removing a card outside the queue changes nothing', () => {
    const before = live([1])

    const { state } = reduce(before, { type: 'card-removed', card_id: 9 })

    expect(state).toBe(before)
  })
})

describe('opened', () => {
  test('starts loading the deck set with nothing to resume', () => {
    const { state, effects } = opened(undefined, ['1', '2'])

    expect(state).toEqual({
      status: 'loading',
      deck_ids: ['1', '2'],
      attempt: 1,
      decks: [],
      climb: { stage: 1, rounds: [] }
    })
    expect(effects).toEqual([fetchBootstrapOf(state)])
  })

  test('holds a snapshot of the same decks, in any order, to resume', () => {
    const stored = snapshot({ deck_ids: ['2', '1'] })

    const { state, effects } = opened(stored, ['1', '2'])

    expect(state.pending_restore).toEqual(stored)
    expect(effects).toEqual([fetchBootstrapOf(state)])
  })

  test('holds a snapshot stored with numeric deck ids to resume against text ids', () => {
    const score = { points: 20, fortune: 1.1 }
    const answered = (deck_id) => {
      const saved = entry('1')
      return [{ ...saved, result: { ...saved.result, deck_id } }]
    }
    const stored = snapshot({ score, deck_ids: [2, 1], entries: answered(1) })
    stored.round.answers = [{ card_id: '1', passed: true }]

    const { state, effects } = opened(stored, ['1', '2'])

    expect(state.pending_restore).toEqual({
      ...stored,
      deck_ids: ['2', '1'],
      entries: answered('1')
    })
    expect(effects).toEqual([fetchBootstrapOf(state)])
  })

  test('clears a snapshot that belongs to other decks', () => {
    const { state, effects } = opened(snapshot({ deck_ids: ['1', '2'] }), ['1', '3'])

    expect(state.pending_restore).toBeUndefined()
    expect(effects).toEqual([{ kind: 'clear-snapshot' }, fetchBootstrapOf(state)])
  })

  test('clears a snapshot with a malformed entry', () => {
    const { state, effects } = opened(snapshot({ entries: [{ card_id: 1 }] }))

    expect(state.pending_restore).toBeUndefined()
    expect(effects).toEqual([{ kind: 'clear-snapshot' }, fetchBootstrapOf(state)])
  })

  test('releases, clears the snapshot, and exits with no decks to study', () => {
    const { state, effects } = opened(undefined, [])

    expect(state).toEqual({ status: 'released' })
    expect(effects).toEqual([{ kind: 'clear-snapshot' }, { kind: 'exit' }])
  })

  test('opens only once', () => {
    const first = opened(undefined).state

    const { state } = reduce(first, { type: 'opened', deck_ids: ['9'], stored: undefined })

    expect(state).toBe(first)
  })
})

describe('bootstrap-loaded', () => {
  test('seeds a fresh session from the draft, keeping the decks', () => {
    const { state, effects, facts } = bootstrapped(opened(undefined).state, [card(2), card(1)])

    expect(state.status).toBe('live')
    expect(state.decks).toBe(DECKS)
    expect(state.record).toMatchObject({ session_id: 'fresh', deck_ids: ['1'], queue: [2, 1] })
    expect(state.record.phase).toBe('cover')
    expect([...state.cards.keys()]).toEqual([2, 1])
    expect(effects).toEqual([NO_COVERS, persistOf(state)])
    expect(facts).toEqual([served(2)])
  })

  test('fixes the round target at deal, counting a never-reviewed card at even recall', () => {
    const { state } = bootstrapped(opened(undefined).state, [card(1, { review: null })])

    expect(state.record.round.target).toBeCloseTo(0.8064 * 0.5 * NEW_CARD_POINTS)
  })

  test("freezes each dealt card's pass facts, the target summing the same facts", () => {
    const { state } = bootstrapped(opened(undefined).state, [card(1, { review: null })])

    expect(state.record.round.dealt).toEqual({
      1: {
        recall: 0.5,
        risk: expect.closeTo(0.2 / 0.65),
        hardness: expect.closeTo(0.25),
        foil: false,
        learning: true,
        overdue: false,
        lapsed: false,
        hard: false,
        before_interval: 0,
        target_retention: 0.9
      }
    })
    expect(state.record.round.target).toBeCloseTo(
      roundTarget(Object.values(state.record.round.dealt), CLIMB.stage)
    )
  })

  test("scales the round target by the run's stage", () => {
    const cards = [card(1, { review: null })]
    const climb = { stage: 6, rounds: [] }

    const { state } = bootstrapped(opened(undefined).state, cards, { climb })

    expect(state.record.round.target).toBeCloseTo(1.254528 * 0.5 * NEW_CARD_POINTS)
  })

  test('keeps the round target the same whatever the run tier', () => {
    const cards = [card(1, { review: null })]
    const draft = { session_id: 'fresh', cards, sides: {}, tier: 2, moons: [] }

    const { state } = bootstrapped(opened(undefined).state, undefined, { draft })

    expect(state.record.round.target).toBeCloseTo(0.8064 * 0.5 * NEW_CARD_POINTS)
  })

  test('deals the round at the run tier, off a boss stage', () => {
    const draft = { session_id: 'fresh', cards: [card(1)], sides: {}, tier: 2, moons: [] }

    const { state } = bootstrapped(opened(undefined).state, undefined, { draft })

    expect(state.record.round).toMatchObject({ tier: 2, boss: false })
  })

  test("deals the round with the draft's moons", () => {
    const moons = ['eclipse', 'eclipse']
    const draft = { session_id: 'fresh', cards: [card(1)], sides: {}, tier: 0, moons }

    const { state } = bootstrapped(opened(undefined).state, undefined, { draft })

    expect(state.record.round.moons).toEqual(moons)
  })

  test('marks a round dealt on a boss stage as a boss round', () => {
    const climb = { stage: 3, rounds: [] }

    const { state } = bootstrapped(opened(undefined).state, undefined, { climb })

    expect(state.record.round).toMatchObject({ tier: 0, boss: true })
  })

  test("carries the run's climb onto the live session", () => {
    const { state } = bootstrapped(opened(undefined).state)

    expect(state.climb).toBe(CLIMB)
  })

  test('gives a never-reviewed card an empty review dated at the load', () => {
    const { state } = bootstrapped(opened(undefined).state, [card(1, { review: null })])

    expect(state.cards.get(1).review.due).toEqual(AT)
  })

  test('seeds the starting sides the draft rolled', () => {
    const draft = {
      session_id: 'fresh',
      cards: [card(1)],
      sides: { 1: 'back' },
      tier: 0,
      moons: []
    }

    const { state } = bootstrapped(opened(undefined).state, undefined, { draft })

    expect(state.record.sides).toEqual({ 1: 'back' })
  })

  test('an empty seed releases the session, clearing the snapshot and exiting', () => {
    expect(bootstrapped(opened(undefined).state, [])).toEqual(RELEASED)
  })

  test('releases an unanswered snapshot with an empty queue, seeding no new hand', () => {
    const stored = snapshot({ queue: [], entries: [] })

    expect(bootstrapped(opened(stored).state)).toEqual(RELEASED)
  })

  test('warms each dealt deck cover once, in deal order', () => {
    const decks = [coveredDeck(1, 'one.png'), coveredDeck(2, 'two.png'), { id: 3 }]
    const cards = [
      card(1, { deck_id: 2 }),
      card(2),
      card(3, { deck_id: 2 }),
      card(4, { deck_id: 3 })
    ]

    const { effects } = bootstrapped(opened(undefined).state, cards, { decks })

    expect(effects[0]).toEqual({ kind: 'warm-covers', paths: ['two.png', 'one.png'] })
  })

  test('fetches the snapshot queue instead of seeding when resuming', () => {
    const { state, effects } = bootstrapped(opened(snapshot()).state)

    expect(state.status).toBe('loading')
    expect(state.decks).toBe(DECKS)
    expect(state.pending_restore.session_id).toBe('restored')
    expect(effects).toEqual([{ kind: 'fetch-cards', attempt: 1, card_ids: ['1', '2'] }])
  })

  test('restores at once when the snapshot queue is empty', () => {
    const stored = snapshot({ queue: [], entries: [], completed: true, score: bankingScore() })

    const { state, effects } = bootstrapped(opened(stored).state)

    expect(state.status).toBe('live')
    expect(state.record.session_id).toBe('restored')
    expect(state.record.phase).toBe('summary')
    expect(effects).toEqual([NO_COVERS, ...ended(state)])
  })

  test('an empty completed snapshot that banks no clips restores to its payout', () => {
    const stored = snapshot({ queue: [], entries: [], completed: true })

    const { state, effects } = bootstrapped(opened(stored).state)

    expect(state.record.phase).toBe('summary')
    expect(effects).toEqual([NO_COVERS, ...ended(state)])
  })

  test('drops a result from a stale attempt', () => {
    const loading = opened(undefined).state

    const { state } = bootstrapped(loading, undefined, { attempt: 0 })

    expect(state).toBe(loading)
  })
})

describe('restore-loaded', () => {
  test("keeps the round's moons and score when the run now holds others", () => {
    const stored = snapshot({
      score: bankingScore(),
      dealt: dealtFor([1, 2]),
      powerups: startPowerUps([], {}),
      moons: ['crescent']
    })
    const draft = { session_id: 'fresh', cards: [], sides: {}, tier: 0, moons: ['eclipse'] }
    const loaded = bootstrapped(opened(stored).state, undefined, { draft }).state

    const { state } = restored(loaded)
    const { state: graded } = reduce(state, { type: 'graded', scheduled: scheduledFor('2') })

    expect(state.record.round.moons).toEqual(['crescent'])
    expect(graded.record.round.score.points).toBe(1 + 60)
  })

  test("carries the run's climb onto the restored session", () => {
    const resuming = bootstrapped(opened(snapshot()).state).state

    const { state } = restored(resuming)

    expect(state.climb).toBe(CLIMB)
  })

  test('restores the snapshot over the fetched cards and starts it', () => {
    const resuming = bootstrapped(opened(snapshot()).state).state

    const { state, effects, facts } = restored(resuming)

    expect(state.status).toBe('live')
    expect(state.decks).toBe(DECKS)
    expect(state.record).toMatchObject({ session_id: 'restored', phase: 'studying' })
    expect(state.record.queue).toEqual(['1', '2'])
    expect(state.record.entries).toMatchObject([{ card_id: '1', save: 'saved' }])
    expect([...state.cards.keys()]).toEqual(['1', '2'])
    expect(effects).toEqual([NO_COVERS, persistOf(state)])
    expect(facts).toEqual([served('2'), { kind: 'study-started', card_id: '2' }])
  })

  test('restores a hand holding a not-yet-due top-up card in its stored order', () => {
    const top_up = card(3, {
      review: { difficulty: 3, state: State.Review, due: new Date('2026-03-20T00:00:00Z') }
    })
    const stored = snapshot({ queue: [3, 1, 2], entries: [] })
    const loading = bootstrapped(opened(stored).state)

    const { state } = restored(loading.state, [top_up, card(1), card(2)])

    expect(loading.effects).toMatchObject([{ kind: 'fetch-cards', card_ids: ['3', '1', '2'] }])
    expect(state.record.queue).toEqual(['3', '1', '2'])
    expect(state.cards.get('3').review.due).toEqual(top_up.review.due)
  })

  test("keeps the snapshot target whatever the run's stage", () => {
    const climb = { stage: 6, rounds: [] }
    const stored = snapshot({ target: 7 })
    const resuming = bootstrapped(opened(stored).state, undefined, { climb }).state

    const { state } = restored(resuming)

    expect(state.record.round.target).toBe(7)
  })

  test('keeps the pass facts the snapshot froze at the deal', () => {
    const frozen = { ...DEALT_CARD, risk: 0.8, before_interval: 0 }
    const stored = snapshot({ dealt: { 1: frozen, 2: frozen } })
    const resuming = bootstrapped(opened(stored).state).state

    const { state } = restored(resuming)

    expect(state.record.round.dealt).toEqual({ 1: frozen, 2: frozen })
  })

  test('deals pass facts at the load for a queued card the snapshot has none for', () => {
    const frozen = { ...DEALT_CARD, risk: 0.8 }
    const stored = snapshot({ dealt: { 1: frozen } })
    const resuming = bootstrapped(opened(stored).state).state

    const { state } = restored(resuming, [card(1), card(2, { review: null })])

    expect(state.record.round.dealt[1]).toEqual(frozen)
    expect(state.record.round.dealt[2]).toMatchObject({ recall: 0.5, before_interval: 0 })
  })

  test("warms the restored hand's deck covers in its stored order", () => {
    const decks = [coveredDeck(1, 'one.png'), coveredDeck(2, 'two.png')]
    const stored = snapshot({ queue: [2, 1], entries: [] })
    const resuming = bootstrapped(opened(stored).state, undefined, { decks }).state

    const { effects } = restored(resuming, [card(1), card(2, { deck_id: 2 })])

    expect(effects[0]).toEqual({ kind: 'warm-covers', paths: ['two.png', 'one.png'] })
  })

  test('fails a card whose save never confirmed and does not serve it again', () => {
    const stored = snapshot({ queue: [1, 2, 3], entries: [entry(1, 'pending')] })
    const resuming = bootstrapped(opened(stored).state).state

    const { state, facts } = restored(resuming, [card(1), card(2), card(3)])

    expect(state.record.queue).toEqual(['1', '2', '3'])
    expect(state.record.entries).toMatchObject([{ card_id: '1', save: 'failed' }])
    expect(facts).toEqual([served('2'), { kind: 'study-started', card_id: '2' }])
  })

  test('stays on the summary of a completed session, flushing and closing it', () => {
    const entries = [entry(1), entry(2)]
    const stored = snapshot({ entries, completed: true, score: bankingScore() })
    const resuming = bootstrapped(opened(stored).state).state

    const { state, effects } = restored(resuming)

    expect(state.record.phase).toBe('summary')
    expect(effects.slice(-3)).toEqual(ended(state))
  })

  test('restores a completed session that banks no clips to its payout', () => {
    const stored = snapshot({ entries: [entry(1), entry(2)], completed: true })
    const resuming = bootstrapped(opened(stored).state).state

    const { state, effects } = restored(resuming)

    expect(state.record.phase).toBe('summary')
    expect(effects.slice(-3)).toEqual(ended(state))
  })

  test('releases an unanswered session whose cards are all gone', () => {
    const stored = snapshot({ entries: [] })
    const resuming = bootstrapped(opened(stored).state).state

    expect(restored(resuming, [])).toEqual(RELEASED)
  })

  test('keeps the payout of a completed, unanswered session whose cards are all gone', () => {
    const stored = snapshot({ entries: [], completed: true })
    const resuming = bootstrapped(opened(stored).state).state

    const { state } = restored(resuming, [])

    expect(state.record.phase).toBe('summary')
  })

  describe('with every card left to answer gone', () => {
    function resumedWithoutLast() {
      const firings = [{ card_id: 1, key: 'beginners_luck' }]
      const powerups = { ...startPowerUps(['beginners_luck'], {}), firings }
      const score = { points: 100, fortune: 1 }
      const dealt = dealtFor([1, 2])
      const stored = snapshot({ score, target: 100, dealt, powerups })
      const answers = [{ card_id: 1, passed: true }]
      const answered = { ...stored, round: { ...stored.round, answers } }
      const resuming = bootstrapped(opened(answered).state).state

      return restored(resuming, [card(1)])
    }

    test('finishes the round played out, banking, spending, and granting loot', () => {
      const { state, effects, facts } = resumedWithoutLast()
      const kinds = facts.map((fact) => fact.kind)

      expect(state.record.phase).toBe('summary')
      expect(state.record.round.ending).toEqual({ played_out: true })
      expect(facts).toContainEqual({ kind: 'bank-score', key: 'study.round_cleared', clips: 10 })
      expect(kinds).toContain('spend')
      expect(kinds).toContain('grant-loot')
      expect(effects).toEqual([NO_COVERS, RECORD_ROUND, ...ended(state)])
    })

    test('banks nothing again when its payout is restored', () => {
      const finished = resumedWithoutLast().state
      const stored = snapshotOf(finished.record)
      const resuming = bootstrapped(opened(stored).state).state

      const { state, effects, facts } = restored(resuming, [card(1)])

      expect(state.record.phase).toBe('summary')
      expect(effects).toEqual([NO_COVERS, ...ended(state)])
      expect(facts).toEqual([])
    })
  })

  test('drops a result from a stale attempt', () => {
    const resuming = bootstrapped(opened(snapshot()).state).state

    const { state } = reduce(resuming, {
      type: 'restore-loaded',
      attempt: resuming.attempt + 1,
      cards: [],
      at: AT
    })

    expect(state).toBe(resuming)
  })
})

describe('load-failed and retried', () => {
  test('a failed load stops loading and asks to notify', () => {
    const loading = opened(undefined).state

    const { state, effects } = reduce(loading, { type: 'load-failed', attempt: 1 })

    expect(state.status).toBe('load-failed')
    expect(effects).toEqual([{ kind: 'notify-load-failed' }])
  })

  test('a retry loads again under a new attempt, keeping the snapshot to resume', () => {
    const failed = reduce(opened(snapshot()).state, { type: 'load-failed', attempt: 1 }).state

    const { state, effects } = reduce(failed, { type: 'retried' })

    expect(state.status).toBe('loading')
    expect(state.attempt).toBe(2)
    expect(state.pending_restore.session_id).toBe('restored')
    expect(effects).toEqual([fetchBootstrapOf(state)])
  })

  test('a result from the failed attempt is dropped after a retry', () => {
    const failed = reduce(opened(undefined).state, { type: 'load-failed', attempt: 1 }).state
    const retrying = reduce(failed, { type: 'retried' }).state

    const { state } = bootstrapped(retrying, undefined, { attempt: 1 })

    expect(state).toBe(retrying)
  })

  test('a retry outside a failed load changes nothing', () => {
    const before = live([1])

    const { state } = reduce(before, { type: 'retried' })

    expect(state).toBe(before)
  })
})

describe('released', () => {
  test('absorbs every event', () => {
    const released = opened(undefined, []).state

    const { state, effects } = reduce(released, { type: 'card-removed', card_id: 1 })

    expect(state).toBe(released)
    expect(effects).toEqual([])
  })
})

describe('persist', () => {
  test('a step that leaves the record alone persists nothing', () => {
    const { effects } = reduce(live([1]), {
      type: 'started',
      powerups: { equipped: [], charges: {} }
    })

    expect(effects).toEqual([])
  })

  test('an edit that leaves the record alone persists nothing', () => {
    const { effects } = reduce(live([1]), {
      type: 'card-save-settled',
      card_id: 1,
      values: { front_text: 'Edited' },
      ok: true
    })

    expect(effects).toEqual([])
  })

  test('persists the record a transition lands on, after its other effects', () => {
    const before = answered(live([1, 2], undefined, 'studying', bankingScore()))

    const { state, effects } = reduce(before, { type: 'card-removed', card_id: 2 })

    expect(effects.at(-1)).toEqual({ kind: 'persist', snapshot: snapshotOf(state.record) })
  })
})

describe('hold', () => {
  test('leaving with a save in flight holds the ending for the summary hold', () => {
    const before = live([1, 2])
    const pending = { ...before, record: { ...before.record, entries: [entry(1, 'pending')] } }

    const { state, effects } = reduce(pending, { type: 'left' })

    expect(state.record.phase).toBe('ending')
    expect(effects).toEqual([RECORD_ROUND, { kind: 'hold', ms: SUMMARY_HOLD_MS }, persistOf(state)])
  })
})

describe('save-settled', () => {
  test('confirms a rating on a card restored from number card ids', () => {
    const stored = snapshot({ queue: [1, 2], entries: [] })
    const { state: resumed } = restored(bootstrapped(opened(stored).state).state)
    const { state: rated } = reduce(resumed, { type: 'graded', scheduled: scheduledFor('1') })

    const { state } = reduce(rated, { type: 'save-settled', card_id: '1', outcome: 'saved' })

    expect(state.record.entries).toMatchObject([{ card_id: '1', save: 'saved' }])
  })

  function pendingLive() {
    const before = live([1, 2])

    return { ...before, record: { ...before.record, entries: [entry(1, 'pending')] } }
  }

  test('a saved outcome confirms the pending entry', () => {
    const { state, effects } = reduce(pendingLive(), {
      type: 'save-settled',
      card_id: 1,
      outcome: 'saved'
    })

    expect(state.record.entries[0].save).toBe('saved')
    expect(effects).toEqual([persistOf(state)])
  })

  test('a failed outcome fails the entry and notifies', () => {
    const { state, effects } = reduce(pendingLive(), {
      type: 'save-settled',
      card_id: 1,
      outcome: 'failed'
    })

    expect(state.record.entries[0].save).toBe('failed')
    expect(effects[0]).toEqual({ kind: 'notify-save-failed', card_id: 1 })
  })

  test('an outcome for an entry no longer pending changes nothing', () => {
    const before = live([1])

    const { state } = reduce(before, {
      type: 'save-settled',
      card_id: 1,
      outcome: 'failed'
    })

    expect(state).toBe(before)
  })
})

describe('hold-expired', () => {
  test('fails the saves still pending and lands on the summary', () => {
    const before = live([1], undefined, 'studying', bankingScore())
    const ending = {
      ...before,
      record: { ...before.record, phase: 'ending', entries: [entry(1, 'pending')] }
    }

    const { state, effects } = reduce(ending, { type: 'hold-expired' })

    expect(state.record.phase).toBe('summary')
    expect(state.record.entries[0].save).toBe('failed')
    expect(effects[0]).toEqual({ kind: 'notify-save-failed', card_id: 1 })
  })

  test('a hold expiring on a session that banks no clips shows its payout', () => {
    const before = live([1])
    const ending = {
      ...before,
      record: { ...before.record, phase: 'ending', entries: [entry(1, 'pending')] }
    }

    const { state, effects } = reduce(ending, { type: 'hold-expired' })
    const kinds = effects.map((effect) => effect.kind)

    expect(state.record.phase).toBe('summary')
    expect(kinds[0]).toBe('notify-save-failed')
    expect(kinds).not.toContain('exit')
  })

  test('a hold that outlives the ending changes nothing', () => {
    const before = live([1], undefined, 'summary')

    const { state } = reduce(before, { type: 'hold-expired' })

    expect(state).toBe(before)
  })
})

describe('close-confirmed', () => {
  test('marks the record closed', () => {
    const before = live([1], undefined, 'summary')
    const { state, effects } = reduce(before, {
      type: 'close-confirmed',
      session_id: before.record.session_id
    })

    expect(state.record.closed).toBe(true)
    expect(effects).toEqual([persistOf(state)])
  })

  test('ignores a late close reply for an earlier round', () => {
    const before = live([1], undefined, 'summary')

    const { state } = reduce(before, { type: 'close-confirmed', session_id: 'earlier-round' })

    expect(state.record.closed).toBe(before.record.closed)
  })
})

describe('next-round', () => {
  const PRIOR_CLIMB = { stage: 1, rounds: [] }

  function summary() {
    return { ...live([1], undefined, 'summary'), climb: PRIOR_CLIMB }
  }

  test('loads the next round of the same decks, clearing the summary snapshot', () => {
    const { state, effects } = reduce(summary(), { type: 'next-round' })

    expect(state).toEqual({
      status: 'loading',
      deck_ids: ['1'],
      attempt: 1,
      decks: DECKS,
      climb: PRIOR_CLIMB
    })
    expect(effects).toEqual([{ kind: 'clear-snapshot' }, fetchBootstrapOf(state)])
  })

  test('is ignored before the summary', () => {
    const before = live([1])

    const { state, effects } = reduce(before, { type: 'next-round' })

    expect(state).toBe(before)
    expect(effects).toEqual([])
  })

  test('is ignored while loading', () => {
    const loading = opened(undefined).state

    const { state } = reduce(loading, { type: 'next-round' })

    expect(state).toBe(loading)
  })

  test('the bootstrap reply seeds a fresh live round on the new climb', () => {
    const loading = reduce(summary(), { type: 'next-round' }).state

    const { state } = bootstrapped(loading)

    expect(state.status).toBe('live')
    expect(state.record.session_id).toBe('fresh')
    expect(state.record.phase).toBe('cover')
    expect(state.climb).toBe(CLIMB)
  })

  test('an empty bootstrap reply releases the session', () => {
    const loading = reduce(summary(), { type: 'next-round' }).state

    expect(bootstrapped(loading, [])).toEqual(RELEASED)
  })
})

describe('released', () => {
  test('a released session absorbs later results', () => {
    const released = reduce(opened(undefined).state, { type: 'left' }).state

    const { state, effects } = reduce(released, { type: 'hold-expired' })

    expect(released).toEqual({ status: 'released' })
    expect(state).toBe(released)
    expect(effects).toEqual([])
  })
})
