import { computed, onBeforeUnmount, onMounted, shallowRef, type ShallowRef } from 'vue'
import { useDialogCardLane } from '@/components/layout-kit/dialog-card'
import { useEventListener } from '@/composables/ui'
import { measureLaneKeyOffset, observeElementSize, type LaneKeyOffset } from '@/layout-context'
import { useMotionStore } from '@/stores/motion'
import { motionTransition } from '@/utils/motion/transition'
import { pouchListEnter, pouchListLeave } from '@/utils/animations/pouch-list'

const POUCH_GAP = 8

const ANCHORED_CLASS =
  'self-start justify-self-end mt-(--pouch-top) mr-(--pouch-end) [grid-area:1/1]'

const RESTING_CLASS = 'self-start justify-self-end pt-1 pr-(--dialog-px) [grid-area:1/1]'

export function usePouchAnchor(host: Readonly<ShallowRef<HTMLElement | null>>) {
  const lane = useDialogCardLane()
  const motion = useMotionStore()
  const offset = shallowRef<LaneKeyOffset | null>(null)
  let unobserve: (() => void) | undefined

  useEventListener(() => lane.end_keys.value?.parentElement, 'transitionend', measure)

  const swap = motionTransition(enter, (el) =>
    pouchListLeave(el, { instant: motion.prefers_reduced_motion })
  )

  const style = computed(() => (lane.active.value ? anchorStyle(offset.value) : {}))

  const placement = computed(() => (lane.active.value ? ANCHORED_CLASS : RESTING_CLASS))

  onMounted(observeHost)
  onBeforeUnmount(() => unobserve?.())

  function observeHost() {
    if (!host.value) return

    unobserve = observeElementSize(host.value, measure)
  }

  function measure() {
    const keys = lane.end_keys.value

    if (!lane.active.value || !host.value || !keys) return

    offset.value = measureLaneKeyOffset(host.value, keys, POUCH_GAP)
  }

  function enter(el: HTMLElement) {
    measure()

    return pouchListEnter(el, { instant: motion.prefers_reduced_motion })
  }

  return { active: lane.active, style, placement, swap, measure }
}

function anchorStyle(offset: LaneKeyOffset | null): Record<string, string> {
  if (!offset) return {}

  return { '--pouch-top': `${offset.top}px`, '--pouch-end': `${offset.end}px` }
}
