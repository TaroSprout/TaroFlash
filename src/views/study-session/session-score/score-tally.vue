<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { FortuneMark } from '@/components/items'
import { currentLocale } from '@/i18n'
import { formatCount } from '@/utils/number'

type ScoreTallyProps = {
  points: number
  fortune: number
}

const { points, fortune } = defineProps<ScoreTallyProps>()

defineExpose({
  get points_el() {
    return points_el.value ?? undefined
  },
  get fortune_el(): HTMLElement | undefined {
    return fortune_mark.value?.$el
  }
})

const { t } = useI18n()

const points_el = useTemplateRef<HTMLElement>('points_el')
const fortune_mark = useTemplateRef<InstanceType<typeof FortuneMark>>('fortune_mark')

const points_label = computed(() => {
  const whole_points = Math.floor(points)

  return formatCount(whole_points)
})

const fortune_label = computed(() => formatFortune(fortune))

function formatFortune(value: number): string {
  const locale = currentLocale()
  const formatter = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })

  return formatter.format(value)
}
</script>

<template>
  <div data-testid="score-tally" class="flex items-center gap-1.5 font-display text-ink">
    <span ref="points_el" data-testid="score-tally__points" class="text-6xl leading-[0.8]">
      {{ points_label }}
    </span>
    <span data-testid="score-tally__times" aria-hidden="true" class="text-4xl">
      {{ t('study-session.score.times-label') }}
    </span>
    <span data-testid="score-tally__times-sr" class="sr-only">
      {{ t('study-session.score.times-sr-label') }}
    </span>
    <fortune-mark ref="fortune_mark" data-palette="purple" class="text-2xl">
      {{ fortune_label }}
    </fortune-mark>
  </div>
</template>
