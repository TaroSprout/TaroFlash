import { describe, expect, test } from 'vite-plus/test'
import { canonicalEvent, MAX_EVENTS, parseBatch } from '@shared/rewards/contract/request.ts'
import { E1, E2, E3, finished, incoming, rated } from '../fixtures.js'

function many(count) {
  return Array.from({ length: count }, (_, i) =>
    finished(`00000000-0000-4000-8000-${String(i).padStart(12, '0')}`)
  )
}

describe('parseBatch', () => {
  test('parses events in sent order with nothing skipped', () => {
    const batch = parseBatch({ events: [rated(E2, 'c1'), finished(E1)] })

    expect(batch.events.map(({ id }) => id)).toEqual([E2, E1])
    expect(batch.skipped).toEqual([])
  })

  test('accepts an empty batch', () => {
    expect(parseBatch({ events: [] })).toEqual({ events: [], skipped: [] })
  })

  test.each([
    ['a non-object body', 'x'],
    ['null', null],
    ['an array body', []],
    ['a body with no events', {}],
    ['a non-array events field', { events: 'x' }]
  ])('returns null for %s', (_label, body) => {
    expect(parseBatch(body)).toBeNull()
  })

  test('returns null when any event is a malformed envelope', () => {
    expect(parseBatch({ events: [finished(E1), 'x'] })).toBeNull()
    expect(parseBatch({ events: [finished(E1), { id: E2 }] })).toBeNull()
  })

  test('accepts exactly MAX_EVENTS events and rejects one more', () => {
    expect(parseBatch({ events: many(MAX_EVENTS) }).events).toHaveLength(MAX_EVENTS)
    expect(parseBatch({ events: many(MAX_EVENTS + 1) })).toBeNull()
  })

  test('returns null for a non-UUID id', () => {
    expect(parseBatch({ events: [finished('not-a-uuid')] })).toBeNull()
  })

  test('returns null for a non-UUID id even on an unknown type', () => {
    expect(parseBatch({ events: [incoming('not-a-uuid', 'bogus', {})] })).toBeNull()
  })

  test('skips an unknown type, keeping its id', () => {
    const batch = parseBatch({ events: [incoming(E1, 'bogus', {}), finished(E2)] })

    expect(batch.events.map(({ id }) => id)).toEqual([E2])
    expect(batch.skipped).toEqual([E1])
  })

  test('skips an incomplete payload, keeping its id', () => {
    const incomplete = incoming(E3, 'card.rated', { card_id: 'c1', session_id: 's1' })
    const batch = parseBatch({ events: [incomplete] })

    expect(batch).toEqual({ events: [], skipped: [E3] })
  })

  test('returns accepted event ids lowercased', () => {
    const batch = parseBatch({
      events: [finished(E1.toUpperCase()), rated(E2.toUpperCase(), 'c1')]
    })

    expect(batch.events.map(({ id }) => id)).toEqual([E1, E2])
  })

  test('keeps the original case of a skipped id', () => {
    const batch = parseBatch({ events: [incoming(E3.toUpperCase(), 'bogus', {})] })

    expect(batch.skipped).toEqual([E3.toUpperCase()])
  })
})

describe('canonicalEvent', () => {
  test('lowercases the id and leaves the rest of the event', () => {
    const event = { ...rated(E1, 'c1'), id: E1.toUpperCase() }

    expect(canonicalEvent(event)).toEqual({ ...event, id: E1 })
  })

  test('does not mutate the event it was given', () => {
    const event = { ...rated(E1, 'c1'), id: E1.toUpperCase() }

    canonicalEvent(event)

    expect(event.id).toBe(E1.toUpperCase())
  })
})
