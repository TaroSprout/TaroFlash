import { computed, shallowRef } from 'vue'
import type { SessionEffect } from './machine'
import { openLiveRun, stepRun, type RoundDeal, type Run, type RunInput } from './run'

export function useRun(run: Run, deal: RoundDeal, runEffect: (effect: SessionEffect) => void) {
  const opened = openLiveRun(run, deal)
  const live = shallowRef(opened)
  const session = computed(() => live.value.session)

  function send(input: RunInput) {
    const next = stepRun(live.value, input)
    live.value = next.live

    for (const effect of next.effects) runEffect(effect)
  }

  return { live, session, send }
}
