import { parseEvent } from '@shared/rewards/events/parse.ts'

export const E1 = '11111111-1111-4111-8111-111111111111'
export const E2 = '22222222-2222-4222-8222-222222222222'
export const E3 = '33333333-3333-4333-8333-333333333333'
export const E4 = '44444444-4444-4444-8444-444444444444'
export const E5 = '55555555-5555-4555-8555-555555555555'
export const E6 = '66666666-6666-4666-8666-666666666666'
export const AT = '2026-01-01T00:00:00Z'

export function incoming(id, type, payload) {
  return { id, type, occurred_at: AT, payload }
}

export function rated(id, card, session = 's1', rating = 3, difficulty = 5) {
  return incoming(id, 'card.rated', {
    card_id: card,
    session_id: session,
    rating,
    difficulty
  })
}

export function finished(id, session = 's1') {
  return incoming(id, 'session.finished', { session_id: session })
}

export function passedRow(eventId, card = 'c1', session = 's1') {
  return {
    event_id: eventId,
    rule_key: 'study.card_passed',
    occasion: `session:${session}:card:${card}`,
    amount: 200
  }
}

export function landedRow(eventId, card = 'c1', session = 's1', before = 0) {
  return { ...passedRow(eventId, card, session), before }
}

export function ev(raw) {
  return parseEvent(raw).event
}
