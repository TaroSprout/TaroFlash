<script setup lang="ts">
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
  <span
    data-testid="fortune-mark"
    :data-variant="variant"
    class="fortune-mark inline-flex items-center gap-[0.1em] align-middle leading-none data-[variant=pill]:px-2 data-[variant=pill]:py-1"
  >
    <span data-testid="fortune-mark__label"><slot /></span>
    <ui-icon src="fortune" class="size-[0.75em]" />
  </span>
</template>

<style scoped>
.fortune-mark {
  font-family: var(--font-display);
}

.fortune-mark[data-variant='pill'] {
  background-color: var(--color-ink);
  color: var(--color-surface);
  clip-path: polygon(
    0.4em 0,
    calc(100% - 0.4em) 0,
    100% 0.35em,
    100% calc(100% - 0.35em),
    calc(100% - 0.4em) 100%,
    0.4em 100%,
    0 calc(100% - 0.35em),
    0 0.35em
  );
}

.fortune-mark[data-variant='pill'][data-palette] {
  background-color: var(--color-accent-text);
  color: var(--color-on-accent);
}

.fortune-mark[data-variant='ink'][data-palette] {
  color: var(--color-accent-text);
}
</style>
