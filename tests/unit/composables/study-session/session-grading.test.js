import { describe, test, expect } from 'vite-plus/test'
import { FSRS, Rating, State, createEmptyCard, generatorParameters } from 'ts-fsrs'
import {
  forecastOf,
  grade,
  hardnessOf,
  recallChanceOf,
  saveConfirmed,
  saveFailed,
  scheduleGrade
} from '@/composables/study-session/session-grading'
import { SUMMARY_HOLD_MS } from '@/composables/study-session/session-record'
import { traitsOf } from '@shared/card-traits'
import { startPowerUps } from '@shared/powerups'
import { answerRound, historyOf } from '@/composables/study-session/round'
import { payoutOf } from '@/composables/study-session/round-score'
import { FOIL_POINTS_FACTOR, passPoints, POINTS_PER_PASS } from '@shared/rewards'
import {
  dealtFor,
  scheduledGrade as scheduled,
  testRound,
  testStanding,
  withDealt
} from '@tests/fixtures/study-session'
import { reviewedCard } from '@tests/helpers/reviewed-card'

const SESSION = { session_id: 's1', deck_ids: [1] }
const NOW = new Date('2026-01-01T00:00:00Z')
const SCHEDULER = new FSRS(generatorParameters())

const FLUSH = { kind: 'flush', deck_ids: [1] }
const CLOSE = { kind: 'close', session_id: 's1' }
const HOLD = { kind: 'hold', ms: SUMMARY_HOLD_MS }

const served = (card_id) => ({ kind: 'card-served', card_id })
const PASS = payoutOf(POINTS_PER_PASS, [])

function scored({ round }, card_id, { passed = true, payout = PASS } = {}) {
  return { kind: 'scored', card_id, passed, payout, standing: testStanding(round) }
}

function entry(card_id, save = 'saved', passed = true) {
  return { card_id, result: { card_id, passed }, review: { difficulty: 1 }, save }
}

function record(phase, queue, entries = []) {
  const dealt = { ...dealtFor(queue), ...dealtFor(entries.map(({ card_id }) => card_id)) }
  const unscored = testRound({ powerups: startPowerUps([], {}), dealt })
  const round = entries.reduce(
    (running, { card_id, result }) =>
      answerRound(running, { card_id, passed: result.passed }).round,
    unscored
  )

  return { ...SESSION, queue, phase, entries, round }
}

function withRound(from, changes) {
  return { ...from, round: { ...from.round, ...changes } }
}

function lastAnswer(record) {
  return historyOf(record.round).at(-1)
}

function dealtAndGraded(card, scheduler = SCHEDULER, rating = Rating.Good) {
  const from = withDealt(
    record('studying', [card.id, 2]),
    card.id,
    forecastOf(card, scheduler, NOW)
  )

  return grade(from, scheduleGrade(card, scheduler, rating, NOW))
}

function saveOf(graded) {
  return {
    kind: 'save',
    vars: {
      card_id: graded.result.card_id,
      deck_id: 1,
      card: graded.review,
      log: graded.log,
      play: graded.play,
      session_id: 's1'
    }
  }
}

describe('scheduleGrade', () => {
  test('schedules a new card from an empty review', () => {
    const { result, review, log } = scheduleGrade(
      { id: 7, deck_id: 3 },
      SCHEDULER,
      Rating.Good,
      NOW
    )

    expect(result).toEqual({
      card_id: 7,
      deck_id: 3,
      is_new: true,
      before_interval: 0,
      after_interval: review.scheduled_days,
      lapses: review.lapses,
      passed: true,
      rating: Rating.Good
    })
    expect(log.rating).toBe(Rating.Good)
  })

  test('Again does not pass, and a reviewed card is not new', () => {
    const empty = createEmptyCard(NOW)
    const prior = SCHEDULER.next(empty, NOW, Rating.Good).card

    const scheduled = scheduleGrade({ id: 7, review: prior }, SCHEDULER, Rating.Again, NOW)
    const { result } = scheduled

    expect(scheduled.prior).toBe(prior)
    expect(result.passed).toBe(false)
    expect(result.is_new).toBe(false)
    expect(result.before_interval).toBe(prior.scheduled_days)
  })

  test.each([
    ['Again', Rating.Again, false],
    ['Hard', Rating.Hard, true],
    ['Good', Rating.Good, true],
    ['Easy', Rating.Easy, true]
  ])('records %s as the result rating', (_name, rating, passed) => {
    const { result } = scheduleGrade({ id: 7 }, SCHEDULER, rating, NOW)

    expect(result.rating).toBe(rating)
    expect(result.passed).toBe(passed)
  })

  test('schedules against the scheduler it is given', () => {
    const lenient = new FSRS(
      generatorParameters({ request_retention: 0.7, learning_steps: ['1m'], enable_fuzz: false })
    )
    const strict = new FSRS(
      generatorParameters({ request_retention: 0.97, learning_steps: ['1d'], enable_fuzz: false })
    )
    const review = {
      due: new Date(NOW.getTime() - 1000),
      reps: 4,
      scheduled_days: 5,
      lapses: 0,
      stability: 8,
      difficulty: 5,
      state: 2,
      last_review: new Date(NOW.getTime() - 5 * 86400000)
    }

    const loose = scheduleGrade({ id: 7, review }, lenient, Rating.Good, NOW)
    const tight = scheduleGrade({ id: 7, review }, strict, Rating.Good, NOW)

    expect(loose.result.after_interval).toBeGreaterThan(tight.result.after_interval)
  })

  test('a card with no review has no retrievability', () => {
    expect(scheduleGrade({ id: 3 }, SCHEDULER, Rating.Good, NOW).retrievability).toBeUndefined()
  })
})

describe('foil', () => {
  const FOIL = [{ key: 'foil', temporary: true }]

  test.each([
    ['a temporary foil mod', FOIL, true],
    ['no mods', undefined, false],
    ['empty mods', [], false]
  ])('forecastOf marks a card with %s as foil: %s', (_, mods, foil) => {
    expect(forecastOf({ id: 7, mods }, SCHEDULER, NOW).foil).toBe(foil)
  })

  const dealtFoil = (foil) => withDealt(record('studying', [1, 2]), 1, { foil })

  test.each([true, false])('grade records foil: %s on the history answer', (foil) => {
    const next = grade(dealtFoil(foil), scheduled(1))

    expect(lastAnswer(next.record).foil).toBe(foil)
  })

  test('a foil pass adds the foil factor times the points of the same plain pass', () => {
    const plain = grade(dealtFoil(false), scheduled(1)).record.round.score.points
    const foil = grade(dealtFoil(true), scheduled(1)).record.round.score.points

    expect(foil).toBeCloseTo(plain * FOIL_POINTS_FACTOR)
  })

  test('a foil Again adds no points', () => {
    const failed = scheduled(1, { passed: false })

    expect(grade(dealtFoil(true), failed).record.round.score.points).toBe(0)
  })
})

describe('hard', () => {
  const DEAL = new Date(2026, 0, 2, 9, 0)

  function dealtAt(lapses, reps) {
    return forecastOf(reviewedCard(DEAL, { lapses, reps }), SCHEDULER, DEAL)
  }

  test.each([
    [0, 3, false],
    [2, 6, false],
    [3, 6, true],
    [8, 8, true]
  ])('a card with %d lapses over %d reviews is hard: %s', (lapses, reps, hard) => {
    expect(dealtAt(lapses, reps).hard).toBe(hard)
  })

  test('a new card is not hard', () => {
    expect(forecastOf({ id: 7 }, SCHEDULER, DEAL).hard).toBe(false)
  })
})

describe('overdue and lapsed', () => {
  const DEAL = new Date(2026, 0, 2, 9, 0)

  function dueAt(due, deal = DEAL, extra = {}) {
    const card = reviewedCard(deal)

    return forecastOf({ ...card, ...extra, review: { ...card.review, due } }, SCHEDULER, deal)
  }

  test('a card due on an earlier local day is overdue', () => {
    expect(dueAt(new Date(2026, 0, 1, 18, 0)).overdue).toBe(true)
  })

  test('a card due earlier on the same local day is not overdue', () => {
    expect(dueAt(new Date(2026, 0, 2, 0, 30)).overdue).toBe(false)
  })

  test('a card due at 23:59 is overdue for a deal at 00:01 the next day', () => {
    const deal = new Date(2026, 0, 3, 0, 1)

    expect(dueAt(new Date(2026, 0, 2, 23, 59), deal).overdue).toBe(true)
  })

  test('a card due as a stored date string on an earlier local day is overdue', () => {
    expect(dueAt(new Date(2026, 0, 1, 18, 0).toISOString()).overdue).toBe(true)
  })

  test('a card with an unreadable due date is not overdue', () => {
    expect(dueAt('not a date').overdue).toBe(false)
  })

  test('a card whose last review was a fail is lapsed', () => {
    expect(dueAt(DEAL, DEAL, { last_rating: Rating.Again }).lapsed).toBe(true)
  })

  test('a card that failed once but passed its last review is not lapsed', () => {
    const card = reviewedCard(DEAL)
    const review = { ...card.review, due: DEAL, lapses: 2 }
    const dealt = forecastOf({ ...card, review, last_rating: Rating.Good }, SCHEDULER, DEAL)

    expect(dealt.lapsed).toBe(false)
  })

  test.each([null, undefined])('a card whose last rating is %s is not lapsed', (last_rating) => {
    expect(dueAt(DEAL, DEAL, { last_rating }).lapsed).toBe(false)
  })

  test('a new card is neither overdue nor lapsed', () => {
    const dealt = forecastOf({ id: 7, last_rating: Rating.Again }, SCHEDULER, DEAL)

    expect(dealt).toMatchObject({ before_interval: 0, overdue: false, lapsed: false })
  })

  test('a new card past its due day is not overdue', () => {
    const review = { ...createEmptyCard(DEAL), due: new Date(2025, 11, 1) }

    expect(forecastOf({ id: 7, review }, SCHEDULER, DEAL).overdue).toBe(false)
  })
})

describe('target retention', () => {
  test.each([0.8, 0.9, 0.95])(
    'records a deck at %s retention as its target',
    (request_retention) => {
      const scheduler = new FSRS(generatorParameters({ request_retention }))
      const dealt = forecastOf({ id: 7, deck_id: 1 }, scheduler, NOW)

      expect(dealt.target_retention).toBe(request_retention)
    }
  )

  test('the history records every answer in order, fails included, with its deck target', () => {
    const schedulers = [0.8, 0.95, 0.9].map(
      (request_retention) => new FSRS(generatorParameters({ request_retention }))
    )
    const grades = [Rating.Good, Rating.Again, Rating.Good]
    const cards = [1, 2, 3].map((id) => ({ id, deck_id: id }))
    const dealt = cards.reduce(
      (from, card, i) => withDealt(from, card.id, forecastOf(card, schedulers[i], NOW)),
      record('studying', [1, 2, 3, 4])
    )
    const graded = cards.map((card, i) => scheduleGrade(card, schedulers[i], grades[i], NOW))
    const last = graded.reduce((from, next) => grade(from, next).record, dealt)

    expect(historyOf(last.round)).toEqual([
      expect.objectContaining({ card_id: 1, passed: true, target_retention: 0.8 }),
      expect.objectContaining({ card_id: 2, passed: false, target_retention: 0.95 }),
      expect.objectContaining({ card_id: 3, passed: true, target_retention: 0.9 })
    ])
  })
})

describe('recall and risk', () => {
  const DAY = 86_400_000
  const STABILITY = 10

  function reviewed(state, options) {
    return reviewedCard(NOW, { state, ...options })
  }

  function weighed(card, scheduler = SCHEDULER) {
    const { retrievability } = scheduleGrade(card, scheduler, Rating.Good, NOW)

    return { retrievability, ...forecastOf(card, scheduler, NOW) }
  }

  const UNSCHEDULED = {
    next: () => ({ card: {}, log: {} }),
    forgetting_curve: SCHEDULER.forgetting_curve,
    parameters: SCHEDULER.parameters
  }

  const curve = (days, stability = STABILITY) => SCHEDULER.forgetting_curve(days, stability)

  test('forecasts a reviewed card as held for its scheduled days', () => {
    const card = reviewedCard(NOW, { days: 4, scheduled_days: 12 })

    expect(forecastOf(card, SCHEDULER, NOW)).toMatchObject({
      before_interval: 12,
      target_retention: SCHEDULER.parameters.request_retention
    })
  })

  test.each([
    ['a card with no review', { id: 7, deck_id: 1 }],
    ['a new card', { id: 7, deck_id: 1, review: createEmptyCard(NOW) }]
  ])('forecasts %s as held for no days', (_, card) => {
    expect(forecastOf(card, SCHEDULER, NOW)).toMatchObject({ before_interval: 0 })
  })

  test.each([
    ['a card with no review', { id: 7, deck_id: 1 }],
    ['a new card', { id: 7, deck_id: 1, review: createEmptyCard(NOW) }]
  ])('deals %s as learning', (_, card) => {
    expect(traitsOf(forecastOf(card, SCHEDULER, NOW))).toContain('learning')
  })

  test.each([
    [1, true],
    [2, true],
    [3, false]
  ])('deals a card with %i prior reviews as learning: %s', (reps, learning) => {
    const card = reviewedCard(NOW, { reps, scheduled_days: 14 })

    expect(forecastOf(card, SCHEDULER, NOW).learning).toBe(learning)
  })

  test('counts fails among the prior reviews', () => {
    const card = reviewedCard(NOW, { reps: 3, lapses: 2, scheduled_days: 0 })

    expect(forecastOf(card, SCHEDULER, NOW).learning).toBe(false)
  })

  test('never deals an older card as learning after a fail shortens its interval', () => {
    const card = reviewedCard(NOW, { days: 3, reps: 20, lapses: 1, scheduled_days: 3 })
    const dealt = forecastOf({ ...card, last_rating: Rating.Again }, SCHEDULER, NOW)

    expect(traitsOf(dealt)).not.toContain('learning')
  })

  const riskAt = (recall) => (0.95 - recall) / 0.65
  const recalling = (recall) => ({ ...UNSCHEDULED, forgetting_curve: () => recall })

  test.each([
    ['an early review', State.Review, 2],
    ['an on-time review', State.Review, STABILITY],
    ['an overdue review', State.Review, 40],
    ['a learning card with stability', State.Learning, 0.25],
    ['a relearning card with stability', State.Relearning, 1.5]
  ])('%s reads its recall chance at the exact elapsed days', (_, state, days) => {
    const graded = weighed(reviewed(state, { days }))

    expect(graded.retrievability).toBeCloseTo(curve(days))
    expect(graded.recall).toBeCloseTo(curve(days))
  })

  test('an on-time review carries the risk of its recall chance', () => {
    const graded = weighed(reviewed(State.Review, { days: STABILITY }))

    expect(graded.risk).toBeCloseTo(riskAt(curve(STABILITY)))
  })

  test('an early review carries no risk', () => {
    expect(weighed(reviewed(State.Review, { days: 2 })).risk).toBe(0)
  })

  test('an overdue review carries more risk than an on-time one', () => {
    const overdue = weighed(reviewed(State.Review, { days: 40 })).risk
    const on_time = weighed(reviewed(State.Review, { days: STABILITY })).risk

    expect(overdue).toBeGreaterThan(on_time)
  })

  test('elapsed time is not floored to whole days', () => {
    const graded = weighed(reviewed(State.Learning, { days: 0.5 }))

    expect(graded.retrievability).toBeLessThan(1)
    expect(graded.retrievability).toBeCloseTo(curve(0.5))
  })

  test('reads a last review stored as text', () => {
    const at = new Date(NOW.getTime() - 3 * DAY).toISOString()

    expect(weighed(reviewed(State.Review, { last_review: at })).retrievability).toBeCloseTo(
      curve(3)
    )
  })

  test('reads the state whether it is stored as a number or a name', () => {
    expect(weighed(reviewed('Review', { days: 3 })).retrievability).toBeCloseTo(curve(3))
  })

  test.each([
    ['a card with no review', { id: 7, deck_id: 1 }],
    ['a new card', { id: 7, deck_id: 1, review: createEmptyCard(NOW) }],
    ['a learning card without stability', reviewed(State.Learning, { days: 1, stability: 0 })],
    ['a learning card with no last review', reviewed(State.Learning, { last_review: null })],
    ['a review card with no last review', reviewed(State.Review, { last_review: null })],
    ['a card whose last review is unreadable', reviewed(State.Review, { last_review: 'never' })]
  ])('%s has no recall, counting as 50% for the round and 75% for its risk', (_, card) => {
    const graded = weighed(card, UNSCHEDULED)

    expect(graded.retrievability).toBeUndefined()
    expect(graded.recall).toBe(0.5)
    expect(graded.risk).toBeCloseTo(riskAt(0.75))
  })

  test('the same recall carries the same risk under any deck target', () => {
    const loose = new FSRS(generatorParameters({ request_retention: 0.8 }))
    const strict = new FSRS(generatorParameters({ request_retention: 0.97 }))
    const card = reviewed(State.Review, { days: 2 })

    expect(weighed(card, loose).risk).toBe(weighed(card, strict).risk)
  })

  test.each([
    ['recall 0.99', 0.99, 54.46],
    ['recall 0.9', 0.9, 58.31],
    ['recall 0.5', 0.5, 89.08],
    ['recall 0.3', 0.3, 104.46],
    ['recall 0.01', 0.01, 104.46]
  ])('a card with no lapses in 3 reviews passed at %s scores %s points', (_, recall, points) => {
    const card = reviewed(State.Review, { days: 3 })

    const next = dealtAndGraded(card, recalling(recall))

    expect(next.record.round.score.points).toBeCloseTo(points, 1)
  })

  test('a new card pass scores 77.88 points', () => {
    const next = dealtAndGraded({ id: 7, deck_id: 1 })

    expect(next.record.round.score.points).toBeCloseTo(77.88, 1)
  })

  test('a grade scores its pass at its risk', () => {
    const from = withDealt(record('studying', [1, 2]), 1, { risk: 0.4 })

    const next = grade(from, scheduled(1))

    expect(next.record.round.score.points).toBeCloseTo(1.4 * POINTS_PER_PASS)
    expect(next.record.round.answers).toEqual([{ card_id: 1, passed: true }])
  })

  test('a grade scores its pass at its risk plus its hardness', () => {
    const from = withDealt(record('studying', [1, 2]), 1, { risk: 0.4, hardness: 0.5 })

    const next = grade(from, scheduled(1))

    expect(next.record.round.score.points).toBeCloseTo(1.9 * POINTS_PER_PASS)
  })
})

describe('hardness', () => {
  function reviewedAt(lapses, reps) {
    return reviewedCard(NOW, { lapses, reps, days: 10, scheduled_days: 10 })
  }

  test('a reviewed card scores the hardness of its lapse rate', () => {
    expect(forecastOf(reviewedAt(3, 6), SCHEDULER, NOW).hardness).toBeCloseTo(0.775)
  })

  test('scores the hardness from before the review, not after it', () => {
    const card = reviewedAt(3, 6)
    const graded = scheduleGrade(card, SCHEDULER, Rating.Again, NOW)

    const next = dealtAndGraded(card, SCHEDULER, Rating.Again)

    expect(graded.review.lapses).toBe(4)
    expect(lastAnswer(next.record).hardness).toBeCloseTo(0.775)
  })

  test.each([
    ['a card with no review', { id: 7, deck_id: 1 }],
    ['a new card', { id: 7, deck_id: 1, review: createEmptyCard(NOW) }]
  ])('%s scores at the prior hardness', (_, card) => {
    expect(forecastOf(card, SCHEDULER, NOW).hardness).toBeCloseTo(0.25)
  })

  test('rating Hard or Good on the same card scores the same points', () => {
    const card = reviewedAt(3, 6)
    const hard = dealtAndGraded(card, SCHEDULER, Rating.Hard).record
    const good = dealtAndGraded(card, SCHEDULER, Rating.Good).record

    expect(hard.round.score.points).toBe(good.round.score.points)
    expect(lastAnswer(hard).hardness).toBeCloseTo(0.775)
  })

  test('an on-time pass of a hard card scores its risk and hardness', () => {
    const dealt = forecastOf(reviewedAt(3, 6), SCHEDULER, NOW)

    const next = dealtAndGraded(reviewedAt(3, 6))

    expect(dealt.risk).toBeCloseTo(0.05 / 0.65)
    expect(next.record.round.score.points).toBeCloseTo(92.6, 1)
  })
})

describe('recallChanceOf and hardnessOf', () => {
  function reviewedFor(days, lapses = 2, reps = 6) {
    return reviewedCard(NOW, { days, lapses, reps })
  }

  test.each([
    ['a card with no review', { id: 7, deck_id: 1 }],
    ['a new card', { id: 7, deck_id: 1, review: createEmptyCard(NOW) }]
  ])('%s has no recall chance and the prior hardness', (_, card) => {
    expect(recallChanceOf(card, SCHEDULER, NOW)).toBeUndefined()
    expect(hardnessOf(card)).toBeCloseTo(0.25)
  })

  test('a reviewed card recalls at the forgetting curve value now', () => {
    expect(recallChanceOf(reviewedFor(4), SCHEDULER, NOW)).toBeCloseTo(
      SCHEDULER.forgetting_curve(4, 10)
    )
  })

  test('a reviewed card reads its hardness from its lapses and reviews', () => {
    expect(hardnessOf(reviewedFor(4, 2, 6))).toBeCloseTo(0.525)
  })
})

describe('grade', () => {
  test('records a pending entry, saves it, and serves the next card', () => {
    const graded = scheduled(1)

    const next = grade(record('studying', [1, 2]), graded)

    expect(next.record).toEqual(
      record(
        'studying',
        [1, 2],
        [
          {
            card_id: 1,
            result: graded.result,
            review: graded.review,
            prior: graded.prior,
            save: 'pending',
            retrievability: graded.retrievability
          }
        ]
      )
    )
    expect(next.effects).toEqual([saveOf(graded)])
    expect(next.facts).toEqual([scored(next.record, 1), served(2)])
  })

  test('saves the play of the answer alongside the review', () => {
    const play = { think_ms: 900, answer_ms: 400, flip_backs: 1, help_used: false, swipe: null }
    const graded = { ...scheduled(1), play }

    const next = grade(record('studying', [1, 2]), graded)

    expect(next.effects).toEqual([saveOf(graded)])
    expect(next.effects[0].vars.play).toBe(play)
  })

  test('grading a not-yet-due card saves a review due later than before', () => {
    const due = new Date(NOW.getTime() + 10 * 86400000)
    const review = {
      due,
      reps: 4,
      scheduled_days: 20,
      lapses: 0,
      stability: 20,
      difficulty: 5,
      state: State.Review,
      last_review: new Date(NOW.getTime() - 10 * 86400000)
    }
    const graded = scheduleGrade({ id: 1, deck_id: 1, review }, SCHEDULER, Rating.Good, NOW)

    const next = grade(record('studying', [1, 2]), graded)

    expect(next.effects).toEqual([saveOf(graded)])
    expect(next.effects[0].vars.card.due.getTime()).toBeGreaterThan(due.getTime())
  })

  test('grading the last card holds for its pending save, serving nothing', () => {
    const next = grade(record('studying', [1]), scheduled(1))

    expect(next.record.phase).toBe('ending')
    expect(next.effects.at(-1)).toEqual(HOLD)
    expect(next.facts).not.toContainEqual(expect.objectContaining({ kind: 'card-served' }))
  })

  test('the fifth pass awards nothing mid-session, only serving the next card', () => {
    const passes = [1, 2, 3, 4].map((id) => entry(id))
    const graded = scheduled(5)

    const next = grade(record('studying', [1, 2, 3, 4, 5, 6], passes), graded)

    expect(next.effects).toEqual([saveOf(graded)])
    expect(next.facts).toEqual([scored(next.record, 5), served(6)])
  })

  test('a fail that moves no score publishes only the card it serves next', () => {
    const next = grade(record('studying', [1, 2]), scheduled(1, { passed: false }))

    expect(next.facts).toEqual([served(2)])
  })

  test('an Again awards no clip', () => {
    const passes = [1, 2, 3, 4].map((id) => entry(id))

    const next = grade(
      record('studying', [1, 2, 3, 4, 5, 6], passes),
      scheduled(5, { passed: false })
    )

    expect(next.effects.map((e) => e.kind)).toEqual(['save'])
    expect(next.facts).toEqual([served(6)])
  })

  test('a card without a deck records its entry but sends no save', () => {
    const deckless = scheduled(1)
    delete deckless.result.deck_id

    const next = grade(record('studying', [1, 2]), deckless)

    expect(next.record.entries).toHaveLength(1)
    expect(next.effects).toEqual([])
  })

  test("banks the facts frozen at the deal, even when the card's review changed since", () => {
    const dealt_card = reviewedCard(NOW, { lapses: 3, reps: 6, scheduled_days: 30 })
    const changed = { ...dealt_card, review: createEmptyCard(NOW) }
    const dealt = forecastOf(dealt_card, SCHEDULER, NOW)
    const from = withDealt(record('studying', [7, 2]), 7, dealt)

    const next = grade(from, scheduleGrade(changed, SCHEDULER, Rating.Good, NOW))

    expect(lastAnswer(next.record)).toEqual({
      ...dealt,
      card_id: 7,
      passed: true
    })
    expect(next.record.round.score.points).toBeCloseTo(passPoints(dealt))
  })

  test('a card with nothing dealt still saves and serves the next card, scoring nothing', () => {
    const from = withRound(record('studying', [1, 2]), { dealt: {} })
    const graded = scheduled(1)

    const next = grade(from, graded)

    expect(next.record.entries).toHaveLength(1)
    expect(next.record.round.score).toBe(from.round.score)
    expect(next.effects).toEqual([saveOf(graded)])
    expect(next.facts).toEqual([served(2)])
  })

  test('grading is allowed from the cover', () => {
    const next = grade(record('cover', [1, 2]), scheduled(1))

    expect(next.record.entries).toHaveLength(1)
  })

  const NO_OPS = {
    'a card that is not active': record('studying', [1, 2]),
    'while ending': record('ending', [2], [entry(1, 'pending')]),
    'from the summary': record('summary', [2])
  }

  test.each(Object.keys(NO_OPS))('is a no-op for %s', (name) => {
    const from = NO_OPS[name]

    expect(grade(from, scheduled(2))).toEqual({ record: from, effects: [], facts: [] })
  })
})

describe('grade with a loadout', () => {
  const BANKED = { points: 10000, fortune: 1 }

  function graded(loadout, { passed, ...facts }) {
    const powerups = startPowerUps(loadout, {})
    const from = withRound(record('studying', [1, 2]), { score: BANKED, powerups })
    const next = grade(withDealt(from, 1, facts), scheduled(1, { passed })).record

    return { ...next.round.score, firings: next.round.powerups.firings }
  }

  test("Beginner's Luck on a learning pass lifts Fortune to 1.1 and the scored total with it", () => {
    const score = graded(['beginners_luck'], { learning: true })

    expect(score.fortune).toBe(1.1)
    expect(score.firings).toEqual([{ card_id: 1, key: 'beginners_luck' }])
    expect(score.points * score.fortune).toBeCloseTo((10000 + POINTS_PER_PASS) * 1.1)
  })

  test('Steady Hand fires on a pass held 21 days', () => {
    expect(graded(['steady_hand'], { before_interval: 21 }).fortune).toBe(1.1)
  })

  test('Steady Hand does not fire on a pass held 20 days', () => {
    expect(graded(['steady_hand'], { before_interval: 20 }).fortune).toBe(1)
  })

  test("Beginner's Luck does not fire on a pass past learning", () => {
    expect(graded(['beginners_luck'], { before_interval: 0 }).fortune).toBe(1)
  })

  test('both equipped, an overdue learning pass lifts Fortune to 1.2', () => {
    const score = graded(['beginners_luck', 'redemption'], { learning: true, overdue: true })

    expect(score.fortune).toBe(1.2)
    expect(score.points * score.fortune).toBeCloseTo((10000 + POINTS_PER_PASS) * 1.2)
  })

  test('a failed learning card leaves Fortune alone', () => {
    const score = graded(['beginners_luck'], { passed: false, learning: true })

    expect(score.fortune).toBe(1)
    expect(score.firings).toEqual([])
  })

  test('a failed mature card leaves Fortune alone', () => {
    const score = graded(['steady_hand'], { passed: false, before_interval: 90 })

    expect(score.fortune).toBe(1)
    expect(score.firings).toEqual([])
  })

  test('Redemption on an overdue pass lifts Fortune by a tenth', () => {
    const score = graded(['redemption'], { overdue: true })

    expect(score.fortune).toBe(1.1)
    expect(score.firings).toEqual([{ card_id: 1, key: 'redemption' }])
  })

  test('Redemption leaves Fortune alone on a lapsed pass that is not overdue', () => {
    expect(graded(['redemption'], { lapsed: true }).fortune).toBe(1)
  })

  test('Redemption on an overdue and lapsed pass lifts Fortune by a tenth, not two', () => {
    expect(graded(['redemption'], { overdue: true, lapsed: true }).fortune).toBe(1.1)
  })

  test('a failed overdue or lapsed card leaves Fortune alone under Redemption', () => {
    const score = graded(['redemption'], { passed: false, overdue: true, lapsed: true })

    expect(score.fortune).toBe(1)
    expect(score.firings).toEqual([])
  })

  test('Redemption does not fire on a pass that is not overdue', () => {
    expect(graded(['redemption'], {}).fortune).toBe(1)
  })

  test('Redemption fires on the overdue state frozen at the deal, not a later one', () => {
    const card = reviewedCard(new Date(2026, 0, 2, 9, 0))
    const review = { ...card.review, due: new Date(2026, 0, 1, 9, 0) }
    const dealt = forecastOf({ ...card, id: 1, review }, SCHEDULER, new Date(2026, 0, 2, 9, 0))
    const powerups = startPowerUps(['redemption'], {})
    const from = withRound(record('studying', [1, 2]), { score: BANKED, powerups })

    const next = grade(withDealt(from, 1, dealt), scheduled(1))

    expect(next.record.round.score.fortune).toBe(1.1)
  })

  test('Consolation scores a fail a fifth of its pass points, Fortune untouched', () => {
    const score = graded(['consolation'], { passed: false })

    expect(score.points).toBeCloseTo(10000 + 0.2 * POINTS_PER_PASS)
    expect(score.fortune).toBe(1)
    expect(score.firings).toEqual([{ card_id: 1, key: 'consolation' }])
  })

  test('Consolation publishes its step on the failed card before the next is served', () => {
    const powerups = startPowerUps(['consolation'], {})
    const from = withRound(record('studying', [1, 2]), { score: BANKED, powerups })

    const next = grade(withDealt(from, 1), scheduled(1, { passed: false }))

    const payout = payoutOf(0, [{ key: 'consolation', fortune: 0, points: 0.2 * POINTS_PER_PASS }])

    expect(next.facts).toEqual([scored(next.record, 1, { passed: false, payout }), served(2)])
  })

  test('Consolation stays quiet on a pass', () => {
    const powerups = startPowerUps(['consolation'], {})
    const from = withRound(record('studying', [1, 2]), { score: BANKED, powerups })

    const next = grade(withDealt(from, 1), scheduled(1))

    expect(next.record.round.score.points).toBe(10000 + POINTS_PER_PASS)
    expect(next.facts).toEqual([scored(next.record, 1), served(2)])
  })

  test('an empty loadout keeps Fortune at 1 and scores the whole points', () => {
    const score = graded([], { learning: true, overdue: true })

    expect(score.fortune).toBe(1)
    expect(score.points).toBe(10000 + POINTS_PER_PASS)
  })
})

describe('save outcomes', () => {
  const OUTCOMES = {
    saveConfirmed: { transition: saveConfirmed, save: 'saved', queue: [1, 2], notices: [] },
    saveFailed: {
      transition: saveFailed,
      save: 'failed',
      queue: [1, 2],
      notices: [{ kind: 'notify-save-failed', card_id: 1 }]
    }
  }

  describe.each(Object.keys(OUTCOMES))('%s', (name) => {
    const { transition, save, queue, notices } = OUTCOMES[name]

    test('settles a pending entry while studying', () => {
      const next = transition(record('studying', [1, 2], [entry(1, 'pending')]), 1)

      expect(next.record).toEqual(record('studying', queue, [entry(1, save)]))
      expect(next.effects).toEqual(notices)
      expect(next.facts).toEqual([])
    })

    test('settles a dropped card entry too', () => {
      const next = transition(record('studying', [2], [entry(1, 'pending')]), 1)

      expect(next.record.entries).toEqual([entry(1, save)])
    })

    test('releases the hold once nothing is pending', () => {
      const next = transition(record('ending', [1], [entry(1, 'pending')]), 1)

      expect(next.record.phase).toBe('summary')
      expect(next.effects.slice(notices.length, notices.length + 2)).toEqual([FLUSH, CLOSE])
    })

    test('keeps holding while another save is pending', () => {
      const from = record('ending', [1, 2], [entry(1, 'pending'), entry(2, 'pending')])

      const next = transition(from, 1)

      expect(next.record.phase).toBe('ending')
      expect(next.effects).toEqual(notices)
    })

    test.each(['saved', 'failed'])('ignores an entry already %s', (settled) => {
      const from = record('studying', [1, 2], [entry(1, settled)])

      expect(transition(from, 1)).toEqual({ record: from, effects: [], facts: [] })
    })

    test('ignores a card with no entry', () => {
      const from = record('studying', [1])

      expect(transition(from, 1)).toEqual({ record: from, effects: [], facts: [] })
    })
  })
})

describe('a failed save', () => {
  test('leaves the queue alone, so the served card stays served', () => {
    const from = record('studying', [1, 2, 3], [entry(1, 'pending')])

    const next = saveFailed(from, 1)

    expect(next.record.queue).toEqual([1, 2, 3])
    expect(next.facts).toEqual([])
  })

  test('the failed card is never served again once the rest are graded', () => {
    const from = record('studying', [1, 2, 3], [entry(1, 'pending')])
    const failed = saveFailed(from, 1)

    const second = grade(failed.record, scheduled(2))
    const third = grade(second.record, scheduled(3))

    expect(second.facts).toEqual([scored(second.record, 2), served(3)])
    expect(third.facts).not.toContainEqual(served(1))
    expect(third.record.phase).not.toBe('studying')
  })

  test('the card cannot be graded again', () => {
    const from = record('studying', [1, 2], [entry(1, 'failed')])

    expect(grade(from, scheduled(1))).toEqual({ record: from, effects: [], facts: [] })
  })

  test('the pass keeps the points it scored', () => {
    const from = record('studying', [1, 2], [entry(1, 'pending')])

    const next = saveFailed(from, 1)

    expect(next.record.round.score).toBe(from.round.score)
    expect(next.record.round.score.points).toBeGreaterThan(0)
  })

  test('a failure while ending leaves the queue alone', () => {
    const from = record('ending', [1, 2, 3], [entry(1, 'pending'), entry(2, 'pending')])

    const next = saveFailed(from, 1)

    expect(next.record.queue).toEqual([1, 2, 3])
    expect(next.record.phase).toBe('ending')
  })
})
