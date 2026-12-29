import { describe, test, expect } from 'vite-plus/test'
import { payoutOf } from '@/game/scenes/session/round'
import { basePoints } from '@/game/scenes/session/round/points'

const SIX_POINTS = {
  card_id: 'a',
  recall: 0.9,
  risk: 0.2,
  hardness: 0,
  before_interval: 5,
  learning: false,
  overdue: false,
  hard: false
}

describe('basePoints', () => {
  test.each([
    ['a safe, easy card', { risk: 0, hardness: 0 }, 5],
    ['the riskiest, hardest card', { risk: 1, hardness: 1 }, 15],
    ['a card just under the half point', { risk: 0.28, hardness: 0 }, 6],
    ['a card just over the half point', { risk: 0.32, hardness: 0 }, 7]
  ])('pays %s a whole number of points', (_name, card, points) => {
    expect(basePoints(card)).toBe(points)
  })
})

describe('payoutOf', () => {
  test('pays base points with no moons', () => {
    expect(payoutOf({ moons: [] }, SIX_POINTS)).toBe(6)
  })

  test('adds two matching Waning Moons together before raising the base', () => {
    const overdue = { ...SIX_POINTS, overdue: true }

    expect(payoutOf({ moons: ['waning_moon', 'waning_moon'] }, overdue)).toBe(18)
  })

  test('adds Eclipse and Waning Moon together on a hard, overdue card', () => {
    const both = { ...SIX_POINTS, hard: true, overdue: true }

    expect(payoutOf({ moons: ['eclipse', 'waning_moon'] }, both)).toBe(basePoints(both) * 3)
  })

  test('adds a fifth for Crescent on any card', () => {
    expect(payoutOf({ moons: ['crescent'] }, SIX_POINTS)).toBeCloseTo(7.2, 12)
  })

  test('adds nothing for a moon that does not match', () => {
    const moons = ['new_moon', 'full_moon', 'waning_moon', 'eclipse']

    expect(payoutOf({ moons }, SIX_POINTS)).toBe(6)
  })
})
