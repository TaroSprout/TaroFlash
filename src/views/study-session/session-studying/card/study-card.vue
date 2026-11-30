<script setup lang="ts">
import Card from '@/components/card/index.vue'
import UiIcon from '@/components/ui-kit/icon.vue'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { type Grade, Rating } from 'ts-fsrs'
import { emitSfx } from '@/sfx/bus'
import {
  CARD_FLING_DURATION,
  CARD_SNAP_BACK_DURATION,
  flingCardAway,
  snapCardBack
} from '@/utils/animations/card-fling'
import { useGestures } from '@/composables/ui'
import { useShortcuts } from '@/stores/shortcuts'
import { useI18n } from 'vue-i18n'
import { useStudySessionContext } from '@/views/study-session/composables/study-session-context'
import { SWIPE_DISTANCE_THRESHOLD, useCardDrag } from '@/views/study-session/composables/card-drag'

const DRAG_RATING_CONFIG = {
  [Rating.Hard]: { icon: 'smiley-unhappy', label_key: 'study.flashcard.rating.hard-button' },
  [Rating.Good]: { icon: 'smiley-happy', label_key: 'study.flashcard.rating.good-button' },
  [Rating.Easy]: { icon: 'smiley-very-happy', label_key: 'study.flashcard.rating.easy-button' }
} as const

type StudyCardProps = {
  card?: Card
  side: CardSide
  /** Projected next-review label per grade, frozen per active card upstream so it doesn't drift mid-drag. */
  rating_labels?: Record<Grade, string>
  show_all_ratings?: boolean
  cover_override?: DeckCover
  departing?: boolean
}

const {
  card,
  side,
  rating_labels,
  show_all_ratings,
  cover_override,
  departing = false
} = defineProps<StudyCardProps>()

const { decks: resolution, handles, dispatch } = useStudySessionContext()
const { registerActiveCard, unregisterActiveCard } = handles

const emit = defineEmits<{
  (e: 'started'): void
  (e: 'side-changed'): void
  (e: 'drag-progress', progress: number, duration: number): void
  (e: 'drag-rating', grade: Grade | null): void
}>()

const { t } = useI18n()

const FLIP_THRESHOLD = 10

const card_ref = ref<InstanceType<typeof Card> | null>(null)
const drag = useCardDrag({
  show_all_ratings: () => show_all_ratings,
  onPrimed: (grade) => emit('drag-rating', grade)
})
const { card_offset, drag_rating } = drag

const is_dragging = ref(false)
const is_flipping = ref(false)
let fling_answered = false

const { register } = useGestures()
const shortcuts = useShortcuts('study-card')

const card_handle = { fling: rate, el: () => card_ref.value?.$el as HTMLElement | undefined }

const appearance = computed(() => resolution.appearanceFor(card?.deck_id))

const passVisible = computed(() => card_offset.value > SWIPE_DISTANCE_THRESHOLD)
const failVisible = computed(() => card_offset.value < -SWIPE_DISTANCE_THRESHOLD)
const drag_rating_config = computed(
  () => DRAG_RATING_CONFIG[drag_rating.value as keyof typeof DRAG_RATING_CONFIG]
)

onMounted(() => {
  const el = card_ref.value?.$el as HTMLElement | null

  if (!el) return

  register(el, {
    onStart: () => startDrag(el),
    onMove: ({ dx, dy }) => handleDrag(el, dx, dy),
    onEnd: (result) => endDrag(el, result),
    onCancel: () => snapBack(el)
  })
  el.addEventListener('mousedown', onCardMouseDown)

  shortcuts.register({ combo: 'arrowright', handler: () => swipe(el, 1) })
  shortcuts.register({ combo: 'arrowleft', handler: () => swipe(el, -1) })
  shortcuts.register({ combo: 'space', handler: () => triggerCardFlip() })

  registerActiveCard(card_handle)
})

onUnmounted(() => unregisterActiveCard(card_handle))

function rate(grade: Grade) {
  const el = card_ref.value?.$el as HTMLElement | null

  if (!el) return

  fling_answered = true
  flingCard(el, grade)
}

function requestGrade(el: HTMLElement, grade: Grade) {
  fling_answered = false
  dispatch({ type: 'intent', intent: { kind: 'grade', grade } })

  if (!fling_answered) snapBack(el)
}

/**
 * Flips the card face. No-ops while the outgoing face is still rotating out,
 * so spamming space mid-flip can't replay the flip sfx.
 */
function triggerCardFlip() {
  if (departing || is_flipping.value) return

  is_flipping.value = true
  if (side === 'cover') emit('started')
  else emit('side-changed')
}

function flingCard(el: HTMLElement, grade: Grade) {
  const direction = grade === Rating.Again ? -1 : 1

  drag.release()

  const distance = window.innerWidth + el.getBoundingClientRect().width

  flingCardAway(el, direction, distance, onLanded)
  emit('drag-progress', 1, CARD_FLING_DURATION)

  emitSfx(grade === Rating.Again ? 'card.grade-again' : 'card.grade-good')
}

function onLanded() {
  drag.land()
  dispatch({ type: 'fling-landed' })
}

function startDrag(el: HTMLElement) {
  if (departing) return

  el.style.transition = 'none'
}

/** Tracks the card position and tilt while the user is dragging. */
function handleDrag(el: HTMLElement, dx: number, dy: number) {
  if (departing || side === 'cover') return

  is_dragging.value = Math.abs(dx) > FLIP_THRESHOLD
  el.style.transform = `translateX(${dx}px) rotate(${dx / 10}deg)`

  const progress = drag.track(dx, dy)

  emit('drag-progress', progress, 0)
}

/**
 * Routes a finished pointer gesture. A tap (barely any movement) flips the
 * card; a long horizontal swipe flings it; anything in between snaps back.
 * Driving the flip from the pointer pipeline — rather than a DOM `mouseup` —
 * avoids relying on synthetic mouse events, which touch browsers suppress once
 * the gesture has called `preventDefault`/`setPointerCapture` (the cause of the
 * mobile "tap twice to flip" bug).
 */
function endDrag(el: HTMLElement, { dx, dy }: { dx: number; dy: number }) {
  if (departing || is_flipping.value) return

  if (isTap(dx, dy)) {
    // Skip the flip only for a real surviving selection — a plain tap already collapsed it on mousedown.
    const sel = window.getSelection()

    if (sel && !sel.isCollapsed) return

    triggerCardFlip()
    return
  }

  if (side === 'cover') return

  const grade = drag.releasedGrade(dx)

  if (grade === null) return snapBack(el)

  requestGrade(el, grade)
}

/** A gesture that barely moved in either axis — a tap, not a drag. */
function isTap(dx: number, dy: number) {
  return Math.abs(dx) < FLIP_THRESHOLD && Math.abs(dy) < FLIP_THRESHOLD
}

/**
 * Spamming the flip racks up the browser's click counter, whose double/triple
 * clicks word- and line-select the card content. Suppresses the default
 * selection on those multi-clicks only — a single click (and a deliberate
 * click-drag to select) keeps `detail === 1`, so manual selection still works.
 */
function onCardMouseDown(e: MouseEvent) {
  if (e.detail > 1) e.preventDefault()
}

/** Flings the card in a direction (keyboard shortcut entry point). */
function swipe(el: HTMLElement, direction: number) {
  if (departing || side === 'cover' || is_flipping.value) return

  requestGrade(el, direction > 0 ? Rating.Good : Rating.Again)
}

/** Animates the card back to its resting position and clears drag state. */
function snapBack(el: HTMLElement) {
  if (departing) return

  snapCardBack(el, onRested)
  drag.settle()
  emit('drag-progress', 0, CARD_SNAP_BACK_DURATION)
}

function onRested() {
  is_dragging.value = false
}
</script>

<template>
  <div class="relative">
    <card
      ref="card_ref"
      data-testid="study-card"
      class="z-10 w-(--card-w-full)"
      :class="is_dragging ? 'cursor-grabbing' : 'cursor-grab'"
      v-bind="card"
      :side="side"
      :cover_config="cover_override ?? appearance.cover_config"
      :card_attributes="appearance.card_attributes"
      @flip-out-complete="is_flipping = false"
    >
      <div class="absolute inset-0 overflow-hidden rounded-(--face-radius)">
        <div
          data-testid="review-label--fail"
          data-palette="danger"
          class="review-label review-label--fail"
          :class="{ 'review-label--visible': failVisible }"
        >
          <ui-icon src="dislike" class="size-14" />
          {{ $t('study.flashcard.rating.fail-feedback') }}
          <p v-if="rating_labels" class="text-sm">{{ rating_labels[Rating.Again] }}</p>
        </div>
        <div
          data-testid="review-label--pass"
          class="review-label review-label--pass"
          :class="{ 'review-label--visible': passVisible }"
        >
          <template v-if="show_all_ratings">
            <ui-icon :src="drag_rating_config.icon" class="size-14" />
            {{ t(drag_rating_config.label_key) }}
            <p v-if="rating_labels" class="text-sm">{{ rating_labels[drag_rating] }}</p>
          </template>
          <template v-else>
            <ui-icon src="like" class="size-14" />
            {{ $t('study.flashcard.rating.pass-feedback') }}
            <p v-if="rating_labels" class="text-sm">{{ rating_labels[Rating.Good] }}</p>
          </template>
        </div>
      </div>
    </card>
  </div>
</template>

<style>
.review-label {
  --duration: 0.05s;

  position: absolute;
  inset: -100px;

  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;

  font-size: var(--text-3xl);
  line-height: var(--text-3xl--line-height);

  background: var(--color-card);
  border-radius: inherit;
  pointer-events: none;
  opacity: 0;

  user-select: none;
  z-index: 10;
  transform: scale(50%);
  transition:
    transform var(--duration) linear,
    opacity var(--duration) linear;
}

.review-label--fail,
.review-label--pass {
  color: var(--color-accent);
}

.review-label--visible {
  transform: scale(100%);
  opacity: 1;
}
</style>
