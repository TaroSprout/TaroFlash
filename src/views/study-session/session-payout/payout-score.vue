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

const span = computed(() => trackEnd(result))

const fills = computed<TrackFill[]>(() => {
  const { points, fortune, target } = result
  const score = points * fortune
  const gap = target * span.value - score
  const scored: TrackFill[] = [
    { value: points, tone: 'base' },
    { value: score - points, tone: 'bonus' }
  ]

  return gap > 0 ? [...scored, { value: gap, tone: 'gap' }] : scored
})

const marks = computed(() => payoutMarks(result))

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
  <div data-testid="session-payout__score" class="flex flex-col items-center gap-2.5">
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
