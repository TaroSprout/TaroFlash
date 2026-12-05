<script setup lang="ts">
defineSlots<{
  default?: () => unknown
}>()
</script>

<template>
  <div data-testid="ui-kit-card-frame" class="ui-card-frame">
    <slot></slot>
  </div>
</template>

<style>
@layer components {
  .ui-card-frame {
    container-type: inline-size;
    aspect-ratio: var(--aspect-card);
    width: 100%;
  }
}

.ui-card-frame > * {
  --face-radius: clamp(14px, 22cqi, 70px);
  --face-border-width: 16px;
}

@container (max-width: 72px) {
  .ui-card-frame > * {
    --face-border-width: 6px;
  }
}
</style>
