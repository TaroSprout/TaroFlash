import { assertEquals } from '@std/assert'
import { MAX_EVENTS, parseBatch } from './request.ts'

const ID_A = '11111111-1111-4111-8111-111111111111'
const ID_B = '22222222-2222-4222-8222-222222222222'

function event(id: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    type: 'session.finished',
    occurred_at: '2026-01-01T00:00:00Z',
    payload: { session_id: 's1' },
    ...extra
  }
}

function distinctEvents(count: number) {
  return Array.from({ length: count }, (_, i) =>
    event(`00000000-0000-4000-8000-${String(i).padStart(12, '0')}`)
  )
}

Deno.test('parseBatch returns the events of a valid envelope in sent order', () => {
  const sent = [event(ID_B), event(ID_A)]

  assertEquals(parseBatch({ events: sent }), sent)
})

Deno.test('parseBatch rejects a body that is not an object with an events array', () => {
  assertEquals(parseBatch(null), null)
  assertEquals(parseBatch('events'), null)
  assertEquals(parseBatch([event(ID_A)]), null)
  assertEquals(parseBatch({}), null)
  assertEquals(parseBatch({ events: 'nope' }), null)
})

Deno.test('parseBatch rejects an envelope holding a malformed event', () => {
  assertEquals(parseBatch({ events: [event('not-a-uuid')] }), null)
  assertEquals(parseBatch({ events: [event(ID_A, { type: 7 })] }), null)
  assertEquals(parseBatch({ events: [event(ID_A, { occurred_at: 'yesterday' })] }), null)
  assertEquals(parseBatch({ events: [event(ID_A, { occurred_at: 5 })] }), null)
  assertEquals(parseBatch({ events: [event(ID_A, { payload: [] })] }), null)
  assertEquals(parseBatch({ events: [event(ID_A, { payload: null })] }), null)
  assertEquals(parseBatch({ events: [event(ID_A), 'x'] }), null)
})

Deno.test('parseBatch accepts exactly the cap and rejects one over it', () => {
  assertEquals(parseBatch({ events: distinctEvents(MAX_EVENTS) })?.length, MAX_EVENTS)
  assertEquals(parseBatch({ events: distinctEvents(MAX_EVENTS + 1) }), null)
})

Deno.test('parseBatch merges a repeated id, keeping the first occurrence', () => {
  const first = event(ID_A, { payload: { session_id: 'first' } })
  const second = event(ID_A, { payload: { session_id: 'second' } })

  assertEquals(parseBatch({ events: [first, event(ID_B), second] }), [first, event(ID_B)])
})

Deno.test('parseBatch checks the cap before merging duplicates', () => {
  const duplicated = Array.from({ length: MAX_EVENTS + 1 }, () => event(ID_A))

  assertEquals(parseBatch({ events: duplicated }), null)
})
