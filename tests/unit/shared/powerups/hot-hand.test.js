import { describe, test, expect } from 'vite-plus/test'
import { hotHandItem } from '@shared/items'
import { NO_RAISE, applyChange, hotHand, hotHandThreshold } from '@shared/powerups'

const PLAIN = { is_new: false, before_interval: 0 }

function facts(passed, target_retention) {
  return { ...PLAIN, passed, target_retention }
}

function entryOf(answer, card_id) {
  return { kind: 'answer', answer: { ...answer, card_id, weight: 1, difficulty_factor: 1 } }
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

function firstFiring(outcomes) {
  return outcomes.findIndex(({ fired }) => fired)
}

describe('hotHandThreshold', () => {
  test.each([
    [0.7, 3],
    [0.8, 3],
    [0.85, 3],
    [0.9, 5],
    [0.95, 10],
    [0.96, 10],
    [0.97, 10]
  ])('at %s retention is %s passes', (target_retention, threshold) => {
    expect(hotHandThreshold(target_retention)).toBe(threshold)
  })
})

describe('hotHand', () => {
  test('is a slotted power-up on the hot hand item', () => {
    expect(hotHand.item).toBe(hotHandItem)
    expect(hotHand.play).toBe('slotted')
  })

  test('at 90% passes 1 to 5 do not fire and pass 6 fires for 0.1', () => {
    const outcomes = playAll(passes(6, 0.9))

    expect(outcomes.slice(0, 5).every(({ fired }) => !fired)).toBe(true)
    expect(outcomes[5]).toEqual({ fired: true, boost: 0.1 })
  })

  test('a perfect 20 at 90% raises Fortune by 3.0', () => {
    expect(totalBoost(playAll(passes(20, 0.9)))).toBe(3)
  })

  test('a perfect 20 at 80% raises Fortune by 5.7', () => {
    expect(totalBoost(playAll(passes(20, 0.8)))).toBe(5.7)
  })

  test('a fail never fires', () => {
    const outcomes = playAll([...passes(10, 0.9), facts(false, 0.9)])

    expect(outcomes[10].fired).toBe(false)
  })

  test('a fail resets the run, so the next firing is the 6th pass after it', () => {
    const outcomes = playAll([...passes(10, 0.9), facts(false, 0.9), ...passes(6, 0.9)])
    const after = outcomes.slice(11)

    expect(firstFiring(after)).toBe(5)
    expect(after[5].boost).toBe(0.1)
  })

  test('a mixed deck fills each pass by its own threshold', () => {
    const answers = [facts(true, 0.8), facts(true, 0.8), facts(true, 0.9), facts(true, 0.9)]
    const outcomes = playAll([...answers, facts(true, 0.9)])

    expect(firstFiring(outcomes)).toBe(4)
    expect(outcomes[4].boost).toBe(0.1)
  })

  test('three passes at a threshold of 3 fill exactly one without drifting below it', () => {
    const outcomes = playAll(passes(4, 0.8))

    expect(outcomes[3]).toEqual({ fired: true, boost: 0.1 })
  })

  test('hand plays neither break nor reset the run', () => {
    const handPlay = { kind: 'hand-play', key: 'draw_again', card_id: 99, picked: 0 }
    const history = [...passes(3, 0.9).map(entryOf), handPlay, ...passes(2, 0.9).map(entryOf)]

    expect(hotHand.fires({ answer: facts(true, 0.9), history })).toBe(true)
  })
})
