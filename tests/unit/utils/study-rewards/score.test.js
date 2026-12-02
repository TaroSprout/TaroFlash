import { describe, test, expect } from 'vite-plus/test'
import { BASE_FORTUNE, CLIPS_PER_PASS, forgetChance, passWeight } from '@/utils/study-rewards/score'

describe('score constants', () => {
  test('a pass is worth a fifth of a clip at full weight', () => {
    expect(CLIPS_PER_PASS).toBe(0.2)
  })

  test('fortune starts at one', () => {
    expect(BASE_FORTUNE).toBe(1)
  })
})

describe('forgetChance', () => {
  test.each([
    ['unknown recall', undefined, 1],
    ['certain recall', 1, 0],
    ['no recall', 0, 1],
    ['partial recall', 0.75, 0.25],
    ['non-finite recall', Number.NaN, 1]
  ])('%s', (_, recall, expected) => {
    expect(forgetChance(recall)).toBeCloseTo(expected)
  })
})

describe('passWeight', () => {
  test.each([
    ['a new card, recall unknown', undefined, 0.9, 1],
    ['an early review, recall high', 0.98, 0.9, 0.2],
    ['an on-time review, recall at target', 0.9, 0.9, 1],
    ['an overdue review, recall below target', 0.6, 0.9, 1],
    ['a card just seen, recall certain', 1, 0.9, 0],
    ['a stricter target scales the same recall up', 0.98, 0.97, 2 / 3],
    ['a looser target scales the same recall down', 0.85, 0.7, 0.5],
    ['non-finite recall', Number.NaN, 0.9, 1],
    ['a target of one leaves no room to forget', 0.95, 1, 1],
    ['a target above one', 0.95, 1.2, 1]
  ])('%s', (_, recall, target, expected) => {
    expect(passWeight(recall, target)).toBeCloseTo(expected)
  })
})
