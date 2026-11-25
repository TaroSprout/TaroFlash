import { describe, expect, test } from 'vite-plus/test'
import { wholePaperclips } from '@shared/rewards/payouts/currency.ts'

describe('wholePaperclips', () => {
  test.each([
    [0.99, 0],
    [1, 1000],
    [1.9, 1000],
    [2.5, 2000]
  ])('rounds %s down to %s thousandths', (clips, expected) => {
    expect(wholePaperclips(clips)).toBe(expected)
  })
})
