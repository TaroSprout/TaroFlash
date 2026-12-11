<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { FortuneMark } from '@/components/items'
import { currentLocale } from '@/i18n'
import { clamp } from '@/utils/clamp'
import { formatCount } from '@/utils/number'
import { useStudySessionContext } from './composables/study-session-context'
import { useHeaderScoreMotion } from './composables/use-header-score-motion'

const PERCENT = 100

const { view } = useStudySessionContext()
const { round_target } = view

const { t } = useI18n()

const points = useTemplateRef<HTMLElement>('points')
const fortune = useTemplateRef<InstanceType<typeof FortuneMark>>('fortune')

const { shown } = useHeaderScoreMotion({
  points: () => points.value ?? undefined,
  fortune: () => fortune.value?.$el
})

const points_label = computed(() => {
  const whole_points = Math.floor(shown.value.points)

  return formatCount(whole_points)
})

const fortune_label = computed(() => formatFortune(shown.value.fortune))

const score = computed(() => Math.floor(shown.value.points * shown.value.fortune))

const target = computed(() => round_target.value ?? 0)

const target_label = computed(() => formatCount(target.value))

const fill_width = computed(() => {
  if (target.value <= 0) return '0%'

  const share = score.value / target.value
  const fraction = clamp(share, 0, 1)

  return `${fraction * PERCENT}%`
})

function formatFortune(fortune: number): string {
  const locale = currentLocale()
  const formatter = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })

  return formatter.format(fortune)
}
</script>

<template>
  <div data-testid="session-header-score" class="-mb-4 flex flex-col items-center gap-1.5">
    <div
      data-testid="session-header-score__tally"
      class="flex items-center gap-1.5 font-display text-ink"
    >
      <span ref="points" data-testid="session-header-score__points" class="text-6xl leading-[0.8]">
        {{ points_label }}
      </span>
      <span data-testid="session-header-score__times" aria-hidden="true" class="text-4xl">
        {{ t('study-session.score.times-label') }}
      </span>
      <span data-testid="session-header-score__times-sr" class="sr-only">
        {{ t('study-session.score.times-sr-label') }}
      </span>
      <fortune-mark ref="fortune" data-palette="purple" class="text-2xl">
        {{ fortune_label }}
      </fortune-mark>
    </div>

    <div
      v-if="target > 0"
      data-testid="session-header-score__target"
      class="flex w-full items-center gap-1.5"
    >
      <div
        data-testid="session-header-score__track"
        role="progressbar"
        :aria-label="t('study-session.score.target-track-label', { target: target_label })"
        :aria-valuemin="0"
        :aria-valuemax="target"
        :aria-valuenow="Math.min(score, target)"
        class="relative h-2 flex-1 overflow-hidden rounded-1 bg-well"
      >
        <div
          data-testid="session-header-score__fill"
          data-palette="purple"
          class="absolute inset-y-0 left-0 rounded-1 bg-(--color-accent-text) transition-[width] duration-200 ease-out motion-reduce:transition-none"
          :style="{ width: fill_width }"
        ></div>
      </div>
      <span
        data-testid="session-header-score__target-label"
        aria-hidden="true"
        class="font-display text-base leading-none text-ink-muted"
      >
        {{ target_label }}
      </span>
    </div>
  </div>
</template>
