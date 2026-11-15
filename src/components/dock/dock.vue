<script setup lang="ts">
import { computed } from 'vue'
import BottomDock from './bottom-dock.vue'
import SideDock from './side-dock.vue'
import { useResolvedDock } from './declarations'
import { useDockGeometry, useLayoutContext } from '@/layout-context/context'
import { useKeyboardOpen } from '@/composables/ui/keyboard'
import { dockSlideIn, dockSlideOut } from '@/utils/animations/dock-slide'
import { fadeEnter, fadeLeave } from '@/utils/animations/fade'

const { answer } = useLayoutContext()
const { previous } = useDockGeometry()
const resolved = useResolvedDock()
const { is_open: is_keyboard_open } = useKeyboardOpen()

const layout_mode = computed(() => answer.value?.layout_mode)

const bottom_slots = computed(() => resolved.value.bottom_dock ?? [])

const side_groups = computed(() => resolved.value.side_dock ?? { top: [], foot: [] })

const show_bottom = computed(
  () =>
    layout_mode.value === 'bottom-dock' && !is_keyboard_open.value && bottom_slots.value.length > 0
)

const show_side = computed(() => {
  if (layout_mode.value !== 'side-dock' || !resolved.value.side_dock) return false

  const { top, foot } = side_groups.value

  return resolved.value.back_key || top.length > 0 || foot.length > 0
})

function pinLeavingDock(el: Element, dock_mode: 'bottom-dock' | 'side-dock') {
  if (layout_mode.value === dock_mode || !previous.value) return

  el.setAttribute('data-dock-box', 'previous')
}

function unpinLeavingDock(el: Element) {
  el.removeAttribute('data-dock-box')
}

function onBottomLeave(el: Element, done: () => void) {
  pinLeavingDock(el, 'bottom-dock')
  dockSlideOut(el, done)
}

function onSideLeave(el: Element, done: () => void) {
  pinLeavingDock(el, 'side-dock')
  fadeLeave(el, done)
}
</script>

<template>
  <transition
    :css="false"
    @enter="dockSlideIn"
    @leave="onBottomLeave"
    @leave-cancelled="unpinLeavingDock"
  >
    <bottom-dock v-if="show_bottom" :dock_slots="bottom_slots" />
  </transition>

  <transition
    :css="false"
    @enter="fadeEnter"
    @leave="onSideLeave"
    @leave-cancelled="unpinLeavingDock"
  >
    <side-dock
      v-if="show_side"
      :back_key="resolved.back_key"
      :top="side_groups.top"
      :foot="side_groups.foot"
    />
  </transition>
</template>
