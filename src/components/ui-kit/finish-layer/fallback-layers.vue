<script setup lang="ts">
import type { FallbackLayer } from '@/utils/finish'

type FinishFallbackLayersProps = {
  layers: readonly FallbackLayer[]
}

const { layers } = defineProps<FinishFallbackLayersProps>()
</script>

<template>
  <span
    v-for="layer in layers"
    :key="layer.name"
    :data-testid="`ui-finish-layer__${layer.name}`"
    aria-hidden="true"
    class="pointer-events-none absolute"
    :class="layer.class"
    :style="layer.style"
  />
</template>
