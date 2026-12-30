<script setup lang="ts">
import { formatCount } from '@/utils/number'

type TallyKind = 'score' | 'target'

type TallyProps = {
  count: number
  kind: TallyKind
}

const { count, kind } = defineProps<TallyProps>()

const KIND_CLASSES: Record<TallyKind, string> = {
  score: 'text-[28px] text-round-score',
  target: 'text-[13px] text-round-target'
}
</script>

<template>
  <p
    data-testid="tally"
    class="font-display leading-none whitespace-nowrap"
    :class="KIND_CLASSES[kind]"
  >
    {{ formatCount(count) }}
  </p>
</template>
