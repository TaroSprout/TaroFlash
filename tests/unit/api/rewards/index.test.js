import { describe, test, expect, vi } from 'vite-plus/test'

vi.mock('@/api/rewards/db', () => ({
  fetchPaperclipBalance: vi.fn(),
  parseBalance: vi.fn()
}))

import * as rewardsApi from '@/api/rewards'

describe('@/api/rewards barrel', () => {
  test.each(['usePaperclipBalanceQuery', 'parseBalance'])('exports %s', (name) => {
    expect(rewardsApi[name]).toBeTypeOf('function')
  })

  test.each(['fetchPaperclipBalance'])('does not export the raw db call %s', (name) => {
    expect(rewardsApi).not.toHaveProperty(name)
  })
})
