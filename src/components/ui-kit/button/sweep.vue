<script setup lang="ts">
import UiIcon from '@/components/ui-kit/icon.vue'
import type { ButtonProps } from './index.vue'

type ButtonSweepProps = Pick<
  ButtonProps,
  'variant' | 'neutral' | 'inverted' | 'loading' | 'disabled' | 'fancyHover'
>

const { variant, neutral, inverted, loading, disabled, fancyHover } =
  defineProps<ButtonSweepProps>()
</script>

<template>
  <div
    class="absolute inset-0 bgx-diagonal-stripes motion-rich:bgx-slide rounded-(--btn-border-radius) pointer-events-none"
    :class="{
      'flex items-center justify-center': loading,
      'bg-(--color-raised)': loading && neutral && !inverted,
      'bg-(--color-accent)': loading && !(neutral && !inverted),
      hidden: !loading,
      'group-hover/btn:block group-data-[active=true]/btn:block':
        !loading && !disabled && (variant === 'ghost' || fancyHover),
      'bgx-color-[var(--color-raised-pattern)]': neutral && !inverted,
      'bgx-color-[var(--color-accent)]': inverted
    }"
  >
    <ui-icon v-if="loading" src="loading-dots" class="h-12 w-12 text-(--btn-text-color)" />
  </div>
</template>
