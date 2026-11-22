<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import UiButton from '@/components/ui-kit/button/index.vue'
import UiIcon from '@/components/ui-kit/icon.vue'
import { formatShortDate } from '@/utils/date'
import { isLessonReadable } from '@/utils/lesson/status'

const PHASE_KEYS: Record<LessonPhase, string> = {
  transcribing: 'audio-reader.lesson-card.phase-transcribing',
  chaptering: 'audio-reader.lesson-card.phase-chaptering',
  paragraphing: 'audio-reader.lesson-card.phase-paragraphing',
  translating: 'audio-reader.lesson-card.phase-translating',
  transliterating: 'audio-reader.lesson-card.phase-transliterating'
}

const ERROR_KEYS: Record<string, string> = {
  timeout: 'audio-reader.lesson-error.timeout',
  rate_limited: 'audio-reader.lesson-error.rate-limited',
  file_too_large: 'audio-reader.lesson-error.file-too-large',
  invalid_audio: 'audio-reader.lesson-error.invalid-audio',
  upstream_error: 'audio-reader.lesson-error.upstream',
  audio_unavailable: 'audio-reader.lesson-error.audio-unavailable',
  stalled: 'audio-reader.lesson-error.stalled'
}

const { lesson } = defineProps<{ lesson: Lesson }>()

const emit = defineEmits<{
  (e: 'open'): void
  (e: 'delete'): void
  (e: 'retry'): void
}>()

const { t } = useI18n()

const is_ready = computed(() => lesson.status === 'ready')
// Opens as soon as its sentences exist, before the later phases finish.
const is_readable = computed(() => isLessonReadable(lesson))
const is_processing = computed(() => lesson.status === 'processing')
const is_failed = computed(() => lesson.status === 'failed')

const status_icon = computed(() => {
  if (is_failed.value) return 'close'
  if (is_processing.value) return 'loading-dots'

  return 'music-note'
})

const icon_palette = computed(() => (is_failed.value ? 'danger' : undefined))

const processing_label = computed(() =>
  lesson.phase ? PHASE_KEYS[lesson.phase] : 'audio-reader.lesson-card.processing-fallback'
)

const error_label = computed(
  () => ERROR_KEYS[lesson.error_code ?? ''] ?? 'audio-reader.lesson-error.unknown'
)
</script>

<template>
  <div
    data-testid="lesson-card"
    data-station="panel"
    :data-status="lesson.status"
    class="group relative flex w-56 flex-col gap-3 rounded-7 bg-surface p-4 text-left"
  >
    <button
      data-testid="lesson-card__open"
      type="button"
      class="flex cursor-pointer flex-col gap-3 text-left disabled:cursor-default"
      :disabled="!is_readable"
      @click="emit('open')"
    >
      <span
        data-testid="lesson-card__icon"
        :data-palette="icon_palette"
        class="flex size-10 items-center justify-center rounded-full bg-(--color-accent) text-(--color-on-accent)"
      >
        <ui-icon :src="status_icon" class="h-5" />
      </span>

      <span data-testid="lesson-card__title" class="line-clamp-2 text-xl text-ink">
        {{ lesson.title }}
      </span>

      <span v-if="is_ready" data-testid="lesson-card__date" class="text-sm text-ink-muted">
        {{ formatShortDate(lesson.created_at ?? '') }}
      </span>

      <span
        v-else-if="is_processing"
        data-testid="lesson-card__status"
        data-palette="info"
        class="text-base text-(--color-accent-text)"
      >
        {{ t(processing_label) }}
      </span>

      <span
        v-else
        data-testid="lesson-card__status"
        data-palette="danger"
        class="text-base text-(--color-accent-text)"
      >
        {{ t(error_label) }}
      </span>

      <span
        v-if="is_processing && is_readable"
        data-testid="lesson-card__readable-hint"
        class="text-sm text-ink-muted"
      >
        {{ t('audio-reader.lesson-card.readable-hint') }}
      </span>
    </button>

    <ui-button
      v-if="is_failed"
      data-testid="lesson-card__retry"
      data-palette="blue"
      icon-left="play"
      size="sm"
      full-width
      @press="emit('retry')"
    >
      {{ t('audio-reader.lesson-card.retry-button') }}
    </ui-button>

    <ui-button
      neutral
      data-testid="lesson-card__delete"
      icon-left="delete"
      icon-only
      size="sm"
      class="absolute top-3 right-3 opacity-0 group-hover:opacity-100"
      @press="emit('delete')"
    >
      {{ t('audio-reader.lesson-card.delete-button') }}
    </ui-button>
  </div>
</template>
