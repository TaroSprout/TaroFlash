<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import UiIcon from '@/components/ui-kit/icon.vue'
import ScoreTally from './session-score/score-tally.vue'
import ScoreTrack, { type TrackFill } from './session-score/score-track.vue'
import { formatCount } from '@/utils/number'
import { useHeaderScoreMotion } from './composables/use-header-score-motion'

const { t } = useI18n()

const tally = useTemplateRef<InstanceType<typeof ScoreTally>>('tally')
const track = useTemplateRef<InstanceType<typeof ScoreTrack>>('track')
const target_mark = useTemplateRef<HTMLElement>('target_mark')

const { shown, target, score, reached } = useHeaderScoreMotion({
  points: () => tally.value?.points_el,
  fortune: () => tally.value?.fortune_el,
  mark: () => target_mark.value ?? undefined,
  track: () => track.value?.$el
})

const fills = computed<TrackFill[]>(() => [{ value: score.value, tone: 'base' }])

const target_label = computed(() => formatCount(target.value))

const track_label = computed(() => {
  if (!reached.value) return undefined

  return t('study-session.score.target-reached-label', { target: target_label.value })
})
</script>

<template>
  <div data-testid="session-header-score" class="-mb-4 flex flex-col items-center gap-1.5">
    <score-tally ref="tally" :points="shown.points" :fortune="shown.fortune" />

    <div
      v-if="target > 0"
      data-testid="session-header-score__target"
      class="flex w-full items-center gap-1.5"
    >
      <score-track
        ref="track"
        class="flex-1"
        :target="target"
        :fills="fills"
        :label="track_label"
      />
      <span
        ref="target_mark"
        data-testid="session-header-score__target-label"
        aria-hidden="true"
        class="font-display text-base leading-none text-ink-muted"
      >
        <ui-icon
          v-if="reached"
          data-testid="session-header-score__target-icon"
          src="award"
          class="size-4"
        />
        <template v-else>{{ target_label }}</template>
      </span>
    </div>
  </div>
</template>
