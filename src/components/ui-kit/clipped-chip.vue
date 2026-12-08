<script setup lang="ts">
type ClippedChipProps = {
  as?: string
}

const { as = 'span' } = defineProps<ClippedChipProps>()

defineSlots<{
  default(): unknown
}>()
</script>

<template>
  <component
    :is="as"
    data-testid="ui-kit-clipped-chip"
    class="[background-color:var(--chip-bg,var(--color-accent))] [color:var(--chip-fg,var(--color-on-accent))] [clip-path:polygon(var(--chip-cut-x,0.4em)_0,calc(100%_-_var(--chip-cut-x,0.4em))_0,100%_var(--chip-cut-y,0.35em),100%_calc(100%_-_var(--chip-cut-y,0.35em)),calc(100%_-_var(--chip-cut-x,0.4em))_100%,var(--chip-cut-x,0.4em)_100%,0_calc(100%_-_var(--chip-cut-y,0.35em)),0_var(--chip-cut-y,0.35em))]"
  >
    <slot />
  </component>
</template>
