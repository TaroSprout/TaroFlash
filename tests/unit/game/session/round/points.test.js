import { describe, test, expect } from 'vite-plus/test'
import { payoutOf } from '@/game/session/round'
import { basePoints } from '@/game/session/round/points'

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
    expect(payoutOf({ moons: [], loadout: [] }, SIX_POINTS)).toBe(6)
  })

  test('adds two matching Waning Moons together before raising the base', () => {
    const overdue = { ...SIX_POINTS, overdue: true }

    expect(payoutOf({ moons: ['waning_moon', 'waning_moon'], loadout: [] }, overdue)).toBe(18)
  })

  test('adds Eclipse and Waning Moon together on a hard, overdue card', () => {
    const both = { ...SIX_POINTS, hard: true, overdue: true }

    expect(payoutOf({ moons: ['eclipse', 'waning_moon'], loadout: [] }, both)).toBe(
      basePoints(both) * 3
    )
  })

  test('adds a fifth for Crescent on any card', () => {
    expect(payoutOf({ moons: ['crescent'], loadout: [] }, SIX_POINTS)).toBeCloseTo(7.2, 12)
  })

  test('adds nothing for a moon that does not match', () => {
    const moons = ['new_moon', 'full_moon', 'waning_moon', 'eclipse']

    expect(payoutOf({ moons, loadout: [] }, SIX_POINTS)).toBe(6)
  })

  test('multiplies the moons by the power-ups on an overdue card', () => {
    const overdue = { ...SIX_POINTS, overdue: true }
    const moons = ['waning_moon', 'waning_moon']
    const loadout = [{ key: 'lotus', level: 1 }]

    expect(payoutOf({ moons, loadout: [] }, overdue)).toBe(18)
    expect(payoutOf({ moons, loadout }, overdue)).toBe(27)
  })

  test('adds different power-ups together before multiplying with the moons', () => {
    const both = { ...SIX_POINTS, hard: true, overdue: true }
    const moons = ['waning_moon']
    const loadout = [
      { key: 'lotus', level: 1 },
      { key: 'the_ram', level: 2 }
    ]

    expect(payoutOf({ moons, loadout }, both)).toBe(6 * 2 * 2.5)
  })

  test('adds two copies of a power-up at different levels', () => {
    const overdue = { ...SIX_POINTS, overdue: true }
    const loadout = [
      { key: 'lotus', level: 1 },
      { key: 'lotus', level: 3 }
    ]

    expect(payoutOf({ moons: [], loadout }, overdue)).toBe(6 * 3)
  })

  test('adds nothing for a power-up that does not match', () => {
    const loadout = [
      { key: 'the_fool', level: 3 },
      { key: 'old_willow', level: 3 },
      { key: 'lotus', level: 3 },
      { key: 'the_ram', level: 3 }
    ]

    expect(payoutOf({ moons: [], loadout }, SIX_POINTS)).toBe(6)
  })

  test('pays the same for every order of a mixed loadout', () => {
    const card = { ...SIX_POINTS, hard: true, overdue: true }
    const a = { key: 'lotus', level: 1 }
    const b = { key: 'the_fool', level: 2 }
    const c = { key: 'the_ram', level: 3 }
    const orders = [
      [a, b, c],
      [a, c, b],
      [b, a, c],
      [b, c, a],
      [c, a, b],
      [c, b, a]
    ]

    for (const loadout of orders) {
      expect(payoutOf({ moons: ['crescent'], loadout }, card)).toBe(21.6)
    }
  })
})
