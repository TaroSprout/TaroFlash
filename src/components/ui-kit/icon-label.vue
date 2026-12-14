<script setup lang="ts">
import type { Component } from 'vue'
import UiIcon from '@/components/ui-kit/icon.vue'

type IconLabelProps = {
  iconLeft?: string
  iconRight?: string
  as?: string | Component
}

const { iconLeft, iconRight, as = 'span' } = defineProps<IconLabelProps>()

defineSlots<{
  default(): unknown
}>()
</script>

<template>
  <component
    :is="as"
    data-testid="ui-kit-icon-label"
    class="inline-flex items-center gap-[0.1em] align-middle font-display leading-none"
  >
    <ui-icon v-if="iconLeft" :src="iconLeft" class="size-[0.75em]" aria-hidden="true" />
    <span data-testid="ui-kit-icon-label__label"><slot /></span>
    <ui-icon v-if="iconRight" :src="iconRight" class="size-[0.75em]" aria-hidden="true" />
  </component>
</template>
