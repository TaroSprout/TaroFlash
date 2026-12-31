import type { gsap } from 'gsap'
import { onScopeDispose } from 'vue'
import { useMotionStore } from '@/stores/motion'

export function useSettling() {
  const motion = useMotionStore()

  let playing: gsap.core.Tween | null = null

  onScopeDispose(stop)

  function play(tween: gsap.core.Tween) {
    stop()

    playing = tween

    if (motion.prefers_reduced_motion) tween.progress(1)
  }

  function stop() {
    playing?.kill()
    playing = null
  }

  return { play, stop }
}
