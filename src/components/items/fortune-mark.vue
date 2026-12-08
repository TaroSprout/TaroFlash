<script setup lang="ts">
import UiClippedChip from '@/components/ui-kit/clipped-chip.vue'
import UiIcon from '@/components/ui-kit/icon.vue'

type FortuneMarkProps = {
  variant?: 'pill' | 'ink'
}

const { variant = 'pill' } = defineProps<FortuneMarkProps>()

defineSlots<{
  default(): unknown
}>()
</script>

<template>
  <component
    :is="variant === 'pill' ? UiClippedChip : 'span'"
    data-testid="fortune-mark"
    :data-variant="variant"
    class="fortune-mark inline-flex items-center gap-[0.1em] align-middle leading-none data-[variant=pill]:px-2 data-[variant=pill]:py-1"
  >
    <span data-testid="fortune-mark__label"><slot /></span>
    <ui-icon src="fortune" class="size-[0.75em]" />
  </component>
</template>

<style scoped>
.fortune-mark {
  font-family: var(--font-display);
}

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
