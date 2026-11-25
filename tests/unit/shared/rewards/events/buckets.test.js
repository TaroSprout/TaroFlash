import { describe, expect, test } from 'vite-plus/test'
import { eventsIn } from '@shared/rewards/events/buckets.ts'
import { E1, ev, rated } from '../fixtures.js'

describe('eventsIn', () => {
  test('returns the events held under a bucket', () => {
    const event = ev(rated(E1, 'c1'))

    expect(eventsIn({ eventsByBucket: { 'session:s1': [event] } }, 'session:s1')).toEqual([event])
  })

  test('returns an empty list for a bucket with no events', () => {
    expect(eventsIn({ eventsByBucket: {} }, 'session:s1')).toEqual([])
  })
})
