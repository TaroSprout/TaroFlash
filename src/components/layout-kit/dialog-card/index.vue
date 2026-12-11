<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { provideDialogCardViewport } from './dialog-card-viewport.ts'
import { provideDialogCardLane } from './dialog-card-lane.ts'
import { dialogCardSizeSpec, useLayerContext } from '@/overlay'
import { useThemeStatusBarText } from '@/composables/ui'
import { provideColumn } from '@/layout-context'

const DESKTOP_INSETS = {
  '--dialog-inset-start': '0px',
  '--dialog-inset-end': '0px'
}

const LANE_FOOT_PB = 'max(0px, calc(var(--dialog-px) - env(safe-area-inset-bottom)))'

const MOBILE_COLUMN_PB = 'max(0px, calc(env(safe-area-inset-bottom) - var(--keyboard-height, 0px)))'

const MOBILE_INSETS = {
  '--dialog-inset-start': 'var(--content-start)',
  '--dialog-inset-end': 'var(--content-end)'
}

const slots = defineSlots<{
  default(): any
  corner?(): any
}>()

const { placement_option } = useLayerContext()

const viewport = provideDialogCardViewport()
const lane = provideDialogCardLane(viewport)

const content_column = useTemplateRef<HTMLElement>('content-column')

provideColumn(content_column, 'dialog')

// Full-screen on mobile, the card's surface sits behind the status bar instead of the nav bar's accent band.
useThemeStatusBarText(() => viewport.value === 'mobile')

const size_spec = computed(() => dialogCardSizeSpec(placement_option.value))

const inset_style = computed(() => (viewport.value === 'mobile' ? MOBILE_INSETS : DESKTOP_INSETS))

const corner_class = computed(() => {
  if (lane.active.value)
    return 'bottom-[max(var(--dock-box-bottom),var(--dialog-foot-edge))] left-[calc(100%-var(--dock-lane-width)+var(--dock-axis))] -translate-x-1/2 transition-[bottom,left] duration-(--dock-move)'
  if (viewport.value === 'mobile') return 'right-(--content-end) bottom-(--dialog-foot-edge)'

  return 'right-(--dialog-px) bottom-(--dialog-foot-edge)'
})

const content_grid_style = computed(() => ({
  '--content-grid-padding': viewport.value === 'mobile' ? '0px' : 'var(--dialog-px)',
  '--dialog-foot-pb': lane.active.value ? LANE_FOOT_PB : 'var(--dialog-px)',
  '--dialog-column-pb': viewport.value === 'mobile' ? MOBILE_COLUMN_PB : '0px',
  '--dialog-foot-edge': 'calc(var(--dialog-column-pb) + var(--dialog-foot-pb))',
  '--content-grid-max-width': size_spec.value.content_max_width,
  '--content-grid-breakout-max-width': size_spec.value.content_breakout_max_width,
  ...inset_style.value
}))
</script>

<template>
  <div
    data-testid="dialog-card"
    data-station="window"
    class="pointer-events-auto relative overflow-hidden bg-surface [--dialog-px:2rem] overlay-downgrade-flush:[--dialog-px:1.5rem] data-[palette]:bg-(--color-accent) data-[palette]:[--dialog-title-ink:var(--color-on-accent)]"
    :class="[
      size_spec.card_class,
      viewport === 'mobile' ? 'h-full! w-full! rounded-none!' : 'rounded-8 bevel-lg'
    ]"
  >
    <div
      data-testid="dialog-card__content"
      ref="content-column"
      data-column="dialog"
      :data-dialog-lane="lane.active.value || undefined"
      class="content-grid relative h-full w-full grid-rows-[auto_minmax(0,1fr)_auto] [:where(&>*)]:row-start-2 [&>[data-floating]]:z-10 has-[[data-dialog-card-toolbar]]:[--dialog-body-pb:0px]"
      :class="
        viewport === 'mobile'
          ? 'pl-(--content-start) pr-(--content-end) pb-(--dialog-column-pb)'
          : ''
      "
      :style="content_grid_style"
    >
      <slot></slot>

      <div
        v-if="slots.corner"
        data-testid="dialog-card__corner"
        data-floating
        class="ui-kit-btn-tokens--xl pointer-events-none absolute col-auto! row-auto! h-(--btn-height)"
        :class="corner_class"
      >
        <div class="ui-kit-btn-tokens--base flex h-full w-(--btn-height) items-end justify-center">
          <slot name="corner"></slot>
        </div>
      </div>
    </div>
  </div>
</template>
