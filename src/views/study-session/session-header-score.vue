<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import UiIcon from '@/components/ui-kit/icon.vue'
import UiBurst from '@/components/ui-kit/burst.vue'
import ScoreTally from './session-score/score-tally.vue'
import ScoreTrack, { type TrackFill } from './session-score/score-track.vue'
import { formatCount } from '@/utils/number'
import { useHeaderScoreMotion } from './composables/use-header-score-motion'

const { t } = useI18n()

const tally = useTemplateRef<InstanceType<typeof ScoreTally>>('tally')
const track = useTemplateRef<InstanceType<typeof ScoreTrack>>('track')
const target_mark = useTemplateRef<HTMLElement>('target_mark')

const { shown, target, score, reached, sparks } = useHeaderScoreMotion({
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
  <div data-testid="session-header-score" class="-mb-3 flex w-full flex-col items-center gap-2.5">
    <score-tally ref="tally" :points="shown.points" :fortune="shown.fortune" />

    <div
      v-if="target > 0"
      data-testid="session-header-score__target"
      class="flex h-2 w-full items-center gap-1.5"
    >
      <score-track
        ref="track"
        class="flex-1"
        :target="target"
        :fills="fills"
        :label="track_label"
      />
      <span
        data-testid="session-header-score__target-slot"
        class="relative grid place-items-center"
      >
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
            data-palette="purple"
            class="size-4 text-(--color-accent-text)"
          />
          <template v-else>{{ target_label }}</template>
        </span>
        <ui-burst
          v-if="sparks"
          :key="sparks"
          data-testid="session-header-score__burst"
          aria-hidden="true"
          data-palette="purple"
          size="xs"
          :width="3"
          class="pointer-events-none top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
        />
      </span>
    </div>
  </div>
</template>
