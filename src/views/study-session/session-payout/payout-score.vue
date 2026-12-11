<script setup lang="ts">
import { computed } from 'vue'
import ScoreTally from '../session-score/score-tally.vue'
import ScoreTrack, { type TrackFill } from '../session-score/score-track.vue'
import { LADDER_SPAN, payoutMarks, type PayoutResult } from './payout'

type PayoutScoreProps = {
  result: PayoutResult
}

const { result } = defineProps<PayoutScoreProps>()

const fills = computed<TrackFill[]>(() => {
  const { points, fortune } = result
  const bonus = points * fortune - points

  return [
    { value: points, tone: 'base' },
    { value: bonus, tone: 'bonus' }
  ]
})

const marks = computed(() => payoutMarks(result))
</script>

<template>
  <div data-testid="session-payout__score" class="flex flex-col items-center gap-4">
    <score-tally :points="result.points" :fortune="result.fortune" />
    <score-track
      class="w-full"
      :target="result.target"
      :span="LADDER_SPAN"
      :fills="fills"
      :marks="marks"
    />
  </div>
</template>
