import { describe, test, expect, vi } from 'vite-plus/test'

vi.mock('@/api/rewards/db', () => ({
  fetchPaperclipBalance: vi.fn(),
  awardPaperclips: vi.fn()
}))

import * as rewardsApi from '@/api/rewards'

describe('@/api/rewards barrel', () => {
  test.each(['usePaperclipBalanceQuery', 'useAwardPaperclipsMutation'])('exports %s', (name) => {
    expect(rewardsApi[name]).toBeTypeOf('function')
  })

  test.each(['fetchPaperclipBalance', 'awardPaperclips'])(
    'does not export the raw db call %s',
    (name) => {
      expect(rewardsApi).not.toHaveProperty(name)
    }
  )
})
