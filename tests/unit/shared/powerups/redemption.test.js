import { describe, test, expect } from 'vite-plus/test'
import {
  NO_RAISE,
  REDEMPTION_FORTUNE,
  applyChange,
  raiseFortune,
  redemption
} from '@shared/powerups'
import { passPlay as play } from '@tests/fixtures/power-up-play'

function fortuneAfter(facts) {
  const answered = play(facts)

  if (!redemption.fires(answered)) return 0

  const raised = redemption.changes.reduce(
    (sum, change) => applyChange(sum, change, answered),
    NO_RAISE
  )

  return raised.fortune
}

describe('redemption', () => {
  test('is a slotted power-up', () => {
    expect(redemption.play).toBe('slotted')
  })

  test('fires on a passed overdue card', () => {
    expect(redemption.fires(play({ overdue: true }))).toBe(true)
  })

  test('does not fire on a passed lapsed card that is not overdue', () => {
    expect(redemption.fires(play({ lapsed: true }))).toBe(false)
  })

  test('fires on a passed card that is both overdue and lapsed', () => {
    expect(redemption.fires(play({ overdue: true, lapsed: true }))).toBe(true)
  })

  test('pays a tenth once for a card that is both overdue and lapsed', () => {
    expect(fortuneAfter({ overdue: true, lapsed: true })).toBe(0.1)
  })

  test('pays its payoff for an overdue card', () => {
    expect(fortuneAfter({ overdue: true })).toBe(REDEMPTION_FORTUNE)
  })

  test('does not fire on a failed overdue card', () => {
    expect(redemption.fires(play({ passed: false, overdue: true }))).toBe(false)
  })

  test('does not fire on a failed lapsed card', () => {
    expect(redemption.fires(play({ passed: false, lapsed: true }))).toBe(false)
  })

  test('does not fire on a pass that is not overdue', () => {
    expect(redemption.fires(play())).toBe(false)
  })

  test('does not fire on a learning card the deal marked neither', () => {
    expect(redemption.fires(play({ before_interval: 0 }))).toBe(false)
  })

  test('raises fortune by its payoff', () => {
    expect(redemption.changes).toEqual([raiseFortune(REDEMPTION_FORTUNE)])
  })
})
