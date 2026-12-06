import { describe, test, expect } from 'vite-plus/test'
import { reshuffleItem } from '@shared/items'
import {
  HAND_POWER_UPS,
  HAND_POWER_UP_BY_KEY,
  POWER_UPS,
  POWER_UP_BY_KEY,
  POWER_UP_FORTUNE,
  RESHUFFLE_COST,
  RESHUFFLE_OFFERS,
  SLOTTED_POWER_UPS,
  applyChange,
  isHandKey,
  isPowerUpKey,
  isSlottedKey,
  hotHand,
  loadoutOf,
  longHeld,
  newCard,
  raiseFortune,
  reshuffle,
  tradeCard
} from '@shared/powerups'

function pass(facts = {}) {
  const answer = {
    passed: true,
    is_new: false,
    before_interval: 0,
    target_retention: 0.9,
    ...facts
  }

  return { answer, history: [] }
}

const HOT_RUN = {
  ...pass(),
  history: Array.from({ length: 15 }, (_, card_id) => ({
    kind: 'answer',
    answer: { ...pass().answer, card_id, weight: 1, difficulty_factor: 1 }
  }))
}

describe('power-ups', () => {
  test('POWER_UPS lists every power-up', () => {
    expect(POWER_UPS).toEqual([newCard, longHeld, hotHand, reshuffle])
  })

  test('SLOTTED_POWER_UPS lists only the slotted power-ups', () => {
    expect(SLOTTED_POWER_UPS).toEqual([newCard, longHeld, hotHand])
  })

  test('HAND_POWER_UPS lists only the hand power-ups', () => {
    expect(HAND_POWER_UPS).toEqual([reshuffle])
  })

  test('every power-up has a unique key', () => {
    const keys = POWER_UPS.map(({ item }) => item.key)

    expect(new Set(keys).size).toBe(keys.length)
  })

  test.each(SLOTTED_POWER_UPS.map((powerUp) => [powerUp.item.key, powerUp]))(
    '%s pays a whole number of tenths',
    (_, powerUp) => {
      for (const change of powerUp.changes) {
        const amount = typeof change.by === 'function' ? change.by(HOT_RUN) : change.by

        expect(applyChange(0, change, HOT_RUN)).toBeCloseTo(amount, 9)
      }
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

  test('does not fire on a failed new card', () => {
    expect(newCard.fires(pass({ passed: false, is_new: true }))).toBe(false)
  })

  test('raises fortune by its payoff', () => {
    expect(newCard.changes).toEqual([raiseFortune(POWER_UP_FORTUNE.new_card)])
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

  test('does not fire on a failed long-held card', () => {
    expect(longHeld.fires(pass({ passed: false, before_interval: 90 }))).toBe(false)
  })

  test('raises fortune by its payoff', () => {
    expect(longHeld.changes).toEqual([raiseFortune(POWER_UP_FORTUNE.long_held)])
  })
})

describe('reshuffle', () => {
  test('is played from the hand at its named cost', () => {
    expect(reshuffle).toEqual({
      item: reshuffleItem,
      play: 'hand',
      cost: RESHUFFLE_COST,
      change: tradeCard(RESHUFFLE_OFFERS)
    })
  })

  test('trades the card for one of three offered', () => {
    expect(reshuffle.change).toEqual({ kind: 'trade-card', offers: 3 })
  })

  test('is found by its key among the hand power-ups', () => {
    expect(HAND_POWER_UP_BY_KEY).toEqual({ reshuffle })
  })

  test('costs two tenths of Fortune and one charge', () => {
    expect(RESHUFFLE_COST).toEqual({ fortune: 0.2, charges: 1 })
  })
})

describe('isPowerUpKey', () => {
  test.each(['new_card', 'long_held', 'hot_hand', 'reshuffle'])('accepts %s', (key) => {
    expect(isPowerUpKey(key)).toBe(true)
  })

  test.each(['redemption', '', undefined, 1])('rejects %s', (value) => {
    expect(isPowerUpKey(value)).toBe(false)
  })
})

describe('isSlottedKey', () => {
  test.each(['new_card', 'long_held', 'hot_hand'])('accepts %s', (key) => {
    expect(isSlottedKey(key)).toBe(true)
  })

  test.each(['reshuffle', 'redemption', '', undefined])('rejects %s', (value) => {
    expect(isSlottedKey(value)).toBe(false)
  })
})

describe('isHandKey', () => {
  test('accepts reshuffle', () => {
    expect(isHandKey('reshuffle')).toBe(true)
  })

  test.each(['new_card', 'long_held', 'hot_hand', 'redemption', undefined])(
    'rejects %s',
    (value) => {
      expect(isHandKey(value)).toBe(false)
    }
  )
})

describe('POWER_UP_FORTUNE', () => {
  test('pays redemption a tenth', () => {
    expect(POWER_UP_FORTUNE.redemption).toBe(0.1)
  })
})

describe('POWER_UP_BY_KEY', () => {
  test('finds hot hand by its key', () => {
    expect(POWER_UP_BY_KEY.hot_hand).toBe(hotHand)
  })

  test('maps every slotted power-up by its key', () => {
    expect(Object.keys(POWER_UP_BY_KEY).sort()).toEqual(
      SLOTTED_POWER_UPS.map(({ item }) => item.key).sort()
    )
  })

  test.each(SLOTTED_POWER_UPS.map((powerUp) => [powerUp.item.key, powerUp]))(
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
