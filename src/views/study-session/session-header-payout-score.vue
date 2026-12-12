<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import PayoutScore from './session-payout/payout-score.vue'
import type { PayoutResult } from './session-payout/payout'
import type { PayoutScoreHandle } from './composables/payout-score-relay'
import { useStudySessionContext } from './composables/study-session-context'

type SessionHeaderPayoutScoreProps = {
  result: PayoutResult
  is_dealt: boolean
}

const { result, is_dealt } = defineProps<SessionHeaderPayoutScoreProps>()

const { handles } = useStudySessionContext()

const score = useTemplateRef('score')

const score_handle: PayoutScoreHandle = {
  sweep: () => score.value?.sweep() ?? Promise.resolve(),
  cancel: () => score.value?.cancel()
}

onMounted(() => handles.registerPayoutScore(score_handle))

onBeforeUnmount(() => handles.unregisterPayoutScore(score_handle))
</script>

<template>
  <div data-testid="session-header__payout-score" class="w-full">
    <payout-score ref="score" :result="result" :is_dealt="is_dealt" />
  </div>
</template>
