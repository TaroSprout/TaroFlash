import { describe, test, expect } from 'vite-plus/test'
import { FSRS, Rating, State, createEmptyCard, generatorParameters } from 'ts-fsrs'
import {
  difficultyOf,
  forecastOf,
  grade,
  passWeight,
  recallChanceOf,
  saveConfirmed,
  saveFailed,
  scheduleGrade
} from '@/composables/study-session/session-grading'
import { SUMMARY_HOLD_MS } from '@/composables/study-session/session-record'
import { startPowerUps } from '@shared/powerups'
import { answerRound, historyOf } from '@shared/round'
import { bankedClips, FOIL_POINTS_FACTOR, POINTS_PER_CLIP, POINTS_PER_PASS } from '@shared/rewards'
import {
  dealtFor,
  scheduledGrade as scheduled,
  testRound,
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
const SCORE_MOVED = { kind: 'score-moved' }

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

  function dealtAt(difficulty) {
    const card = reviewedCard(DEAL)

    return forecastOf({ ...card, review: { ...card.review, difficulty } }, SCHEDULER, DEAL)
  }

  test.each([
    [6.99, false],
    [7, true],
    [9.5, true]
  ])('a card of difficulty %s is hard: %s', (difficulty, hard) => {
    expect(dealtAt(difficulty).hard).toBe(hard)
  })

  test('a new card is not hard', () => {
    expect(forecastOf({ id: 7 }, SCHEDULER, DEAL).hard).toBe(false)
  })

  test('a card whose difficulty is unreadable is not hard', () => {
    expect(dealtAt(Number.NaN).hard).toBe(false)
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

    expect(dealt).toMatchObject({ is_new: true, overdue: false, lapsed: false })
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

describe('recall and weight', () => {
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

  test('forecasts a reviewed card as not new, held for its scheduled days', () => {
    const card = reviewedCard(NOW, { days: 4, scheduled_days: 12 })

    expect(forecastOf(card, SCHEDULER, NOW)).toMatchObject({
      is_new: false,
      before_interval: 12,
      target_retention: SCHEDULER.parameters.request_retention
    })
  })

  test.each([
    ['a card with no review', { id: 7, deck_id: 1 }],
    ['a new card', { id: 7, deck_id: 1, review: createEmptyCard(NOW) }]
  ])('forecasts %s as new, held for no days', (_, card) => {
    expect(forecastOf(card, SCHEDULER, NOW)).toMatchObject({ is_new: true, before_interval: 0 })
  })
  const weightAt = (recall) => -Math.log(recall)
  const recalling = (recall) => ({ ...UNSCHEDULED, forgetting_curve: () => recall })

  test.each([
    ['an early review', State.Review, 2],
    ['an on-time review', State.Review, STABILITY],
    ['an overdue review', State.Review, 40],
    ['a learning card with stability', State.Learning, 0.25],
    ['a relearning card with stability', State.Relearning, 1.5]
  ])('%s weighs its forget chance at the exact elapsed days', (_, state, days) => {
    const graded = weighed(reviewed(state, { days }))

    expect(graded.retrievability).toBeCloseTo(curve(days))
    expect(graded.weight).toBeCloseTo(weightAt(curve(days)))
  })

  test('an early review weighs less than one', () => {
    expect(weighed(reviewed(State.Review, { days: 2 })).weight).toBeLessThan(1)
  })

  test('an overdue review weighs more than an on-time one', () => {
    const overdue = weighed(reviewed(State.Review, { days: 40 })).weight
    const on_time = weighed(reviewed(State.Review, { days: STABILITY })).weight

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
  ])('%s has no recall and weighs as 50% recall', (_, card) => {
    const graded = weighed(card, UNSCHEDULED)

    expect(graded.retrievability).toBeUndefined()
    expect(graded.weight).toBeCloseTo(Math.LN2)
  })

  test('the same recall weighs the same under any deck target', () => {
    const loose = new FSRS(generatorParameters({ request_retention: 0.8 }))
    const strict = new FSRS(generatorParameters({ request_retention: 0.97 }))
    const card = reviewed(State.Review, { days: 2 })

    expect(weighed(card, loose).weight).toBe(weighed(card, strict).weight)
  })

  test.each([
    ['recall 0.9', 0.9, 21.1],
    ['recall 0.5', 0.5, 138.6],
    ['recall 1/e', 1 / Math.E, 200],
    ['recall 0.2', 0.2, 321.9],
    ['recall 0.01', 0.01, 921]
  ])('a difficulty 10 card passed at %s scores %s points', (_, recall, points) => {
    const card = reviewed(State.Review, { days: 3, difficulty: 10 })

    const next = dealtAndGraded(card, recalling(recall))

    expect(next.record.round.score.points).toBeCloseTo(points, 1)
  })

  test('a new card pass scores 86.6 points', () => {
    const next = dealtAndGraded({ id: 7, deck_id: 1 })

    expect(next.record.round.score.points).toBeCloseTo(86.6, 1)
  })

  test('an on-time pass at 0.9 recall and difficulty 5.5 scores 13.2 points and banks no clip', () => {
    const card = reviewed(State.Review, { days: 3, difficulty: 5.5 })
    const { score } = dealtAndGraded(card, recalling(0.9)).record.round

    expect(score.points).toBeCloseTo(13.2, 1)
    expect(bankedClips(score)).toBe(0)
  })

  test('a grade scores its pass at its weight', () => {
    const from = withDealt(record('studying', [1, 2]), 1, { weight: 0.4 })

    const next = grade(from, scheduled(1))

    expect(next.record.round.score.points).toBeCloseTo(80)
    expect(next.record.round.answers).toEqual([{ card_id: 1, passed: true }])
  })

  test('a grade scores its pass at its weight times its difficulty factor', () => {
    const from = withDealt(record('studying', [1, 2]), 1, { weight: 0.4, difficulty_factor: 0.5 })

    const next = grade(from, scheduled(1))

    expect(next.record.round.score.points).toBeCloseTo(0.4 * 0.5 * POINTS_PER_PASS)
  })
})

describe('difficulty factor', () => {
  function reviewedAt(difficulty) {
    return reviewedCard(NOW, { difficulty, days: 10, scheduled_days: 10 })
  }

  test('a reviewed card at the top difficulty scores at full factor', () => {
    expect(forecastOf(reviewedAt(10), SCHEDULER, NOW).difficulty_factor).toBe(1)
  })

  test('a reviewed card at the bottom difficulty scores at the floor', () => {
    expect(forecastOf(reviewedAt(1), SCHEDULER, NOW).difficulty_factor).toBe(0.25)
  })

  test('scores the difficulty from before the review, not after it', () => {
    const card = reviewedAt(4)
    const graded = scheduleGrade(card, SCHEDULER, Rating.Good, NOW)

    const next = dealtAndGraded(card)

    expect(graded.review.difficulty).not.toBe(4)
    expect(lastAnswer(next.record).difficulty_factor).toBeCloseTo(0.5)
  })

  test.each([
    ['a card with no review', { id: 7, deck_id: 1 }],
    ['a new card', { id: 7, deck_id: 1, review: createEmptyCard(NOW) }]
  ])('%s scores at the midpoint factor', (_, card) => {
    expect(forecastOf(card, SCHEDULER, NOW).difficulty_factor).toBe(0.625)
  })

  test('rating Hard or Good on the same card scores the same points', () => {
    const card = reviewedAt(7)
    const hard = dealtAndGraded(card, SCHEDULER, Rating.Hard).record
    const good = dealtAndGraded(card, SCHEDULER, Rating.Good).record

    expect(hard.round.score.points).toBe(good.round.score.points)
    expect(lastAnswer(hard).difficulty_factor).toBeCloseTo(0.75)
  })

  test('an on-time pass of a mid-difficulty card scores its scaled points', () => {
    const dealt = forecastOf(reviewedAt(4), SCHEDULER, NOW)

    const next = dealtAndGraded(reviewedAt(4))

    expect(dealt.weight).toBeCloseTo(-Math.log(0.9))
    expect(next.record.round.score.points).toBeCloseTo(0.5 * POINTS_PER_PASS * -Math.log(0.9))
  })
})

describe('recallChanceOf and difficultyOf', () => {
  function reviewedFor(days, difficulty = 6.4) {
    return reviewedCard(NOW, { days, difficulty })
  }

  test.each([
    ['a card with no review', { id: 7, deck_id: 1 }],
    ['a new card', { id: 7, deck_id: 1, review: createEmptyCard(NOW) }]
  ])('%s has no recall chance and no difficulty', (_, card) => {
    expect(recallChanceOf(card, SCHEDULER, NOW)).toBeUndefined()
    expect(difficultyOf(card)).toBeUndefined()
  })

  test('a reviewed card recalls at the forgetting curve value now', () => {
    expect(recallChanceOf(reviewedFor(4), SCHEDULER, NOW)).toBeCloseTo(
      SCHEDULER.forgetting_curve(4, 10)
    )
  })

  test('a reviewed card passes its difficulty through', () => {
    expect(difficultyOf(reviewedFor(4, 6.4))).toBe(6.4)
  })
})

describe('passWeight', () => {
  test.each([
    ['a new card, recall unknown', undefined, Math.LN2],
    ['non-finite recall', Number.NaN, Math.LN2],
    ['an on-time review, recall 0.9', 0.9, 0.105],
    ['an overdue review, recall 0.5', 0.5, 0.693],
    ['recall 1/e', 1 / Math.E, 1],
    ['recall 0.2', 0.2, 1.609],
    ['recall 0.01', 0.01, 4.605]
  ])('%s', (_, recall, expected) => {
    expect(passWeight(recall)).toBeCloseTo(expected, 3)
  })

  test('a card just seen, recall certain, weighs nothing', () => {
    expect(passWeight(1)).toBe(0)
  })

  test('recall above one weighs nothing', () => {
    expect(passWeight(1.2)).toBe(0)
  })

  test('no recall weighs a finite amount', () => {
    expect(Number.isFinite(passWeight(0))).toBe(true)
    expect(passWeight(0)).toBeGreaterThan(passWeight(0.01))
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
    expect(next.facts).toEqual([SCORE_MOVED, served(2)])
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
    expect(next.facts).toEqual([SCORE_MOVED, served(6)])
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
    const dealt_card = reviewedCard(NOW, { difficulty: 10, scheduled_days: 30 })
    const changed = { ...dealt_card, review: createEmptyCard(NOW) }
    const dealt = forecastOf(dealt_card, SCHEDULER, NOW)
    const from = withDealt(record('studying', [7, 2]), 7, dealt)

    const next = grade(from, scheduleGrade(changed, SCHEDULER, Rating.Good, NOW))

    expect(lastAnswer(next.record)).toEqual({
      ...dealt,
      card_id: 7,
      passed: true
    })
    expect(next.record.round.score.points).toBeCloseTo(dealt.weight * POINTS_PER_PASS)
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

  test("Beginner's Luck on a new pass lifts Fortune to 1.1 and the banked clips with it", () => {
    const score = graded(['beginners_luck'], { is_new: true })

    expect(score.fortune).toBe(1.1)
    expect(score.firings).toEqual([{ card_id: 1, key: 'beginners_luck' }])
    expect(bankedClips(score)).toBe(Math.floor((10200 * 1.1) / POINTS_PER_CLIP))
  })

  test('Steady Hand fires on a pass held 21 days', () => {
    expect(graded(['steady_hand'], { before_interval: 21 }).fortune).toBe(1.1)
  })

  test('Steady Hand does not fire on a pass held 20 days', () => {
    expect(graded(['steady_hand'], { before_interval: 20 }).fortune).toBe(1)
  })

  test('both equipped, a new long-held pass lifts Fortune to 1.2', () => {
    const score = graded(['beginners_luck', 'steady_hand'], { is_new: true, before_interval: 21 })

    expect(score.fortune).toBe(1.2)
    expect(bankedClips(score)).toBe(Math.floor((10200 * 1.2) / POINTS_PER_CLIP))
  })

  test('a failed new card leaves Fortune alone', () => {
    const score = graded(['beginners_luck'], { passed: false, is_new: true })

    expect(score.fortune).toBe(1)
    expect(score.firings).toEqual([])
  })

  test('a failed long-held card leaves Fortune alone', () => {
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

  test('Consolation publishes its firing on the failed card before the score moves', () => {
    const powerups = startPowerUps(['consolation'], {})
    const from = withRound(record('studying', [1, 2]), { score: BANKED, powerups })

    const next = grade(withDealt(from, 1), scheduled(1, { passed: false }))

    expect(next.facts).toEqual([
      {
        kind: 'fail-fired',
        card_id: 1,
        firings: [{ key: 'consolation', fortune: 0, points: 0.2 * POINTS_PER_PASS }]
      },
      SCORE_MOVED,
      served(2)
    ])
  })

  test('Consolation stays quiet on a pass', () => {
    const powerups = startPowerUps(['consolation'], {})
    const from = withRound(record('studying', [1, 2]), { score: BANKED, powerups })

    const next = grade(withDealt(from, 1), scheduled(1))

    expect(next.record.round.score.points).toBe(10200)
    expect(next.facts).toEqual([SCORE_MOVED, served(2)])
  })

  test('an empty loadout keeps Fortune at 1 and banks the whole score', () => {
    const score = graded([], { is_new: true, before_interval: 90 })

    expect(score.fortune).toBe(1)
    expect(score.points).toBe(10200)
    expect(bankedClips(score)).toBe(Math.floor(10200 / POINTS_PER_CLIP))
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

    expect(second.facts).toEqual([SCORE_MOVED, served(3)])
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
