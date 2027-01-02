import { describe, test, expect } from 'vite-plus/test'
import { FSRS, Rating, State, createEmptyCard, generatorParameters } from 'ts-fsrs'
import { forecastOf, hardnessOf, recallChanceOf } from '@/utils/review-pacing/forecast'
import { traitsOf } from '@shared/card-traits'
import { reviewedCard } from '@tests/helpers/reviewed-card'

const NOW = new Date('2026-01-01T00:00:00Z')
const SCHEDULER = new FSRS(generatorParameters())

describe('foil', () => {
  const FOIL = [{ key: 'foil', temporary: true }]

  test.each([
    ['a temporary foil mod', FOIL, true],
    ['no mods', undefined, false],
    ['empty mods', [], false]
  ])('forecastOf marks a card with %s as foil: %s', (_, mods, foil) => {
    expect(forecastOf({ id: 7, mods }, SCHEDULER, NOW).foil).toBe(foil)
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
})

describe('recall and risk', () => {
  const STABILITY = 10

  function reviewed(state, options) {
    return reviewedCard(NOW, { state, ...options })
  }

  const curve = (days, stability = STABILITY) => SCHEDULER.forgetting_curve(days, stability)
  const riskAt = (recall) => (0.95 - recall) / 0.65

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

  test('an on-time review carries the risk of its recall chance', () => {
    const dealt = forecastOf(reviewed(State.Review, { days: STABILITY }), SCHEDULER, NOW)

    expect(dealt.risk).toBeCloseTo(riskAt(curve(STABILITY)))
  })

  test('an early review carries no risk', () => {
    expect(forecastOf(reviewed(State.Review, { days: 2 }), SCHEDULER, NOW).risk).toBe(0)
  })

  test('an overdue review carries more risk than an on-time one', () => {
    const overdue = forecastOf(reviewed(State.Review, { days: 40 }), SCHEDULER, NOW).risk
    const on_time = forecastOf(reviewed(State.Review, { days: STABILITY }), SCHEDULER, NOW).risk

    expect(overdue).toBeGreaterThan(on_time)
  })

  test('the same recall carries the same risk under any deck target', () => {
    const loose = new FSRS(generatorParameters({ request_retention: 0.8 }))
    const strict = new FSRS(generatorParameters({ request_retention: 0.97 }))
    const card = reviewed(State.Review, { days: 2 })

    expect(forecastOf(card, loose, NOW).risk).toBe(forecastOf(card, strict, NOW).risk)
  })
})

describe('hardness', () => {
  function reviewedAt(lapses, reps) {
    return reviewedCard(NOW, { lapses, reps, days: 10, scheduled_days: 10 })
  }

  test('a reviewed card scores the hardness of its lapse rate', () => {
    expect(forecastOf(reviewedAt(3, 6), SCHEDULER, NOW).hardness).toBeCloseTo(0.775)
  })

  test.each([
    ['a card with no review', { id: 7, deck_id: 1 }],
    ['a new card', { id: 7, deck_id: 1, review: createEmptyCard(NOW) }]
  ])('%s scores at the prior hardness', (_, card) => {
    expect(forecastOf(card, SCHEDULER, NOW).hardness).toBeCloseTo(0.25)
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
