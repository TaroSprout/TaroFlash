<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { sessionScore } from '@shared/rewards'
import { FortuneMark, PowerupCard, presentationOf } from '@/components/items'
import { currentLocale } from '@/i18n'
import { formatCount } from '@/utils/number'
import { useStudySessionContext } from './composables/study-session-context'

const { view } = useStudySessionContext()
const { session_score, session_loadout } = view

const { t } = useI18n()

const points_label = computed(() => {
  const points = session_score.value?.points ?? 0
  const whole_points = Math.floor(points)

  return formatCount(whole_points)
})

const fortune_label = computed(() => {
  const fortune = session_score.value?.fortune ?? sessionScore.base_fortune

  return formatFortune(fortune)
})

const loadout = computed(() =>
  session_loadout.value.map((key) => ({ key, ...presentationOf(key) }))
)

function formatFortune(fortune: number): string {
  const locale = currentLocale()
  const formatter = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })

  return formatter.format(fortune)
}
</script>

<template>
  <div data-testid="session-header-score" class="flex flex-col items-center gap-3.5">
    <div
      data-testid="session-header-score__tally"
      class="flex items-center gap-1.5 font-display text-ink"
    >
      <span data-testid="session-header-score__points" class="text-6xl leading-[0.8]">
        {{ points_label }}
      </span>
      <span data-testid="session-header-score__times" aria-hidden="true" class="text-4xl">
        {{ t('study-session.score.times-label') }}
      </span>
      <span data-testid="session-header-score__times-sr" class="sr-only">
        {{ t('study-session.score.times-sr-label') }}
      </span>
      <fortune-mark data-palette="purple" class="text-2xl">{{ fortune_label }}</fortune-mark>
    </div>

    <div v-if="loadout.length" data-testid="session-header-score__loadout" class="-mb-7 flex gap-2">
      <div
        v-for="(item, slot) in loadout"
        :key="slot"
        data-testid="session-header-score__loadout-card"
        :data-key="item.key"
        class="w-16"
      >
        <powerup-card :division="item.division" :palette="item.palette" :icon="item.icon" />
      </div>
    </div>
  </div>
</template>
