<script setup lang="ts">
import Card from '@/components/card/index.vue'
import StudyCard from './study-card.vue'
import StudyCardEdit from './study-card-edit.vue'
import { computed, onUnmounted, ref } from 'vue'
import type { gsap } from 'gsap'
import { type Grade } from 'ts-fsrs'
import { coverCardBeforeEnter, coverCardEnter } from '@/utils/animations/session-intro'
import { stageCardReturn, stageCardStow } from '@/utils/animations/study-offer'
import { emitSfx } from '@/sfx/bus'
import { motionTransition } from '@/utils/motion/transition'
import { useMotionStore } from '@/stores/motion'
import { useCoverCarousel } from '@/views/study-session/composables/cover-carousel'
import { useCardPreview } from '@/views/study-session/composables/card-preview'
import { useStudySessionContext } from '@/views/study-session/composables/study-session-context'
import type { FaceSide } from '@/views/study-session/session-record-types'

const emit = defineEmits<{
  (e: 'drag-start'): void
  (e: 'drag-cancel'): void
  (e: 'drag-end'): void
  (e: 'stowed'): void
  (e: 'returned'): void
}>()

const { view, dispatch, handles, decks: resolution } = useStudySessionContext()
const {
  editing,
  loading,
  active_card,
  display_side,
  preview_card,
  departing,
  handing_off: handoff,
  preview_side: next_card_side,
  pending_choice
} = view
const { activeCardEl } = handles
const motion = useMotionStore()

const returning = ref(false)
let awaiting_flip = false
const stow = motionTransition(
  (el) => stageCardReturn(el, { instant: motion.prefers_reduced_motion, rise_cue: returnSound }),
  (el) =>
    stageCardStow(el, {
      instant: motion.prefers_reduced_motion,
      flip_cue: stowFlipSound,
      drop_cue: stowSound
    })
)

const { preview_style, onDragProgress } = useCardPreview({
  previewed_id: () => preview_card.value?.id,
  revealed: () => handoff.value
})

const { current_cover } = useCoverCarousel(
  () => resolution.covers.value,
  () => display_side.value === 'cover' && pending_choice.value === null,
  () => activeCardEl()
)

const stage_side = computed<CardSide>(() => (returning.value ? 'cover' : display_side.value))

const stage_card = computed(() => departing.value?.card ?? active_card.value)

const preview_appearance = computed(() => resolution.appearanceFor(preview_card.value?.deck_id))

/** No separate loading skeleton — while loading, nothing renders and the cover card rises in once data lands. */
const card_view = computed<'loading' | 'edit' | 'read'>(() => {
  if (loading.value) return 'loading'
  if (editing.value) return 'edit'

  return 'read'
})

function onStowEnter(el: Element, done: () => void) {
  returning.value = true
  stow.onEnter(el, () => {
    done()
    onReturned()
  })
}

function onReturned() {
  returning.value = false

  if (display_side.value === 'cover') return emit('returned')

  awaiting_flip = true
  void emitSfx('offer.return-flip')
}

function onFlippedBack() {
  if (!awaiting_flip) return

  awaiting_flip = false
  emit('returned')
}

function stowFlipSound() {
  void emitSfx('offer.stow-flip')
}

function stowSound() {
  void emitSfx('offer.stow')
}

function returnSound() {
  void emitSfx('offer.return')
}

function onStowLeave(el: Element, done: () => void) {
  emit('stowed')
  stow.onLeave(el, done)
}

function onStowEnterCancelled() {
  returning.value = false
  awaiting_flip = false
  emit('returned')
}

function flipCurrentCard() {
  dispatch({ type: 'intent', intent: { kind: 'flip' } })
}

function onEditUpdate(side: FaceSide, text: string) {
  dispatch({ type: 'intent', intent: { kind: 'edit-face', side, text } })
}

function onDragRating(grade: Grade | null) {
  dispatch({ type: 'grade-primed', grade })
}

function onNextCardFlipped() {
  dispatch({ type: 'flip-in-done' })
}

/** Only the cover card rises in; subsequent cards mount on their starting side, so their enter is a no-op. */
let cover_tween: gsap.core.Tween | undefined

function onCardBeforeEnter(el: Element) {
  if (display_side.value === 'cover') coverCardBeforeEnter(el as HTMLElement)
}

function onCardEnter(el: Element, done: () => void) {
  if (display_side.value !== 'cover') return done()

  cover_tween = coverCardEnter(el as HTMLElement, done)
}

/**
 * A leave fires when a card is replaced mid-rise; a modal close instead tears
 * the subtree down with no leave hook — so kill the rise tween on unmount too,
 * or a spam close leaves it running (stray slide_up + work on a detached node).
 */
function onCardLeave(_el: Element, done: () => void) {
  cover_tween?.kill()
  done()
}

onUnmounted(() => cover_tween?.kill())
</script>

<template>
  <div
    data-testid="study-card__container"
    class="relative flex items-center justify-center"
    :inert="pending_choice !== null"
  >
    <div
      v-if="!loading && preview_card"
      data-testid="study-card__preview"
      class="absolute pointer-events-none"
      :style="preview_style"
    >
      <div data-testid="study-card__deal" data-deal-card>
        <card
          :key="preview_card.id"
          class="w-(--card-w-full)"
          :side="next_card_side"
          v-bind="preview_card"
          :cover_config="preview_appearance.cover_config"
          :card_attributes="preview_appearance.card_attributes"
          @flip-complete="onNextCardFlipped"
        />
      </div>
    </div>

    <Transition
      :css="false"
      @enter="onStowEnter"
      @enter-cancelled="onStowEnterCancelled"
      @leave="onStowLeave"
    >
      <div v-show="pending_choice === null" data-testid="study-card__stow">
        <transition
          :css="false"
          appear
          @before-enter="onCardBeforeEnter"
          @before-appear="onCardBeforeEnter"
          @enter="onCardEnter"
          @appear="onCardEnter"
          @leave="onCardLeave"
        >
          <study-card
            v-if="card_view === 'read' && stage_card && !handoff"
            :key="stage_card.id"
            :card="stage_card"
            :departing="departing !== null"
            :side="stage_side"
            :cover_override="current_cover"
            @side-changed="flipCurrentCard"
            @drag-progress="onDragProgress"
            @drag-rating="onDragRating"
            @drag-start="emit('drag-start')"
            @drag-cancel="emit('drag-cancel')"
            @drag-end="emit('drag-end')"
            @flip-in-complete="onFlippedBack"
          />
        </transition>
      </div>
    </Transition>
    <study-card-edit
      v-if="card_view === 'edit' && active_card"
      :card="active_card"
      :side="display_side === 'back' ? 'back' : 'front'"
      @update="onEditUpdate"
    />
  </div>
</template>
