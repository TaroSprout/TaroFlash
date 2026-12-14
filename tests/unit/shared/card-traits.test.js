import { describe, test, expect } from 'vite-plus/test'
import {
  isHard,
  isLearning,
  isMature,
  isOverdue,
  LEARNING_DAYS,
  MATURE_DAYS,
  traitsOf
} from '@shared/card-traits'

const PLAIN = { before_interval: 14, overdue: false, hard: false }

describe('card traits', () => {
  test('learning ends at 14 days and mature starts at 21', () => {
    expect([LEARNING_DAYS, MATURE_DAYS]).toEqual([14, 21])
  })

  test.each([
    [0, true],
    [13, true],
    [14, false],
    [90, false]
  ])('a card held %i days is learning: %s', (before_interval, learning) => {
    expect(isLearning({ before_interval })).toBe(learning)
  })

  test.each([
    [0, false],
    [20, false],
    [21, true],
    [90, true]
  ])('a card held %i days is mature: %s', (before_interval, mature) => {
    expect(isMature({ before_interval })).toBe(mature)
  })

  test.each([true, false])('reads the dealt hard and overdue flags when they are %s', (flag) => {
    expect(isHard({ hard: flag })).toBe(flag)
    expect(isOverdue({ overdue: flag })).toBe(flag)
  })
})

describe('traitsOf', () => {
  test('lists none for a plain card', () => {
    expect(traitsOf(PLAIN)).toEqual([])
  })

  test.each([
    ['learning', { before_interval: 13 }],
    ['mature', { before_interval: 21 }],
    ['hard', { hard: true }],
    ['overdue', { overdue: true }]
  ])('lists only %s for a card with that one trait', (trait, facts) => {
    expect(traitsOf({ ...PLAIN, ...facts })).toEqual([trait])
  })

  test.each([
    [0, 'learning'],
    [21, 'mature']
  ])('lists several traits of a card held %i days in order', (before_interval, held) => {
    const card = { before_interval, overdue: true, hard: true }

    expect(traitsOf(card)).toEqual([held, 'hard', 'overdue'])
  })
})
