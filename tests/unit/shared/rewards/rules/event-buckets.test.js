import { describe, expect, test } from 'vite-plus/test'
import { bucketOf } from '@shared/rewards'

describe('bucketOf', () => {
  test('places a rated card in its session bucket', () => {
    expect(bucketOf('card.rated', { session_id: 's1' })).toBe('session:s1')
  })

  test('places a finished session in its session bucket', () => {
    expect(bucketOf('session.finished', { session_id: 's2' })).toBe('session:s2')
  })
})
