<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { provideDialogCardViewport } from './dialog-card-viewport.ts'
import { type DialogCardSize } from '@/overlay'
import { useThemeStatusBarText } from '@/composables/ui'
import { provideColumn } from '@/layout-context'

export type { DialogCardSize }

const SIZE_CLASSES: Record<DialogCardSize, string> = {
  sm: 'w-140 h-110',
  md: 'w-150 h-160',
  lg: 'w-160 h-170',
  xl: 'w-220 h-160'
}

const SIZE_CONTENT_MAX_WIDTH: Record<DialogCardSize, string> = {
  sm: '25rem',
  md: '32.5rem',
  lg: '37rem',
  xl: '56rem'
}

const SIZE_CONTENT_BREAKOUT_MAX_WIDTH: Record<DialogCardSize, string> = {
  sm: '35rem',
  md: '37.5rem',
  lg: '40rem',
  xl: '58rem'
}

export type DialogCardProps = {
  size?: DialogCardSize
}

const { size = 'md' } = defineProps<DialogCardProps>()

defineSlots<{
  default(): any
}>()

const viewport = provideDialogCardViewport()

const content_column = useTemplateRef<HTMLElement>('content-column')

provideColumn(content_column, 'dialog')

// Full-screen on mobile, the card's surface sits behind the status bar instead of the nav bar's accent band.
useThemeStatusBarText(() => viewport.value === 'mobile')

const content_grid_style = computed(() => ({
  '--content-grid-padding': viewport.value === 'mobile' ? '0px' : 'var(--dialog-px)',
  '--content-grid-max-width': SIZE_CONTENT_MAX_WIDTH[size],
  '--content-grid-breakout-max-width': SIZE_CONTENT_BREAKOUT_MAX_WIDTH[size]
}))
</script>

<template>
  <div
    data-testid="dialog-card"
    data-station="window"
    class="pointer-events-auto relative overflow-hidden bg-surface [--dialog-px:2rem] overlay-downgrade-flush:[--dialog-px:1.5rem] data-[palette]:bg-(--color-accent) data-[palette]:[--dialog-title-ink:var(--color-on-accent)]"
    :class="[
      SIZE_CLASSES[size],
      viewport === 'mobile' ? 'h-full! w-full! rounded-none!' : 'rounded-8 bevel-lg'
    ]"
  >
    <div
      data-testid="dialog-card__content"
      ref="content-column"
      data-column="dialog"
      class="content-grid relative h-full w-full grid-rows-[auto_minmax(0,1fr)_auto] [:where(&>*)]:row-start-2 [&>[data-floating]]:z-10 has-[[data-dialog-card-toolbar]]:[--dialog-body-pb:0px]"
      :class="
        viewport === 'mobile'
          ? 'pl-(--content-start) pr-(--content-end) pb-[max(0px,calc(env(safe-area-inset-bottom)-var(--keyboard-height,0px)))]'
          : ''
      "
      :style="content_grid_style"
    >
      <slot></slot>
    </div>
  </div>
</template>
