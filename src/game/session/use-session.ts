import { shallowRef } from 'vue'
import { openSession, step, type SessionEffect, type SessionInput } from './machine'
import type { Round } from './round'

export function useSession(round: Round, runEffect: (effect: SessionEffect) => void) {
  const opened = openSession(round)
  const session = shallowRef(opened)

  function send(input: SessionInput) {
    const next = step(session.value, input)
    session.value = next.session

    for (const effect of next.effects) runEffect(effect)
  }

  return { session, send }
}
