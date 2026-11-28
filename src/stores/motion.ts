import { gsap } from 'gsap'
import { defineStore } from 'pinia'
import { computed } from 'vue'
import { useMatchMedia } from '@/platform/media-query'
import { registerMotionEases } from '@/utils/motion/eases'
import {
  MOTION_TIER_FACTORS,
  tierFromSignals,
  type MotionSignals,
  type MotionTier
} from '@/utils/motion/tier'

function readSignals(): MotionSignals {
  return {
    device_memory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
    cores: navigator.hardwareConcurrency
  }
}

export const useMotionStore = defineStore('motion', () => {
  const tier: MotionTier = tierFromSignals(readSignals())
  const factors = MOTION_TIER_FACTORS[tier]

  const prefers_reduced_motion = useMatchMedia('reduced-motion') // never demotes the tier itself
  const has_coarse_pointer = useMatchMedia('coarse')

  const quiet = computed(() => prefers_reduced_motion.value || tier === 'minimal')

  /** The only writer of `data-motion`, the way `theme.ts` owns `data-mode`. */
  function load(): void {
    document.documentElement.setAttribute('data-motion', tier)

    registerMotionEases()
    gsap.globalTimeline.timeScale(1 / factors.duration)
  }

  return { tier, factors, prefers_reduced_motion, has_coarse_pointer, quiet, load }
})
