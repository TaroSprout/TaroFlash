import { computed, onBeforeUnmount, onMounted, shallowRef, type ShallowRef } from 'vue'
import { useDialogCardLane } from '@/components/layout-kit/dialog-card'
import { useEventListener } from '@/composables/ui'
import { measureLaneKeyOffset, observeElementSize, type LaneKeyOffset } from '@/layout-context'

const POUCH_GAP = 8

export function usePouchAnchor(host: Readonly<ShallowRef<HTMLElement | null>>) {
  const lane = useDialogCardLane()
  const offset = shallowRef<LaneKeyOffset | null>(null)
  let unobserve: (() => void) | undefined

  useEventListener(() => lane.end_keys.value?.parentElement, 'transitionend', measure)

  const style = computed(() => (lane.active.value ? anchorStyle(offset.value) : {}))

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

  return { active: lane.active, style, measure }
}

function anchorStyle(offset: LaneKeyOffset | null): Record<string, string> {
  if (!offset) return {}

  return { '--pouch-top': `${offset.top}px`, '--pouch-end': `${offset.end}px` }
}
