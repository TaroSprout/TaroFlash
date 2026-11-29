<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { Grade } from 'ts-fsrs'
import UiButton from '@/components/ui-kit/button/index.vue'
import SimpleRatingButtons from './simple.vue'
import AdvancedRatingButtons from './advanced.vue'
import { useInjectedSessionPrefs } from '@/views/study-session/composables/session-prefs'
import { useStudySessionContext } from '@/views/study-session/composables/study-session-context'

const emit = defineEmits<{
  (e: 'started'): void
}>()

const { t } = useI18n()

const { show_all_ratings, show_rating_buttons } = useInjectedSessionPrefs()
const { view, dispatch } = useStudySessionContext()
const { display_side, loading, can_start } = view

function flingActiveCard(grade: Grade) {
  dispatch({ type: 'intent', intent: { kind: 'grade', grade } })
}
</script>

<template>
  <div data-testid="rating-buttons" class="w-full">
    <ui-button
      v-if="display_side === 'cover'"
      data-testid="rating-buttons__start"
      data-palette="brand"
      size="xl"
      full-width
      :loading="loading"
      :disabled="!can_start"
      :sfx="{ tap_pre: 'ui.press' }"
      @press="emit('started')"
    >
      {{ t('study.flashcard.start-button') }}
    </ui-button>

    <div
      v-else
      data-testid="rating-buttons__group"
      :class="{ 'invisible pointer-events-none': !show_rating_buttons }"
    >
      <advanced-rating-buttons v-if="show_all_ratings" @rated="flingActiveCard" />

      <simple-rating-buttons v-else @rated="flingActiveCard" />
    </div>
  </div>
</template>
