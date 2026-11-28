import { gsap } from 'gsap'
import { onScopeDispose } from 'vue'
import { settled } from '@/utils/motion/interrupt'

export function useMotionScope() {
  const live = new Set<gsap.Context>()

  onScopeDispose(revertLive)

  function add<T extends gsap.core.Animation>(build: () => T): T {
    const context = gsap.context(() => {})
    const animation = context.add(build)

    live.add(context)
    void settled(animation).then(() => live.delete(context))

    return animation
  }

  function revertLive() {
    for (const context of live) context.revert()

    live.clear()
  }

  return { add }
}
