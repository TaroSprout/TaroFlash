import { assertEquals } from '@std/assert'
import { toRewardEvent } from './payload.ts'

const ID = '11111111-1111-4111-8111-111111111111'
const AT = '2026-01-01T00:00:00Z'

function incoming(type: string, payload: Record<string, unknown>) {
  return { id: ID, type, occurred_at: AT, payload }
}

const RATED = { card_id: 'c1', session_id: 's1', rating: 3, difficulty: 5 }

Deno.test('toRewardEvent returns a complete card.rated event unchanged', () => {
  assertEquals<unknown>(toRewardEvent(incoming('card.rated', RATED)), {
    id: ID,
    type: 'card.rated',
    occurred_at: AT,
    payload: RATED
  })
})

Deno.test('toRewardEvent returns a complete session.finished event', () => {
  assertEquals<unknown>(toRewardEvent(incoming('session.finished', { session_id: 's1' })), {
    id: ID,
    type: 'session.finished',
    occurred_at: AT,
    payload: { session_id: 's1' }
  })
})

Deno.test('toRewardEvent skips an unknown type', () => {
  assertEquals(toRewardEvent(incoming('card.deleted', RATED)), null)
  assertEquals(toRewardEvent(incoming('toString', RATED)), null)
})

Deno.test('toRewardEvent skips a payload missing a field', () => {
  const { difficulty: _difficulty, ...withoutDifficulty } = RATED

  assertEquals(toRewardEvent(incoming('card.rated', withoutDifficulty)), null)
  assertEquals(toRewardEvent(incoming('session.finished', {})), null)
})

Deno.test('toRewardEvent skips a field of the wrong kind or an empty string', () => {
  assertEquals(toRewardEvent(incoming('card.rated', { ...RATED, rating: '3' })), null)
  assertEquals(toRewardEvent(incoming('card.rated', { ...RATED, difficulty: NaN })), null)
  assertEquals(toRewardEvent(incoming('card.rated', { ...RATED, difficulty: Infinity })), null)
  assertEquals(toRewardEvent(incoming('card.rated', { ...RATED, card_id: 5 })), null)
  assertEquals(toRewardEvent(incoming('session.finished', { session_id: '' })), null)
})
