<script setup lang="ts">
import { useDialogCardLane } from './dialog-card-lane.ts'

defineSlots<{
  default(): any
}>()

const lane = useDialogCardLane()
</script>

<template>
  <div
    data-testid="dialog-card__toolbar"
    data-dialog-card-toolbar
    class="row-start-3 pt-4"
    :class="
      lane.active.value
        ? 'pb-[max(0px,calc(var(--dialog-px)-env(safe-area-inset-bottom)))]'
        : 'pb-(--dialog-px)'
    "
  >
    <slot></slot>
  </div>
</template>
