<script setup lang="ts">
defineSlots<{
  default(): any
}>()
</script>

<template>
  <div
    data-testid="dialog-card__toolbar"
    data-dialog-card-toolbar
    class="row-start-3 pt-4 pb-(--dialog-foot-pb)"
  >
    <slot></slot>
  </div>
</template>
