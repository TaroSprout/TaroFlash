<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatCount } from '@/utils/number'

export type TrackFill = {
  value: number
  tone: 'base' | 'bonus'
}

export type TrackMark = {
  at: number
  label: string
}

type ScoreTrackProps = {
  target: number
  span?: number
  fills: readonly TrackFill[]
  marks?: readonly TrackMark[]
}

type FillLayer = TrackFill & { width: string }

const PERCENT = 100

const TONE_CLASSES: Record<TrackFill['tone'], string> = {
  base: 'bg-(--color-accent-text)',
  bonus: 'bg-(--color-accent-text)/55'
}

const { target, span = 1, fills, marks = [] } = defineProps<ScoreTrackProps>()

const { t } = useI18n()

const max = computed(() => target * span)

const filled = computed(() => {
  const total = fills.reduce((sum, fill) => sum + Math.max(fill.value, 0), 0)

  return Math.min(total, max.value)
})

const layers = computed(() => fillLayersOf(fills, max.value).reverse())

const track_label = computed(() => {
  const target_label = formatCount(target)

  return t('study-session.score.target-track-label', { target: target_label })
})

function fillLayersOf(track_fills: readonly TrackFill[], track_max: number): FillLayer[] {
  let reached = 0

  return track_fills.map((fill) => {
    reached = Math.min(reached + Math.max(fill.value, 0), track_max)

    return { ...fill, width: shareOf(reached, track_max) }
  })
}

function shareOf(value: number, track_max: number): string {
  if (track_max <= 0) return '0%'

  return `${(value / track_max) * PERCENT}%`
}

function markLeft(mark: TrackMark): string {
  return `${(mark.at / span) * PERCENT}%`
}
</script>

<template>
  <div data-testid="score-track">
    <div
      data-testid="score-track__frame"
      class="relative"
      :class="{ 'pb-[calc(--spacing(1.75)+var(--text-base))]': marks.length > 0 }"
    >
      <div
        data-testid="score-track__bar"
        role="progressbar"
        :aria-label="track_label"
        :aria-valuemin="0"
        :aria-valuemax="max"
        :aria-valuenow="filled"
        class="relative h-2 overflow-hidden rounded-1 bg-well"
      >
        <div
          v-for="(layer, index) in layers"
          :key="index"
          data-testid="score-track__fill"
          data-palette="purple"
          :data-tone="layer.tone"
          class="absolute inset-y-0 left-0 rounded-1 transition-[width] duration-200 ease-out motion-reduce:transition-none"
          :class="TONE_CLASSES[layer.tone]"
          :style="{ width: layer.width }"
        ></div>
      </div>

      <div
        v-if="marks.length > 0"
        data-testid="score-track__marks"
        aria-hidden="true"
        class="absolute inset-x-0 top-0"
      >
        <div
          v-for="mark in marks"
          :key="mark.at"
          data-testid="score-track__mark"
          class="absolute -top-0.75 flex -translate-x-1/2 flex-col items-center gap-1"
          :style="{ left: markLeft(mark) }"
        >
          <span class="h-3.5 w-0.5 rounded-0_5 bg-ink/40"></span>
          <span class="font-display text-base leading-none whitespace-nowrap text-ink-muted">
            {{ mark.label }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>
