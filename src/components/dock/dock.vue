<script setup lang="ts">
import { computed } from 'vue'
import BottomDock from './bottom-dock.vue'
import SideDock from './side-dock.vue'
import { useResolvedDock } from './declarations'
import { useDockGeometry, useLayoutContext } from '@/layout-context/context'
import { useKeyboardOpen } from '@/composables/ui/keyboard'
import { dockSlideIn, dockSlideOut } from '@/utils/animations/dock-slide'
import { fadeEnter, fadeLeave } from '@/utils/animations/fade'
import { pinnedLeave } from '@/utils/animations/dock-leave'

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

function isLeavingAcrossModes(dock_mode: 'bottom-dock' | 'side-dock') {
  return layout_mode.value !== dock_mode && !!previous.value
}

function onBottomLeave(el: Element, done: () => void) {
  const pin = isLeavingAcrossModes('bottom-dock')
  pinnedLeave(el, done, dockSlideOut, pin)
}

function onSideLeave(el: Element, done: () => void) {
  const pin = isLeavingAcrossModes('side-dock')
  pinnedLeave(el, done, fadeLeave, pin)
}
</script>

<template>
  <transition :css="false" @enter="dockSlideIn" @leave="onBottomLeave">
    <bottom-dock v-if="show_bottom" :dock_slots="bottom_slots" />
  </transition>

  <transition :css="false" @enter="fadeEnter" @leave="onSideLeave">
    <side-dock
      v-if="show_side"
      :back_key="resolved.back_key"
      :top="side_groups.top"
      :foot="side_groups.foot"
    />
  </transition>
</template>
