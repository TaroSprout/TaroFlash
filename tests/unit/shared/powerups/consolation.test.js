import { describe, test, expect } from 'vite-plus/test'
import { consolationItem } from '@shared/items'
import {
  CONSOLATION_SHARE,
  NO_RAISE,
  POWER_UP_BY_KEY,
  SPENT_IF_FIRED,
  addPoints,
  applyChange,
  consolation
} from '@shared/powerups'
import { POINTS_PER_PASS } from '@shared/rewards'
import { passPlay } from '@tests/fixtures/power-up-play'

function failedPlay(facts = {}) {
  const { answer, history } = passPlay({ passed: false, ...facts })
  const scored = { card_id: 1, risk: 0, hardness: 0, ...answer }

  return { answer: scored, history, points: POINTS_PER_PASS }
}

describe('consolation', () => {
  test('is a slotted power-up spent if it fires', () => {
    expect(consolation).toMatchObject({
      item: consolationItem,
      play: 'slotted',
      cost: SPENT_IF_FIRED
    })
  })

  test('is found by its key among the power-ups', () => {
    expect(POWER_UP_BY_KEY.consolation).toBe(consolation)
  })

  test("adds a fifth of a card's pass points", () => {
    expect(CONSOLATION_SHARE).toBe(0.2)
    expect(consolation.changes).toEqual([addPoints(0.2)])
  })

  test('fires on a fail', () => {
    expect(consolation.fires(failedPlay())).toBe(true)
  })

  test('fires on a fail of a tough card too', () => {
    expect(consolation.fires(failedPlay({ hard: true }))).toBe(true)
  })

  test('does not fire on a pass', () => {
    expect(consolation.fires(passPlay())).toBe(false)
  })

  test('pays a fifth of the pass points and no Fortune', () => {
    const raised = consolation.changes.reduce(
      (sum, change) => applyChange(sum, change, failedPlay()),
      NO_RAISE
    )

    expect(raised).toEqual({ fortune: 0, points: 0.2 * POINTS_PER_PASS })
  })
})
