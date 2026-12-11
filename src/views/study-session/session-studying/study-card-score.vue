<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { FortuneMark } from '@/components/items'
import { currentLocale } from '@/i18n'
import { formatCount } from '@/utils/number'
import { cardScoreEnter, cardScoreLeave } from '@/utils/animations/card-score'
import { motionTransition } from '@/utils/motion/transition'
import type { ScoreShown } from '../machine/screen-effects'

type StudyCardScoreProps = {
  shown: ScoreShown
  visible: boolean
}

const { shown, visible } = defineProps<StudyCardScoreProps>()

defineExpose({
  points: () => points_el.value ?? undefined,
  fortune: () => fortune_el.value?.$el as HTMLElement | undefined
})

const { t } = useI18n()

const points_el = useTemplateRef<HTMLElement>('points')
const fortune_el = useTemplateRef<InstanceType<typeof FortuneMark>>('fortune')
const fade = motionTransition(cardScoreEnter, cardScoreLeave)

const points_label = computed(() => {
  const whole_points = Math.floor(shown.points)

  return formatCount(whole_points)
})

const fortune_label = computed(() => {
  const locale = currentLocale()
  const formatter = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  })

  return formatter.format(shown.fortune)
})
</script>

<template>
  <Transition :css="false" @enter="fade.onEnter" @leave="fade.onLeave">
    <div v-show="visible" data-testid="study-card-score" class="flex items-center gap-2 text-xl">
      <span
        ref="points"
        data-testid="study-card-score__points"
        aria-hidden="true"
        class="font-display text-ink-muted"
      >
        {{ t('study-session.card-score.points-label', { amount: points_label }) }}
      </span>
      <fortune-mark ref="fortune" variant="ink" data-palette="purple" aria-hidden="true">
        {{ t('study-session.card-score.fortune-label', { amount: fortune_label }) }}
      </fortune-mark>
      <span data-testid="study-card-score__sr" class="sr-only">
        {{
          t('study-session.card-score.sr-label', { points: points_label, fortune: fortune_label })
        }}
      </span>
    </div>
  </Transition>
</template>
