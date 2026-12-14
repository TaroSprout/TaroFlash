import { describe, test, expect } from 'vite-plus/test'
import { MATURE_DAYS } from '@shared/card-traits'
import { AWARDABLE_MOONS, knownMoons, MOON_BY_KEY, moonPercent, MOONS } from '@shared/moons'

const PLAIN = { is_new: false, before_interval: 0, overdue: false, hard: false, foil: false }

const EVERY_FACT = { is_new: true, before_interval: 90, overdue: true, hard: true, foil: true }

describe('moonPercent', () => {
  test.each([
    ['new_moon', { is_new: true }, { is_new: false }],
    ['full_moon', { before_interval: MATURE_DAYS }, { before_interval: MATURE_DAYS - 1 }],
    ['waning_moon', { overdue: true }, { overdue: false }],
    ['eclipse', { hard: true }, { hard: false }],
    ['blue_moon', { foil: true }, { foil: false }]
  ])('%s raises only the card it matches', (key, match, miss) => {
    expect(moonPercent({ ...PLAIN, ...match }, [key])).toBe(100)
    expect(moonPercent({ ...EVERY_FACT, ...miss }, [key])).toBe(0)
  })

  test('a full moon starts at 21 days', () => {
    expect(MATURE_DAYS).toBe(21)
  })

  test('a crescent raises every card a little', () => {
    expect(moonPercent(PLAIN, ['crescent'])).toBe(20)
  })

  test('raises nothing with no moons held', () => {
    expect(moonPercent(EVERY_FACT, [])).toBe(0)
  })

  test('adds up duplicates and different moons, leaving out the ones that miss', () => {
    const card = { ...PLAIN, hard: true }

    expect(moonPercent(card, ['eclipse', 'eclipse', 'crescent', 'new_moon'])).toBe(220)
  })
})

describe('knownMoons', () => {
  test('keeps every copy of a moon, in order', () => {
    expect(knownMoons(['eclipse', 'crescent', 'eclipse'])).toEqual([
      'eclipse',
      'crescent',
      'eclipse'
    ])
  })

  test('drops a key it does not know', () => {
    expect(knownMoons(['eclipse', 'half_moon', 7, null])).toEqual(['eclipse'])
  })

  test.each([undefined, null, 'eclipse', { 0: 'eclipse' }])('reads %s as no moons', (value) => {
    expect(knownMoons(value)).toEqual([])
  })
})

describe('AWARDABLE_MOONS', () => {
  test('holds every moon except the blue moon', () => {
    expect(AWARDABLE_MOONS).toEqual(MOONS.filter(({ key }) => key !== 'blue_moon'))
  })
})

describe('MOON_BY_KEY', () => {
  test('finds every moon by its key', () => {
    expect(MOONS.map(({ key }) => MOON_BY_KEY[key])).toEqual([...MOONS])
  })
})
