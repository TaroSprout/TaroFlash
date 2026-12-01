<script setup lang="ts">
import { computed } from 'vue'
import { useDockGeometry, useLayoutContext } from './context'
import { frameFlags } from './frame-flags'
import './frame.css'

type LayoutFrameProps = {
  covers_app_dock?: boolean
}

defineOptions({ name: 'LayoutFrame' })

const { covers_app_dock = false } = defineProps<LayoutFrameProps>()

const { answer } = useLayoutContext()
const { geometry, previous } = useDockGeometry()

const flags = computed(() => frameFlags(answer.value))

const previous_style = computed(() => {
  const outgoing = previous.value

  if (!outgoing) return {}

  return {
    '--dock-prev-box-top': `${outgoing.box_top}px`,
    '--dock-prev-box-bottom': `${outgoing.box_bottom}px`,
    '--dock-prev-box-start': `${outgoing.box_start}px`,
    '--dock-prev-box-end': `${outgoing.box_end}px`,
    '--dock-prev-axis': `${outgoing.axis}px`,
    '--dock-prev-lane-width': `${outgoing.lane_width}px`,
    '--dock-prev-safe-bottom': `${outgoing.safe_bottom}px`
  }
})

const geometry_style = computed(() => {
  const current = geometry.value

  if (!current) return previous_style.value

  return {
    ...previous_style.value,
    '--dock-box-top': `${current.box_top}px`,
    '--dock-box-bottom': `${current.box_bottom}px`,
    '--dock-box-start': `${current.box_start}px`,
    '--dock-box-end': `${current.box_end}px`,
    '--dock-lane-width': `${current.lane_width}px`,
    '--dock-lane-clear': `${current.lane_clear}px`,
    '--dock-lane-centre': `${current.lane_centre}px`,
    '--dock-axis': `${current.axis}px`,
    '--dock-safe-bottom': `${current.safe_bottom}px`,
    '--dock-move': `${current.move}s`
  }
})
</script>

<template>
  <div
    data-testid="layout-frame"
    class="layout-frame"
    v-bind="flags"
    :data-covers-app-dock="covers_app_dock || undefined"
    :style="geometry_style"
  >
    <slot />
  </div>
</template>
