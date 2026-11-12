<script setup lang="ts">
import type { OverlaySurfaceProps } from './props'
import { useOverlayContext } from '@/composables/overlay/overlay-context'
import { useOverlayDowngrade } from './downgrade'

const { mode = 'dialog', sheet_at, full_bleed = false } = defineProps<OverlaySurfaceProps>()

const { dismiss } = useOverlayContext()
const { data_sheet_at, is_downgraded } = useOverlayDowngrade(sheet_at)
</script>

<template>
  <div
    data-testid="overlay-surface"
    :data-overlay-mode="mode"
    :data-sheet-at="data_sheet_at"
    class="pointer-events-none absolute inset-0 flex items-center justify-center overlay-downgrade:pointer-events-auto overlay-downgrade:flex-col overlay-downgrade:justify-start overlay-downgrade:overflow-y-auto overlay-downgrade:overscroll-y-contain overlay-downgrade:[--overlay-downgraded:1]"
    :class="
      full_bleed
        ? 'pb-keyboard-only'
        : 'pt-safe-0 px-safe-0 pb-keyboard overlay-downgrade:pt-safe-4 overlay-downgrade-flush:px-0 overlay-downgrade-flush:pt-0 overlay-downgrade-flush:pb-keyboard-only'
    "
    @click.self="dismiss('outside')"
  >
    <slot :is_downgraded="is_downgraded"></slot>
  </div>
</template>
