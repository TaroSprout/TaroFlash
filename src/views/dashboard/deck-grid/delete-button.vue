<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import UiButton from '@/components/ui-kit/button/index.vue'
import { useDeleteDeck } from '../composables/delete-deck'

type DeckGridDeleteButtonProps = {
  deck: Deck
}

const { deck } = defineProps<DeckGridDeleteButtonProps>()

const { t } = useI18n()
const { deleteDeck } = useDeleteDeck()
</script>

<template>
  <ui-button
    neutral
    data-testid="dashboard__deck-delete-button"
    icon-left="close"
    icon-only
    @click.stop
    @press="deleteDeck(deck)"
    class="ring-4 ring-surface"
  >
    {{ t('dashboard.deck-grid-item.delete-button') }}
  </ui-button>
</template>
