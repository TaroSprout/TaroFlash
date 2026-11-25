import { describe, expect, test } from 'vite-plus/test'
import { EVENTS, isEvent, isEventType } from '@shared/rewards/events/registry.ts'
import { E1, E2, ev, finished, rated } from '../fixtures.js'

describe('EVENTS', () => {
  test('lists the study event types', () => {
    expect(Object.keys(EVENTS).sort()).toEqual(['card.rated', 'session.finished'])
  })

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

describe('isEventType', () => {
  test('accepts registered types only', () => {
    expect(isEventType('card.rated')).toBe(true)
    expect(isEventType('session.finished')).toBe(true)
    expect(isEventType('bogus')).toBe(false)
    expect(isEventType('toString')).toBe(false)
  })
})

describe('isEvent', () => {
  test('narrows by event type', () => {
    const isRated = isEvent('card.rated')

    expect(isRated(ev(rated(E1, 'c1')))).toBe(true)
    expect(isRated(ev(finished(E2)))).toBe(false)
  })
})
