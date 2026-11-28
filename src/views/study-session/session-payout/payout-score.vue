<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import UiButton from '@/components/ui-kit/button/index.vue'
import { fadeLeave } from '@/utils/animations/fade'
import { payoutHeroTransition } from '@/utils/animations/payout-score'
import type { RatingSegment } from './payout'
import type { PayoutStage } from './use-payout-flow'

type PayoutScoreProps = {
  segments: RatingSegment[]
  correct: number
  total: number
  new_count: number
  stage: PayoutStage
}

const { segments, correct, total, new_count, stage } = defineProps<PayoutScoreProps>()

const emit = defineEmits<{
  (e: 'open-stats'): void
}>()

const { t } = useI18n()

const labelled_segments = computed(() =>
  segments.map((segment) => ({
    ...segment,
    label: t(`session-payout.legend.${segment.key}`)
  }))
)

function ratingColor(key: RatingSegment['key']) {
  return `var(--color-rating-${key})`
}
</script>

<template>
  <section
    data-testid="session-payout__score"
    class="flex w-full max-w-95 flex-col items-center gap-3"
  >
    <transition
      :css="false"
      @enter="payoutHeroTransition.onEnter"
      @leave="payoutHeroTransition.onLeave"
    >
      <div
        v-if="stage === 'score'"
        data-testid="session-payout__score-heading"
        class="flex items-baseline gap-2"
      >
        <span data-testid="session-payout__passed" class="text-5xl font-bold text-ink">
          {{ correct }}
        </span>
        <span class="text-lg text-ink-muted">{{ t('session-payout.passed-label') }}</span>
      </div>
    </transition>

    <ui-button
      neutral
      full-width
      icon-right="chevron-right"
      class="h-auto! max-w-84 [&_.btn-content]:gap-4! [&_.btn-content]:py-2.5! [&_.btn-label]:flex-1"
      data-testid="session-payout__stats-button"
      :sfx="{ press: 'ui.press' }"
      @press="emit('open-stats')"
    >
      <span class="flex w-full flex-col items-start gap-2 text-left">
        <span class="-mr-8.5 self-stretch text-center">
          {{ t('session-payout.stats-button', { correct, total, new: new_count }) }}
        </span>
        <span data-testid="session-payout__bar" class="flex h-3.5 w-full gap-0.5">
          <span
            v-for="segment in labelled_segments"
            :key="segment.key"
            :data-testid="`session-payout__bar-${segment.key}`"
            :data-rating="segment.key"
            class="h-full rounded-full"
            :style="{ flexGrow: segment.count, backgroundColor: ratingColor(segment.key) }"
          />
        </span>
      </span>
    </ui-button>

    <transition :css="false" @leave="fadeLeave">
      <ul
        v-if="stage === 'score'"
        data-testid="session-payout__legend"
        class="flex flex-wrap justify-center gap-x-4"
      >
        <li
          v-for="segment in labelled_segments"
          :key="segment.key"
          :data-testid="`session-payout__legend-${segment.key}`"
          class="flex items-center gap-1.5 text-base text-ink-muted"
        >
          <span
            :data-rating="segment.key"
            class="size-2 rounded-full"
            :style="{ backgroundColor: ratingColor(segment.key) }"
          />
          {{ segment.label }} {{ segment.count }}
        </li>
      </ul>
    </transition>
  </section>
</template>
