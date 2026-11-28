import { gsap } from 'gsap'
import { onScopeDispose } from 'vue'

export function useMotionScope() {
  let context: gsap.Context | null = null

  onScopeDispose(() => context?.revert())

  function add<T>(build: () => T): T {
    context ??= gsap.context(() => {})

    return context.add(build)
  }

  return { add }
}
