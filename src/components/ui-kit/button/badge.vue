<script setup lang="ts">
type ButtonBadgeProps = {
  overflow?: boolean
  vertical?: boolean
}

const { overflow = false, vertical = false } = defineProps<ButtonBadgeProps>()

defineSlots<{
  default?(): any
}>()
</script>

<template>
  <span
    data-testid="ui-kit-button__badge"
    class="btn-badge"
    :class="{ 'btn-badge--vertical': vertical }"
  >
    <slot></slot>
    <span v-if="overflow" data-testid="ui-kit-button__badge-overflow" class="btn-badge-overflow"
      >+</span
    >
  </span>
</template>

<style>
.btn-badge {
  position: relative;
  border-radius: 9999px;
  padding-inline: calc(var(--spacing) * 2);
  background-color: var(--btn-text-color);
  color: var(--btn-bg-color);
}

.btn-badge--vertical {
  padding: 0;
  background-color: transparent;
  color: var(--btn-text-color);
  font-variant-numeric: tabular-nums;
}

.btn-badge-overflow {
  position: absolute;
  top: 0;
  right: 0;
  transform: translate(70%, -10%);
  display: flex;
  align-items: center;
  justify-content: center;
  width: 1.3em;
  height: 1.3em;
  font-size: 0.8em;
  line-height: 1;
  color: var(--btn-text-color);
}
</style>
