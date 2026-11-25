import { describe, expect, test } from 'vite-plus/test'
import { isRewardKey, key } from '@shared/rewards/keys/reward-keys.ts'

describe('key', () => {
  test('joins a session key', () => {
    expect(key('session', { session: 'abc' })).toBe('session:abc')
  })

  test('joins a cardPass key in shape order', () => {
    expect(key('cardPass', { session: 's', card: 'c' })).toBe('session:s:card:c')
  })
})

describe('isRewardKey', () => {
  test('accepts the session and card-pass shapes', () => {
    expect(isRewardKey('session:s1')).toBe(true)
    expect(isRewardKey('session:s1:card:c1')).toBe(true)
  })

  test.each(['s1', 'session:', 'session:s1:card', 'card:c1', 'session:s1:card:c1:x', ''])(
    'rejects %j',
    (value) => {
      expect(isRewardKey(value)).toBe(false)
    }
  )

  test('accepts what key builds', () => {
    expect(isRewardKey(key('session', { session: 's1' }))).toBe(true)
    expect(isRewardKey(key('cardPass', { session: 's1', card: 'c1' }))).toBe(true)
  })
})
