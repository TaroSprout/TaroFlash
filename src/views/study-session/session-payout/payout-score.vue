<script setup lang="ts">
import { computed, onMounted, useTemplateRef } from 'vue'
import { dealSfx } from '@/components/rewards'
import { emitSfx } from '@/sfx/bus'
import ScoreTally from '../session-score/score-tally.vue'
import ScoreTrack, { type TrackFill } from '../session-score/score-track.vue'
import { payoutMarks, trackEnd, type PayoutResult } from './payout'

type PayoutScoreProps = {
  result: PayoutResult
  is_dealt: boolean
}

const { result, is_dealt } = defineProps<PayoutScoreProps>()

defineExpose({ sweep, cancel })

const track = useTemplateRef<InstanceType<typeof ScoreTrack>>('track')

const fills = computed<TrackFill[]>(() => {
  const { points, fortune } = result
  const bonus = points * fortune - points

  return [
    { value: points, tone: 'base' },
    { value: bonus, tone: 'bonus' }
  ]
})

const marks = computed(() => payoutMarks(result))

const span = computed(() => trackEnd(result))

onMounted(() => {
  if (!is_dealt) track.value?.hide()
})

function sweep(): Promise<void> {
  return track.value?.sweep(chime) ?? Promise.resolve()
}

function chime(step: number) {
  const role = dealSfx(step)

  emitSfx(role)
}

function cancel() {
  track.value?.cancel()
}
</script>

<template>
  <div data-testid="session-payout__score" class="flex flex-col items-center gap-4">
    <score-tally :points="result.points" :fortune="result.fortune" />
    <score-track
      ref="track"
      class="w-full"
      :eased="false"
      :target="result.target"
      :span="span"
      :fills="fills"
      :marks="marks"
    />
  </div>
</template>
