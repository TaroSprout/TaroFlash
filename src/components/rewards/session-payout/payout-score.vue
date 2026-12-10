<script setup lang="ts">
import type { gsap } from 'gsap'
import { computed, onBeforeUnmount, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import UiButton from '@/components/ui-kit/button/index.vue'
import {
  fillScore,
  heroLeave,
  legendLeave,
  measureScore,
  morphScore,
  placeHero,
  placeScore,
  releaseScore,
  restScore,
  scoreCrossings,
  type ScoreParts
} from '@/utils/animations/payout-score'
import { popCount } from '@/utils/animations/session-header-score'
import { emitSfx } from '@/sfx/bus'
import { handBack } from '@/utils/motion/interrupt'
import { createMotionGroup } from '@/utils/motion/motion-group'
import type { Play } from '@/utils/motion/transition'
import type { PayoutStage, RatingSegment } from './payout'

type Running = {
  animation: gsap.core.Animation
  el: HTMLElement
}

type PayoutScoreProps = {
  segments: RatingSegment[]
  correct: number
  total: number
  new_count: number
  stage: PayoutStage
  has_awards: boolean
}

const CHEVRON = '.btn-icon--right'

const { segments, correct, total, new_count, stage, has_awards } = defineProps<PayoutScoreProps>()

defineExpose({ place, fill, morph, cancel })

const emit = defineEmits<{
  (e: 'open-stats'): void
}>()

const { t } = useI18n()

const hero = useTemplateRef<HTMLElement>('hero')
const dock = useTemplateRef<HTMLElement>('dock')
const track = useTemplateRef<HTMLElement>('track')
const plate = useTemplateRef<HTMLElement>('plate')
const label = useTemplateRef<HTMLElement>('label')

const entry_ticks = segments.map(({ count }) => (stage === 'score' ? 0 : count))
const ticks = ref<number[]>(entry_ticks)

const motions = createMotionGroup()
const pops = new Map<number, Running>()

let rest_y = 0

const score_shown = computed(() => stage === 'score' || !has_awards)

const labelled_segments = computed(() =>
  segments.map((segment, index) => ({
    ...segment,
    count: ticks.value[index] ?? segment.count,
    label: t(`session-payout.legend.${segment.key}`)
  }))
)

const undealt = computed(() =>
  segments.reduce(
    (sum, segment, index) =>
      segment.passed ? sum + segment.count - (ticks.value[index] ?? segment.count) : sum,
    0
  )
)

const shown_correct = computed(() => Math.max(0, correct - undealt.value))

onBeforeUnmount(cancel)

function ratingColor(key: RatingSegment['key']) {
  return `var(--color-rating-${key})`
}

function parts(): ScoreParts | undefined {
  if (!dock.value || !track.value || !plate.value) return

  const chevron = dock.value.querySelector<HTMLElement>(CHEVRON)
  const chrome = [has_awards ? label.value : null, chevron].filter((el) => el !== null)

  return { track: track.value, plate: plate.value, chrome }
}

function place(frame: HTMLElement) {
  const score_parts = parts()

  if (!dock.value || !score_parts) return

  const pose = measureScore(frame, dock.value, score_parts.track)

  rest_y = has_awards ? 0 : pose.y

  if (hero.value) placeHero(hero.value, pose)
  if (stage === 'score') placeScore(dock.value, score_parts, pose)
  else if (!has_awards) restScore(dock.value, rest_y)
}

function run(el: HTMLElement, motion: Play) {
  const animation = motion(el)

  return motions.track(el, animation)
}

function fill() {
  if (!track.value) return Promise.resolve()

  const counts = segments.map(({ count }) => count)
  const crossings = scoreCrossings(counts)
  const filling = fillScore(crossings, tick)

  return run(track.value, filling)
}

function tick(segment: number) {
  ticks.value = ticks.value.map((count, index) => (index === segment ? count + 1 : count))

  emitSfx('gesture.tick')
  pop(segment)
}

function pop(segment: number) {
  const key = segments[segment]?.key
  const el = dock.value?.querySelector<HTMLElement>(`[data-score-count="${key}"]`)

  if (!el) return

  const previous = pops.get(segment)
  if (previous) handBack(previous.animation, previous.el)

  const animation = popCount(el)
  pops.set(segment, { animation, el })
}

function morph() {
  const score_parts = parts()

  if (!dock.value || !score_parts) return Promise.resolve()

  const morphing = morphScore(score_parts, rest_y)

  return run(dock.value, morphing)
}

function cancel() {
  motions.handBackAll()
  for (const { animation, el } of pops.values()) handBack(animation, el)

  pops.clear()
  ticks.value = segments.map(({ count }) => count)

  const score_parts = parts()

  if (dock.value && score_parts) releaseScore(dock.value, score_parts, rest_y)
}
</script>

<template>
  <section data-testid="session-payout__score" class="flex w-full flex-col items-center">
    <div data-testid="session-payout__score-stage" class="relative w-full max-w-84">
      <transition :css="false" @leave="heroLeave">
        <div
          v-if="score_shown"
          ref="hero"
          data-testid="session-payout__score-heading"
          class="pointer-events-none absolute inset-x-0 bottom-full flex flex-col items-center gap-0.5"
          :class="has_awards ? '-mb-5' : 'mb-2.5'"
        >
          <span data-testid="session-payout__passed" class="text-8xl text-ink">
            {{ t('session-payout.score-heading', { correct: shown_correct, total }) }}
          </span>
          <span class="text-2xl text-ink-muted">{{ t('session-payout.passed-label') }}</span>
        </div>
      </transition>

      <div ref="dock" data-testid="session-payout__score-dock" class="relative">
        <ui-button
          neutral
          full-width
          icon-right="chevron-right"
          class="h-auto! [--btn-bg-color:transparent]! [&_.btn-content]:gap-4! [&_.btn-content]:py-2.5! [&_.btn-label]:flex-1 [&_.btn-icon--right]:relative"
          data-testid="session-payout__stats-button"
          :inert="stage === 'score' || undefined"
          :sfx="{ press: 'ui.press' }"
          @press="emit('open-stats')"
        >
          <span class="flex w-full flex-col items-start gap-2 text-left">
            <span
              ref="plate"
              aria-hidden="true"
              class="absolute inset-0 rounded-(--btn-border-radius) bg-raised"
            />
            <span
              ref="label"
              data-testid="session-payout__stats-label"
              :class="has_awards ? 'relative self-stretch text-center' : 'sr-only'"
            >
              {{ t('session-payout.stats-button', { correct, total, new: new_count }) }}
            </span>
            <span
              ref="track"
              data-testid="session-payout__bar"
              class="relative flex h-3.5 w-full gap-0.5"
            >
              <span
                v-for="segment in segments"
                :key="segment.key"
                :data-testid="`session-payout__bar-${segment.key}`"
                :data-rating="segment.key"
                class="h-full rounded-full"
                :style="{ flexGrow: segment.count, backgroundColor: ratingColor(segment.key) }"
              />
            </span>
            <transition :css="false" @leave="legendLeave">
              <span
                v-if="score_shown"
                data-testid="session-payout__legend"
                class="flex whitespace-nowrap"
                :class="
                  has_awards
                    ? 'absolute inset-x-0 top-full mt-3 justify-center gap-x-4'
                    : 'relative self-stretch justify-between gap-x-2'
                "
              >
                <span
                  v-for="segment in labelled_segments"
                  :key="segment.key"
                  :data-testid="`session-payout__legend-${segment.key}`"
                  class="flex items-center gap-1.5 text-base text-ink-muted"
                >
                  <span
                    :data-rating="segment.key"
                    class="size-2 rounded-full"
                    :style="{ backgroundColor: ratingColor(segment.key) }"
                  />
                  {{ segment.label }}
                  <span
                    :data-testid="`session-payout__legend-${segment.key}-count`"
                    :data-score-count="segment.key"
                    class="inline-block"
                  >
                    {{ segment.count }}
                  </span>
                </span>
              </span>
            </transition>
          </span>
        </ui-button>
      </div>
    </div>
  </section>
</template>
