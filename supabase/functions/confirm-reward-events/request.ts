import { isFiniteNumber, isPlainObject } from '@shared/guards.ts'

export const MAX_EVENTS = 100

export type IncomingEvent = {
  id: string
  type: string
  occurred_at: string
  payload: Record<string, unknown>
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function isTimestamp(value: unknown): value is string {
  return typeof value === 'string' && isFiniteNumber(Date.parse(value))
}

function isIncomingEvent(value: unknown): value is IncomingEvent {
  if (!isPlainObject(value)) return false

  const { id, type, occurred_at, payload } = value

  return (
    typeof id === 'string' &&
    UUID.test(id) &&
    typeof type === 'string' &&
    isTimestamp(occurred_at) &&
    isPlainObject(payload)
  )
}

function firstById(events: readonly IncomingEvent[]): IncomingEvent[] {
  const byId = new Map<string, IncomingEvent>()

  for (const event of events) {
    if (!byId.has(event.id)) byId.set(event.id, event)
  }

  return [...byId.values()]
}

export function parseBatch(body: unknown): IncomingEvent[] | null {
  if (!isPlainObject(body) || !Array.isArray(body.events)) return null

  const { events } = body

  if (events.length > MAX_EVENTS || !events.every(isIncomingEvent)) return null

  return firstById(events)
}
