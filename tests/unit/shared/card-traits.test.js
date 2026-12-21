import { describe, test, expect } from 'vite-plus/test'
import {
  isHard,
  isLearning,
  isLearningAt,
  isMature,
  isOverdue,
  MATURE_DAYS,
  traitsOf
} from '@shared/card-traits'

const PLAIN = { before_interval: 14, learning: false, overdue: false, hard: false }

describe('card traits', () => {
  test('mature starts at 21 days', () => {
    expect(MATURE_DAYS).toBe(21)
  })

  test.each([
    [0, true],
    [1, true],
    [2, true],
    [3, false],
    [20, false]
  ])('a card with %i prior reviews is learning: %s', (reviews, learning) => {
    expect(isLearningAt(reviews)).toBe(learning)
  })

  test.each([
    [0, false],
    [20, false],
    [21, true],
    [90, true]
  ])('a card held %i days is mature: %s', (before_interval, mature) => {
    expect(isMature({ before_interval })).toBe(mature)
  })

  test.each([true, false])(
    'reads the dealt learning, hard and overdue flags when they are %s',
    (flag) => {
      expect(isLearning({ learning: flag })).toBe(flag)
      expect(isHard({ hard: flag })).toBe(flag)
      expect(isOverdue({ overdue: flag })).toBe(flag)
    }
  )
})

describe('traitsOf', () => {
  test('lists none for a plain card', () => {
    expect(traitsOf(PLAIN)).toEqual([])
  })

  test.each([
    ['learning', { learning: true }],
    ['mature', { before_interval: 21 }],
    ['hard', { hard: true }],
    ['overdue', { overdue: true }]
  ])('lists only %s for a card with that one trait', (trait, facts) => {
    expect(traitsOf({ ...PLAIN, ...facts })).toEqual([trait])
  })

  test.each([
    ['learning', { learning: true }],
    ['mature', { before_interval: 21 }]
  ])('lists several traits of a %s card in order', (held, facts) => {
    const card = { ...PLAIN, ...facts, overdue: true, hard: true }

    expect(traitsOf(card)).toEqual([held, 'hard', 'overdue'])
  })
})
