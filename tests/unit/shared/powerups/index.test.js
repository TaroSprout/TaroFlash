import { describe, test, expect } from 'vite-plus/test'
import { drawAgainItem } from '@shared/items'
import {
  HAND_POWER_UPS,
  POWER_UPS,
  POWER_UP_BY_KEY,
  POWER_UP_FORTUNE,
  REDEMPTION_FORTUNE,
  DRAW_AGAIN_COST,
  DRAW_AGAIN_OFFERS,
  SLOTTED_POWER_UPS,
  NO_RAISE,
  applyChange,
  isHandKey,
  isPowerUpKey,
  isSlottedKey,
  hotHand,
  loadoutOf,
  steadyHand,
  beginnersLuck,
  raiseFortune,
  drawAgain,
  grit,
  longShot,
  consolation,
  redemption,
  tradeCard
} from '@shared/powerups'
import { passPlay as pass } from '@tests/fixtures/power-up-play'

const HOT_RUN = {
  ...pass(),
  history: Array.from({ length: 15 }, (_, card_id) => ({
    ...pass().answer,
    card_id,
    risk: 0,
    hardness: 0
  }))
}

describe('power-ups', () => {
  test('POWER_UPS lists every power-up', () => {
    expect(POWER_UPS).toEqual([
      beginnersLuck,
      steadyHand,
      hotHand,
      redemption,
      grit,
      longShot,
      consolation,
      drawAgain
    ])
  })

  test('SLOTTED_POWER_UPS lists only the slotted power-ups', () => {
    expect(SLOTTED_POWER_UPS).toEqual([
      beginnersLuck,
      steadyHand,
      hotHand,
      redemption,
      grit,
      longShot,
      consolation
    ])
  })

  test('the points every power-up pays on a fail stay below a pass', () => {
    const failed = pass({ passed: false, hard: true, learning: true, overdue: true })
    const firing = SLOTTED_POWER_UPS.filter((powerUp) => powerUp.fires(failed))
    const shares = firing.flatMap(({ changes }) =>
      changes.filter(({ kind }) => kind === 'add-points').map(({ share }) => share)
    )
    const total = shares.reduce((sum, share) => sum + share, 0)

    expect(firing).toContain(consolation)
    expect(total).toBeLessThan(1)
  })

  test('HAND_POWER_UPS lists only the hand power-ups', () => {
    expect(HAND_POWER_UPS).toEqual([drawAgain])
  })

  test('every power-up has a unique key', () => {
    const keys = POWER_UPS.map(({ item }) => item.key)

    expect(new Set(keys).size).toBe(keys.length)
  })

  test.each(SLOTTED_POWER_UPS.map((powerUp) => [powerUp.item.key, powerUp]))(
    '%s raises Fortune by a whole number of tenths',
    (_, powerUp) => {
      const raises = powerUp.changes.filter(({ kind }) => kind === 'raise-fortune')

      for (const change of raises) {
        const amount = typeof change.by === 'function' ? change.by(HOT_RUN) : change.by

        expect(applyChange(NO_RAISE, change, HOT_RUN).fortune).toBeCloseTo(amount, 9)
      }
    }
  )
})

describe('beginnersLuck', () => {
  test('fires on a learning card', () => {
    expect(beginnersLuck.fires(pass({ learning: true }))).toBe(true)
  })

  test('does not fire on a card past learning, however short its interval', () => {
    expect(beginnersLuck.fires(pass({ before_interval: 0 }))).toBe(false)
  })

  test('does not fire on a failed learning card', () => {
    expect(beginnersLuck.fires(pass({ passed: false, learning: true }))).toBe(false)
  })

  test('raises fortune by its payoff', () => {
    expect(beginnersLuck.changes).toEqual([raiseFortune(POWER_UP_FORTUNE.beginners_luck)])
  })
})

describe('hotHand', () => {
  test('raises fortune by its payoff', () => {
    expect(hotHand.changes).toEqual([raiseFortune(POWER_UP_FORTUNE.hot_hand)])
  })
})

describe('steadyHand', () => {
  test('does not fire at 20 days', () => {
    expect(steadyHand.fires(pass({ before_interval: 20 }))).toBe(false)
  })

  test('fires at 21 days', () => {
    expect(steadyHand.fires(pass({ before_interval: 21 }))).toBe(true)
  })

  test('fires above 21 days', () => {
    expect(steadyHand.fires(pass({ before_interval: 90 }))).toBe(true)
  })

  test('does not fire on a failed mature card', () => {
    expect(steadyHand.fires(pass({ passed: false, before_interval: 90 }))).toBe(false)
  })

  test('raises fortune by its payoff', () => {
    expect(steadyHand.changes).toEqual([raiseFortune(POWER_UP_FORTUNE.steady_hand)])
  })
})

describe('drawAgain', () => {
  test('is played from the hand at its named cost', () => {
    expect(drawAgain).toEqual({
      item: drawAgainItem,
      play: 'hand',
      cost: DRAW_AGAIN_COST,
      change: tradeCard(DRAW_AGAIN_OFFERS)
    })
  })

  test('trades the card for one of three offered', () => {
    expect(drawAgain.change).toEqual({ kind: 'trade-card', offers: 3 })
  })

  test('is found by its key among the power-ups', () => {
    expect(POWER_UP_BY_KEY.draw_again).toBe(drawAgain)
  })

  test('costs one charge and no Fortune', () => {
    expect(DRAW_AGAIN_COST).toEqual({ charges: 1, spent: 'on-play' })
  })
})

describe('isPowerUpKey', () => {
  test.each([
    'beginners_luck',
    'steady_hand',
    'hot_hand',
    'redemption',
    'grit',
    'long_shot',
    'consolation',
    'draw_again'
  ])('accepts %s', (key) => {
    expect(isPowerUpKey(key)).toBe(true)
  })

  test.each(['retired', '', undefined, 1])('rejects %s', (value) => {
    expect(isPowerUpKey(value)).toBe(false)
  })
})

describe('isSlottedKey', () => {
  test.each([
    'beginners_luck',
    'steady_hand',
    'hot_hand',
    'redemption',
    'grit',
    'long_shot',
    'consolation'
  ])('accepts %s', (key) => {
    expect(isSlottedKey(key)).toBe(true)
  })

  test.each(['draw_again', 'retired', '', undefined])('rejects %s', (value) => {
    expect(isSlottedKey(value)).toBe(false)
  })
})

describe('isHandKey', () => {
  test('accepts draw_again', () => {
    expect(isHandKey('draw_again')).toBe(true)
  })

  test.each([
    'beginners_luck',
    'steady_hand',
    'hot_hand',
    'redemption',
    'grit',
    'long_shot',
    'consolation',
    undefined
  ])('rejects %s', (value) => {
    expect(isHandKey(value)).toBe(false)
  })
})

describe('POWER_UP_FORTUNE', () => {
  test('pays redemption a tenth', () => {
    expect(POWER_UP_FORTUNE.redemption).toBe(0.1)
  })

  test('pays redemption its own payoff', () => {
    expect(POWER_UP_FORTUNE.redemption).toBe(REDEMPTION_FORTUNE)
  })
})

describe('POWER_UP_BY_KEY', () => {
  test('finds hot hand by its key', () => {
    expect(POWER_UP_BY_KEY.hot_hand).toBe(hotHand)
  })

  test('finds redemption by its key', () => {
    expect(POWER_UP_BY_KEY.redemption).toBe(redemption)
  })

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
    expect(loadoutOf(['steady_hand', 'beginners_luck'])).toEqual([steadyHand, beginnersLuck])
  })

  test('an empty key list is an empty loadout', () => {
    expect(loadoutOf([])).toEqual([])
  })
})
