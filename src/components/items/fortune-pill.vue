<script setup lang="ts">
import UiIcon from '@/components/ui-kit/icon.vue'

defineSlots<{
  default(): unknown
}>()
</script>

<template>
  <span
    data-testid="fortune-pill"
    class="inline-flex items-center gap-[0.1em] bg-ink px-2 py-1 align-middle font-display leading-none text-surface data-palette:bg-(--color-accent-text) data-palette:text-(--color-on-accent) [clip-path:polygon(0.4em_0,calc(100%-0.4em)_0,100%_0.35em,100%_calc(100%-0.35em),calc(100%-0.4em)_100%,0.4em_100%,0_calc(100%-0.35em),0_0.35em)]"
  >
    <span data-testid="fortune-pill__amount"><slot /></span>
    <ui-icon src="fortune" class="size-[0.75em]" />
  </span>
</template>
