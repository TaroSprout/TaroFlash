<script setup lang="ts">
import {
  computed,
  onBeforeUnmount,
  onMounted,
  ref,
  useTemplateRef,
  type ComponentPublicInstance
} from 'vue'
import { useI18n } from 'vue-i18n'
import { TARGET_REACH } from '@shared/rewards'
import UiIcon from '@/components/ui-kit/icon.vue'
import { observeElementSize, readElementSize } from '@/layout-context'
import { formatCount } from '@/utils/number'
import { labelBlockers } from './label-blockers'
import { fitWindow, windowedAt } from './track-window'
import { useTrackSweep } from './use-track-sweep'

export type TrackFill = {
  value: number
  tone: 'base' | 'bonus' | 'gap'
}

export type TrackMark = {
  at: number
  label: string
  rank: number
  is_milestone: boolean
  icon?: string
}

type ScoreTrackProps = {
  target: number
  span?: number
  fills: readonly TrackFill[]
  marks?: readonly TrackMark[]
  eased?: boolean
}

type FillLayer = TrackFill & { order: number; from: number; reach: number }

type ElementRef = Element | ComponentPublicInstance | null

const PERCENT = 100

const TONE_CLASSES: Record<TrackFill['tone'], string> = {
  base: 'bg-(--color-accent-text)',
  bonus: 'bg-(--color-accent-text)/55',
  gap: ''
}

const GAP_STRIPES =
  'block size-full bgx-diagonal-stripes bgx-size-2 bgx-opacity-40 bgx-color-(--color-raised-pattern)'

const LABEL_GAP_PX = 6

const EASED_CLASSES = 'transition-[width] duration-200 ease-out motion-reduce:transition-none'

const { target, span = 1, fills, marks = [], eased = true } = defineProps<ScoreTrackProps>()

defineExpose({
  hide: () => hide(),
  sweep: (onStop?: (step: number) => void) => sweep(onStop),
  cancel: () => cancel()
})

const { t } = useI18n()

const frame = useTemplateRef<HTMLElement>('frame')
const rail = useTemplateRef<HTMLElement>('rail')
const marks_layer = useTemplateRef<HTMLElement>('marks_layer')

const fill_els: HTMLElement[] = []
const mark_els: HTMLElement[] = []
const label_els: HTMLElement[] = []

const track_width = ref(0)
const label_widths = ref<number[]>([])

const { hide, sweep, cancel, is_playing } = useTrackSweep({
  fills: sweepFills,
  marks: sweepMarks,
  view: sweepView
})

let unobserve: (() => void) | undefined

const max = computed(() => target * span)

const filled = computed(() => {
  const scored = fills.filter((fill) => !isAnchored(fill))
  const total = scored.reduce((sum, fill) => sum + Math.max(fill.value, 0), 0)

  return Math.min(total, max.value)
})

const ordered_layers = computed(() => fillLayersOf(fills, max.value))

const layers = computed(() => [...ordered_layers.value].reverse())

const track_window = computed(() => {
  const window_marks = marks.map((mark, index) => ({
    at: mark.at,
    width: label_widths.value[index] ?? 0
  }))

  return fitWindow({
    marks: window_marks,
    track_px: track_width.value,
    span,
    target_at: TARGET_REACH,
    gap_px: LABEL_GAP_PX
  })
})

const window_style = computed(() => ({
  '--track-from': track_window.value.from,
  '--track-to': track_window.value.to,
  '--track-span': span
}))

const blockers = computed(() => {
  const boxes = marks.map((mark, index) => {
    const center = windowedAt(mark.at, track_window.value) * track_width.value
    const half = (label_widths.value[index] ?? 0) / 2

    return { rank: mark.rank, left: center - half, right: center + half }
  })

  return labelBlockers(boxes)
})

const track_label = computed(() => {
  const target_label = formatCount(target)

  return t('study-session.score.target-track-label', { target: target_label })
})

onMounted(() => {
  if (!frame.value || marks.length === 0) return

  measure()
  unobserve = observeElementSize(frame.value, measure)
})

onBeforeUnmount(() => unobserve?.())

function fillLayersOf(track_fills: readonly TrackFill[], track_max: number): FillLayer[] {
  let reached = 0

  return track_fills.map((fill, order) => {
    const from = reached

    const value = Math.max(fill.value, 0)

    reached = Math.min(reached + value, track_max)

    return { ...fill, order, from: shareOf(from, track_max), reach: shareOf(reached, track_max) }
  })
}

function shareOf(value: number, track_max: number): number {
  if (track_max <= 0) return 0

  return value / track_max
}

function percentOf(share: number): string {
  return `${share * PERCENT}%`
}

function sweepFills() {
  return ordered_layers.value.flatMap((layer) => {
    const el = fill_els[layer.order]

    if (!el) return []

    return [{ el, from: layer.from * span, to: layer.reach * span, is_anchored: isAnchored(layer) }]
  })
}

function sweepMarks() {
  return marks.flatMap((mark, index) => {
    const el = mark_els[index]
    const label = label_els[index]

    if (!el || !label) return []

    return [
      {
        el,
        label,
        at: mark.at,
        blocker: blockerElOf(index),
        is_milestone: mark.is_milestone
      }
    ]
  })
}

function sweepView() {
  const windowed = [rail.value, marks_layer.value].filter((el) => el !== null)
  const start = { from: 0, to: TARGET_REACH }

  return { windowed, span, start, end: track_window.value }
}

function blockerElOf(index: number): HTMLElement | null {
  const blocker = blockers.value[index]

  if (blocker === null || blocker === undefined) return null

  return mark_els[blocker] ?? null
}

function measure() {
  if (!frame.value) return

  track_width.value = readElementSize(frame.value).width
  label_widths.value = label_els.map((el) => readElementSize(el).width)
}

function isLabelHidden(index: number): boolean {
  return !is_playing.value && blockers.value[index] !== null
}

function isAnchored(fill: TrackFill): boolean {
  return fill.tone === 'gap'
}

function fillStyle(layer: FillLayer) {
  if (!isAnchored(layer)) return { width: percentOf(layer.reach) }

  return { left: percentOf(layer.from), width: percentOf(layer.reach - layer.from) }
}

function keepEl(list: HTMLElement[], index: number, el: ElementRef) {
  if (el instanceof HTMLElement) list[index] = el
}
</script>

<template>
  <div data-testid="score-track">
    <div
      ref="frame"
      data-testid="score-track__frame"
      class="relative"
      :style="window_style"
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
          ref="rail"
          data-testid="score-track__rail"
          class="absolute inset-y-0 left-[calc(var(--track-from)_/_(var(--track-from)_-_var(--track-to))_*_100%)] w-[calc(var(--track-span)_/_(var(--track-to)_-_var(--track-from))_*_100%)]"
        >
          <div
            v-for="layer in layers"
            :key="layer.order"
            :ref="(el) => keepEl(fill_els, layer.order, el)"
            data-testid="score-track__fill"
            data-palette="purple"
            :data-tone="layer.tone"
            class="absolute inset-y-0 left-0 rounded-1"
            :class="[TONE_CLASSES[layer.tone], { [EASED_CLASSES]: eased }]"
            :style="fillStyle(layer)"
          >
            <span
              v-if="layer.tone === 'gap'"
              data-testid="score-track__stripes"
              :class="GAP_STRIPES"
            ></span>
          </div>
        </div>
      </div>

      <div
        v-if="marks.length > 0"
        ref="marks_layer"
        data-testid="score-track__marks"
        aria-hidden="true"
        class="absolute inset-x-0 top-0"
      >
        <div
          v-for="(mark, index) in marks"
          :key="mark.rank"
          :ref="(el) => keepEl(mark_els, index, el)"
          data-testid="score-track__mark"
          class="absolute -top-0.75 left-[min((var(--mark-at)_-_var(--track-from))_/_(var(--track-to)_-_var(--track-from))_*_100%,100%)] flex -translate-x-1/2 flex-col items-center gap-1"
          :style="{ '--mark-at': mark.at }"
        >
          <span class="h-3.5 w-0.5 rounded-0_5 bg-ink/40"></span>
          <span
            :ref="(el) => keepEl(label_els, index, el)"
            data-testid="score-track__label"
            class="flex items-center gap-0.5 font-display text-base leading-none whitespace-nowrap text-ink-muted"
            :class="{ 'opacity-0': isLabelHidden(index) }"
          >
            <ui-icon
              v-if="mark.icon"
              data-testid="score-track__label-icon"
              :src="mark.icon"
              class="size-4"
            />
            <span data-testid="score-track__label-text">{{ mark.label }}</span>
          </span>
        </div>
      </div>
    </div>
  </div>
</template>
