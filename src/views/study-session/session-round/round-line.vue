<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import UiIcon from '@/components/ui-kit/icon.vue'
import { formatCount } from '@/utils/number'
import type { RoundStop } from './round-path'

type RoundLineProps = {
  stop: RoundStop
}

const { stop } = defineProps<RoundLineProps>()

const { t } = useI18n()

const current_target = computed(() => {
  if (stop.kind !== 'current' || stop.target === null) return null

  const whole_target = Math.floor(stop.target)

  return formatCount(whole_target)
})

const finished_score = computed(() => {
  if (stop.kind !== 'finished') return null

  const score = formatCount(stop.score)
  const target = formatCount(stop.target)

  return t('study-session.round.finished-score', { score, target })
})
</script>

<template>
  <div data-testid="round-line" class="flex flex-col items-center font-display text-ink">
    <span
      data-testid="round-line__label"
      class="text-base tracking-wider uppercase"
      :class="{ invisible: current_target === null }"
    >
      {{ t('study-session.round.target-label') }}
    </span>
    <div data-testid="round-line__slot" class="flex h-10 items-center">
      <span v-if="current_target !== null" data-testid="round-line__value" class="text-6xl">
        {{ current_target }}
      </span>
      <span v-else-if="finished_score !== null" data-testid="round-line__value" class="text-6xl">
        {{ finished_score }}
      </span>
      <ui-icon
        v-else-if="stop.kind === 'locked'"
        data-testid="round-line__lock"
        src="lock"
        class="size-10"
      />
    </div>
  </div>
</template>
