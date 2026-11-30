<script setup lang="ts">
import Card from '@/components/card/index.vue'
import StudyCard from './study-card.vue'
import StudyCardEdit from './study-card-edit.vue'
import AwardAnnouncement from './award-announcement.vue'
import { computed, onUnmounted } from 'vue'
import type { gsap } from 'gsap'
import { type Grade } from 'ts-fsrs'
import { coverCardBeforeEnter, coverCardEnter } from '@/utils/animations/session-intro'
import { useCoverCarousel } from '@/views/study-session/composables/cover-carousel'
import { useCardPreview } from '@/views/study-session/composables/card-preview'
import { useStudySessionContext } from '@/views/study-session/composables/study-session-context'
import { useInjectedSessionPrefs } from '@/views/study-session/composables/session-prefs'
import type { FaceSide } from '@/views/study-session/session-record-types'

const { view, dispatch, handles, decks: resolution } = useStudySessionContext()
const { show_all_ratings, show_card_preview } = useInjectedSessionPrefs()
const {
  editing,
  loading,
  active_card,
  rating_times,
  display_side,
  preview_card,
  departing,
  handing_off: handoff,
  preview_side: next_card_side,
  announcement
} = view
const { activeCardEl } = handles

const { preview_style, onDragProgress } = useCardPreview({
  previewed_id: () => preview_card.value?.id,
  covered_by: () => announcement.value?.key
})

const { current_cover } = useCoverCarousel(
  () => resolution.covers.value,
  () => display_side.value === 'cover',
  () => activeCardEl()
)

const stage_card = computed(() => departing.value?.card ?? active_card.value)

const preview_appearance = computed(() => resolution.appearanceFor(preview_card.value?.deck_id))

/** No separate loading skeleton — while loading, nothing renders and the cover card rises in once data lands. */
const card_view = computed<'loading' | 'edit' | 'read'>(() => {
  if (loading.value) return 'loading'
  if (editing.value) return 'edit'

  return 'read'
})

function startSession() {
  dispatch({ type: 'intent', intent: { kind: 'start' } })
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

function onAnnouncementExit(seconds: number) {
  onDragProgress(1, seconds)
}

function onAnnouncementDone() {
  dispatch({ type: 'announcement-settled' })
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
  <div data-testid="study-card__container" class="relative flex items-center justify-center">
    <div
      v-if="!loading && preview_card"
      data-testid="study-card__preview"
      class="absolute pointer-events-none"
      :style="preview_style"
    >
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

    <div
      v-if="!loading && announcement"
      data-testid="study-card__announcement"
      class="absolute pointer-events-none"
    >
      <award-announcement
        :key="announcement.key"
        :announcement="announcement"
        :cover="preview_appearance"
        @exit-start="onAnnouncementExit"
        @done="onAnnouncementDone"
      />
    </div>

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
        :side="display_side"
        :rating_labels="show_card_preview ? rating_times.label : undefined"
        :show_all_ratings="show_all_ratings"
        :cover_override="current_cover"
        @started="startSession"
        @side-changed="flipCurrentCard"
        @drag-progress="onDragProgress"
        @drag-rating="onDragRating"
      />
    </transition>
    <study-card-edit
      v-if="card_view === 'edit' && active_card"
      :card="active_card"
      :side="display_side === 'back' ? 'back' : 'front'"
      @update="onEditUpdate"
    />
  </div>
</template>
