import { onScopeDispose, readonly, ref } from 'vue'
import { bottomChromeCover } from '@/platform/safe-area'

// Starts false so a fixed-bottom element pads itself on first paint and errs toward
// extra room, rather than sitting clipped until the first measurement lands.
const is_covered = ref(false)
let consumers = 0
let stop: (() => void) | undefined

/**
 * Whether docked browser chrome already sits over the bottom strip of the screen.
 *
 * False means nothing covers it, so anything pinned to the bottom edge has to
 * supply its own `env(safe-area-inset-bottom)` to clear the device's edge.
 */
export function useBottomChromeCover() {
  if (consumers++ === 0) {
    stop = bottomChromeCover((covered) => {
      is_covered.value = covered
    })
  }

  onScopeDispose(() => {
    if (--consumers > 0) return

    stop?.()
  })

  return { is_covered: readonly(is_covered) }
}
