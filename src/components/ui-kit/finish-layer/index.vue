<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { BLEND_CLASSES, FINISHES, fallbackAt, sweepStyle, type FinishName } from '@/utils/finish'
import UiFinishFallbackLayers from './fallback-layers.vue'
import { useFinishSurface } from './use-finish-surface'

export type { FinishName } from '@/utils/finish'

type FinishLayerProps = {
  finish: FinishName
  sweep?: boolean
  hover?: boolean
}

const { finish, sweep = false, hover = true } = defineProps<FinishLayerProps>()

const slots = defineSlots<{
  default?: () => unknown
  ground?: () => unknown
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

const tone = computed(() => FINISHES[finish].tone[render.value])

const sweep_style = computed(() => sweepStyle(finish))

const fallback = computed(() => {
  if (render.value === 'webgl') return null

  return {
    below_ground: fallbackAt(finish, 'below-ground'),
    above_ground: fallbackAt(finish, 'above-ground'),
    above_content: fallbackAt(finish, 'above-content')
  }
})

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
    :data-tone="tone"
    :data-sweep="sweep"
    :style="sweep_style"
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

      <ui-finish-fallback-layers v-if="fallback" :layers="fallback.below_ground" />

      <div v-if="slots.ground" data-testid="ui-finish-layer__ground" class="absolute inset-0">
        <slot name="ground" />
      </div>

      <ui-finish-fallback-layers v-if="fallback" :layers="fallback.above_ground" />

      <div data-testid="ui-finish-layer__content" class="relative size-full">
        <slot />
      </div>

      <ui-finish-fallback-layers v-if="fallback" :layers="fallback.above_content" />

      <template v-else>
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
    </div>
  </div>
</template>
