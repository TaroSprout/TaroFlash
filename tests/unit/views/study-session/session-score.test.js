import { describe, test, expect } from 'vite-plus/test'
import { bankedClips, baseClipsOf, fortuneOf, scoreOf } from '@/views/study-session/session-score'

function answer(card_id, passed = true, weight = 1) {
  return { card_id, passed, weight }
}

function makeRecord(answers = []) {
  return {
    session_id: 's1',
    deck_ids: [1],
    queue: [],
    phase: 'summary',
    entries: [],
    answers,
    sides: {},
    closed: false
  }
}

describe('baseClipsOf', () => {
  test('is 0 with no answers', () => {
    expect(baseClipsOf(makeRecord())).toBe(0)
  })

  test('pays a fifth of a clip per full-weight pass', () => {
    const answers = [1, 2, 3, 4, 5].map((id) => answer(id))

    expect(baseClipsOf(makeRecord(answers))).toBeCloseTo(1)
  })

  test('scales each pass by its weight', () => {
    const answers = [answer(1, true, 0.5), answer(2, true, 0.25)]

    expect(baseClipsOf(makeRecord(answers))).toBeCloseTo(0.15)
  })

  test('ignores failed answers', () => {
    expect(baseClipsOf(makeRecord([answer(1, false), answer(2)]))).toBeCloseTo(0.2)
  })

  test('counts only the first pass of a card', () => {
    const answers = [answer(1, true, 0.5), answer(1, true, 1)]

    expect(baseClipsOf(makeRecord(answers))).toBeCloseTo(0.1)
  })

  test('a fail before the first pass does not stop the pass counting', () => {
    expect(baseClipsOf(makeRecord([answer(1, false), answer(1, true, 0.5)]))).toBeCloseTo(0.1)
  })

  test('a fail after the first pass does not take it back', () => {
    expect(baseClipsOf(makeRecord([answer(1), answer(1, false)]))).toBeCloseTo(0.2)
  })
})

describe('fortuneOf', () => {
  test('is the base fortune of 1', () => {
    expect(fortuneOf(makeRecord([answer(1)]))).toBe(1)
  })
})

describe('scoreOf', () => {
  test('pairs the base clips with the fortune', () => {
    const score = scoreOf(makeRecord([answer(1), answer(2)]))

    expect(score.base).toBeCloseTo(0.4)
    expect(score.fortune).toBe(1)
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
