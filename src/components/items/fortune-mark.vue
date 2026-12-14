<script setup lang="ts">
import UiClippedChip from '@/components/ui-kit/clipped-chip.vue'
import UiIconLabel from '@/components/ui-kit/icon-label.vue'

type FortuneMarkProps = {
  variant?: 'pill' | 'ink'
}

const { variant = 'pill' } = defineProps<FortuneMarkProps>()

defineSlots<{
  default(): unknown
}>()
</script>

<template>
  <ui-icon-label
    :as="variant === 'pill' ? UiClippedChip : 'span'"
    icon-right="fortune"
    data-testid="fortune-mark"
    :data-variant="variant"
    class="fortune-mark data-[variant=pill]:px-2 data-[variant=pill]:py-1"
  >
    <slot />
  </ui-icon-label>
</template>

<style scoped>
.fortune-mark[data-variant='pill'] {
  --chip-bg: var(--color-ink);
  --chip-fg: var(--color-surface);
}

.fortune-mark[data-variant='pill'][data-palette] {
  --chip-bg: var(--color-accent-text);
  --chip-fg: var(--color-on-accent);
}

.fortune-mark[data-variant='ink'][data-palette] {
  color: var(--color-accent-text);
}
</style>
