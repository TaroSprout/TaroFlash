import { isFiniteNumber, isNonEmptyString, isPlainObject, isString } from '@shared/guards.ts'
import { KEY_SEPARATOR } from '@shared/rewards/keys/index.ts'
import type { FieldKind } from './payload.ts'
import {
  EVENTS,
  isEventType,
  type EventIn,
  type EventType,
  type PayloadOf,
  type RewardEvent
} from './registry.ts'

type Envelope = {
  id: string
  type: string
  occurred_at: string
  payload: Record<string, unknown>
}

type TypedEnvelope<Type extends EventType> = Envelope & { type: Type }

export type ParsedEvent = { id: string; event: RewardEvent | null }

export type Batch = {
  events: RewardEvent[]
  skipped: string[]
}

function isTimestamp(value: unknown): value is string {
  if (typeof value !== 'string') return false

  const time = Date.parse(value)

  return isFiniteNumber(time)
}

function isIdValue(value: unknown): value is string {
  return isNonEmptyString(value) && !value.includes(KEY_SEPARATOR)
}

const KIND_GUARDS: Readonly<Record<FieldKind, (value: unknown) => boolean>> = {
  id: isIdValue,
  number: isFiniteNumber,
  string: isNonEmptyString
}

function isEnvelope(value: unknown): value is Envelope {
  if (!isPlainObject(value)) return false

  const { id, type, occurred_at, payload } = value

  return (
    isNonEmptyString(id) && isString(type) && isTimestamp(occurred_at) && isPlainObject(payload)
  )
}

function fieldsOf(type: EventType): [string, FieldKind][] {
  const fields: Readonly<Record<string, FieldKind>> = EVENTS[type].fields

  return Object.entries(fields)
}

function pickFields(type: EventType, payload: Record<string, unknown>): Record<string, unknown> {
  const fields = fieldsOf(type)
  const picked = fields.map(([field]): [string, unknown] => [field, payload[field]])

  return Object.fromEntries(picked)
}

function isPayloadOf<Type extends EventType>(
  type: Type,
  payload: Record<string, unknown>
): payload is Record<string, unknown> & PayloadOf<Type> {
  const fields = fieldsOf(type)

  return fields.every(([field, kind]) => KIND_GUARDS[kind](payload[field]))
}

function fromEnvelope<Type extends EventType>(envelope: TypedEnvelope<Type>): EventIn<Type> | null {
  const { id, type, occurred_at } = envelope
  const payload = pickFields(type, envelope.payload)

  if (!isPayloadOf(type, payload)) return null

  return { id, type, occurred_at, payload }
}

function isTyped(envelope: Envelope): envelope is TypedEnvelope<EventType> {
  return isEventType(envelope.type)
}

export function parseEvent(raw: unknown): ParsedEvent | null {
  if (!isEnvelope(raw)) return null

  const event = isTyped(raw) ? fromEnvelope(raw) : null

  return { id: raw.id, event }
}

export function eventsOf(parsed: ParsedEvent | null): RewardEvent[] {
  return parsed?.event ? [parsed.event] : []
}
