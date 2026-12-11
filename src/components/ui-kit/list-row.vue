<script setup lang="ts">
import type { Component } from 'vue'

type UiListRowProps = {
  as?: string | Component
}

const { as = 'div' } = defineProps<UiListRowProps>()

defineSlots<{
  leading?(): unknown
  default(): unknown
  trailing?(): unknown
}>()
</script>

<template>
  <component
    :is="as"
    data-testid="ui-kit-list-row"
    class="flex h-12 items-center gap-3 rounded-1_5 bg-raised px-3 text-xl text-ink"
  >
    <slot name="leading"></slot>
    <span data-testid="ui-kit-list-row__label" class="min-w-0 flex-1 truncate">
      <slot></slot>
    </span>
    <slot name="trailing"></slot>
  </component>
</template>
