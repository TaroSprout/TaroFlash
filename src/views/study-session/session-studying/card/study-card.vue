<script setup lang="ts">
import Card from '@/components/card/index.vue'
import UiIcon from '@/components/ui-kit/icon.vue'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { type Grade, Rating } from 'ts-fsrs'
import { emitSfx } from '@/sfx/bus'
import { CARD_FLING_DURATION } from '@/utils/animations/card-fling'
import { useGestures } from '@/composables/ui'
import { useShortcuts } from '@/stores/shortcuts'
import { useI18n } from 'vue-i18n'
import { useStudySessionContext } from '@/views/study-session/composables/study-session-context'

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
}

const { card, side, rating_labels, show_all_ratings, cover_override } =
  defineProps<StudyCardProps>()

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
const SWIPE_DISTANCE_THRESHOLD = 50
const VERTICAL_RATING_THRESHOLD = 50
const SNAP_BACK_SPEED = 0.15
const FULL_REVEAL_DISTANCE = 150

const card_ref = ref<InstanceType<typeof Card> | null>(null)
const card_offset = ref<number>(0)
const drag_rating = ref<Grade>(Rating.Good)
const primed_grade = ref<Grade | null>(null)

const is_dragging = ref(false)
/**
 * Guards against key/click spam re-triggering an action mid-animation. A flip
 * clears it on `flip-out-complete`; a fling leaves it set until this card
 * unmounts on advance.
 */
const is_animating = ref(false)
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
    onStart: () => {
      el.style.transition = 'none'
    },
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

/** Flings the active card for a grade; its review follows. */
function rate(grade: Grade) {
  if (side === 'cover' || is_animating.value) return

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
  if (is_animating.value) return

  is_animating.value = true
  if (side === 'cover') emit('started')
  else emit('side-changed')
}

function flingCard(el: HTMLElement, grade: Grade) {
  const direction = grade === Rating.Again ? -1 : 1

  if (primed_grade.value !== null) {
    primed_grade.value = null
    emit('drag-rating', null)
  }

  is_animating.value = true
  reportFling(grade)

  const targetX = direction * (window.innerWidth + el.getBoundingClientRect().width)

  el.style.transition = `transform ${CARD_FLING_DURATION}s ease-out`
  el.style.transform = `translateX(${targetX}px) rotate(${direction * 45}deg)`
  emit('drag-progress', 1, CARD_FLING_DURATION)

  emitSfx(grade === Rating.Again ? 'card.grade-again' : 'card.grade-good')

  // Leave is_animating true — this instance stays mounted through the parent's next-card intro flip, and the flag guards it from a spam re-fling.
  const onTransitionEnd = () => {
    el.removeEventListener('transitionend', onTransitionEnd)
    card_offset.value = 0
    dispatch({ type: 'fling-landed' })
  }

  el.addEventListener('transitionend', onTransitionEnd)
}

function reportFling(grade: Grade) {
  if (card) dispatch({ type: 'fling-started', card_id: card.id, grade })
}

/** Tracks the card position and tilt while the user is dragging. */
function handleDrag(el: HTMLElement, dx: number, dy: number) {
  if (side === 'cover') return

  if (toSwipeZone(card_offset.value) !== toSwipeZone(dx)) emitSfx('gesture.zone-cross')

  is_dragging.value = Math.abs(dx) > FLIP_THRESHOLD
  card_offset.value = dx
  el.style.transform = `translateX(${dx}px) rotate(${dx / 10}deg)`
  emit('drag-progress', Math.min(Math.abs(dx) / FULL_REVEAL_DISTANCE, 1), 0)

  updateDragRating(dx, dy)
}

/** Derives the vertical-drag rating and emits it only when the swipe zone or the rating actually changes. */
function updateDragRating(dx: number, dy: number) {
  if (show_all_ratings && dx > SWIPE_DISTANCE_THRESHOLD) {
    const new_rating = toDragRating(dy)
    if (new_rating !== drag_rating.value) {
      emitSfx('gesture.zone-cross')
      drag_rating.value = new_rating
    }
  } else {
    drag_rating.value = Rating.Good
  }

  const new_primed = toPrimedGrade(dx)
  if (new_primed !== primed_grade.value) {
    primed_grade.value = new_primed
    emit('drag-rating', new_primed)
  }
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
  if (is_animating.value) return

  if (isTap(dx, dy)) {
    // Skip the flip only for a real surviving selection — a plain tap already collapsed it on mousedown.
    const sel = window.getSelection()

    if (sel && !sel.isCollapsed) return

    triggerCardFlip()
    return
  }

  if (side === 'cover') return

  if (Math.abs(dx) <= SWIPE_DISTANCE_THRESHOLD) return snapBack(el)

  requestGrade(el, dx > 0 ? drag_rating.value : Rating.Again)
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
  if (side === 'cover' || is_animating.value) return

  requestGrade(el, direction > 0 ? Rating.Good : Rating.Again)
}

/** Animates the card back to its resting position and clears drag state. */
function snapBack(el: HTMLElement) {
  el.style.transition = `transform ${SNAP_BACK_SPEED}s ease-out`
  el.style.transform = ''
  card_offset.value = 0
  drag_rating.value = Rating.Good
  if (primed_grade.value !== null) {
    primed_grade.value = null
    emit('drag-rating', null)
  }
  emit('drag-progress', 0, SNAP_BACK_SPEED)

  el.addEventListener(
    'transitionend',
    () => {
      is_dragging.value = false
    },
    { once: true }
  )
}

/** Maps vertical drag offset to a rating when past the right threshold. */
function toDragRating(dy: number): Grade {
  if (dy < -VERTICAL_RATING_THRESHOLD) return Rating.Easy
  if (dy > VERTICAL_RATING_THRESHOLD) return Rating.Hard

  return Rating.Good
}

/** The grade a horizontal drag primes: the drag rating past the pass line, Again past the fail line, none in between. */
function toPrimedGrade(dx: number) {
  if (dx > SWIPE_DISTANCE_THRESHOLD) return drag_rating.value
  if (dx < -SWIPE_DISTANCE_THRESHOLD) return Rating.Again

  return null
}

/** Maps a drag offset to a swipe zone: 1 (pass), -1 (fail), 0 (neutral). */
function toSwipeZone(offset: number) {
  if (offset > SWIPE_DISTANCE_THRESHOLD) return 1
  if (offset < -SWIPE_DISTANCE_THRESHOLD) return -1

  return 0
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
      @flip-out-complete="is_animating = false"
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
