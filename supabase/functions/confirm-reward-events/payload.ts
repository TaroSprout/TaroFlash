import { EVENTS, type EventType, type FieldKind, type RewardEvent } from '@shared/rewards'
import { isFiniteNumber } from '@shared/guards.ts'
import type { IncomingEvent } from './request.ts'

function isEventType(type: string): type is EventType {
  return Object.hasOwn(EVENTS, type)
}

function hasField(payload: Record<string, unknown>, field: string, kind: FieldKind): boolean {
  const value = payload[field]

  if (kind === 'number') return isFiniteNumber(value)

  return typeof value === 'string' && value.length > 0
}

export function toRewardEvent(incoming: IncomingEvent): RewardEvent | null {
  if (!isEventType(incoming.type)) return null

  const fields: Readonly<Record<string, FieldKind>> = EVENTS[incoming.type].fields
  const complete = Object.entries(fields).every(([field, kind]) =>
    hasField(incoming.payload, field, kind)
  )

  if (!complete) return null

  const { id, type, occurred_at, payload } = incoming

  return { id, type, occurred_at, payload } as RewardEvent
}
