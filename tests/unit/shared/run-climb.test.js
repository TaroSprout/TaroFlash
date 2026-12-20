import { describe, test, expect } from 'vite-plus/test'
import { isBossStage } from '@shared/run-climb'

describe('isBossStage', () => {
  test('marks every third stage as a boss', () => {
    const stages = [1, 2, 3, 4, 5, 6].filter(isBossStage)

    expect(stages).toEqual([3, 6])
  })
})
