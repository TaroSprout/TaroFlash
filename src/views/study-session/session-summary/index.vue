<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { Rating } from 'ts-fsrs'
import { useI18n } from 'vue-i18n'
import UiButton from '@/components/ui-kit/button/index.vue'
import UiPaperclips from '@/components/ui-kit/paperclips.vue'
import { DialogCardBody } from '@/components/layout-kit/dialog-card'
import StatsPanel from './stats-panel.vue'
import { aggregateSession, type SummaryCategory } from './aggregate'
import { usePayoutFlow } from '@/views/study-session/composables/use-payout-flow'
import { useDeckResolution } from '@/views/study-session/deck-resolution'
import { useCapabilities } from '@/api/capabilities'
import type { CardReviewResult } from '@type/study-session'
import type { StudyEarnings } from '@/views/study-session/composables/use-study-rewards'

type SessionSummaryProps = {
  results: CardReviewResult[]
  earnings: StudyEarnings | null
  stats_open: boolean
}

type RatingSegment = {
  key: 'again' | 'hard' | 'good' | 'easy'
  palette: 'red' | 'orange' | 'green' | 'blue'
  rating: number
}

const SEGMENTS: RatingSegment[] = [
  { key: 'again', palette: 'red', rating: Rating.Again },
  { key: 'hard', palette: 'orange', rating: Rating.Hard },
  { key: 'good', palette: 'green', rating: Rating.Good },
  { key: 'easy', palette: 'blue', rating: Rating.Easy }
]

const { results, earnings } = defineProps<SessionSummaryProps>()

const emit = defineEmits<{
  (e: 'open-category', category: SummaryCategory): void
  (e: 'open-stats'): void
  (e: 'close'): void
}>()

const { t } = useI18n()
const { thresholdFor } = useDeckResolution()
const { isLive } = useCapabilities()

const summary = computed(() => aggregateSession(results, thresholdFor))

const passed_count = computed(() => summary.value.groups.correct.length)
const new_count = computed(() => summary.value.groups.new.length)

const segments = computed(() =>
  SEGMENTS.map((segment) => ({
    ...segment,
    label: t(`study.flashcard.rating.${segment.key === 'again' ? 'fail' : segment.key}-button`),
    count: results.filter((result) => ratingOf(result) === segment.rating).length
  }))
)

const live_earnings = computed(() => (isLive('session_rewards', false) ? earnings : null))

const awards = computed(() => {
  const live = live_earnings.value

  if (!live) return []

  return [
    { key: 'base', label: t('session-summary.earnings.heading'), amount: live.base },
    { key: 'bonus', label: t('session-summary.earnings.bonus-label'), amount: live.bonus }
  ].filter((award) => award.amount > 0)
})

const total_earned = computed(() => awards.value.reduce((sum, award) => sum + award.amount, 0))

const balance_after = computed(() => live_earnings.value?.balance ?? 0)
const balance_before = computed(() => balance_after.value - total_earned.value)

const has_awards = computed(() => awards.value.length > 0)

const { is_cashing, is_dealt, start, cashOut } = usePayoutFlow({
  award_count: () => awards.value.length,
  onFinished: () => emit('close')
})

onMounted(start)

function ratingOf(result: CardReviewResult) {
  return result.rating ?? (result.passed ? Rating.Good : Rating.Again)
}

function awardClass() {
  if (is_cashing.value) return 'opacity-0 -translate-y-4'
  if (is_dealt.value) return 'opacity-100 translate-y-0'

  return 'opacity-0 translate-y-4'
}

function awardDelay(index: number) {
  return is_dealt.value ? `${index * 200}ms` : '0ms'
}
</script>

<template>
  <dialog-card-body data-testid="session-summary" class="h-full w-full">
    <stats-panel
      v-if="stats_open"
      class="w-full max-w-95 mx-auto my-auto"
      :summary="summary"
      @select="emit('open-category', $event)"
    />

    <div
      v-else
      data-testid="session-summary__content"
      class="flex flex-1 flex-col items-center justify-center gap-6"
    >
      <section
        data-testid="session-summary__score"
        class="flex w-full max-w-95 flex-col items-center gap-3"
      >
        <div class="flex items-baseline gap-2">
          <span data-testid="session-summary__passed" class="text-5xl font-bold text-ink">
            {{ passed_count }}
          </span>
          <span class="text-lg text-ink-muted">{{ t('session-summary.payout.passed-label') }}</span>
        </div>

        <ui-button
          neutral
          full-width
          data-testid="session-summary__stats-button"
          :sfx="{ press: 'ui.press' }"
          @press="emit('open-stats')"
        >
          <span class="flex w-full flex-col gap-2">
            <span data-testid="session-summary__bar" class="flex h-3 w-full gap-0.5">
              <span
                v-for="segment in segments"
                :key="segment.key"
                :data-testid="`session-summary__bar-${segment.key}`"
                :data-palette="segment.palette"
                class="h-full rounded-full bg-(--color-accent)"
                :style="{ flexGrow: segment.count }"
              />
            </span>
            <span>
              {{
                t('session-summary.payout.stats-button', {
                  correct: passed_count,
                  total: summary.total,
                  new: new_count
                })
              }}
            </span>
          </span>
        </ui-button>

        <ul data-testid="session-summary__legend" class="flex flex-wrap justify-center gap-x-4">
          <li
            v-for="segment in segments"
            :key="segment.key"
            :data-testid="`session-summary__legend-${segment.key}`"
            class="flex items-center gap-1.5 text-sm text-ink-muted"
          >
            <span :data-palette="segment.palette" class="size-2 rounded-full bg-(--color-accent)" />
            {{ segment.label }} {{ segment.count }}
          </li>
        </ul>
      </section>

      <section
        v-if="has_awards"
        data-testid="session-summary__awards"
        class="flex flex-col items-center"
      >
        <div
          v-for="(award, index) in awards"
          :key="award.key"
          :data-testid="`session-summary__award-${award.key}`"
          class="flex w-56 items-center justify-between rounded-4 bg-raised px-4 py-3 shadow transition-all duration-300 motion-reduce:transition-none not-first:-mt-3"
          :class="awardClass()"
          :style="{ transitionDelay: awardDelay(index), zIndex: index }"
        >
          <span class="text-base text-ink">{{ award.label }}</span>
          <ui-paperclips class="text-xl font-bold" :amount="award.amount" />
        </div>
      </section>
    </div>

    <div
      v-if="!stats_open"
      data-testid="session-summary__footer"
      class="mx-auto flex w-full max-w-95 flex-col items-center gap-3"
    >
      <div
        v-if="has_awards"
        data-testid="session-summary__balance"
        class="flex items-center gap-2 text-ink-muted"
      >
        <ui-paperclips :amount="balance_before" />
        <span aria-hidden="true">→</span>
        <ui-paperclips :amount="balance_after" />
      </div>

      <ui-button
        v-if="has_awards"
        data-testid="session-summary__cash-out"
        full-width
        size="xl"
        :sfx="{ press: 'nav.page-forward' }"
        @press="cashOut"
      >
        <span class="flex items-center gap-2">
          {{ t('session-summary.payout.cash-out-button') }}
          <ui-paperclips :amount="total_earned" />
        </span>
      </ui-button>

      <ui-button
        v-else
        neutral
        data-testid="session-summary__close"
        full-width
        size="xl"
        :sfx="{ press: 'nav.page-forward' }"
        @press="emit('close')"
      >
        {{ t('session-summary.close-button') }}
      </ui-button>
    </div>
  </dialog-card-body>
</template>
