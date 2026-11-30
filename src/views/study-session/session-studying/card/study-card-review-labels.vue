<script setup lang="ts">
import UiIcon from '@/components/ui-kit/icon.vue'
import { computed } from 'vue'
import { type Grade, Rating } from 'ts-fsrs'
import { useI18n } from 'vue-i18n'
import { SWIPE_DISTANCE_THRESHOLD } from '@/views/study-session/composables/card-drag'

type StudyCardReviewLabelsProps = {
  offset: number
  drag_rating: Grade
  rating_labels?: Record<Grade, string>
  show_all_ratings?: boolean
}

const DRAG_RATING_CONFIG = {
  [Rating.Hard]: { icon: 'smiley-unhappy', label_key: 'study.flashcard.rating.hard-button' },
  [Rating.Good]: { icon: 'smiley-happy', label_key: 'study.flashcard.rating.good-button' },
  [Rating.Easy]: { icon: 'smiley-very-happy', label_key: 'study.flashcard.rating.easy-button' }
} as const

const { offset, drag_rating, rating_labels, show_all_ratings } =
  defineProps<StudyCardReviewLabelsProps>()

const { t } = useI18n()

const pass_visible = computed(() => offset > SWIPE_DISTANCE_THRESHOLD)
const fail_visible = computed(() => offset < -SWIPE_DISTANCE_THRESHOLD)
const drag_rating_config = computed(
  () => DRAG_RATING_CONFIG[drag_rating as keyof typeof DRAG_RATING_CONFIG]
)
</script>

<template>
  <div
    data-testid="study-card-review-labels"
    class="pointer-events-none absolute inset-0 overflow-hidden rounded-(--face-radius)"
  >
    <div
      data-testid="review-label--fail"
      data-palette="danger"
      class="review-label review-label--fail"
      :class="{ 'review-label--visible': fail_visible }"
    >
      <ui-icon src="dislike" class="size-14" />
      {{ t('study.flashcard.rating.fail-feedback') }}
      <p v-if="rating_labels" class="text-sm">{{ rating_labels[Rating.Again] }}</p>
    </div>
    <div
      data-testid="review-label--pass"
      class="review-label review-label--pass"
      :class="{ 'review-label--visible': pass_visible }"
    >
      <template v-if="show_all_ratings">
        <ui-icon :src="drag_rating_config.icon" class="size-14" />
        {{ t(drag_rating_config.label_key) }}
        <p v-if="rating_labels" class="text-sm">{{ rating_labels[drag_rating] }}</p>
      </template>
      <template v-else>
        <ui-icon src="like" class="size-14" />
        {{ t('study.flashcard.rating.pass-feedback') }}
        <p v-if="rating_labels" class="text-sm">{{ rating_labels[Rating.Good] }}</p>
      </template>
    </div>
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
