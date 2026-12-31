import { test, expect } from 'vite-plus/test'
import { findCrossing } from '@/utils/find-crossing'

test.each([
  ['the crossing inside the range', -10, 10, 3],
  ['the near end when it has already crossed', 5, 10, 5],
  ['the far end when it never crosses', -10, 2, 2]
])('finds %s', (_, from, to, crossing) => {
  const found = findCrossing((value) => (value - 3) ** 3, { from, to })

  expect(found).toBeCloseTo(crossing, 9)
})
