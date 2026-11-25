import { describe, expect, test } from 'vite-plus/test'
import { id } from '@shared/rewards/keys/ids.ts'

describe('id', () => {
  test('returns the raw string unchanged for either kind', () => {
    expect(id('session', 's1')).toBe('s1')
    expect(id('card', 'c1')).toBe('c1')
  })
})
