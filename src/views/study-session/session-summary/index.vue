<script setup lang="ts">
import { computed } from 'vue'
import { DialogCardBody } from '@/components/layout-kit/dialog-card'
import StatsPanel from './stats-panel.vue'
import { aggregateSession, type SummaryCategory } from './aggregate'
import { useStudySessionContext } from '@/views/study-session/composables/study-session-context'
import type { CardReviewResult } from '@type/study-session'

type SessionSummaryProps = {
  results: CardReviewResult[]
}

const { results } = defineProps<SessionSummaryProps>()

const emit = defineEmits<{
  (e: 'open-category', category: SummaryCategory): void
}>()

const { thresholdFor } = useStudySessionContext().decks

const summary = computed(() => aggregateSession(results, thresholdFor))
</script>

<template>
  <dialog-card-body data-testid="session-summary" class="h-full w-full">
    <stats-panel
      class="w-full max-w-95 mx-auto my-auto"
      :summary="summary"
      @select="emit('open-category', $event)"
    />
  </dialog-card-body>
</template>
