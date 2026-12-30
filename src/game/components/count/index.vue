<script setup lang="ts">
import { computed } from 'vue'
import { formatCount } from '@/utils/number'
import { COUNT_ICONS, COUNT_ICON_WIDTH, type CountKind } from './icons'

type CountProps = {
  count: number
  kind: CountKind
}

const { count, kind } = defineProps<CountProps>()

const icon = computed(() => COUNT_ICONS[kind])
</script>

<template>
  <div data-testid="count" class="flex items-center gap-2">
    <p
      data-testid="count__number"
      class="font-display text-[22px] leading-none whitespace-nowrap text-count"
    >
      {{ formatCount(count) }}
    </p>
    <div
      data-testid="count__icon"
      class="flex shrink-0 justify-center"
      :style="{ width: `${COUNT_ICON_WIDTH}px` }"
    >
      <img :src="icon.src" alt="" draggable="false" class="shrink-0" :class="icon.look" />
    </div>
  </div>
</template>
