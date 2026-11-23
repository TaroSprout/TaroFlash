<script setup lang="ts">
defineSlots<{
  hero(): unknown
  main(): unknown
}>()
</script>

<template>
  <div
    data-testid="deck-shell"
    class="flex flex-col items-center gap-10 desktop:gap-15 desktop:flex-row desktop:items-start"
  >
    <slot name="hero" />
    <slot name="main" />
  </div>
</template>
