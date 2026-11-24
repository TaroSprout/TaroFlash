import { assertEquals } from '@std/assert'
import { evaluate, id, key } from '@shared/rewards'

Deno.test('@shared/rewards resolves and evaluates a first pass', () => {
  const sessionId = id('session', 's1')
  const cardId = id('card', 'c1')
  const event = {
    id: 'e1',
    type: 'card.rated' as const,
    occurred_at: '2026-01-01T00:00:00Z',
    payload: { card_id: cardId, session_id: sessionId, rating: 3, difficulty: 5 }
  }

  assertEquals(evaluate(event, {}, []), [
    {
      rule_key: 'study.card_passed',
      occasion: key('cardPass', { session: sessionId, card: cardId }),
      amount: 200
    }
  ])
})
