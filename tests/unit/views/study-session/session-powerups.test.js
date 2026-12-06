import { describe, test, expect } from 'vite-plus/test'
import { longHeld, newCard } from '@shared/powerups'
import { bankedClips } from '@shared/rewards'
import { emptySessionScore, firedKeys, scoreAnswer } from '@/views/study-session/session-powerups'

function answer(card_id, passed = true, weight = 1, facts = {}) {
  return {
    card_id,
    passed,
    weight,
    difficulty_factor: 1,
    is_new: false,
    before_interval: 0,
    ...facts
  }
}

function scoreOf(answers, loadout = []) {
  return answers.reduce((score, next) => scoreAnswer(score, next, loadout), emptySessionScore())
}

const NEW = { is_new: true }
const LONG_HELD = { before_interval: 30 }

describe('scoreAnswer', () => {
  test('is 0 with no answers', () => {
    expect(scoreOf([]).points).toBe(0)
  })

  test('adds 20 points per full-weight pass', () => {
    const answers = [1, 2, 3, 4, 5].map((id) => answer(id))

    expect(scoreOf(answers).points).toBeCloseTo(100)
  })

  test('scales each pass by its weight', () => {
    const answers = [answer(1, true, 0.5), answer(2, true, 0.25)]

    expect(scoreOf(answers).points).toBeCloseTo(15)
  })

  test('ignores failed answers', () => {
    expect(scoreOf([answer(1, false), answer(2)]).points).toBeCloseTo(20)
  })

  test('counts only the first pass of a card', () => {
    const answers = [answer(1, true, 0.5), answer(1, true, 1)]

    expect(scoreOf(answers).points).toBeCloseTo(10)
  })

  test('a fail before the first pass does not stop the pass counting', () => {
    expect(scoreOf([answer(1, false), answer(1, true, 0.5)]).points).toBeCloseTo(10)
  })

  test('a fail after the first pass does not take it back', () => {
    expect(scoreOf([answer(1), answer(1, false)]).points).toBeCloseTo(20)
  })

  test('scales each pass by its difficulty factor', () => {
    const answers = [
      answer(1, true, 1, { difficulty_factor: 0.25 }),
      answer(2, true, 0.5, { difficulty_factor: 0.625 })
    ]

    expect(scoreOf(answers).points).toBeCloseTo(0.25 * 20 + 0.5 * 0.625 * 20)
  })

  test('a fail scores nothing whatever its difficulty factor', () => {
    expect(scoreOf([answer(1, false, 1, { difficulty_factor: 1 })]).points).toBe(0)
  })

  test('records each scored card once', () => {
    expect(scoreOf([answer(1), answer(2, false), answer(1), answer(3)]).scored).toEqual([1, 3])
  })

  test('keeps the base fortune of 1', () => {
    expect(scoreOf([answer(1)]).fortune).toBe(1)
  })
})

describe('scoreAnswer with a loadout', () => {
  test('an empty loadout keeps the base fortune and fires nothing', () => {
    const score = scoreOf([answer(1, true, 1, NEW)])

    expect(score.fortune).toBe(1)
    expect(score.firings).toEqual([])
  })

  test('a slotted power-up whose condition a pass meets raises fortune by its payoff', () => {
    const score = scoreOf([answer(1, true, 1, NEW)], [newCard])

    expect(score.fortune).toBe(1.1)
    expect(score.firings).toEqual([{ card_id: 1, key: 'new_card' }])
  })

  test('a pass that misses the condition leaves fortune alone', () => {
    const score = scoreOf([answer(1)], [newCard])

    expect(score.fortune).toBe(1)
    expect(score.firings).toEqual([])
  })

  test('a failed new card fires nothing', () => {
    const score = scoreOf([answer(1, false, 1, NEW)], [newCard])

    expect(score.fortune).toBe(1)
    expect(score.firings).toEqual([])
  })

  test('a failed long-held card fires nothing', () => {
    const score = scoreOf([answer(1, false, 1, LONG_HELD)], [longHeld])

    expect(score.fortune).toBe(1)
    expect(score.firings).toEqual([])
  })

  test('a power-up that fires on a fail applies its change and records the firing', () => {
    const onFail = { ...newCard, fires: ({ passed }) => !passed }
    const score = scoreOf([answer(1, false)], [onFail])

    expect(score.points).toBe(0)
    expect(score.fortune).toBe(1.1)
    expect(score.firings).toEqual([{ card_id: 1, key: 'new_card' }])
  })

  test('a fail then a pass of a new card fires once, on the pass', () => {
    const score = scoreOf([answer(1, false, 1, NEW), answer(1, true, 1, NEW)], [newCard])

    expect(score.fortune).toBe(1.1)
    expect(score.firings).toEqual([{ card_id: 1, key: 'new_card' }])
  })

  test('a re-pass of a scored card pays no second boost', () => {
    const score = scoreOf([answer(1, true, 1, NEW), answer(1, true, 1, NEW)], [newCard])

    expect(score.fortune).toBe(1.1)
    expect(score.firings).toEqual([{ card_id: 1, key: 'new_card' }])
  })

  test('a fail after the pass of a new card pays no second boost', () => {
    const score = scoreOf([answer(1, true, 1, NEW), answer(1, false, 1, NEW)], [newCard])

    expect(score.fortune).toBe(1.1)
  })

  test('a power-up firing on several cards records a firing per card', () => {
    const answers = [1, 2, 3].map((id) => answer(id, true, 1, NEW))
    const score = scoreOf(answers, [newCard])

    expect(score.fortune).toBe(1.3)
    expect(score.firings).toEqual([
      { card_id: 1, key: 'new_card' },
      { card_id: 2, key: 'new_card' },
      { card_id: 3, key: 'new_card' }
    ])
  })

  test('both power-ups firing on different cards each pay and are both recorded', () => {
    const answers = [answer(1, true, 1, NEW), answer(2, true, 1, LONG_HELD)]
    const score = scoreOf(answers, [newCard, longHeld])

    expect(score.fortune).toBe(1.2)
    expect(score.firings).toEqual([
      { card_id: 1, key: 'new_card' },
      { card_id: 2, key: 'long_held' }
    ])
  })

  test('both power-ups firing on one new long-held pass raise fortune to 1.2', () => {
    const score = scoreOf([answer(1, true, 1, { ...NEW, ...LONG_HELD })], [newCard, longHeld])

    expect(score.fortune).toBe(1.2)
    expect(firedKeys(score)).toEqual(['new_card', 'long_held'])
  })
})

describe('firedKeys', () => {
  test('is empty when nothing fired', () => {
    expect(firedKeys(emptySessionScore())).toEqual([])
  })

  test('lists a power-up that fired on several cards once', () => {
    const answers = [1, 2, 3].map((id) => answer(id, true, 1, NEW))

    expect(firedKeys(scoreOf(answers, [newCard]))).toEqual(['new_card'])
  })

  test('lists keys in the order they first fired', () => {
    const answers = [
      answer(1, true, 1, LONG_HELD),
      answer(2, true, 1, NEW),
      answer(3, true, 1, LONG_HELD)
    ]

    expect(firedKeys(scoreOf(answers, [newCard, longHeld]))).toEqual(['long_held', 'new_card'])
  })
})

describe('bankedClips over scored answers', () => {
  test('banks three clips for ten full-weight passes', () => {
    const answers = Array.from({ length: 10 }, (_, i) => answer(i + 1))

    expect(bankedClips(scoreOf(answers))).toBe(3)
  })

  test('banks one clip for three full-weight passes at full difficulty', () => {
    const answers = [1, 2, 3].map((id) => answer(id))

    expect(bankedClips(scoreOf(answers))).toBe(1)
  })

  test('banks nothing for three full-weight passes at the difficulty floor', () => {
    const answers = [1, 2, 3].map((id) => answer(id, true, 1, { difficulty_factor: 0.25 }))

    expect(bankedClips(scoreOf(answers))).toBe(0)
  })
})

describe('bankedClips over a boosted score', () => {
  test('banks against the raised fortune', () => {
    const answers = Array.from({ length: 10 }, (_, i) => answer(i + 1, true, 1, NEW))

    expect(bankedClips(scoreOf(answers, [newCard]))).toBe(6)
  })
})
