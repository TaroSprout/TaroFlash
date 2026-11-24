import {
  isEvent,
  type EventOf,
  type EventType,
  type RewardEvent
} from '@shared/rewards/internal/registry/events.ts'

export function firstPer<Type extends EventType>(
  chronological: readonly RewardEvent[],
  type: Type,
  keyOf: (event: EventOf<Type>) => string,
  where: (event: EventOf<Type>) => boolean
): EventOf<Type>[] {
  const firsts = new Map<string, EventOf<Type>>()
  const isType = isEvent(type)

  for (const event of chronological.filter(isType)) {
    const key = keyOf(event)

    if (firsts.has(key) || !where(event)) continue

    firsts.set(key, event)
  }

  return [...firsts.values()]
}
