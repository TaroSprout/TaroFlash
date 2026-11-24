import type { Payload } from '@shared/rewards/internal/events/payload.ts'
import { STUDY_EVENTS } from '@shared/rewards/internal/events/study.ts'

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

export type RewardEvent = { [Type in EventType]: EventShape<Type> }[EventType]

export type EventOf<Type extends EventType> = Extract<RewardEvent, { type: Type }>

export function isEvent<Type extends EventType>(type: Type) {
  return (event: RewardEvent): event is EventOf<Type> => event.type === type
}
