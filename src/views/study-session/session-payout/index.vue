<script setup lang="ts">
import { computed, onMounted, useTemplateRef } from 'vue'
import PayoutScore from './payout-score.vue'
import PayoutAwardStack from './payout-award-stack.vue'
import PayoutFooter from './payout-footer.vue'
import { aggregateSession } from '@/views/study-session/session-summary/aggregate'
import { usePayoutFlow } from './use-payout-flow'
import {
  balanceAfter,
  balanceBefore,
  balanceSettled,
  buildAwards,
  ratingSegments,
  dealSfx,
  totalEarned
} from './payout'
import { useDeckResolution } from '@/views/study-session/deck-resolution'
import { useCapabilities } from '@/api/capabilities'
import type { CardReviewResult } from '@type/study-session'
import type { StudyEarnings } from '@/views/study-session/composables/use-study-rewards'

type SessionPayoutProps = {
  results: CardReviewResult[]
  earnings: StudyEarnings | null
}

const { results, earnings } = defineProps<SessionPayoutProps>()

const emit = defineEmits<{
  (e: 'open-stats'): void
  (e: 'close'): void
}>()

const { thresholdFor } = useDeckResolution()
const { isLive } = useCapabilities()

const frame = useTemplateRef<HTMLElement>('frame')
const score = useTemplateRef('score')
const stack = useTemplateRef('stack')
const footer = useTemplateRef('footer')

const summary = computed(() => aggregateSession(results, thresholdFor))
const segments = computed(() => ratingSegments(results))

const live_earnings = computed(() => (isLive('session_rewards', false) ? earnings : null))
const awards = computed(() => buildAwards(live_earnings.value))
const total_earned = computed(() => totalEarned(awards.value))
const balance_after = computed(() => balanceAfter(live_earnings.value))
const balance_before = computed(() => balanceBefore(live_earnings.value, awards.value))
const balance_settled = computed(() => balanceSettled(live_earnings.value))
const has_awards = computed(() => awards.value.length > 0)

const { stage, is_dealt, start, cashOut } = usePayoutFlow({
  award_count: () => awards.value.length,
  fill: () => score.value?.fill() ?? Promise.resolve(),
  morph: () => score.value?.morph() ?? Promise.resolve(),
  deal: () => stack.value?.deal() ?? Promise.resolve(),
  cash: () => stack.value?.cash() ?? Promise.resolve(),
  cancel: () => {
    score.value?.cancel()
    stack.value?.cancel()
  },
  onDealt: () => {
    const entrance_sfx = dealSfx(awards.value.length)

    stack.value?.rise()
    footer.value?.reveal(entrance_sfx)
  },
  onFinished: () => emit('close')
})

onMounted(() => {
  if (frame.value) score.value?.place(frame.value)

  start()
})
</script>

<template>
  <div
    ref="frame"
    data-testid="session-payout"
    class="flex flex-col items-center gap-6 pt-[calc(var(--dialog-px)+env(safe-area-inset-top))] pb-(--dialog-px)"
  >
    <payout-score
      ref="score"
      :segments="segments"
      :correct="summary.groups.correct.length"
      :total="summary.total"
      :new_count="summary.groups.new.length"
      :stage="stage"
      :has_awards="has_awards"
      @open-stats="emit('open-stats')"
    />

    <div
      data-testid="session-payout__content"
      class="flex min-h-0 w-full flex-1 flex-col items-center justify-center"
    >
      <payout-award-stack ref="stack" :awards="awards" :is_dealt="is_dealt" />
    </div>

    <payout-footer
      ref="footer"
      :has_awards="has_awards"
      :is_dealt="is_dealt"
      :total_earned="total_earned"
      :balance_before="balance_before"
      :balance_after="balance_after"
      :balance_settled="balance_settled"
      @cash-out="cashOut"
      @close="emit('close')"
    />
  </div>
</template>
