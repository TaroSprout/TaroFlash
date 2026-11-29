<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { FaceEditor } from '@/components/card'
import { useStudySessionContext } from '@/views/study-session/composables/study-session-context'

type CardSide = 'front' | 'back'

const { card, side } = defineProps<{
  card?: Card
  side: CardSide
}>()

const emit = defineEmits<{
  (e: 'update', side: CardSide, text: string): void
}>()

const { t } = useI18n()
const { decks: resolution } = useStudySessionContext()

const card_attributes = computed(
  () => resolution.appearanceFor(card?.deck_id).card_attributes ?? { front: {}, back: {} }
)
const placeholder = computed(() =>
  side === 'front'
    ? t('study-session.edit.front-placeholder')
    : t('study-session.edit.back-placeholder')
)
</script>

<template>
  <face-editor
    data-testid="study-card-edit"
    class="w-(--card-w-full)"
    input_testid="study-card-edit__input"
    :card="card"
    :side="side"
    :card_attributes="card_attributes"
    :placeholder="placeholder"
    @update="(s, text) => emit('update', s, text)"
  />
</template>
