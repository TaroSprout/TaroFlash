import { isPlainObject } from '@shared/guards.ts'
import {
  eventsOf,
  parseEvent,
  type Batch,
  type ParsedEvent,
  type RewardEvent
} from '@shared/rewards/events/index.ts'

export const MAX_EVENTS = 100

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function isParsed(parsed: ParsedEvent | null): parsed is ParsedEvent {
  return parsed !== null
}

function hasUuid({ id }: ParsedEvent): boolean {
  return UUID.test(id)
}

export function canonicalEvent(event: RewardEvent): RewardEvent {
  return { ...event, id: event.id.toLowerCase() }
}

function skippedOf({ id, event }: ParsedEvent): string[] {
  return event ? [] : [id]
}

export function parseBatch(body: unknown): Batch | null {
  if (!isPlainObject(body) || !Array.isArray(body.events)) return null
  if (body.events.length > MAX_EVENTS) return null

  const parsed: (ParsedEvent | null)[] = body.events.map(parseEvent)

  if (!parsed.every(isParsed) || !parsed.every(hasUuid)) return null

  return {
    events: parsed.flatMap(eventsOf).map(canonicalEvent),
    skipped: parsed.flatMap(skippedOf)
  }
}
