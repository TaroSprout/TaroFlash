import { gsap } from 'gsap'
import { onBeforeUnmount, onMounted, onUpdated, type Ref } from 'vue'
import { DEFAULT_MOVE } from '@/game/stage'
import { useMotionStore } from '@/stores/motion'
import { LID_TRAVEL } from './looks'

const LID_OPEN = '--box-lid-open'
const SHUT = `(1 - var(${LID_OPEN}))`
const SHUT_NAME = { drop: 8.4, growth: 0.11 }

export const LID_SHIFT = { transform: `translateY(calc(${SHUT} * ${LID_TRAVEL}px))` }

export const LID_EDGE_FADE = { opacity: `var(${LID_OPEN})` }

export const NAME_SHIFT = {
  transform: `translateY(calc(-50% + ${SHUT} * ${SHUT_NAME.drop}px)) scale(calc(1 + ${SHUT} * ${SHUT_NAME.growth}))`
}

export const LID_NUDGE =
  'transition-[translate] duration-150 ease-out group-hover/box:-translate-y-[10px] [@media(hover:hover)]:group-data-[lid-held=true]/box:-translate-y-[10px] motion-reduce:transition-none'

export function useLidSlide(box: Readonly<Ref<HTMLElement | null>>, openness: () => number) {
  const motion = useMotionStore()

  let resting_at = openness()

  onMounted(() => rest(resting_at))
  onUpdated(slide)
  onBeforeUnmount(() => gsap.killTweensOf(box.value))

  function slide() {
    const next = openness()

    if (next === resting_at) return

    resting_at = next
    gsap.killTweensOf(box.value)

    if (motion.prefers_reduced_motion) rest(next)
    else gsap.to(box.value, { [LID_OPEN]: next, ...DEFAULT_MOVE })
  }

  function rest(open: number) {
    gsap.set(box.value, { [LID_OPEN]: open })
  }
}
