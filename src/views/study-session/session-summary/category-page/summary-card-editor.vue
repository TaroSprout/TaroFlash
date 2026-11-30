<script setup lang="ts">
import StudyCardEdit from '@/views/study-session/session-studying/card/study-card-edit.vue'
import { useStudySessionContext } from '@/views/study-session/composables/study-session-context'
import type { StudyCard } from '@/views/study-session/session-progress'

type SummaryCardEditorProps = { card: StudyCard }

const { card } = defineProps<SummaryCardEditorProps>()

const emit = defineEmits<{
  (e: 'update', side: 'front' | 'back', text: string): void
}>()

const { summary_editor_side } = useStudySessionContext().view
</script>

<template>
  <div data-testid="session-summary__card-editor" class="flex flex-col items-center">
    <study-card-edit
      :card="card"
      :side="summary_editor_side"
      @update="(s, text) => emit('update', s, text)"
    />
  </div>
</template>
