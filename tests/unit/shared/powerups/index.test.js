import { describe, test, expect } from 'vite-plus/test'
import {
  POWER_UPS,
  POWER_UP_BY_KEY,
  addFortune,
  isPowerUpKey,
  loadoutOf,
  longHeld,
  newCard
} from '@shared/powerups'

function pass(facts = {}) {
  return { is_new: false, before_interval: 0, ...facts }
}

describe('power-ups', () => {
  test('POWER_UPS lists every power-up', () => {
    expect(POWER_UPS).toEqual([newCard, longHeld])
  })

  test('every power-up has a unique key', () => {
    const keys = POWER_UPS.map(({ item }) => item.key)

    expect(new Set(keys).size).toBe(keys.length)
  })

  test.each(POWER_UPS.map((powerUp) => [powerUp.item.key, powerUp]))(
    '%s pays a whole number of tenths',
    (_, powerUp) => {
      expect(addFortune(0, powerUp.fortune)).toBe(powerUp.fortune)
    }
  )
})

describe('newCard', () => {
  test('fires on a new card', () => {
    expect(newCard.fires(pass({ is_new: true }))).toBe(true)
  })

  test('does not fire on a seen card', () => {
    expect(newCard.fires(pass({ is_new: false }))).toBe(false)
  })
})

describe('longHeld', () => {
  test('does not fire at 20 days', () => {
    expect(longHeld.fires(pass({ before_interval: 20 }))).toBe(false)
  })

  test('fires at 21 days', () => {
    expect(longHeld.fires(pass({ before_interval: 21 }))).toBe(true)
  })

  test('fires above 21 days', () => {
    expect(longHeld.fires(pass({ before_interval: 90 }))).toBe(true)
  })
})

describe('isPowerUpKey', () => {
  test.each(['new_card', 'long_held'])('accepts %s', (key) => {
    expect(isPowerUpKey(key)).toBe(true)
  })

  test.each(['reprieve', '', undefined, 1])('rejects %s', (value) => {
    expect(isPowerUpKey(value)).toBe(false)
  })
})

describe('POWER_UP_BY_KEY', () => {
  test('maps every power-up by its key', () => {
    expect(Object.keys(POWER_UP_BY_KEY).sort()).toEqual(
      POWER_UPS.map(({ item }) => item.key).sort()
    )
  })

  test.each(POWER_UPS.map((powerUp) => [powerUp.item.key, powerUp]))(
    '%s maps to itself',
    (key, powerUp) => {
      expect(POWER_UP_BY_KEY[key]).toBe(powerUp)
    }
  )
})

describe('loadoutOf', () => {
  test('resolves each key to its power-up, in order', () => {
    expect(loadoutOf(['long_held', 'new_card'])).toEqual([longHeld, newCard])
  })

  test('an empty key list is an empty loadout', () => {
    expect(loadoutOf([])).toEqual([])
  })
})
