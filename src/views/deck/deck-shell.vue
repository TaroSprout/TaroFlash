<script setup lang="ts">
defineSlots<{
  hero(): unknown
  main(): unknown
}>()
</script>

<template>
  <div
    data-testid="deck-shell"
    class="flex flex-col items-center gap-10 content-mxl:gap-15 content-mxl:flex-row content-mxl:items-start"
  >
    <slot name="hero" />
    <slot name="main" />
  </div>
</template>
