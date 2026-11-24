export const MAX_EVENTS = 100

export type IncomingEvent = {
  id: string
  type: string
  occurred_at: string
  payload: Record<string, unknown>
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isTimestamp(value: unknown): value is string {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value))
}

function isIncomingEvent(value: unknown): value is IncomingEvent {
  if (!isRecord(value)) return false

  const { id, type, occurred_at, payload } = value

  return (
    typeof id === 'string' &&
    UUID.test(id) &&
    typeof type === 'string' &&
    isTimestamp(occurred_at) &&
    isRecord(payload)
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
  if (!isRecord(body) || !Array.isArray(body.events)) return null

  const { events } = body

  if (events.length > MAX_EVENTS || !events.every(isIncomingEvent)) return null

  return firstById(events)
}
