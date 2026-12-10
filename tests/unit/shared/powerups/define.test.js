import { describe, test, expect } from 'vite-plus/test'
import {
  addFortune,
  applyChange,
  definePowerUp,
  raiseFortune
} from '@shared/powerups'

describe('definePowerUp', () => {
  test('returns the power-up it was given', () => {
    const powerUp = {
      item: { key: 'beginners_luck', max: 10 },
      play: 'slotted',
      fires: () => true,
      changes: [raiseFortune(0.1)]
    }

    expect(definePowerUp(powerUp)).toBe(powerUp)
  })

  test('returns a hand power-up it was given', () => {
    const powerUp = {
      item: { key: 'draw_again', max: 10 },
      play: 'hand',
      cost: { charges: 1 }
    }

    expect(definePowerUp(powerUp)).toBe(powerUp)
  })
})

describe('raiseFortune', () => {
  test('is a raise-fortune change by the given amount', () => {
    expect(raiseFortune(0.1)).toEqual({ kind: 'raise-fortune', by: 0.1 })
  })
})

describe('applyChange', () => {
  const PLAY = {
    answer: { passed: true, is_new: false, before_interval: 0, target_retention: 0.9 },
    history: [{ kind: 'hand-play', key: 'draw_again', card_id: 1, picked: 2 }]
  }

  test('a raise-fortune change adds its amount to fortune', () => {
    expect(applyChange(1, raiseFortune(0.1), PLAY)).toBe(1.1)
  })

  test('snaps the raised fortune to tenths', () => {
    expect(applyChange(1.1, raiseFortune(0.2), PLAY)).toBe(1.3)
  })

  test('works out an amount from the play', () => {
    const byHistory = raiseFortune(({ history }) => history.length * 0.1)

    expect(applyChange(1, byHistory, PLAY)).toBe(1.1)
  })

  test('snaps a worked-out amount to tenths', () => {
    const byTarget = raiseFortune(({ answer }) => answer.target_retention / 3)

    expect(applyChange(1.1, byTarget, PLAY)).toBe(1.4)
  })
})

describe('addFortune', () => {
  test('snaps three tenths onto 1 to exactly 1.3', () => {
    expect(addFortune(addFortune(addFortune(1, 0.1), 0.1), 0.1)).toBe(1.3)
  })

  test('snaps 0.1 + 0.2 to exactly 0.3', () => {
    expect(addFortune(0.1, 0.2)).toBe(0.3)
  })

  test('ten tenths onto 1 is exactly 2', () => {
    const fortune = Array.from({ length: 10 }).reduce((total) => addFortune(total, 0.1), 1)

    expect(fortune).toBe(2)
  })
})
