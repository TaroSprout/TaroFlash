<script setup lang="ts">
import Card from '@/components/card/index.vue'
import StudyCardReviewLabels from './study-card-review-labels.vue'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { type Grade, Rating } from 'ts-fsrs'
import { emitSfx } from '@/sfx/bus'
import {
  CARD_FLING_DURATION,
  CARD_SNAP_BACK_DURATION,
  flingCardAway,
  snapCardBack
} from '@/utils/animations/card-fling'
import { useGestures, type DragResult } from '@/composables/ui'
import { useShortcuts } from '@/stores/shortcuts'
import { useStudySessionContext } from '@/views/study-session/composables/study-session-context'
import { useCardDrag } from '@/views/study-session/composables/card-drag'
import type { SwipeSignals } from '@type/study-session'

type StudyCardProps = {
  card?: Card
  side: CardSide
  cover_override?: DeckCover
  departing?: boolean
}

const { card, side, cover_override, departing = false } = defineProps<StudyCardProps>()

const { view, decks: resolution, handles, dispatch } = useStudySessionContext()
const { card_away } = view
const { registerActiveCard, unregisterActiveCard } = handles

const emit = defineEmits<{
  (e: 'started'): void
  (e: 'side-changed'): void
  (e: 'drag-progress', progress: number, duration: number): void
  (e: 'drag-rating', grade: Grade | null): void
  (e: 'drag-start'): void
  (e: 'drag-cancel'): void
  (e: 'drag-end'): void
  (e: 'flip-in-complete'): void
}>()

const FLIP_THRESHOLD = 10

const card_ref = ref<InstanceType<typeof Card> | null>(null)
const drag = useCardDrag({
  onPrimed: (grade) => emit('drag-rating', grade)
})
const { card_offset } = drag

const is_dragging = ref(false)
const is_flipping = ref(false)
let fling_answered = false
let drag_started = false
let drag_held = false

const { register } = useGestures()
const shortcuts = useShortcuts('study-card')

const card_handle = { fling: rate, el: () => card_ref.value?.$el as HTMLElement | undefined }

const appearance = computed(() => resolution.appearanceFor(card?.deck_id))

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

  shortcuts.register({ combo: 'arrowright', when: inPlace, handler: () => swipe(el, 1) })
  shortcuts.register({ combo: 'arrowleft', when: inPlace, handler: () => swipe(el, -1) })
  shortcuts.register({ combo: 'space', when: inPlace, handler: () => triggerCardFlip() })

  registerActiveCard(card_handle)
})

onUnmounted(() => unregisterActiveCard(card_handle))

function inPlace() {
  return !card_away.value
}

function rate(grade: Grade) {
  const el = card_ref.value?.$el as HTMLElement | null

  if (!el) return

  fling_answered = true
  flingCard(el, grade)
}

function requestGrade(el: HTMLElement, grade: Grade, swipe?: SwipeSignals) {
  fling_answered = false
  dispatch({ type: 'intent', intent: { kind: 'grade', grade, swipe } })

  if (!fling_answered) snapBack(el)
}

/**
 * Flips the card face. No-ops while the outgoing face is still rotating out,
 * so spamming space mid-flip can't replay the flip sfx.
 */
function triggerCardFlip() {
  if (departing || is_flipping.value || !inPlace()) return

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
  emit('drag-end')

  emitSfx(grade === Rating.Again ? 'card.grade-again' : 'card.grade-good')
}

function onLanded() {
  drag.land()
  dispatch({ type: 'fling-landed' })
}

function startDrag(el: HTMLElement) {
  drag_held = !departing && inPlace()

  if (!drag_held) return

  drag_started = false
  drag.begin()
  el.style.transition = 'none'
}

/** Tracks the card position and tilt while the user is dragging. */
function handleDrag(el: HTMLElement, dx: number, dy: number) {
  if (!drag_held || departing || side === 'cover' || !inPlace()) return

  is_dragging.value = Math.abs(dx) > FLIP_THRESHOLD
  if (is_dragging.value) announceDragStart()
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
function endDrag(el: HTMLElement, released: DragResult) {
  const { dx, dy } = released

  if (departing || is_flipping.value) return

  if (isTap(dx, dy)) {
    releaseDrag()

    // Skip the flip only for a real surviving selection — a plain tap already collapsed it on mousedown.
    const sel = window.getSelection()

    if (sel && !sel.isCollapsed) return

    triggerCardFlip()
    return
  }

  if (!drag_held || side === 'cover') return

  const grade = drag.releasedGrade(dx)

  if (grade === null) return snapBack(el)

  const swipe = drag.swipeOf(released, grade)

  requestGrade(el, grade, swipe)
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

function announceDragStart() {
  if (drag_started) return

  drag_started = true
  emit('drag-start')
}

function releaseDrag() {
  if (drag_started) emit('drag-cancel')
}

/** Animates the card back to its resting position and clears drag state. */
function snapBack(el: HTMLElement) {
  if (departing) return

  snapCardBack(el, onRested)
  drag.settle()
  emit('drag-progress', 0, CARD_SNAP_BACK_DURATION)
  emit('drag-cancel')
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
      @flip-complete="emit('flip-in-complete')"
    >
      <study-card-review-labels class="z-10" :offset="card_offset" />
    </card>
  </div>
</template>
