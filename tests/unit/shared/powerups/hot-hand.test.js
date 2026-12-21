import { describe, test, expect } from 'vite-plus/test'
import { hotHandItem } from '@shared/items'
import { NO_RAISE, applyChange, hotHand } from '@shared/powerups'

const PLAIN = { before_interval: 14 }

function facts(passed, target_retention = 0.9) {
  return { ...PLAIN, passed, target_retention }
}

function entryOf(answer, card_id) {
  return { ...answer, card_id, risk: 0, hardness: 0 }
}

function boostOf(play) {
  const raised = hotHand.changes.reduce((sum, change) => applyChange(sum, change, play), NO_RAISE)

  return raised.fortune
}

function playAll(answers) {
  const start = { history: [], outcomes: [] }

  const { outcomes } = answers.reduce(({ history, outcomes }, answer, index) => {
    const play = { answer, history }
    const fired = hotHand.fires(play)
    const outcome = { fired, boost: fired ? boostOf(play) : 0 }

    return { history: [...history, entryOf(answer, index)], outcomes: [...outcomes, outcome] }
  }, start)

  return outcomes
}

function passes(count, target_retention) {
  return Array.from({ length: count }, () => facts(true, target_retention))
}

function totalBoost(outcomes) {
  return outcomes.reduce((sum, { boost }) => Math.round((sum + boost) * 10) / 10, 0)
}

function firedOn(outcomes) {
  return outcomes.flatMap(({ fired }, index) => (fired ? [index + 1] : []))
}

describe('hotHand', () => {
  test('is a slotted power-up on the hot hand item', () => {
    expect(hotHand.item).toBe(hotHandItem)
    expect(hotHand.play).toBe('slotted')
  })

  test('fires on every 3rd pass in a row, for a flat 0.1', () => {
    const outcomes = playAll(passes(9))

    expect(firedOn(outcomes)).toEqual([3, 6, 9])
    expect(outcomes.filter(({ fired }) => fired).map(({ boost }) => boost)).toEqual([0.1, 0.1, 0.1])
  })

  test('a perfect 21-card hand raises Fortune by 0.7', () => {
    expect(totalBoost(playAll(passes(21)))).toBe(0.7)
  })

  test.each([0.7, 0.85, 0.95, 0.97])('fires on the same passes at %d retention', (target) => {
    expect(playAll(passes(7, target))).toEqual(playAll(passes(7)))
  })

  test('a fail in the 3rd spot does not fire', () => {
    expect(firedOn(playAll([...passes(2), facts(false)]))).toEqual([])
  })

  test('a fail resets the run, so the next firing is the 3rd pass after it', () => {
    expect(firedOn(playAll([...passes(5), facts(false), ...passes(4)]))).toEqual([3, 9])
  })
})
