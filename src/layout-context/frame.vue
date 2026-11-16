<script setup lang="ts">
import { computed } from 'vue'
import { useDockGeometry, useLayoutContext } from './context'
import { frameFlags } from './frame-flags'
import './frame.css'

defineOptions({ name: 'LayoutFrame' })

const { answer } = useLayoutContext()
const { geometry } = useDockGeometry()

const flags = computed(() => frameFlags(answer.value))

const geometry_style = computed(() => {
  const current = geometry.value

  if (!current) return {}

  return {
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
  <div data-testid="layout-frame" class="layout-frame" v-bind="flags" :style="geometry_style">
    <slot />
  </div>
</template>
