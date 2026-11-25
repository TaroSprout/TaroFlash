import { describe, expect, test } from 'vite-plus/test'
import { eventsOf, parseEvent } from '@shared/rewards/events/parse.ts'
import { AT, E1, E2, finished, incoming, rated } from '../fixtures.js'

describe('parseEvent', () => {
  test('returns the id and a typed event for a complete envelope', () => {
    const raw = rated(E1, 'c1')

    expect(parseEvent(raw)).toEqual({ id: E1, event: raw })
  })

  test.each([
    ['a non-object', 'x'],
    ['null', null],
    ['an array', []],
    ['a missing id', { type: 'card.rated', occurred_at: AT, payload: {} }],
    ['an empty id', { ...finished(''), id: '' }],
    ['a non-string type', { ...finished(E1), type: 3 }],
    ['an unparseable timestamp', { ...finished(E1), occurred_at: 'nope' }],
    ['a non-string timestamp', { ...finished(E1), occurred_at: 5 }],
    ['a non-object payload', { ...finished(E1), payload: 'x' }],
    ['an array payload', { ...finished(E1), payload: [] }]
  ])('returns null for %s', (_label, raw) => {
    expect(parseEvent(raw)).toBeNull()
  })

  test('returns the id with a null event for an unknown type', () => {
    expect(parseEvent(incoming(E1, 'bogus', {}))).toEqual({ id: E1, event: null })
  })

  test.each([
    ['a missing field', { card_id: 'c1', session_id: 's1', rating: 3 }],
    ['an empty string id', { card_id: '', session_id: 's1', rating: 3, difficulty: 5 }],
    [
      'a string where a number belongs',
      { card_id: 'c1', session_id: 's1', rating: '3', difficulty: 5 }
    ],
    ['a NaN number', { card_id: 'c1', session_id: 's1', rating: 3, difficulty: NaN }],
    ['a number where a string belongs', { card_id: 1, session_id: 's1', rating: 3, difficulty: 5 }]
  ])('returns a null event for an incomplete payload with %s', (_label, payload) => {
    expect(parseEvent(incoming(E1, 'card.rated', payload))).toEqual({ id: E1, event: null })
  })

  test.each([
    ['a card_id', { card_id: 'c:1', session_id: 's1', rating: 3, difficulty: 5 }],
    ['a session_id', { card_id: 'c1', session_id: 's:1', rating: 3, difficulty: 5 }]
  ])('returns a null event when %s contains the key separator', (_label, payload) => {
    expect(parseEvent(incoming(E1, 'card.rated', payload))).toEqual({ id: E1, event: null })
  })

  test('returns a null event when a finished session_id contains the key separator', () => {
    expect(parseEvent(finished(E1, 's:1'))).toEqual({ id: E1, event: null })
  })

  test('still parses ids without the key separator', () => {
    const raw = rated(E1, 'card-1', 'session_1')

    expect(parseEvent(raw)).toEqual({ id: E1, event: raw })
  })

  test('strips payload fields that are not registered', () => {
    const raw = incoming(E1, 'session.finished', { session_id: 's1', extra: 'x', rating: 3 })

    expect(parseEvent(raw).event.payload).toEqual({ session_id: 's1' })
  })

  test('strips envelope fields that are not registered', () => {
    const raw = { ...finished(E1), buckets: ['session:elsewhere'] }

    expect(parseEvent(raw).event).toEqual(finished(E1))
  })
})

describe('eventsOf', () => {
  test('wraps a parsed event', () => {
    const parsed = parseEvent(finished(E1))

    expect(eventsOf(parsed)).toEqual([parsed.event])
  })

  test('is empty for a skipped or missing parse', () => {
    expect(eventsOf({ id: E2, event: null })).toEqual([])
    expect(eventsOf(null)).toEqual([])
  })
})
