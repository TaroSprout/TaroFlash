import { describe, test, expect } from 'vite-plus/test'
import { longShotItem } from '@shared/items'
import {
  LONG_SHOT_SHARE,
  NO_RAISE,
  POWER_UP_BY_KEY,
  SPENT_IF_FIRED,
  addPoints,
  applyChange,
  longShot
} from '@shared/powerups'
import { FOIL_POINTS_FACTOR, POINTS_PER_PASS } from '@shared/rewards'
import { passPlay } from '@tests/fixtures/power-up-play'

function scoredPlay(points, facts = {}) {
  const { answer, history } = passPlay(facts)

  return { answer: { card_id: 1, risk: 0, hardness: 0, ...answer }, history, points }
}

function raiseOf(play) {
  return longShot.changes.reduce((sum, change) => applyChange(sum, change, play), NO_RAISE)
}

describe('longShot', () => {
  test('is a slotted power-up spent if it fires', () => {
    expect(longShot).toMatchObject({ item: longShotItem, play: 'slotted', cost: SPENT_IF_FIRED })
  })

  test('is found by its key among the power-ups', () => {
    expect(POWER_UP_BY_KEY.long_shot).toBe(longShot)
  })

  test("adds half again a card's points, tied to foil's factor", () => {
    expect(LONG_SHOT_SHARE).toBe(FOIL_POINTS_FACTOR - 1)
    expect(longShot.changes).toEqual([addPoints(0.5)])
  })

  test('fires on a passed tough card', () => {
    expect(longShot.fires(passPlay({ hard: true }))).toBe(true)
  })

  test('does not fire on a passed easier card', () => {
    expect(longShot.fires(passPlay())).toBe(false)
  })

  test('does not fire on a failed tough card', () => {
    expect(longShot.fires(passPlay({ passed: false, hard: true }))).toBe(false)
  })

  test('adds half the pass points and no Fortune', () => {
    expect(raiseOf(scoredPlay(POINTS_PER_PASS, { hard: true }))).toEqual({
      fortune: 0,
      points: 0.5 * POINTS_PER_PASS
    })
  })

  test('stacks with foil to two and a quarter times a plain pass', () => {
    const foilPass = POINTS_PER_PASS * FOIL_POINTS_FACTOR
    const { points } = raiseOf(scoredPlay(foilPass, { hard: true, foil: true }))

    expect(foilPass + points).toBeCloseTo(2.25 * POINTS_PER_PASS, 9)
  })
})
