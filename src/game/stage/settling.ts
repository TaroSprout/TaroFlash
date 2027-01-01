import type { gsap } from 'gsap'
import { onScopeDispose } from 'vue'
import { useMotionStore } from '@/stores/motion'

export function useSettling() {
  const motion = useMotionStore()

  let playing: gsap.core.Tween | null = null
  let is_closed = false

  onScopeDispose(close)

  function play(tween: gsap.core.Tween) {
    stop()

    playing = tween

    if (is_closed) return stop()

    if (motion.prefers_reduced_motion) tween.progress(1)
  }

  function stop() {
    playing?.kill()
    playing = null
  }

  function close() {
    is_closed = true

    stop()
  }

  return { play, stop }
}
