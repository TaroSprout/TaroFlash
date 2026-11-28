<script setup lang="ts">
import { computed } from 'vue'
import UiIcon from '@/components/ui-kit/icon.vue'

type PayoutBonusFlamesProps = {
  level: number
}

const { level } = defineProps<PayoutBonusFlamesProps>()

const FLAME_SIZES = [0.075, 0.064, 0.052]

const flame_style = computed(() => {
  const size = `calc(var(--cw) * ${FLAME_SIZES[level - 1]})`

  return { width: size, height: size }
})
</script>

<template>
  <ui-icon
    v-for="flame in level"
    :key="flame"
    src="flame"
    data-testid="payout-bonus-flames__flame"
    class="payout-bonus-flames__flame block flex-none overflow-visible"
    :style="flame_style"
  />
</template>

<style scoped>
.payout-bonus-flames__flame :deep(path) {
  fill: currentColor;
  stroke: var(--color-reward-foil-highlight);
  stroke-width: 1.85;
  paint-order: stroke;
}
</style>
