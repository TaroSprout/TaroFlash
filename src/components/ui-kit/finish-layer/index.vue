<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { BLEND_CLASSES, FINISHES, type FinishName } from '@/utils/finish'
import { useFinishSurface } from './use-finish-surface'

export type { FinishName } from '@/utils/finish'

type FinishLayerProps = {
  finish: FinishName
  sweep?: boolean
  hover?: boolean
}

const { finish, sweep = false, hover = true } = defineProps<FinishLayerProps>()

defineSlots<{
  default?: () => unknown
  fallback?: () => unknown
}>()

defineExpose({ refresh })

const root = useTemplateRef<HTMLElement>('root')
const base = useTemplateRef<HTMLCanvasElement>('base')

const {
  render,
  refresh: refreshSurface,
  bindLight,
  onPointer,
  onLeave,
  onLift
} = useFinishSurface({
  finish: () => finish,
  sweep: () => sweep,
  hover: () => hover,
  root,
  base
})

const lights = computed(() => FINISHES[finish].lights)

function refresh() {
  refreshSurface()
}
</script>

<template>
  <div
    ref="root"
    data-testid="ui-finish-layer"
    :data-finish="finish"
    :data-render="render"
    @pointerenter="onPointer"
    @pointermove="onPointer"
    @pointerleave="onLeave"
    @pointercancel="onLeave"
    @pointerup="onLift"
  >
    <div
      data-testid="ui-finish-layer__clip"
      class="relative isolate size-full overflow-hidden [border-radius:inherit] [mask:inherit] bg-(--finish-base)"
    >
      <canvas
        ref="base"
        data-testid="ui-finish-layer__base"
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 size-full"
      />

      <div data-testid="ui-finish-layer__content" class="relative size-full">
        <slot />
      </div>

      <template v-if="render === 'webgl'">
        <canvas
          v-for="(light, index) in lights"
          :key="`${finish}:${light.pass}`"
          :ref="(el) => bindLight(index, el)"
          data-testid="ui-finish-layer__light"
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 size-full"
          :class="BLEND_CLASSES[light.pass]"
        />
      </template>

      <slot v-else name="fallback" />
    </div>
  </div>
</template>
