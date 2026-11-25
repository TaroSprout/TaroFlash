import type { Payload } from './payload.ts'
import { STUDY_EVENTS } from './catalog/study.ts'

export const EVENTS = { ...STUDY_EVENTS }

export type EventType = keyof typeof EVENTS

export type PayloadOf<Type extends EventType> =
  (typeof EVENTS)[Type] extends Payload<infer Shape> ? Shape : never

type EventShape<Type extends EventType> = {
  id: string
  type: Type
  occurred_at: string
  payload: PayloadOf<Type>
}

export type EventIn<Types extends EventType> = { [Type in Types]: EventShape<Type> }[Types]

export type RewardEvent = EventIn<EventType>

export type EventOf<Type extends EventType> = Extract<RewardEvent, { type: Type }>

export function isEventType(type: string): type is EventType {
  return Object.hasOwn(EVENTS, type)
}

export function isEvent<Type extends EventType>(type: Type) {
  return (event: RewardEvent): event is EventOf<Type> => event.type === type
}
