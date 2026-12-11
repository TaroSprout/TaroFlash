import { readonly, shallowRef } from 'vue'
import type { gsap } from 'gsap'
import { emitSfx } from '@/sfx/bus'
import { burstTarget } from '@/utils/animations/score-target'
import { settled } from '@/utils/motion/interrupt'
import type { ScoreShown } from '../machine/screen-effects'

type CelebrationTargets = {
  mark: () => HTMLElement | undefined
  track: () => HTMLElement | undefined
}

export function useTargetCelebration(targets: CelebrationTargets, targetOf: () => number) {
  const burst = shallowRef<gsap.core.Animation | null>(null)
  const reach = shallowRef<(() => void) | null>(null)
  const sparks = shallowRef(0)

  function celebrateOnReach(counted: Promise<void>, live: () => boolean): Promise<void> {
    const reaching = new Promise<void>((resolve) => (reach.value = resolve))
    const first = Promise.race([reaching, counted])

    return first.then(() => celebrate(live))
  }

  function celebrate(live: () => boolean): Promise<void> {
    reach.value = null

    if (!live()) return Promise.resolve()

    emitSfx('session.target-reached')
    sparks.value++

    const mark = targets.mark()

    if (!mark) return Promise.resolve()

    const bar = targets.track()
    const animation = burstTarget(mark, bar)

    burst.value = animation

    return settled(animation)
  }

  function chime() {
    emitSfx('session.target-reached')
  }

  function onShift(counting: ScoreShown) {
    const resolve = reach.value

    if (!resolve || !isReached(counting)) return

    reach.value = null
    resolve()
  }

  function isReached({ points, fortune }: ScoreShown): boolean {
    const target = targetOf()

    return target > 0 && points * fortune >= target
  }

  function halt() {
    const bursting = burst.value

    burst.value = null
    reach.value = null
    if (bursting) bursting.progress(1)
  }

  return { sparks: readonly(sparks), celebrateOnReach, chime, onShift, isReached, halt }
}
