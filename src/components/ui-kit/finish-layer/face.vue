<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { BLEND_CLASSES, FINISHES, fallbackAt, sweepStyle, type FinishName } from '@/utils/finish'
import UiFinishFallbackLayers from './fallback-layers.vue'
import { useFinishSurface } from './use-finish-surface'

type FinishFaceProps = {
  finish: FinishName
  sweep: boolean
  hover: boolean
}

const { finish, sweep, hover } = defineProps<FinishFaceProps>()

const slots = defineSlots<{
  default?: () => unknown
  ground?: () => unknown
}>()

const root = useTemplateRef<HTMLElement>('root')
const base = useTemplateRef<HTMLCanvasElement>('base')
const light_canvases = useTemplateRef<HTMLCanvasElement[]>('light_canvases')

const { render, onPointer, onLeave, onLift } = useFinishSurface({
  finish,
  hover: () => hover,
  root,
  base,
  lights: light_canvases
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
          v-for="light in lights"
          :key="light.pass"
          ref="light_canvases"
          data-testid="ui-finish-layer__light"
          :data-pass="light.pass"
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 size-full"
          :class="BLEND_CLASSES[light.pass]"
        />

        <span
          data-testid="ui-finish-layer__sweep-clock"
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 finish-sweep"
        />
      </template>
    </div>
  </div>
</template>
