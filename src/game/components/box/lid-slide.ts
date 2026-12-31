import { gsap } from 'gsap'
import { onBeforeUnmount, onMounted, onUpdated, type Ref } from 'vue'
import { DEFAULT_MOVE } from '@/game/stage'
import { useMotionStore } from '@/stores/motion'
import { LID_RISE } from './size'

const RISE = '--box-lid-rise'
const OPENING = `clamp(0, var(${RISE}) / ${LID_RISE.ajar}, 1)`
const RAISING = `clamp(0, (var(${RISE}) - ${LID_RISE.ajar}) / ${LID_RISE.up - LID_RISE.ajar}, 1)`
const SHUT = `(1 - ${OPENING})`
const SHUT_NAME = { drop: 8.4, growth: 0.11 }

export const LID_SHIFT = { transform: `translateY(calc(var(${RISE}) * -1px))` }

export const LID_EDGE_FADE = { opacity: OPENING }

export const LID_SHADOW_FADE = { opacity: RAISING }

export const GROOVE_TOP_FADE = { opacity: `calc(1 - ${RAISING})` }

export const NAME_SHIFT = {
  transform: `translateY(calc(-50% + ${SHUT} * ${SHUT_NAME.drop}px)) scale(calc(1 + ${SHUT} * ${SHUT_NAME.growth}))`
}

export const LID_NUDGE =
  'transition-[translate] duration-150 ease-out group-hover/box:-translate-y-[10px] [@media(hover:hover)]:group-data-[lid-held=true]/box:-translate-y-[10px] motion-reduce:transition-none'

export function useLidSlide(box: Readonly<Ref<HTMLElement | null>>, riseOf: () => number) {
  const motion = useMotionStore()

  let resting_at = riseOf()

  onMounted(() => rest(resting_at))
  onUpdated(slide)
  onBeforeUnmount(() => gsap.killTweensOf(box.value))

  function slide() {
    const next = riseOf()

    if (next === resting_at) return

    resting_at = next
    gsap.killTweensOf(box.value)

    if (motion.prefers_reduced_motion) rest(next)
    else gsap.to(box.value, { [RISE]: next, ...DEFAULT_MOVE })
  }

  function rest(rise: number) {
    gsap.set(box.value, { [RISE]: rise })
  }
}
