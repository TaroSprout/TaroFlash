import { describe, expect, test } from 'vite-plus/test'
import { KEY_SEPARATOR, isRewardKey, key } from '@shared/rewards/keys/reward-keys.ts'

describe('KEY_SEPARATOR', () => {
  test('is a colon', () => {
    expect(KEY_SEPARATOR).toBe(':')
  })
})

describe('key', () => {
  test('separates every segment with KEY_SEPARATOR', () => {
    const built = key('cardPass', { session: 's', card: 'c' })

    expect(built.split(KEY_SEPARATOR)).toEqual(['session', 's', 'card', 'c'])
  })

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
