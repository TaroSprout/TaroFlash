<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatCount } from '@/utils/number'
import RoundCard from './round-card.vue'
import { useStudySessionContext } from '../composables/study-session-context'

const { view } = useStudySessionContext()
const { round_target } = view

const { t } = useI18n()

const target_label = computed(() => {
  if (round_target.value === null) return null

  const whole_target = Math.floor(round_target.value)

  return formatCount(whole_target)
})
</script>

<template>
  <div
    data-testid="session-round"
    class="flex h-full w-full flex-col items-center justify-center gap-4"
  >
    <round-card class="w-(--card-w-full) max-w-full" />
    <div
      v-if="target_label !== null"
      data-testid="session-round__target"
      class="flex flex-col items-center font-display text-ink"
    >
      <span data-testid="session-round__target-label" class="text-base tracking-wider uppercase">
        {{ t('study-session.round.target-label') }}
      </span>
      <span data-testid="session-round__target-value" class="text-6xl">
        {{ target_label }}
      </span>
    </div>
  </div>
</template>
