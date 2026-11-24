<script setup lang="ts">
import UiTooltip from '@/components/ui-kit/tooltip.vue'
import UiIcon from '@/components/ui-kit/icon.vue'

type FieldRowProps = {
  label: string
  icon?: string
  tooltip?: string
  /** Stacks the label above the control below `md`, for wide controls that don't fit beside the label on narrow screens. */
  stack?: boolean
}

const { label, icon, tooltip, stack = false } = defineProps<FieldRowProps>()

defineSlots<{
  /** The row's control, right-aligned against the label. */
  default(): any
}>()
</script>

<template>
  <div
    data-testid="field-row"
    class="group flex justify-between gap-4"
    :class="
      stack
        ? 'flex-row items-center gap-4 overlay-downgrade-flush:flex-col overlay-downgrade-flush:items-start overlay-downgrade-flush:gap-2'
        : 'items-center'
    "
  >
    <span data-testid="field-row__label" class="flex items-center gap-2 text-ink-muted">
      <ui-icon v-if="icon" data-testid="field-row__icon" :src="icon" class="size-4 shrink-0" />
      {{ label }}
      <ui-tooltip
        v-if="tooltip"
        element="span"
        :text="tooltip"
        class="flex cursor-pointer items-center opacity-0 group-hover:opacity-100"
      >
        <ui-icon src="info-circle" class="size-3.25 shrink-0" />
      </ui-tooltip>
    </span>

    <div
      data-testid="field-row__control"
      class="relative flex items-center gap-1"
      :class="stack && 'w-auto overlay-downgrade-flush:w-full'"
    >
      <slot></slot>
    </div>
  </div>
</template>
