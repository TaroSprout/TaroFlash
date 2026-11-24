import { EVENTS, type EventType, type PayloadOf, type RewardEvent } from '@shared/rewards'
import type { IncomingEvent } from './request.ts'

type FieldKind = 'string' | 'number'

type PayloadFields = { [Type in EventType]: Record<keyof PayloadOf<Type>, FieldKind> }

const PAYLOAD_FIELDS: PayloadFields = {
  'card.rated': { card_id: 'string', session_id: 'string', rating: 'number', difficulty: 'number' },
  'session.finished': { session_id: 'string' }
}

function isEventType(type: string): type is EventType {
  return Object.hasOwn(EVENTS, type)
}

function hasField(payload: Record<string, unknown>, field: string, kind: FieldKind): boolean {
  const value = payload[field]

  if (kind === 'number') return typeof value === 'number' && Number.isFinite(value)

  return typeof value === 'string' && value.length > 0
}

export function toRewardEvent(incoming: IncomingEvent): RewardEvent | null {
  if (!isEventType(incoming.type)) return null

  const fields = Object.entries(PAYLOAD_FIELDS[incoming.type])
  const complete = fields.every(([field, kind]) => hasField(incoming.payload, field, kind))

  if (!complete) return null

  const { id, type, occurred_at, payload } = incoming

  return { id, type, occurred_at, payload } as RewardEvent
}
