import { describe, expect, test } from 'vite-plus/test'
import { isRewardKey, key } from '@shared/rewards'
import { EVENTS } from '@shared/rewards/internal/registry/events.ts'

describe('EVENTS runtime field specs', () => {
  test('card.rated declares its ids as strings and its scores as numbers', () => {
    expect(EVENTS['card.rated'].fields).toEqual({
      card_id: 'string',
      session_id: 'string',
      rating: 'number',
      difficulty: 'number'
    })
  })

  test('session.finished declares only its session id', () => {
    expect(EVENTS['session.finished'].fields).toEqual({ session_id: 'string' })
  })
})

describe('isRewardKey', () => {
  test('accepts the session and card-pass shapes only', () => {
    expect(isRewardKey('session:s1')).toBe(true)
    expect(isRewardKey('session:s1:card:c1')).toBe(true)
    expect(isRewardKey('s1')).toBe(false)
    expect(isRewardKey('session:')).toBe(false)
    expect(isRewardKey('session:s1:card')).toBe(false)
    expect(isRewardKey('card:c1')).toBe(false)
  })

  test('accepts the keys that key() builds', () => {
    expect(isRewardKey(key('session', { session: 's1' }))).toBe(true)
    expect(isRewardKey(key('cardPass', { session: 's1', card: 'c1' }))).toBe(true)
  })
})
