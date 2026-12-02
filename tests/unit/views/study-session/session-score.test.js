import { describe, test, expect } from 'vite-plus/test'
import { bankedClips, EMPTY_SCORE, scoreOn } from '@/views/study-session/session-score'

function answer(card_id, passed = true, weight = 1) {
  return { card_id, passed, weight }
}

function scoreOf(answers) {
  return answers.reduce(scoreOn, EMPTY_SCORE)
}

describe('scoreOn', () => {
  test('is 0 with no answers', () => {
    expect(scoreOf([]).base).toBe(0)
  })

  test('pays a fifth of a clip per full-weight pass', () => {
    const answers = [1, 2, 3, 4, 5].map((id) => answer(id))

    expect(scoreOf(answers).base).toBeCloseTo(1)
  })

  test('scales each pass by its weight', () => {
    const answers = [answer(1, true, 0.5), answer(2, true, 0.25)]

    expect(scoreOf(answers).base).toBeCloseTo(0.15)
  })

  test('ignores failed answers', () => {
    expect(scoreOf([answer(1, false), answer(2)]).base).toBeCloseTo(0.2)
  })

  test('counts only the first pass of a card', () => {
    const answers = [answer(1, true, 0.5), answer(1, true, 1)]

    expect(scoreOf(answers).base).toBeCloseTo(0.1)
  })

  test('a fail before the first pass does not stop the pass counting', () => {
    expect(scoreOf([answer(1, false), answer(1, true, 0.5)]).base).toBeCloseTo(0.1)
  })

  test('a fail after the first pass does not take it back', () => {
    expect(scoreOf([answer(1), answer(1, false)]).base).toBeCloseTo(0.2)
  })

  test('records each scored card once', () => {
    expect(scoreOf([answer(1), answer(2, false), answer(1), answer(3)]).scored).toEqual([1, 3])
  })

  test('keeps the base fortune of 1', () => {
    expect(scoreOf([answer(1)]).fortune).toBe(1)
  })
})

describe('bankedClips', () => {
  test.each([
    [{ base: 0, fortune: 1 }, 0],
    [{ base: 0.8, fortune: 1 }, 0],
    [{ base: 1, fortune: 1 }, 1],
    [{ base: 3.2, fortune: 1 }, 3],
    [{ base: 0.6, fortune: 2 }, 1]
  ])('floors base × fortune for %o', (score, banked) => {
    expect(bankedClips(score)).toBe(banked)
  })
})
