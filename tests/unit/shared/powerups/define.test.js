import { describe, test, expect } from 'vite-plus/test'
import {
  addFortune,
  addPoints,
  applyChange,
  definePowerUp,
  NO_RAISE,
  raiseFortune
} from '@shared/powerups'
import { FOIL_POINTS_FACTOR, POINTS_PER_PASS } from '@shared/rewards'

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

describe('addPoints', () => {
  test('is an add-points change by the given share', () => {
    expect(addPoints(0.2)).toEqual({ kind: 'add-points', share: 0.2 })
  })
})

describe('applyChange', () => {
  const PLAY = {
    answer: {
      card_id: 1,
      passed: true,
      is_new: false,
      before_interval: 0,
      target_retention: 0.9,
      weight: 0.5,
      difficulty_factor: 1,
      foil: false
    },
    history: [{ card_id: 0, passed: false, is_new: false, before_interval: 0 }]
  }
  const PASS_POINTS = 0.5 * POINTS_PER_PASS

  test('a raise-fortune change adds its amount to fortune', () => {
    expect(applyChange({ fortune: 1, points: 0 }, raiseFortune(0.1), PLAY)).toEqual({
      fortune: 1.1,
      points: 0
    })
  })

  test('snaps the raised fortune to tenths', () => {
    expect(applyChange({ fortune: 1.1, points: 0 }, raiseFortune(0.2), PLAY).fortune).toBe(1.3)
  })

  test('works out an amount from the play', () => {
    const byHistory = raiseFortune(({ history }) => history.length * 0.1)

    expect(applyChange({ fortune: 1, points: 0 }, byHistory, PLAY).fortune).toBe(1.1)
  })

  test('snaps a worked-out amount to tenths', () => {
    const byTarget = raiseFortune(({ answer }) => answer.target_retention / 3)

    expect(applyChange({ fortune: 1.1, points: 0 }, byTarget, PLAY).fortune).toBe(1.4)
  })

  test('an add-points change adds its share of the pass points, leaving fortune alone', () => {
    expect(applyChange(NO_RAISE, addPoints(0.2), PLAY)).toEqual({
      fortune: 0,
      points: 0.2 * PASS_POINTS
    })
  })

  test('an add-points change prices a foil card at its foil pass points', () => {
    const foil = { ...PLAY, answer: { ...PLAY.answer, foil: true } }

    expect(applyChange(NO_RAISE, addPoints(0.5), foil).points).toBeCloseTo(
      0.5 * PASS_POINTS * FOIL_POINTS_FACTOR,
      9
    )
  })

  test('an add-points change prices a failed card as if passed', () => {
    const failed = { ...PLAY, answer: { ...PLAY.answer, passed: false } }

    expect(applyChange(NO_RAISE, addPoints(0.2), failed).points).toBe(0.2 * PASS_POINTS)
  })

  test('works out a share from the play', () => {
    const byHistory = addPoints(({ history }) => history.length * 0.5)

    expect(applyChange(NO_RAISE, byHistory, PLAY).points).toBe(0.5 * PASS_POINTS)
  })

  test('adds onto the points already raised', () => {
    expect(applyChange({ fortune: 1, points: 10 }, addPoints(0.2), PLAY)).toEqual({
      fortune: 1,
      points: 10 + 0.2 * PASS_POINTS
    })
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
