import { gsap } from 'gsap'
import { onBeforeUnmount, onMounted, onUpdated, shallowRef, type Ref } from 'vue'
import { DEFAULT_MOVE } from '@/game/stage'
import { useMotionStore } from '@/stores/motion'
import { LID_TRAVEL, type BoxLook } from './looks'

const LID_OPEN = '--box-lid-open'
const NEARLY_SETTLED = 0.6
const SHUT = `(1 - var(${LID_OPEN}))`
const SHUT_NAME = { drop: 8.4, growth: 0.11 }

const OPENNESS: Readonly<Record<BoxLook, number>> = { closed: 0, selected: 1, opened: 1 }

export const LID_SHIFT = { transform: `translateY(calc(${SHUT} * ${LID_TRAVEL}px))` }

export const LID_EDGE_FADE = { opacity: `var(${LID_OPEN})` }

export const NAME_SHIFT = {
  transform: `translateY(calc(-50% + ${SHUT} * ${SHUT_NAME.drop}px)) scale(calc(1 + ${SHUT} * ${SHUT_NAME.growth}))`
}

export const LID_NUDGE =
  'transition-[translate] duration-150 ease-out group-hover/box:-translate-y-[10px] [@media(hover:hover)]:group-data-[lid-held=true]/box:-translate-y-[10px] motion-reduce:transition-none'

export function useLidSlide(box: Readonly<Ref<HTMLElement | null>>, look: () => BoxLook) {
  const motion = useMotionStore()
  const is_held = shallowRef(false)

  let open = OPENNESS[look()]

  onMounted(() => gsap.set(box.value, { [LID_OPEN]: open }))
  onUpdated(followLook)
  onBeforeUnmount(() => gsap.killTweensOf(box.value))

  function followLook() {
    const next = OPENNESS[look()]

    if (next === open) return

    open = next
    slide()
  }

  function slide() {
    const target = { [LID_OPEN]: open }

    gsap.killTweensOf(box.value)

    is_held.value = false

    if (motion.prefers_reduced_motion) gsap.set(box.value, target)
    else if (open) openOnceSettled(target)
    else gsap.to(box.value, { ...target, ...DEFAULT_MOVE })
  }

  function openOnceSettled(target: gsap.TweenVars) {
    const delay = DEFAULT_MOVE.duration * NEARLY_SETTLED

    is_held.value = box.value?.matches(':hover') ?? false
    gsap.to(box.value, { ...target, ...DEFAULT_MOVE, delay, onStart: release })
  }

  function release() {
    is_held.value = false
  }

  return { is_held }
}
