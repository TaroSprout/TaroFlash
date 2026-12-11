<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import ScoreTally from './session-score/score-tally.vue'
import ScoreTrack, { type TrackFill } from './session-score/score-track.vue'
import { formatCount } from '@/utils/number'
import { useStudySessionContext } from './composables/study-session-context'
import { useHeaderScoreMotion } from './composables/use-header-score-motion'

const { view } = useStudySessionContext()
const { round_target } = view

const tally = useTemplateRef<InstanceType<typeof ScoreTally>>('tally')

const { shown } = useHeaderScoreMotion({
  points: () => tally.value?.points_el,
  fortune: () => tally.value?.fortune_el
})

const score = computed(() => Math.floor(shown.value.points * shown.value.fortune))

const fills = computed<TrackFill[]>(() => [{ value: score.value, tone: 'base' }])

const target = computed(() => round_target.value ?? 0)

const target_label = computed(() => formatCount(target.value))
</script>

<template>
  <div data-testid="session-header-score" class="-mb-4 flex flex-col items-center gap-1.5">
    <score-tally ref="tally" :points="shown.points" :fortune="shown.fortune" />

    <div
      v-if="target > 0"
      data-testid="session-header-score__target"
      class="flex w-full items-center gap-1.5"
    >
      <score-track class="flex-1" :target="target" :fills="fills" />
      <span
        data-testid="session-header-score__target-label"
        aria-hidden="true"
        class="font-display text-base leading-none text-ink-muted"
      >
        {{ target_label }}
      </span>
    </div>
  </div>
</template>
