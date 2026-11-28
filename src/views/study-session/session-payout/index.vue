<script setup lang="ts">
import { computed, onMounted, useTemplateRef } from 'vue'
import { DialogCardBody } from '@/components/layout-kit/dialog-card'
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

const stack = useTemplateRef('stack')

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
  deal: () => stack.value?.deal() ?? Promise.resolve(),
  cash: () => stack.value?.cash() ?? Promise.resolve(),
  cancel: () => stack.value?.cancel(),
  onFinished: () => emit('close')
})

onMounted(start)
</script>

<template>
  <dialog-card-body data-testid="session-payout" class="h-full w-full">
    <div
      data-testid="session-payout__content"
      class="flex flex-1 flex-col items-center justify-center gap-6"
    >
      <payout-score
        :segments="segments"
        :correct="summary.groups.correct.length"
        :total="summary.total"
        :new_count="summary.groups.new.length"
        :stage="stage"
        @open-stats="emit('open-stats')"
      />

      <payout-award-stack ref="stack" :awards="awards" :is_dealt="is_dealt" />
    </div>

    <payout-footer
      :has_awards="has_awards"
      :total_earned="total_earned"
      :balance_before="balance_before"
      :balance_after="balance_after"
      :balance_settled="balance_settled"
      @cash-out="cashOut"
      @close="emit('close')"
    />
  </dialog-card-body>
</template>
