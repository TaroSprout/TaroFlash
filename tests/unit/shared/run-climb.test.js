import { describe, test, expect } from 'vite-plus/test'
import { isBossStage, stageFactor } from '@shared/run-climb'

describe('isBossStage', () => {
  test('marks every third stage as a boss', () => {
    const stages = [1, 2, 3, 4, 5, 6].filter(isBossStage)

    expect(stages).toEqual([3, 6])
  })
})

describe('stageFactor', () => {
  test.each([
    [1, 0.72],
    [2, 0.8064],
    [3, 0.9504],
    [4, 0.9504],
    [5, 1.064448],
    [6, 1.254528],
    [7, 1.254528],
    [8, 1.40507136],
    [9, 1.65597696]
  ])('at stage %i asks for %s times the expected score', (stage, factor) => {
    expect(stageFactor(stage)).toBeCloseTo(factor, 12)
  })

  test.each([4, 7, 10, 19])('opens the group at stage %i level with the boss before', (stage) => {
    expect(stageFactor(stage)).toBeCloseTo(stageFactor(stage - 1), 12)
  })

  test.each([1, 4, 10, 19])('rises every round within the group from stage %i', (stage) => {
    const opener = stageFactor(stage)
    const middle = stageFactor(stage + 1)
    const boss = stageFactor(stage + 2)

    expect(middle).toBeGreaterThan(opener)
    expect(boss).toBeGreaterThan(middle)
  })
})
